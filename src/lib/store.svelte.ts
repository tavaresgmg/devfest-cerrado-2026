import { goto } from '$app/navigation';
import { buzz } from './haptic';
import { realEventNow } from './time';
import { SESSIONS } from './content';
import type { Ranking } from './ranking';
import type { Mentorship } from '../../worker/mentorship';

export type Scan = { kind: 'mascote' | 'estande' | 'espaco' | 'sessao' | 'mentoria' | 'sorteio' | 'fim' | 'feedback' | 'network' | 'review' | 'challenge'; ref: string | null };
export type Redemption = { item: string; detail: string; at: number };
export type Me = {
	nick: string; nickSet: boolean; ticket: string; points: number; agenda: string[]; linkedin: string;
	redemptions: Redemption[]; mentorships: Mentorship[];
	scans: Scan[]; ratings: Record<string, number>; quiz: Record<string, number>; posts: { url: string; status: string }[];
};
export type Notice = { at: number; text: string };
export type ScanResult =
	| { ok: true; kind: Scan['kind']; ref: string | null; label?: string; mascot?: string; pts: number; points: number }
	| { ok: false; reason: 'network' | 'unknown' | 'dup' | 'early' | 'window' | 'fim-early' | 'queued' | 'mt-none' | 'mt-wait' | 'mt-window'; kind?: Scan['kind']; ref?: string | null; label?: string; start?: number };

export type Sheet =
	| { type: 'session'; id: string }
	| { type: 'speaker'; id: string }
	| { type: 'quiz'; id: string }
	| { type: 'scan'; code: string }
	| { type: 'qr'; code: string; label: string }
	| { type: 'mascot'; id: string }
	| { type: 'install' };

import { disablePush } from './push.svelte.ts';

const CACHE_KEY = 'dfc26:sync';
const QUEUE_KEY = 'dfc26:queue';
const AGENDA_KEY = 'dfc26:agenda-pending';
const DEMO_KEY = 'dfc26:demo-now';
const DEMO = import.meta.env.VITE_DEMO === '1';

const read = <T>(k: string, fb: T): T => {
	try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fb; } catch { return fb; }
};
const write = (k: string, v: unknown) => {
	try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* armazenamento indisponível */ }
};

const cached = read<{ me: Me; notices: Notice[]; ranking: Ranking } | null>(CACHE_KEY, null);

export const app = $state({
	booted: false,
	sessionCheck: (cached || read('dfc26:signed-out', false) ? 'done' : 'pending') as 'done' | 'pending' | 'retry',
	authed: !!cached,
	me: cached?.me ?? null,
	notices: cached?.notices ?? [],
	ranking: cached?.ranking ?? { top: [], rank: null },
	demo: DEMO,
	demoNow: DEMO ? read<number | null>(DEMO_KEY, null) : null,
	clock: realEventNow(),
	offline: typeof navigator !== 'undefined' && !navigator.onLine,
	// Android/Chrome: pedido de instalação guardado para o botão "Instalar app"
	install: null as (Event & { prompt: () => Promise<void> }) | null
});

export const ui = $state({ sheet: null as Sheet | null, toast: '', toastKey: 0, confetti: 0 });
export const celebrate = () => ui.confetti++;

export const now = () => (app.demoNow !== null ? app.demoNow : app.clock);

export function setDemoNow(v: number | null) {
	app.demoNow = v;
	write(DEMO_KEY, v);
	sync();
}

export function toast(msg: string) {
	ui.toast = msg;
	ui.toastKey++;
}
export const openSheet = (s: Sheet) => (ui.sheet = s);
export const closeSheet = () => (ui.sheet = null);

// ---------- API ----------
export class ApiError extends Error {
	constructor(public status: number, public body: Record<string, unknown>) { super(String(body.error ?? status)); }
}
let sessionRevision = 0;
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
	const revision = sessionRevision;
	const headers: Record<string, string> = {};
	if (init.body !== undefined) headers['content-type'] = 'application/json';
	if (app.demoNow !== null) headers['x-demo-now'] = String(app.demoNow);
	const res = await fetch('/api' + path, { method: init.method ?? (init.body ? 'POST' : 'GET'), headers, body: init.body === undefined ? undefined : JSON.stringify(init.body), credentials: 'same-origin' });
	const data = await res.json().catch(() => ({}));
	if (res.status === 401 && data.error === 'auth' && path.startsWith('/me/')) {
		if (app.authed && revision === sessionRevision) logoutLocal();
		throw new ApiError(401, data);
	}
	if (!res.ok) throw new ApiError(res.status, data);
	return data as T;
}

async function loadProfile(revision: number) {
	const d = await api<{ now: number; me: Me; notices: Notice[]; ranking: typeof app.ranking }>('/me/sync');
	if (revision !== sessionRevision) return;
	app.sessionCheck = 'done';
	app.authed = true;
	app.me = d.me;
	app.notices = d.notices;
	app.ranking = d.ranking;
	app.offline = false;
	write(CACHE_KEY, { me: d.me, notices: d.notices, ranking: d.ranking });
}

let syncing: Promise<void> | null = null;
// Pedido durante uma sincronização em curso agenda outra logo depois, para não aplicar dados de antes da mudança
let again = false;
export function sync(): Promise<void> {
	if (!app.authed && app.sessionCheck === 'done') return Promise.resolve();
	if (syncing) {
		again = true;
		return syncing;
	}
	const revision = sessionRevision;
	return (syncing = (async () => {
		try {
			if (app.me && app.authed) {
				await flushAgenda();
				await flushQueue();
			}
			await loadProfile(revision);
		} catch (e) {
			if (revision !== sessionRevision) return;
			if (!app.authed) app.sessionCheck = e instanceof ApiError && e.status === 401 && e.body.error === 'auth' ? 'done' : 'retry';
			if (!(e instanceof ApiError)) app.offline = true;
		} finally {
			syncing = null;
			if (again) {
				again = false;
				await sync();
			}
		}
	})());
}

export async function login(cpf: string, method: 'email' | 'phone', value: string) {
	await api('/login', { body: { cpf, method, value } });
	await finishLogin();
}

export async function loginSpeaker(phone: string) {
	await api('/login/palestrantes', { body: { phone } });
	await finishLogin();
}

async function finishLogin() {
	sessionRevision++;
	write('dfc26:signed-out', null);
	app.authed = true;
	app.me = null;
	write(CACHE_KEY, null);
	await loadProfile(sessionRevision);
}

function logoutLocal() {
	sessionRevision++;
	app.sessionCheck = 'done';
	write('dfc26:signed-out', true);
	app.authed = false;
	app.me = null;
	write(CACHE_KEY, null);
	write(QUEUE_KEY, null);
	write(AGENDA_KEY, null);
	if (!location.pathname.startsWith('/entrar')) goto('/entrar?next=' + encodeURIComponent(location.pathname));
}
export async function logout() {
	// O aparelho deixa de receber avisos da conta que saiu
	await disablePush().catch(() => {});
	await api('/logout', { body: {} }).catch(() => {});
	logoutLocal();
}

export async function saveNick(candidate: { nick: string; proof: string }) {
	const d = await api<{ nick: string }>('/me/nick', { method: 'PUT', body: candidate });
	app.me!.nick = d.nick;
	app.me!.nickSet = true;
	write(CACHE_KEY, { me: app.me, notices: app.notices, ranking: app.ranking });
	sync();
}

export function previewNick(nick: string) {
	return api<{ nick: string; proof: string }>('/me/nick/validate', { body: { nick } });
}

export async function saveLinkedin(linkedin: string) {
	const d = await api<{ linkedin: string }>('/me/linkedin', { method: 'PUT', body: { linkedin } });
	app.me!.linkedin = d.linkedin;
	write(CACHE_KEY, { me: app.me, notices: app.notices, ranking: app.ranking });
	return d.linkedin;
}

// Espaço sem QR físico (cabine): pontua na primeira abertura pelo app, no dia do evento
export async function visit(place: string) {
	if (!app.me || hasScan('espaco', place)) return;
	try {
		const r = await api<ScanResult>('/me/visit', { body: { place } });
		if (r.ok) {
			app.me.points = r.points;
			app.me.scans = [...app.me.scans, { kind: r.kind, ref: r.ref }];
			toast(`Cabine visitada: +${r.pts} pontos`);
		} else if (r.reason === 'dup') app.me.scans = [...app.me.scans, { kind: 'espaco', ref: place }];
	} catch { /* sem conexão: tenta na próxima visita */ }
}

// ---------- Agenda: otimista, envio agrupado ----------
let agendaTimer: ReturnType<typeof setTimeout> | undefined;
let pending = read<{ ticket: string; agenda: string[] } | null>(AGENDA_KEY, null);
if (pending && pending.ticket === app.me?.ticket) app.me.agenda = pending.agenda;
let agendaFlight: Promise<void> | null = null;
export function toggleAgenda(id: string) {
 const me = app.me!;
 const on = me.agenda.includes(id);
 me.agenda = on ? me.agenda.filter((x) => x !== id) : [...me.agenda, id];
 buzz(on ? 6 : 12);
 write(CACHE_KEY, { me, notices: app.notices, ranking: app.ranking });
 pending = { ticket: me.ticket, agenda: [...me.agenda] };
 write(AGENDA_KEY, pending);
 clearTimeout(agendaTimer);
 agendaTimer = setTimeout(() => { flushAgenda().catch(() => toast('Agenda salva neste aparelho. Vou sincronizar quando a conexão voltar.')); }, 1500);
 return !on;
}
export async function flushAgenda(): Promise<void> {
 if (agendaFlight) { await agendaFlight; return flushAgenda(); }
 if (!pending || !app.me || pending.ticket !== app.me.ticket) return;
 clearTimeout(agendaTimer);
 const sending = pending;
 agendaFlight = (async () => {
  try {
   await api('/me/agenda', { method: 'PUT', body: { agenda: sending.agenda.filter((id) => SESSIONS.some((s) => s.id === id)) } });
   if (pending === sending) { pending = null; write(AGENDA_KEY, null); }
  } catch (e) {
   if (!(e instanceof ApiError)) app.offline = true;
   throw e;
  }
 })();
 try { await agendaFlight; } finally { agendaFlight = null; }
 if (pending) return flushAgenda();
}

// Nota otimista; se falhar, volta a anterior
export async function rate(sid: string, stars: number) {
	const me = app.me!, before = me.ratings?.[sid];
	me.ratings = { ...me.ratings, [sid]: stars };
	buzz(10);
	try {
		await flushAgenda();
		const result = await api<{pts:number;points:number}>('/me/rating', { method: 'PUT', body: { sid, stars } });
		me.points = result.points;
		if (result.pts) { me.scans = [...me.scans,{kind:'review',ref:sid}]; toast('Avaliação registrada. +10 pontos!'); }
		write(CACHE_KEY, { me, notices: app.notices, ranking: app.ranking });
	} catch {
		me.ratings = { ...me.ratings, [sid]: before };
		toast('Não deu para salvar a nota. Tente de novo.');
	}
}

// ---------- Leitura de QR com fila offline ----------
export async function claim(code: string): Promise<ScanResult> {
	try {
		const r = await api<ScanResult>('/me/scan', { body: { code } });
		if (r.ok) {
			app.me!.points = r.points;
			if (r.kind !== 'sorteio') app.me!.scans = [...app.me!.scans, { kind: r.kind, ref: r.ref }];
			if (r.mascot) app.me!.scans = [...app.me!.scans, { kind: 'mascote', ref: r.mascot }];
			buzz([14, 50, 24]);
		} else buzz([30, 40, 30]);
		return r;
	} catch (e) {
		if (e instanceof ApiError) throw e;
		const q = read<string[]>(QUEUE_KEY, []);
		if (!q.includes(code)) write(QUEUE_KEY, [...q, code]);
		app.offline = true;
		return { ok: false, reason: 'queued' };
	}
}
async function flushQueue() {
	const q = read<string[]>(QUEUE_KEY, []);
	if (!q.length) return;
	let ok = 0;
	for (const code of q) {
		const r = await api<ScanResult>('/me/scan', { body: { code } });
		if (r.ok) ok += r.pts;
	}
	write(QUEUE_KEY, null);
	if (ok) toast(`QR guardados validados: +${ok} pontos`);
}

export const hasScan = (kind: Scan['kind'], ref: string) => !!app.me?.scans.some((s) => s.kind === kind && s.ref === ref);

// ---------- Inicialização ----------
export function boot() {
	if (app.booted) return;
	app.booted = true;
	setInterval(() => (app.clock = realEventNow()), 30_000);
	addEventListener('online', () => { app.offline = false; sync(); });
	addEventListener('offline', () => (app.offline = true));
	addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); app.install = e as typeof app.install; });
	addEventListener('appinstalled', () => (app.install = null));
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') sync();
		else flushAgenda().catch(() => {});
	});
	sync();
}
