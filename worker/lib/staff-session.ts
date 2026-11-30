import type { Env } from '../env';
import { verifiesHmac } from './crypto';

export const STAFF_COOKIE = 'dfc_staff';
export const STAFF_SESSION_SECONDS = 8 * 60 * 60;

export async function staffSession(env: Env, token?: string) {
	if (!env.STAFF_PASSWORD_HASH || !token || token.length > 100) return false;
	const [expires, nonce, signature, extra] = token.split('.');
	if (extra !== undefined || !/^\d{13}$/.test(expires) || !/^[a-f0-9-]{36}$/.test(nonce ?? '') || Number(expires) < Date.now()) return false;
	return verifiesHmac(env.HMAC_KEY, `staff-session:${env.STAFF_PASSWORD_HASH}:${expires}.${nonce}`, signature);
}
