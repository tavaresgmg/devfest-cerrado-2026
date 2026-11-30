import { getCookie } from 'hono/cookie';
import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from './env';
import { SESSION_DAYS, readToken, sessionCookies, writeSession } from './lib/session';
import { STAFF_COOKIE, staffSession } from './lib/staff-session';

export const originGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
	c.header('Cache-Control', 'no-store');
	c.header('X-Content-Type-Options', 'nosniff');
	if (!['GET', 'HEAD'].includes(c.req.method)) {
		const origin = c.req.header('origin');
		if (c.req.header('sec-fetch-site') === 'cross-site' || (origin && new URL(origin).host !== new URL(c.req.url).host))
			return c.json({ error: 'origin' }, 403);
	}
	await next();
};

export const requireSession: MiddlewareHandler<AppEnv> = async (c, next) => {
	const { token, legacy } = sessionCookies(c.req.raw);
	const uid = await readToken(c.env, token);
	if (!uid) return c.json({ error: 'auth' }, 401);
	if (c.req.path === '/api/me/sync' && ((legacy && new URL(c.req.url).protocol === 'https:') || Number(token!.split('.')[1]) - Date.now() < (SESSION_DAYS - 1) * 864e5)) await writeSession(c, uid);
	c.set('uid', uid);
	await next();
};

export const requireStaff: MiddlewareHandler<AppEnv> = async (c, next) => {
	if (!(await staffSession(c.env, getCookie(c, STAFF_COOKIE)))) return c.json({ error: 'staff' }, 401);
	await next();
};
