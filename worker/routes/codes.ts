import { Hono } from 'hono';
import { CREATOR_BONUS_ID, MASCOTS, POINTS, SPACES, STANDS, sessionById } from '../../src/lib/content';
import type { AppEnv, Env } from '../env';
import { eventCodes, mentorshipCode } from '../lib/qr-codes';

const app = new Hono<AppEnv>();

// ---------- Lista de QR codes: teste no modo demo, impressão pela equipe ----------
async function codeList(env: Env) {
	const { codes } = await eventCodes(env);
	const list: { code: string; kind: string; label: string; sub: string; at?: number }[] = Object.entries(codes).filter(([, i]) => i.kind !== 'feedback').map(([code, i]) => {
		if (i.kind === 'mascote') return { code, kind: i.kind, label: i.mascot === CREATOR_BONUS_ID ? 'Bônus dos créditos' : `Mascote ${MASCOTS.find((m) => m.id === i.mascot)!.name}`, sub: `${POINTS.mascote} pontos` };
		if (i.kind === 'estande') return { code, kind: i.kind, label: STANDS.find((s) => s.id === i.stand)?.name ?? `Estande ${i.stand}`, sub: `${POINTS.estande} pontos` };
		if (i.kind === 'espaco') return { code, kind: i.kind, label: SPACES.find((s) => s.id === i.space)?.name ?? i.space, sub: `${POINTS.espaco} pontos` };
		if (i.kind === 'sessao') {
			const s = sessionById(i.session)!, hm = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
			return { code, kind: i.kind, label: `Sessão ${s.title}`, sub: `${hm(s.start)}–${hm(s.end)} · ${s.room}`, at: s.start };
		}
		return i.kind === 'sorteio' ? { code, kind: i.kind, label: 'Sorteio', sub: 'Entra no sorteio' } : { code, kind: i.kind, label: 'Encerramento', sub: `${POINTS.fim} pontos e entra no sorteio` };
	});
	const { results } = await env.DB.prepare('SELECT id, title, room, start, session_id AS sessionId FROM mentorships WHERE active = 1 ORDER BY start').all<{ id: string; title: string; room: string; start: number; sessionId: string | null }>();
	for (const m of results) list.push({ code: await mentorshipCode(env, m.id), kind: 'mentoria', label: `Check-in ${m.sessionId ? 'do workshop' : 'da mentoria'} ${m.title}`, sub: m.room, at: m.start });
	return list;
}
app.get('/staff/codes', async (c) => c.json(await codeList(c.env)));
app.get('/dev/codes', async (c) => (c.env.DEMO === '1' ? c.json(await codeList(c.env)) : c.notFound()));

export default app;
