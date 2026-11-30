"""Importa a grade e os palestrantes da planilha da organização para src/lib/schedule.json.

Lê só conteúdo público (nome, cargo, bio, selo, título, descrição, foto e LinkedIn).
Contatos, restrições e demais colunas da aba de palestrantes não são lidos.
"""
import argparse
import hashlib
import json
import re
import subprocess
import unicodedata
import xml.etree.ElementTree as ET
import zipfile
from datetime import date
from pathlib import Path

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'
ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://www.devfestcerrado.com.br/'
GRID, PEOPLE = 'Programação Completa', 'Palestrantes'
TRACKS = dict(C='ia', D='cloud', E='seguranca', F='web', G='carreira', H='workshops')
HEADERS = dict(name='Nome', role='Título profissional', bio='Bio', badge='GDE?', title='Título da palestra', desc='Descrição da palestra', photo='Link da foto', linkedin='LinkedIn')
PENDING = 'Programação provisória. Horário, local e conteúdo sujeitos a alteração.'
TIME = re.compile(r'(\d{2}):(\d{2}) - (\d{2}):(\d{2})')
MANIFEST = ROOT / 'scripts/data/speaker-photos.json'
VANESSA_TITLE = 'As armadilhas da IA na criação de telas sem o olhar de UX Design'
VANESSA_DESCRIPTION = (
    'A IA generativa permite criar telas e fluxos em segundos. Esta palestra analisa como interfaces '
    'geradas por IA podem produzir mensagens de erro frias, avisos alarmantes e confirmações vagas. '
    'Vanessa mostra como profissionais de UX e desenvolvimento podem colaborar e criar prompts para '
    'fluxos de exceção, com foco em produtos acessíveis, humanos e eficientes.'
)
OFFICIAL_PHOTOS = {
    'alissondavid': 'https://www.devfestcerrado.com.br/speakers/2026/alissonDavid.png',
    'vitorvieira': 'https://www.devfestcerrado.com.br/speakers/2026/vitorVieira.png',
}

parser = argparse.ArgumentParser()
parser.add_argument('planilha', type=Path)
parser.add_argument('saida', type=Path, nargs='?', default=ROOT / 'src/lib/schedule.json')
parser.add_argument('--account', help='conta do gog para baixar fotos novas do Drive')
parser.add_argument('--cache-dir', type=Path, help='pasta fora do projeto para os originais das fotos')
args = parser.parse_args()


def key(text):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', text.lower()).encode('ascii', 'ignore').decode())


def squeeze(text):
    return re.sub(r'\s+', ' ', text).strip()


def read_book(path):
    """Abas por nome: a ordem e o número das abas mudam quando a organização duplica ou oculta alguma."""
    with zipfile.ZipFile(path) as book:
        strings = [''.join(x.itertext()) for x in ET.fromstring(book.read('xl/sharedStrings.xml'))]
        rels = {r.get('Id'): r.get('Target') for r in ET.fromstring(book.read('xl/_rels/workbook.xml.rels'))}
        sheets = {}
        for sheet in ET.fromstring(book.read('xl/workbook.xml')).find('m:sheets', NS):
            root = ET.fromstring(book.read('xl/' + rels[sheet.get(REL)].removeprefix('/xl/')))
            cells = {}
            for cell in root.findall('.//m:c', NS):
                v = cell.find('m:v', NS)
                if v is not None:
                    cells[cell.get('r')] = strings[int(v.text)] if cell.get('t') == 's' else v.text
            sheets[sheet.get('name')] = cells, [m.get('ref') for m in root.findall('.//m:mergeCell', NS)]
    return sheets


def photo_key(link):
    """Identifica a foto sem guardar o link privado: ID do Drive ou hash de outro endereço."""
    drive = re.search(r'(?:/d/|[?&]id=)([A-Za-z0-9_-]{20,})', link)
    if drive:
        return drive[1]
    return 'url-' + hashlib.sha1(link.strip().encode()).hexdigest()[:16] if link.strip().startswith('https://') else None


def download_photo(pkey, link, name):
    source = args.cache_dir / (pkey + '.source')
    if not source.exists():
        if pkey.startswith('url-'):
            url = re.sub(r'([?&])dl=0', r'\1dl=1', link.strip())
            command = ['curl', '-sfL', '--max-time', '60', '-o', str(source), url]
        else:
            command = ['gog', 'drive', 'download', pkey, '--account', args.account, '--readonly', '--no-input', '--out', str(source), '--json']
        if subprocess.run(command, capture_output=True).returncode:
            return None
    try:
        digest = hashlib.sha256(source.read_bytes()).hexdigest()[:12]
        slug = re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', name.lower()).encode('ascii', 'ignore').decode()).strip('-')
        output = ROOT / 'static/img/speakers' / f'{slug}-{digest}.webp'
        # Apenas orientação, tamanho e formato; sem recorte ou retoque.
        subprocess.run(['magick', str(source) + '[0]', '-auto-orient', '-resize', '640x640>', '-strip', '-quality', '86', str(output)], check=True, capture_output=True)
        width, height = map(int, subprocess.check_output(['magick', 'identify', '-format', '%w %h', str(output)], text=True).split())
        if min(width, height) < 32:
            output.unlink()
            return None
        return dict(name=name, photo='/img/speakers/' + output.name, importedAt=date.today().isoformat())
    except (subprocess.CalledProcessError, OSError, ValueError):
        return None


book = read_book(args.planilha)
(grid, merges), (sheet, _) = book[GRID], book[PEOPLE]
columns = {}
for field, title in HEADERS.items():
    matches = [ref[:-1] for ref, value in sheet.items() if re.fullmatch(r'[A-Z]+2', ref) and squeeze(value) == title]
    if len(matches) != 1:
        raise SystemExit(f'Esperava uma coluna {title!r} na aba {PEOPLE}.')
    columns[field] = matches[0]
manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}

people = {}
for row in range(3, max(int(re.sub(r'\D', '', ref)) for ref in sheet) + 1):
    data = {field: sheet.get(f'{col}{row}', '') for field, col in columns.items()}
    raw = squeeze(data['name'])
    if not raw:
        continue
    name = squeeze(re.sub(r'\(em dupla[^)]*\)', '', re.sub(r'\s+-\s+KEYNOTE.*$', '', raw, flags=re.I), flags=re.I))
    badge, link = squeeze(data['badge']), data['linkedin'].strip()
    if re.match(r'(www\.)?linkedin\.com/', link):
        link = 'https://' + ('' if link.startswith('www.') else 'www.') + link
    role = squeeze(data['role']) or (badge if key(badge) not in ('', 'sim', 'nao') and '?' not in badge else '')
    people['p' + str(row)] = dict(
        speaker=dict(name=name, role=role, bio=data['bio'].strip() or 'Biografia a confirmar.', color='var(--p-blue)',
                     links=[dict(label='LinkedIn', url=link)] if link.startswith('https://') else []),
        title=squeeze(data['title']), desc=data['desc'].strip(), photo_link=data['photo'])

timed = {}
for ref, value in grid.items():
    match = TIME.fullmatch(value.strip()) if ref.startswith('B') else None
    if match:
        hh, mm, eh, em = map(int, match.groups())
        timed[int(ref[1:])] = hh * 60 + mm, eh * 60 + em
header = next(r for r in range(1, max(timed)) if r not in timed and all(grid.get(f'{c}{r}', '').strip() for c in TRACKS))
tracks = {tid: squeeze(grid[f'{col}{header}']) for col, tid in TRACKS.items()}

def is_vanessa_keynote(title, names):
    return names == ['Vanessa Sousa'] and key(title).endswith(key(VANESSA_TITLE))


def identity(title, names, track):
    if is_vanessa_keynote(title, names):
        title = VANESSA_TITLE
    return ':'.join([key(title), *sorted(map(key, names))] if names else [key(title), track])


prior = json.loads(args.saida.read_text()) if args.saida.exists() else dict(sessions=[], speakers={})
prior_counts = {}
for session in prior['sessions']:
    session_key = identity(session['title'], [prior['speakers'][sid]['name'] for sid in session['sp']], session['track'])
    prior_counts.setdefault(session_key, []).append(session['id'])

def room_for(title, track, speakers):
    if track == 'workshops':
        return 'Workshops'
    if speakers or key(title) in ('abertura', 'encerramento'):
        return 'Auditório'
    if key(title).startswith('credenciamento'):
        return 'Credenciamento'
    if key(title) == 'almoco':
        return 'Food trucks'
    if key(title).startswith('coffeebreak'):
        return 'Lanche'
    return 'Workshops'


sessions = []
for row in sorted(timed):
    for col in TRACKS:
        cell = grid.get(f'{col}{row}', '').strip()
        if not key(cell):
            continue
        merged = next((ref.split(':')[1] for ref in merges if ref.split(':')[0] == f'{col}{row}'), f'{col}{row}')
        last_col, last_row = re.fullmatch(r'([A-Z]+)(\d+)', merged).groups()
        end = max(timed[r][1] for r in timed if row <= r <= int(last_row))
        general = col == 'C' and last_col == 'H'
        lines = [squeeze(line) for line in cell.split('\n') if line.strip()]
        text = key(cell)
        # A grade mistura título, nomes e notas; a aba de palestrantes os separa. Duplas repetem o título em duas linhas.
        sp = [sid for sid, p in people.items() if len(key(p['title'])) > 20 and key(p['title']) in text]
        title, desc = (people[sp[0]]['title'], next((people[s]['desc'] for s in sp if people[s]['desc']), '')) if sp else ('', '')
        if general and not sp:
            title, desc = re.sub(r'\s*-\s*\d+\s*min$', '', lines[0]), ' '.join(l.lstrip('- ') for l in lines[1:])
        elif re.search(r'patrocinador', cell, re.I):
            title, desc = squeeze(re.sub(r'\W*patrocinador\W*', ' ', cell, flags=re.I)), 'Sessão do patrocinador. Título a confirmar.'
        elif not sp:
            # Título ainda divergente ou ausente na aba: identifica pelo nome escrito na célula.
            def named(p):
                tokens = p['speaker']['name'].split()
                return key(tokens[0]) in text and key(tokens[-1]) in text
            sp = [sid for sid, p in people.items() if named(p)]
            firsts = [key(people[s]['speaker']['name'].split()[0]) for s in sp]
            rest = [l for l in lines if not any(f in key(l) for f in firsts)]
            title = rest[0] if rest else 'Título a confirmar'
            desc = next((people[s]['desc'] for s in sp if people[s]['desc']), '')
        track = 'geral' if general else TRACKS[col]
        names = [people[s]['speaker']['name'] for s in sp]
        keynote = is_vanessa_keynote(title, names)
        if keynote:
            title, desc = VANESSA_TITLE, VANESSA_DESCRIPTION
        session_key = identity(title, names, track)
        matching = prior_counts.get(session_key, [])
        sid = matching[0] if len(matching) == 1 else 'dfc26-' + hashlib.sha256(session_key.encode()).hexdigest()[:16]
        session = dict(id=sid, start=timed[row][0], end=end, title=title,
                       track=track, room=room_for(title, track, sp), sp=sp, desc=desc or PENDING)
        if keynote:
            session['keynote'] = True
        sessions.append(session)

def adjust_event_times(sessions):
    by_id = {s['id']: s for s in sessions}
    original = {'dfc26-c6': (540, 590), 'dfc26-c13': (720, 810), 'dfc26-c18': (930, 960), 'dfc26-c23': (1080, 1110)}
    if not all(sid in by_id and (by_id[sid]['start'], by_id[sid]['end']) == times for sid, times in original.items()):
        return
    def revised(minute):
        if minute >= 960:
            return minute + 30
        if minute >= 810:
            return minute + 45
        if minute >= 600:
            return minute + 75
        return minute + 80
    for session in sessions:
        if session['start'] >= 540:
            session['start'] = revised(session['start'])
            session['end'] = revised(session['end'])


adjust_event_times(sessions)

used = [sid for sid in people if any(sid in s['sp'] for s in sessions)]
speakers, new_photos, missing = {}, 0, []
for sid in used:
    person, speaker = people[sid], people[sid]['speaker']
    entry = None
    photo_links = [link for link in (person['photo_link'], OFFICIAL_PHOTOS.get(key(speaker['name']))) if link]
    for link in photo_links:
        pkey = photo_key(link)
        if pkey in manifest:
            entry = manifest[pkey]
            break
        if pkey and args.account and args.cache_dir:
            args.cache_dir.mkdir(parents=True, exist_ok=True, mode=0o700)
            if entry := download_photo(pkey, link, speaker['name']):
                manifest[pkey], new_photos = entry, new_photos + 1
                break
    if entry:
        speaker['photo'] = entry['photo']
        if entry.get('position'):
            speaker['photoPosition'] = entry['position']
    else:
        missing.append(speaker['name'] + (' (link disponível, foto não baixada)' if photo_links else ''))
    speakers[sid] = speaker
if new_photos:
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')

assert len({s['id'] for s in sessions}) == len(sessions)
assert all(sid in speakers for s in sessions for sid in s['sp'])
args.saida.write_text(json.dumps(dict(source=SOURCE, importedAt=date.today().isoformat(), tracks=tracks, sessions=sessions, speakers=speakers), ensure_ascii=False, indent=2) + '\n')

shown = {s['photo'] for s in speakers.values() if 'photo' in s}
print(f'{len(sessions)} sessões; {len(speakers)} palestrantes; {new_photos} fotos novas. Nenhum contato privado exportado.')
for label, items in (
    ('Sem palestrante', [f"{s['title']} ({s['id']})" for s in sessions if s['track'] != 'geral' and not s['sp']]),
    ('Sem título', [', '.join(speakers[x]['name'] for x in s['sp']) for s in sessions if s['title'] == 'Título a confirmar']),
    ('Sem descrição', [s['title'] for s in sessions if s['sp'] and s['desc'] == PENDING and s['title'] != 'Título a confirmar']),
    ('Sem bio', [s['name'] for s in speakers.values() if s['bio'] == 'Biografia a confirmar.']),
    ('Sem cargo', [s['name'] for s in speakers.values() if not s['role']]),
    ('Sem foto', missing),
    ('Fotos de quem saiu da grade (apagar de static/img/speakers e do manifesto)', [e['name'] for e in manifest.values() if e['photo'] not in shown]),
):
    if items:
        print(f'{label}: ' + '; '.join(items))
