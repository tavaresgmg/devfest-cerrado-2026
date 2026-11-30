// Web Push. Os avisos entram numa fila no D1 e saem em lotes, porque cada execução do Worker tem limite de chamadas externas
// (50 no plano gratuito). O cron de 1 minuto gera os lembretes e esvazia a fila; quem enfileira também dispara um lote na hora.
import { LINKS, MENTORSHIP, SESSIONS } from '../src/lib/content';
import { QUICK_POINTS } from '../src/lib/quick-challenges';
import { fmtH } from '../src/lib/time';

export type PushEnv = { DB: D1Database; VAPID_PUBLIC?: string; VAPID_PRIVATE?: string; PUSH_BATCH?: string };
export type Note = { title: string; body: string; url: string; tag: string };
// Minutos de antecedência do lembrete de sessão da agenda
export const SESSION_LEAD = 10;

// Só serviços de push dos navegadores: o endpoint vem do cliente e o Worker faz uma chamada para ele
const HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const B64 = /^[A-Za-z0-9_-]{20,120}=*$/;

export function parseSub(x: unknown) {
	const s = x as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
	const endpoint = s?.endpoint, p256dh = s?.keys?.p256dh, auth = s?.keys?.auth;
	if (typeof endpoint !== 'string' || endpoint.length > 1000 || typeof p256dh !== 'string' || typeof auth !== 'string' || !B64.test(p256dh) || !B64.test(auth)) return null;
	try {
		const url = new URL(endpoint);
		if (url.protocol !== 'https:' || !HOSTS.test(url.hostname)) return null;
	} catch { return null; }
	return { endpoint, p256dh, auth };
}

// ---------- Cripto do Web Push (WebCrypto, sem biblioteca) ----------
const enc = new TextEncoder();
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')), (c) => c.charCodeAt(0));
const join = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const hkdf = async (salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number) =>
	new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), bytes * 8));

// RFC 8291 (aes128gcm): um registro só, com a chave efêmera no cabeçalho
async function encrypt(payload: string, p256dh: string, auth: string) {
	const ua = unb64u(p256dh), salt = crypto.getRandomValues(new Uint8Array(16));
	const local = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
	const as = new Uint8Array((await crypto.subtle.exportKey('raw', local.publicKey)) as ArrayBuffer);
	const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []) } as unknown as SubtleCryptoDeriveKeyAlgorithm, local.privateKey, 256));
	const ikm = await hkdf(unb64u(auth), shared, join(enc.encode('WebPush: info\0'), ua, as), 32);
	const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
	const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), join(enc.encode(payload), new Uint8Array([2])));
	return join(salt, new Uint8Array([0, 0, 16, 0, as.length]), as, new Uint8Array(sealed));
}

// RFC 8292 (VAPID): um JWT por serviço de push, reaproveitado enquanto vale
const jwts = new Map<string, { exp: number; value: string }>();
async function vapidAuth(env: PushEnv, aud: string) {
	const now = Math.floor(Date.now() / 1000), hit = jwts.get(aud);
	if (hit && hit.exp - now > 600) return hit.value;
	const exp = now + 12 * 3600;
	const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64u(enc.encode(JSON.stringify({ aud, exp, sub: LINKS.community })));
	const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE!), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
	const value = `vapid t=${head}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head)))}, k=${env.VAPID_PUBLIC}`;
	jwts.set(aud, { exp, value });
	return value;
}

// uid null = todos os aparelhos inscritos. Devolve quantos avisos entraram na fila.
export async function enqueue(db: D1Database, uid: number | null, note: Note, ttlMin: number) {
	const sql = 'INSERT INTO push_outbox(endpoint, payload, expires) SELECT endpoint, ?, ? FROM push_subscriptions';
	const args = [JSON.stringify(note), Date.now() + ttlMin * 60000];
	return (await (uid === null ? db.prepare(sql).bind(...args) : db.prepare(sql + ' WHERE uid = ?').bind(...args, uid)).run()).meta.changes;
}

// Lembretes do minuto `now` do evento: sessão da agenda, pré-confirmação da mentoria e vaga que abriu na fila de espera.
export async function tick(env: PushEnv, now: number) {
	if (!env.VAPID_PRIVATE || now < 0 || now >= 1440) return 0;
	const db = env.DB, at = Date.now();
	const HAS = 'EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.uid = ';
	const soon = SESSIONS.filter((s) => s.start > now && s.start - now <= SESSION_LEAD);
	const [, rem, promo, checkin, ...ses] = await db.batch<{ uid: number; id: string; title: string; room: string; start: number; end: number; sessionId: string | null }>([
		db.prepare(`INSERT OR IGNORE INTO push_sent(uid, key, at) SELECT q.uid, 'wait:' || q.mid, ? FROM mentorship_queue_positions q JOIN mentorships m ON m.id = q.mid
		 WHERE m.active = 1 AND q.position > m.capacity AND m.end > ?`).bind(at, now),
		db.prepare(`SELECT q.uid, m.id, m.title, m.room, m.start, m.end, m.session_id AS sessionId FROM mentorship_queue_positions q JOIN mentorships m ON m.id = q.mid
		 WHERE m.active = 1 AND q.position <= m.capacity AND q.going_at IS NULL AND q.checked_in_at IS NULL AND m.start - ? <= ? AND m.start > ?
		 AND ${HAS}q.uid) AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.uid = q.uid AND p.key = 'rem:' || m.id)`).bind(MENTORSHIP.confirmFrom, now, now),
		db.prepare(`SELECT q.uid, m.id, m.title, m.room, m.start, m.end, m.session_id AS sessionId FROM mentorship_queue_positions q JOIN mentorships m ON m.id = q.mid
		 WHERE m.active = 1 AND q.position <= m.capacity AND q.checked_in_at IS NULL AND m.end > ? AND ${HAS}q.uid)
		 AND EXISTS (SELECT 1 FROM push_sent p WHERE p.uid = q.uid AND p.key = 'wait:' || m.id)
		 AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.uid = q.uid AND p.key = 'promo:' || m.id)`).bind(now),
		db.prepare(`SELECT q.uid, m.id, m.title, m.room, m.start, m.end, m.session_id AS sessionId FROM mentorship_queue_positions q JOIN mentorships m ON m.id=q.mid
		 WHERE m.active=1 AND m.swept=0 AND q.position<=m.capacity AND q.checked_in_at IS NULL AND m.start<=? AND m.start+?>? AND m.end>?
		 AND ${HAS}q.uid) AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.uid=q.uid AND p.key='checkin:' || m.id)`).bind(now, MENTORSHIP.noShowAfter, now, now),
		...soon.map((s) => db.prepare(`SELECT r.id AS uid FROM registrants r WHERE ${HAS}r.id) AND EXISTS (SELECT 1 FROM json_each(r.agenda) WHERE value = ?)
		 AND NOT EXISTS (SELECT 1 FROM push_sent p WHERE p.uid = r.id AND p.key = ?)`).bind(s.id, 'ses:' + s.id))
	]);
	const due: { uid: number; key: string; note: Note; ttl: number }[] = [];
	const reminderAt = 17 * 60 + 30;
	if (now >= reminderAt && now < reminderAt + 5) {
		const key = 'desafios-fim-de-tarde';
		const { results } = await db.prepare(`SELECT s.uid FROM scans s WHERE s.kind='challenge'
		 AND EXISTS(SELECT 1 FROM push_subscriptions p WHERE p.uid=s.uid)
		 AND NOT EXISTS(SELECT 1 FROM push_sent p WHERE p.uid=s.uid AND p.key=?)
		 GROUP BY s.uid HAVING COUNT(DISTINCT s.ref) < ?`).bind(key,Object.keys(QUICK_POINTS).length).all<{uid:number}>();
		for (const {uid} of results) due.push({uid,key,ttl:30,note:{
			title:'Ainda tem desafio para jogar',
			body:'Volte aos desafios do DevFest e escolha um jogo que falta para somar pontos no ranking.',
			url:'/desafios',tag:key
		}});
	}
	for (const m of rem.results) due.push({ uid: m.uid, key: 'rem:' + m.id, ttl: m.start - now,
		note: { title: `${m.sessionId ? 'Seu workshop' : 'Sua mentoria'} começa em ${m.start - now} min`, body: `${m.title} · ${m.room}. Você vai? Confirme no app.`, url: '/', tag: 'rem-' + m.id } });
	for (const m of promo.results) due.push({ uid: m.uid, key: 'promo:' + m.id, ttl: Math.max(5, m.end - now),
		note: { title: m.sessionId ? 'Abriu uma vaga no workshop' : 'Abriu uma vaga na mentoria', body: `Sua vaga em ${m.title} está confirmada: ${fmtH(m.start)}, ${m.room}.`, url: m.sessionId ? '/mentorias?workshops' : '/mentorias', tag: 'promo-' + m.id } });
	for (const m of checkin.results) {
		const deadline = Math.min(m.start + MENTORSHIP.noShowAfter, m.end);
		due.push({ uid: m.uid, key: 'checkin:' + m.id, ttl: deadline - now,
			note: { title: 'Já chegou à sala?', body: `${m.title} · ${m.room}. Confirme sua presença pelo app até ${fmtH(deadline)}.`, url: m.sessionId ? '/mentorias?workshops' : '/mentorias', tag: 'checkin-' + m.id } });
	}
	soon.forEach((s, i) => { for (const r of ses[i].results) due.push({ uid: r.uid, key: 'ses:' + s.id, ttl: s.start - now,
		note: { title: `Em ${s.start - now} min: ${s.title}`, body: `${fmtH(s.start)} · ${s.room}`, url: '/programacao?minha', tag: 'ses-' + s.id } }); });
	for (let i = 0; i < due.length; i += 40) await db.batch(due.slice(i, i + 40).flatMap((d) => [
		db.prepare('INSERT OR IGNORE INTO push_sent(uid, key, at) VALUES (?, ?, ?)').bind(d.uid, d.key, at),
		db.prepare('INSERT INTO push_outbox(endpoint, payload, expires) SELECT endpoint, ?, ? FROM push_subscriptions WHERE uid = ? AND changes() = 1').bind(JSON.stringify(d.note), at + d.ttl * 60000, d.uid)
	]));
	return due.length;
}

// Envia um lote da fila, primeiro o que vence antes. Cada aviso é retirado da fila antes do envio, para duas execuções simultâneas não mandarem o mesmo.
export async function drain(env: PushEnv) {
	const out = { sent: 0, gone: 0, retry: 0, failed: 0 };
	if (!env.VAPID_PRIVATE) return out;
	const db = env.DB, limit = Math.max(1, Math.min(+(env.PUSH_BATCH ?? 40) || 40, 900));
	const [, claimed] = await db.batch<{ endpoint: string; payload: string; expires: number }>([
		db.prepare('DELETE FROM push_outbox WHERE expires < ? OR endpoint NOT IN (SELECT endpoint FROM push_subscriptions)').bind(Date.now()),
		db.prepare('DELETE FROM push_outbox WHERE id IN (SELECT id FROM push_outbox ORDER BY expires, id LIMIT ?) RETURNING endpoint, payload, expires').bind(limit)
	]);
	const jobs = claimed.results;
	if (!jobs.length) return out;
	const { results: subs } = await db.prepare('SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE endpoint IN (SELECT value FROM json_each(?))')
		.bind(JSON.stringify([...new Set(jobs.map((j) => j.endpoint))])).all<{ endpoint: string; p256dh: string; auth: string }>();
	const keys = new Map(subs.map((s) => [s.endpoint, s]));
	const gone: string[] = [], again: typeof jobs = [];
	await Promise.all(jobs.map(async (j) => {
		const s = keys.get(j.endpoint);
		if (!s) return;
		try {
			const endpoint = s.endpoint, ttl = Math.max(60, Math.min(86400, Math.round((j.expires - Date.now()) / 1000)));
			const headers = { Authorization: await vapidAuth(env, new URL(endpoint).origin), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'high' };
			const body = await encrypt(j.payload, s.p256dh, s.auth);
			const res = await fetch(endpoint, { method: 'POST', headers, body });
			if (res.ok) out.sent++;
			// 404/410: inscrição encerrada. 403 fica como falha com registro: pode ser o serviço recusando a assinatura, não o aparelho
			else if (res.status === 404 || res.status === 410) { out.gone++; gone.push(j.endpoint); }
			else if (res.status === 429 || res.status >= 500) { out.retry++; again.push(j); }
			else { out.failed++; console.warn('push recusado', res.status, new URL(endpoint).hostname, (await res.text().catch(() => '')).slice(0, 300)); }
		} catch (e) { out.failed++; console.warn('push falhou', String(e)); }
	}));
	const after = [
		...(gone.length ? [db.prepare('DELETE FROM push_subscriptions WHERE endpoint IN (SELECT value FROM json_each(?))').bind(JSON.stringify(gone))] : []),
		...again.map((j) => db.prepare('INSERT INTO push_outbox(endpoint, payload, expires) VALUES (?, ?, ?)').bind(j.endpoint, j.payload, j.expires))
	];
	if (after.length) await db.batch(after);
	return out;
}
