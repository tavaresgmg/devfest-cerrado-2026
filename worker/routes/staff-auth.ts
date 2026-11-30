import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import type { AppEnv } from '../env';
import { hmac, verifiesHmac } from '../lib/crypto';
import { staffDestination, staffLoginPage } from '../lib/staff-login';
import { STAFF_COOKIE, STAFF_SESSION_SECONDS } from '../lib/staff-session';

const app = new Hono<AppEnv>();

app.post('/staff/login', async (c) => {
	const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
	const form = c.req.header('content-type')?.startsWith('application/x-www-form-urlencoded');
	if (c.env.STAFF_LOGIN_LIMIT && !(await c.env.STAFF_LOGIN_LIMIT.limit({ key: ip })).success) {
		return form ? staffLoginPage('/equipe', 429) : c.json({ error: 'rate_limited' }, 429);
	}
	const data = form ? await c.req.parseBody().catch(() => null) : await c.req.json().catch(() => null);
	const next = staffDestination(data?.next);
	const password = data?.password;
	if (typeof password !== 'string' || password.length > 128
		|| !(await verifiesHmac(c.env.HMAC_KEY, 'staff-password:v1:' + password, c.env.STAFF_PASSWORD_HASH))) {
		return form ? staffLoginPage(next, 401) : c.json({ error: 'staff' }, 401);
	}
	const token = `${Date.now() + STAFF_SESSION_SECONDS * 1000}.${crypto.randomUUID()}`;
	const signature = await hmac(c.env.HMAC_KEY, `staff-session:${c.env.STAFF_PASSWORD_HASH}:${token}`);
	setCookie(c, STAFF_COOKIE, token + '.' + signature, {
		httpOnly: true, secure: new URL(c.req.url).protocol === 'https:', sameSite: 'Strict', path: '/', maxAge: STAFF_SESSION_SECONDS
	});
	return form ? c.redirect(next, 303) : c.body(null, 204);
});

app.post('/staff/logout', (c) => {
	deleteCookie(c, STAFF_COOKIE, { path: '/', secure: new URL(c.req.url).protocol === 'https:', sameSite: 'Strict', httpOnly: true });
	return c.redirect('/equipe/entrar', 303);
});

export default app;
