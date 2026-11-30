"""Valida o relatório Doity; gera importação aditiva protegida fora do repositório."""
import argparse
import base64
import collections
import hashlib
import hmac
import json
import os
import re
import secrets
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('report', type=Path)
parser.add_argument('--key-file', type=Path, help='Arquivo em ~/.secrets com HMAC_KEY=...; deve ser a chave do ambiente de destino.')
parser.add_argument('--output', type=Path, help='SQL protegido em ~/Documents, fora do repositório; sem essa opção apenas valida.')
args = parser.parse_args()
ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}

def cpf_valid(cpf):
    if len(cpf) != 11 or len(set(cpf)) == 1:
        return False
    for n in (9, 10):
        digit = sum(int(cpf[i]) * (n + 1 - i) for i in range(n)) * 10 % 11 % 10
        if digit != int(cpf[n]):
            return False
    return True

with zipfile.ZipFile(args.report) as archive:
    strings = [''.join(s.itertext()) for s in ET.fromstring(archive.read('xl/sharedStrings.xml'))]
    rows = []
    for row in ET.fromstring(archive.read('xl/worksheets/sheet1.xml')).findall('.//m:row', ns):
        data = {}
        for cell in row.findall('m:c', ns):
            value = cell.find('m:v', ns)
            if value is None:
                continue
            text = strings[int(value.text)] if cell.get('t') == 's' else value.text
            data[re.sub(r'\d', '', cell.get('r'))] = text.strip()
        rows.append((int(row.get('r')), data))

if not rows or any(rows[0][1].get(k) != v for k, v in {'A': 'Nº Inscrição', 'C': 'Nome', 'D': 'E-mail', 'M': 'Situação da inscrição', 'N': 'Situação da compra', 'X': 'CPF'}.items()):
    raise SystemExit('Formato diferente do esperado. Nenhum arquivo foi gerado.')

phone_col = next((col for col, title in rows[0][1].items() if title.casefold() in {'telefone', 'celular', 'whatsapp', 'telefone do participante'}), None)

def phone_digits(value):
    digits = re.sub(r'\D', '', value or '').lstrip('0')
    if len(digits) > 11 and digits.startswith('55'):
        digits = digits[2:]
    return digits if re.fullmatch(r'\d{10,11}', digits) else ''

eligible, rejected, skipped = [], [], 0
for number, row in rows[1:]:
    if row.get('M') != 'Confirmada' or row.get('N') not in ('Concluído', 'Gratuito', 'Autorizado'):
        skipped += 1
        continue
    cpf = re.sub(r'\D', '', row.get('X', ''))
    email = row.get('D', '').lower()
    if not cpf_valid(cpf) or not re.fullmatch(r'\S+@\S+\.\S+', email) or not row.get('A') or not row.get('C'):
        rejected.append({'row': number, 'reason': 'CPF, e-mail, inscrição ou nome inválido/ausente'})
        continue
    eligible.append(dict(row=number, cpf=cpf, email=email, phone=phone_digits(row.get(phone_col)) if phone_col else '', ticket=row['A'], nick=row['C'].split()[0].lower()[:20]))

counts = collections.Counter(p['cpf'] for p in eligible)
ticket_counts = collections.Counter(p['ticket'] for p in eligible)
safe = []
for person in eligible:
    if counts[person['cpf']] > 1 or ticket_counts[person['ticket']] > 1:
        rejected.append({'row': person['row'], 'reason': 'CPF ou inscrição duplicado; revisar antes de importar'})
    else:
        safe.append(person)
print(json.dumps(dict(aptos=len(safe), com_telefone=sum(1 for p in safe if p['phone']), ignorados=skipped, revisar=rejected), ensure_ascii=False))

if args.output:
    secret_root = (Path.home() / '.secrets').resolve()
    if not args.key_file or not args.key_file.resolve().is_relative_to(secret_root):
        raise SystemExit('A chave deve ficar em ~/.secrets.')
    output = args.output.resolve()
    if not output.is_relative_to(Path.home() / 'Documents') or output.is_relative_to(Path(__file__).resolve().parents[3]):
        raise SystemExit('O SQL deve ficar em ~/Documents, fora do repositório da comunidade.')
    raw = args.key_file.read_text()
    match = re.search(r'^HMAC_KEY=[\"\']?([^\"\'\n]+)', raw, re.M)
    if not match:
        raise SystemExit('HMAC_KEY ausente no arquivo informado.')
    key = match[1].encode()
    def digest(value):
        return base64.urlsafe_b64encode(hmac.new(key, value.encode(), hashlib.sha256).digest()).decode().rstrip('=')
    def quoted(value):
        return "'" + value.replace("'", "''") + "'"
    sql = []
    for person in safe:
        fields = [digest('cpf:' + person['cpf']), digest('email:' + person['email']), digest('birth:' + secrets.token_urlsafe(32)), person['ticket'], person['nick']]
        phone = quoted(digest('phone:' + person['phone'])) if person['phone'] else 'NULL'
        sql.append('INSERT INTO registrants(cpf_h,email_h,birth_h,ticket,nick,phone_h) VALUES (' + ','.join(map(quoted, fields)) + ',' + phone + ') ON CONFLICT(cpf_h) DO NOTHING;')
    args.output.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd = os.open(args.output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w') as stream:
        stream.write('\n'.join(sql) + '\n')
    print('SQL aditivo gerado com permissão 600. Nenhum dado foi enviado ao banco.')
