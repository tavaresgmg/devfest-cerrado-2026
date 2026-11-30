import { CREATOR_BONUS_ID, SESSIONS } from '../../src/lib/content';
import type { Env } from '../env';
import { CODES } from '../keys';
import { hmac } from './crypto';

export const mentorshipCode = async (env: Env, id: string) => 'mt-' + (await hmac(env.HMAC_KEY, 'mentorship-qr:' + id)).slice(0, 18).toLowerCase();

let eventCodeCache: { key: string; codes: typeof CODES; printedAliases: Map<string, string> } | null = null;
export async function eventCodes(env: Env) {
	if (eventCodeCache?.key === env.HMAC_KEY) return eventCodeCache;
	const venueCodes = env.DEMO === '1' ? CODES : Object.fromEntries(await Promise.all(
		Object.entries(CODES).map(async ([code, info]) => [
			info.kind === 'mascote' && info.mascot === CREATOR_BONUS_ID ? code : 'v-' + (await hmac(env.HMAC_KEY, 'venue-qr:' + code)).slice(0, 18).toLowerCase(),
			info
		] as const)
	));
	const sessionCodes = await Promise.all(SESSIONS.filter((s) => s.track !== 'geral' || s.sp.length).map(async (s) => [
		's-' + (await hmac(env.HMAC_KEY, 'session-qr:' + s.id)).slice(0, 18).toLowerCase(), { kind: 'sessao' as const, session: s.id }
	] as const));
	const codes = { ...venueCodes, ...Object.fromEntries(sessionCodes) };
	const keynote = sessionCodes.find(([, info]) => info.session === 'dfc26-f17');
	const mentorArea = Object.entries(venueCodes).find(([, info]) => info.kind === 'espaco' && info.space === 'mentorias');
	const printedAliases = new Map<string, string>();
	if (keynote) printedAliases.set('s-' + (await hmac(env.HMAC_KEY, 'session-qr:dfc26-c21')).slice(0, 18).toLowerCase(), keynote[0]);
	if (mentorArea) {
		for (const id of ['dfc26-mentoria-michael-1', 'dfc26-mentoria-michael-2']) {
			printedAliases.set(await mentorshipCode(env, id), mentorArea[0]);
		}
	}
	eventCodeCache = { key: env.HMAC_KEY, codes, printedAliases };
	return eventCodeCache;
}

export const networkCode = async (env: Env, uid: number) =>
	'n-' + uid + '-' + (await hmac(env.HMAC_KEY,'network:2026:' + uid)).slice(0,24).toLowerCase();
