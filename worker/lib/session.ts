import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Ctx, Env } from '../env';
import { hmac } from './crypto';

export const SESSION_DAYS = 30;
async function makeToken(env: Env, uid: number) {
	const exp = Date.now() + SESSION_DAYS * 864e5;
	const body = `${uid}.${exp}`;
	return `${body}.${await hmac(env.HMAC_KEY, 'session:' + body)}`;
}
export async function readToken(env: Env, token: string | undefined) {
	if (!token) return null;
	const [uid, exp, sig] = token.split('.');
	if (!uid || !exp || !sig || +exp < Date.now()) return null;
	return sig === (await hmac(env.HMAC_KEY, `session:${uid}.${exp}`)) ? +uid : null;
}

export const SESSION_COOKIE = '__Host-dfc26-session';

export function sessionCookies(req: Request) {
	const header = req.headers.get('cookie') ?? '';
	const current = /(?:^|;\s*)__Host-dfc26-session=([^;]+)/.exec(header)?.[1];
	const legacy = /(?:^|;\s*)s=([^;]+)/.exec(header)?.[1];
	return { token: current ?? legacy, legacy: !current && !!legacy };
}

export async function writeSession(c: Ctx, uid: number) {
	const secure = new URL(c.req.url).protocol === 'https:';
	if (secure && getCookie(c, 's')) deleteCookie(c, 's', { path: '/', secure: true });
	setCookie(c, secure ? SESSION_COOKIE : 's', await makeToken(c.env, uid), {
		httpOnly: true,
		secure,
		sameSite: 'Lax',
		path: '/',
		maxAge: SESSION_DAYS * 86400
	});
}

export async function startSession(c: Ctx, uid: number) {
	await writeSession(c, uid);
	return c.json({ ok: true });
}
