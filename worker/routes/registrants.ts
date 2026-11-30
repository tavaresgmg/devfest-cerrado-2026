import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { hmac } from '../lib/crypto';
import { cleanNick, cpfValid, phoneDigits } from '../lib/validation';

const app = new Hono<AppEnv>();

app.post('/staff/registrants/lookup', async (c) => {
	const body = await c.req.json().catch(() => null);
	const query = typeof body?.query === 'string' ? body.query.trim() : '';
	if (!query || query.length > 50) return c.json({ error: 'query' }, 400);
	const digits = query.replace(/\D/g, '');
	const byCpf = /^[\d.\s-]+$/.test(query) && cpfValid(digits);
	const key = byCpf ? await hmac(c.env.HMAC_KEY, 'cpf:' + digits) : query;
	const condition = byCpf ? 'cpf_h = ?' : 'ticket = ? COLLATE NOCASE';
	const { results } = await c.env.DB.prepare(`SELECT ticket,
	 CASE WHEN nick_set = 1 THEN nick ELSE NULL END AS nickname,
	 phone_h IS NOT NULL AS byPhone FROM registrants WHERE ${condition} ORDER BY id`).bind(key).all();
	return c.json(results);
});

app.post('/staff/registrant', async (c) => {
	const body = await c.req.json().catch(() => null);
	const cpf = String(body?.cpf ?? '').replace(/\D/g, '');
	const email = String(body?.email ?? '').trim().toLowerCase();
	const phone = phoneDigits(body?.phone);
	const name = cleanNick(body?.name);
	if (!cpfValid(cpf)) return c.json({ error: 'cpf' }, 400);
	if (!/^\S+@\S+\.\S+$/.test(email)) return c.json({ error: 'email' }, 400);
	if (phone && !/^\d{10,11}$/.test(phone)) return c.json({ error: 'phone' }, 400);
	const ticket = String(body?.ticket ?? '').trim().slice(0, 40) || 'DFC26-L' + crypto.randomUUID().slice(0, 6).toUpperCase();
	// birth_h é coluna antiga e obrigatória: recebe um hash que nenhum login alcança
	const [cpfH, emailH, birthH, phoneH] = await Promise.all([hmac(c.env.HMAC_KEY, 'cpf:' + cpf), hmac(c.env.HMAC_KEY, 'email:' + email),
		hmac(c.env.HMAC_KEY, 'birth:' + crypto.randomUUID()), phone ? hmac(c.env.HMAC_KEY, 'phone:' + phone) : null]);
	const ins = await c.env.DB.prepare('INSERT OR IGNORE INTO registrants (cpf_h, email_h, birth_h, phone_h, ticket, nick) VALUES (?, ?, ?, ?, ?, ?)')
		.bind(cpfH, emailH, birthH, phoneH, ticket, (name.split(' ')[0] || 'participante').toLowerCase()).run();
	if (!ins.meta.changes) return c.json({ error: 'exists' }, 409);
	return c.json({ ok: true, ticket });
});

export default app;
