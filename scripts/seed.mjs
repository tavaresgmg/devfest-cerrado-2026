// Gera worker/seed.sql com inscritos de teste (CPF/e-mail/nascimento só como HMAC).
// Em produção a entrada é o CSV da plataforma de ingresso: node scripts/seed.mjs inscritos.csv
// CSV esperado: cpf,email,nascimento(AAAA-MM-DD),ingresso,nome
import { createHmac } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const vars = readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8');
const KEY = /HMAC_KEY="?([^"\n]+)/.exec(vars)?.[1];
if (!KEY) throw new Error('HMAC_KEY ausente em .dev.vars');

const h = (s) => createHmac('sha256', KEY).update(s).digest('base64url');
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

let people;
const csv = process.argv[2];
if (csv) {
	people = readFileSync(csv, 'utf8').trim().split(/\r?\n/).slice(1).map((line) => {
		const [cpf, email, birth, ticket, name] = line.split(',').map((x) => x.trim());
		return { cpf: cpf.replace(/\D/g, ''), email: email.toLowerCase(), birth, ticket, nick: name.split(' ')[0].toLowerCase() };
	});
} else {
	// Contas de teste para a organização: CPFs válidos gerados, e-mail teste1@devfest.dev … teste10@devfest.dev
	const cpfFrom = (base) => {
		const d = String(base).padStart(9, '0').split('').map(Number);
		for (const n of [9, 10]) { const s = d.reduce((a, x, i) => a + x * (n + 1 - i), 0); d.push(((s * 10) % 11) % 10); }
		return d.join('');
	};
	people = [
		{ cpf: '52998224725', email: 'ana@exemplo.com', birth: '1998-03-15', ticket: 'DFC26-8F3K2', nick: 'ana.dev' },
		...Array.from({ length: 10 }, (_, i) => ({ cpf: cpfFrom(123456780 + i), email: `teste${i + 1}@devfest.dev`, birth: '2000-01-01', ticket: `DFC26-T${i + 1}`, nick: `teste${i + 1}` }))
	];
	console.log('Logins de teste:\n' + people.map((p) => `${p.cpf}  ${p.email}`).join('\n'));
}

const rows = people.map(
	(p) => `(${q(h('cpf:' + p.cpf))}, ${q(h('email:' + p.email))}, ${q(h('birth:' + p.birth))}, ${q(p.ticket)}, ${q(p.nick)}, 0, 0)`
);

// Rivais de exemplo para o ranking não aparecer vazio no teste
if (!csv) {
	[['lu.codes', 480], ['pedrin', 410], ['mari_k', 355], ['dev.goiano', 290], ['tatu_dev', 240], ['ceci', 150], ['joao.pq', 95]].forEach(([nick, pts], i) =>
		rows.push(`(${q(h('cpf:rival' + i))}, ${q(h('email:rival' + i))}, ${q(h('birth:rival' + i))}, ${q('DFC26-R' + i)}, ${q(nick)}, 1, ${pts})`)
	);
}

const notices = [
	[-1, 'Amanhã o credenciamento abre às 8h. Deixe o ingresso do Doity aberto na fila.'],
	[485, 'Credenciamento aberto no Hall. Café até as 9h.'],
	[625, 'Flutter do protótipo à loja vai começar 5 minutos depois, em Mentorias.'],
	[735, 'Food trucks abertos no estacionamento até 13h50.'],
	[945, 'Os estandes estão abertos. Cada um tem um QR que vale 15 pontos.'],
	[1045, 'Encerramento em 5 minutos no Auditório. O QR final vale o sorteio.']
];

// CSV entra com INSERT OR IGNORE: reimportar a lista atualizada só acrescenta quem é novo.
// Para o banco remoto rode só o seed.sql (wrangler d1 execute DB --remote --file worker/seed.sql); nunca o schema.sql, que apaga tudo.
const sql = [
	`INSERT OR IGNORE INTO registrants (cpf_h, email_h, birth_h, ticket, nick, nick_set, points) VALUES\n${rows.join(',\n')};`,
	csv ? '' : `INSERT INTO notices (at, text) VALUES\n${notices.map(([at, t]) => `(${at}, ${q(t)})`).join(',\n')};`
].join('\n');

writeFileSync(new URL('../worker/seed.sql', import.meta.url), sql + '\n');
console.log(`seed.sql: ${people.length} inscrito(s)`);
