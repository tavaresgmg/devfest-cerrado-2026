"""Confere a importação com uma planilha sintética no formato real: abas por nome, células mescladas e identificação misturada ao título."""
import json
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
grid = {
    'B3': '07:00 - 08:30', 'C3': 'Credenciamento & Café - 90 min',
    'B6': '09:00 - 09:50', 'C6': 'Do código ao board: o dev que a era da IA vai precisar \nAlexandre Uehara (FIAP)\nKeynote',
    'C7': 'IA Generativa e Agentes', 'D7': 'Cloud, Dados e IA Aplicada', 'E7': 'Segurança e DevOps', 'F7': 'Engenharia de Software, Web & Mobile e UX/UI', 'G7': 'Carreira, Pessoas e Produto', 'H7': 'Workshops',
    'B9': '10:00 - 10:30', 'B10': '10:30 - 11:00',
    'C9': 'Ajustando o Gemma para Recuperação de Fatos\nPedro Lara (GDE)',
    'D9': 'Vitor Vieira (Google)\nAntigravity & Vibe Coding: Redefinindo o Papel do Desenvolvedor com IA',
    'E9': 'O Abismo entre IT e OT: Por que o seu “Deploy” Quebraria uma Usina\nMichael Mendes e Marcos Vinicius',
    'F9': 'Ada Lovelace: o código que mudou a história',
    'G9': 'Erro 500 sem Alento - As armadilhas da IA na criação de telas\nVanessa Sousa',
    'H9': 'Alejandro', 'G10': 'SENAI - PATROCINADOR',
    'G25': 'verificar se pode estender',
}
merges = ['C3:H3', 'C6:H6', 'C9:C10']
people = [  # nome, selo, título
    ('Alexandre Uehara - KEYNOTE ABERTURA', 'FIAP', 'Do código ao board: o dev que a era da IA vai precisar'),
    ('Pedro Lara', 'GDE', 'Ajustando o Gemma para Recuperação de Fatos'),
    ('Vitor Vieira', 'Google', 'Antigravity & Vibe Coding: Redefinindo o Papel do Desenvolvedor com IA'),
    ('Michael Mendes (em dupla com Marcos Vinicius)', 'Não', 'O Abismo entre IT e OT: Por que o seu "Deploy" Quebraria uma Usina'),
    ('Marcos Vinicius Deus', 'Não', 'O Abismo entre IT e OT: Por que o seu “Deploy” Quebraria uma Usina'),
    ('Ada Lovelace', 'Não', 'Ada Lovelace: o código que mudou a história'),
    ('Vanessa Sousa', 'Não', 'Erro 500 sem Alento Subtítulo: As armadilhas da IA na criação de telas'),
    ('Alejandro', 'Não', ''),
    ('Fulana Fora da Grade', 'Não', 'Palestra que saiu da programação e não deve ser exportada'),
]
sheet_people = {'A2': 'Nome', 'B2': 'Título profissional', 'C2': 'Bio', 'D2': 'GDE?', 'E2': 'E-mail', 'F2': 'Título da palestra', 'G2': 'Descrição da palestra', 'H2': 'Link da foto', 'L2': 'WhatsApp', 'M2': 'LinkedIn', 'M3': 'https://www.linkedin.com/in/alexandre-uehara'}
for row, (name, badge, title) in enumerate(people, 3):
    sheet_people.update({f'A{row}': name, f'D{row}': badge, f'E{row}': 'privado@example.test', f'L{row}': '62 90000-0000'})
    if title:
        sheet_people.update({f'F{row}': title, f'G{row}': 'Descrição da palestra.'})

strings = []
def sheet(cells, merged=()):
    root = ET.Element('worksheet', xmlns=NS)
    data = ET.SubElement(root, 'sheetData')
    for ref, value in cells.items():
        cell = ET.SubElement(ET.SubElement(data, 'row'), 'c', r=ref, t='s')
        ET.SubElement(cell, 'v').text = str(len(strings))
        strings.append(value)
    group = ET.SubElement(root, 'mergeCells')
    for ref in merged:
        ET.SubElement(group, 'mergeCell', ref=ref)
    return ET.tostring(root)

with tempfile.TemporaryDirectory(prefix='dfc26-schedule-') as temp:
    temp = Path(temp)
    fixture, output = temp / 'fixture.xlsx', temp / 'schedule.json'
    # Abas fora da ordem e com uma cópia oculta no meio, como na planilha real.
    names = ['Cópia de Programação', 'Palestrantes', 'Programação Completa']
    with zipfile.ZipFile(fixture, 'w') as book:
        book.writestr('xl/worksheets/sheet1.xml', sheet({'C3': 'Grade antiga'}))
        book.writestr('xl/worksheets/sheet2.xml', sheet(sheet_people))
        book.writestr('xl/worksheets/sheet3.xml', sheet(grid, merges))
        shared = ET.Element('sst', xmlns=NS)
        for text in strings:
            ET.SubElement(ET.SubElement(shared, 'si'), 't').text = text
        book.writestr('xl/sharedStrings.xml', ET.tostring(shared))
        book.writestr('xl/workbook.xml', f'<workbook xmlns="{NS}" xmlns:r="{REL}"><sheets>' + ''.join(f'<sheet name="{n}" sheetId="{i}" r:id="rId{i}"/>' for i, n in enumerate(names, 1)) + '</sheets></workbook>')
        book.writestr('xl/_rels/workbook.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + ''.join(f'<Relationship Id="rId{i}" Target="worksheets/sheet{i}.xml"/>' for i in (1, 2, 3)) + '</Relationships>')
    subprocess.run([sys.executable, str(Path(__file__).resolve().parents[2] / 'scripts' / 'import-schedule.py'), str(fixture), str(output)], check=True, capture_output=True)
    text = output.read_text()
    imported = json.loads(text)
    expected = [
        ('Credenciamento & Café', [], 'geral', 510),
        ('Do código ao board: o dev que a era da IA vai precisar', ['Alexandre Uehara'], 'geral', 590),
        ('Ajustando o Gemma para Recuperação de Fatos', ['Pedro Lara'], 'ia', 660),
        ('Antigravity & Vibe Coding: Redefinindo o Papel do Desenvolvedor com IA', ['Vitor Vieira'], 'cloud', 630),
        ('O Abismo entre IT e OT: Por que o seu "Deploy" Quebraria uma Usina', ['Michael Mendes', 'Marcos Vinicius Deus'], 'seguranca', 630),
        ('Ada Lovelace: o código que mudou a história', ['Ada Lovelace'], 'web', 630),
        ('Erro 500 sem Alento - As armadilhas da IA na criação de telas', ['Vanessa Sousa'], 'carreira', 630),
        ('Título a confirmar', ['Alejandro'], 'workshops', 630),
        ('SENAI', [], 'carreira', 660),
    ]
    assert [(s['title'], [imported['speakers'][sid]['name'] for sid in s['sp']], s['track'], s['end']) for s in imported['sessions']] == expected
    alexandre = next(s for s in imported['speakers'].values() if s['name'] == 'Alexandre Uehara')
    assert alexandre['links'] == [{'label': 'LinkedIn', 'url': 'https://www.linkedin.com/in/alexandre-uehara'}]
    previous = imported['sessions'][2]
    previous.update(id='dfc26-c8', start=590, end=600, track='web')
    output.write_text(json.dumps(imported))
    subprocess.run([sys.executable, str(Path(__file__).resolve().parents[2] / 'scripts' / 'import-schedule.py'), str(fixture), str(output)], check=True, capture_output=True)
    moved = json.loads(output.read_text())['sessions'][2]
    assert (moved['id'], moved['start'], moved['track']) == ('dfc26-c8', 600, 'ia')
    assert imported['tracks']['carreira'] == 'Carreira, Pessoas e Produto'
    assert alexandre['role'] == 'FIAP', 'selo vira identificação quando falta cargo'
    assert 'Fulana' not in text, 'quem saiu da grade não é exportado'
    assert 'example.test' not in text and '90000' not in text, 'contato privado exportado'
    print('OK: abas por nome, mesclas, dupla, nome antes/depois do título, título divergente, sem título, patrocinador e sem contatos.')
