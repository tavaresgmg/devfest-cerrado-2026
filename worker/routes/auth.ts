import { Hono } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { SPEAKERS } from '../../src/lib/content';
import type { AppEnv } from '../env';
import { hmac } from '../lib/crypto';
import { SESSION_COOKIE, startSession } from '../lib/session';
import { VISITOR_TICKET } from '../lib/ticket';
import { cpfValid, phoneDigits } from '../lib/validation';

const app = new Hono<AppEnv>();

app.post('/login', async (c) => {
	const limited = () => c.json({ error: 'rate_limited' }, 429, { 'Retry-After': '60' });
	const ip = c.req.header('CF-Connecting-IP');
	if (ip && c.env.LOGIN_ORIGIN_LIMIT && !(await c.env.LOGIN_ORIGIN_LIMIT.limit({ key: ip })).success) return limited();
	const body = await c.req.json().catch(() => null);
	const cpf = String(body?.cpf ?? '').replace(/\D/g, '');
	const method = body?.method === 'phone' ? 'phone' : 'email';
	const value = method === 'phone' ? phoneDigits(body?.value) : String(body?.value ?? '').trim().toLowerCase();
	if (!cpfValid(cpf)) return c.json({ error: 'cpf' }, 400);
	if (method === 'email' ? !/^\S+@\S+\.\S+$/.test(value) : !/^\d{10,11}$/.test(value)) return c.json({ error: 'value' }, 400);

	const [cpfH, valH] = await Promise.all([hmac(c.env.HMAC_KEY, 'cpf:' + cpf), hmac(c.env.HMAC_KEY, `${method}:${value}`)]);
	const row = await c.env.DB.prepare(`SELECT id,ticket FROM registrants WHERE cpf_h = ? AND ${method === 'email' ? 'email_h' : 'phone_h'} = ?`)
		.bind(cpfH, valH)
		.first<{ id: number; ticket: string }>();
	if (row?.ticket !== VISITOR_TICKET && c.env.LOGIN_ACCOUNT_LIMIT && !(await c.env.LOGIN_ACCOUNT_LIMIT.limit({ key: cpfH })).success) return limited();
	if (!row) return c.json({ error: 'not_found' }, 404);

	return startSession(c, row.id);
});

app.post('/login/palestrantes', async (c) => {
	const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
	if (c.env.SPEAKER_LOGIN_LIMIT && !(await c.env.SPEAKER_LOGIN_LIMIT.limit({ key: ip })).success)
		return c.json({ error: 'rate_limited' }, 429, { 'Retry-After': '60' });
	const body = await c.req.json().catch(() => null);
	const raw = body?.phone;
	if (typeof raw !== 'string' || raw.length > 64 || !/^[+0-9().\s-]+$/.test(raw)) return c.json({ error: 'value' }, 400);
	const phone = phoneDigits(raw);
	if (!/^[1-9]\d{9,10}$/.test(phone)) return c.json({ error: 'value' }, 400);
	const phoneH = await hmac(c.env.HMAC_KEY, 'speaker-phone:' + phone);
	const entry = await c.env.DB.prepare('SELECT speaker_id FROM speaker_login WHERE phone_h = ?')
		.bind(phoneH).first<{ speaker_id: string }>();
	const speaker = entry && SPEAKERS[entry.speaker_id];
	if (!entry || !speaker) return c.json({ error: 'not_found' }, 404);
	const account = 'speaker:' + entry.speaker_id;
	const [, result] = await c.env.DB.batch<{ id: number }>([
		c.env.DB.prepare("INSERT INTO registrants(cpf_h,email_h,birth_h,ticket,nick) VALUES (?,'','',?,?) ON CONFLICT(cpf_h) DO NOTHING")
			.bind(account, 'DFC26-PAL-' + entry.speaker_id, speaker.name.split(' ')[0]),
		c.env.DB.prepare('SELECT id FROM registrants WHERE cpf_h = ?').bind(account)
	]);
	return startSession(c, result.results[0].id);
});

app.post('/logout', (c) => {
	if (new URL(c.req.url).protocol === 'https:') deleteCookie(c, SESSION_COOKIE, { path: '/', secure: true });
	deleteCookie(c, 's', { path: '/' });
	return c.json({ ok: true });
});

export default app;
