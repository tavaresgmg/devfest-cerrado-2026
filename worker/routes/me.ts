import { Hono } from 'hono';
import { SESSIONS } from '../../src/lib/content';
import { agendaIcs } from '../../src/lib/ics';
import type { AppEnv, Ctx } from '../env';
import { MENTORSHIP_LIST, type Mentorship } from '../mentorship';
import { mascotArtwork } from '../mascot-art';
import { hmac } from '../lib/crypto';
import { eventNow } from '../lib/event-clock';
import { sweepNoShows } from '../lib/mentorships';
import { nicknameAllowed } from '../lib/nickname';
import { invalidateRanking, publicRanking, readRanking } from '../lib/ranking';
import { cleanNick } from '../lib/validation';

const app = new Hono<AppEnv>();

const SESSION_IDS = new Set(SESSIONS.map((s) => s.id));

const usageEvents = new Set(['abertura','inicio','programacao','mapa','qr','mais','mentorias','workshops','push_programacao']);

app.post('/me/usage', async (c) => {
	const events = (await c.req.json().catch(() => null))?.events;
	if (!Array.isArray(events) || !events.length || events.length > 3 || !events.every((event) => usageEvents.has(event)))
		return c.json({ error: 'usage' }, 400);
	const day = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
	await c.env.DB.batch([...new Set<string>(events)].map((event) => c.env.DB.prepare(
		'INSERT INTO usage_counts(day,metric,total) VALUES (?,?,1) ON CONFLICT(day,metric) DO UPDATE SET total=total+1'
	).bind(day, event)));
	return c.body(null, 204);
});

app.get('/me/mascot-art/:id', async (c) => {
	const art = mascotArtwork(c.req.param('id'));
	if (!art) return c.notFound();
	const { results } = await c.env.DB.prepare("SELECT DISTINCT ref FROM scans WHERE uid = ? AND kind = 'mascote'")
		.bind(c.get('uid')).all<{ ref: string }>();
	const claimed = new Set(results.map(({ ref }) => ref));
	if (!art.required.every((id) => claimed.has(id))) return c.notFound();
	c.header('Content-Type', 'image/webp');
	c.header('Cross-Origin-Resource-Policy', 'same-origin');
	return c.body(art.bytes);
});

app.get('/me/sync', async (c) => {
	const uid = c.get('uid'), db = c.env.DB, now = eventNow(c);
	await sweepNoShows(c);
	const [me, scans, quiz, posts, notices, ratings, redemptions, mentorships] = await db.batch([
		db.prepare('SELECT nick, nick_set, ticket, agenda, points, points_at, linkedin FROM registrants WHERE id = ?').bind(uid),
		db.prepare('SELECT kind, ref FROM scans WHERE uid = ?').bind(uid),
		db.prepare('SELECT sid, hits FROM quiz WHERE uid = ?').bind(uid),
		db.prepare('SELECT url, status FROM posts WHERE uid = ? ORDER BY id').bind(uid),
		db.prepare('SELECT at, text FROM notices WHERE at <= ? AND (at >= 0 OR ? < 0) ORDER BY at DESC LIMIT 5').bind(now, now),
		db.prepare('SELECT sid, stars FROM ratings WHERE uid = ?').bind(uid),
		db.prepare('SELECT item, detail, at FROM redemptions WHERE uid = ?').bind(uid),
		db.prepare(MENTORSHIP_LIST).bind(uid)
	]);
	const m = me.results[0] as { nick: string; nick_set: number; ticket: string; agenda: string; points: number; points_at: number; linkedin: string } | undefined;
	if (!m) return c.json({ error: 'auth' }, 401);
	const ranked = await readRanking(db);
	const top = publicRanking(ranked.slice(0, 10), uid);
	const rank = ranked.findIndex(({ id }) => id === uid) + 1 || null;
	return c.json({
		now,
		me: {
			nick: m.nick, nickSet: !!m.nick_set, ticket: m.ticket, points: m.points, linkedin: m.linkedin, redemptions: redemptions.results,
			mentorships: (mentorships.results as Mentorship[]).filter((x) => x.status),
			agenda: (JSON.parse(m.agenda) as string[]).filter((x) => SESSION_IDS.has(x)),
			scans: scans.results,
			ratings: Object.fromEntries((ratings.results as { sid: string; stars: number }[]).map((r) => [r.sid, r.stars])),
			quiz: Object.fromEntries((quiz.results as { sid: string; hits: number }[]).map((q) => [q.sid, q.hits])), posts: posts.results
		},
		notices: notices.results,
		ranking: { top, rank }
	});
});

app.post('/me/nick/validate', validateNick);
app.put('/me/nick', validateNick);

async function validateNick(c: Ctx) {
	const body = await c.req.json().catch(() => null);
	const nick = cleanNick(body?.nick).trim();
	if (nick.length < 2 || !/[\p{L}\p{N}]/u.test(nick)) return c.json({ error: 'nick' }, 400);
	if (!nicknameAllowed(nick)) return c.json({ error: 'nick_offensive' }, 422);
	const uid = c.get('uid');
	const proof = await hmac(c.env.HMAC_KEY, `nickname:${uid}:${nick}`);
	if (c.req.method === 'POST') return c.json({ nick, proof });
	if (body?.proof !== proof) return c.json({ error: 'nick_review' }, 409);

	const result = await c.env.DB.prepare('UPDATE registrants SET nick = ?, nick_set = 1 WHERE id = ? AND nick_set = 0')
		.bind(nick, uid).run();
	if (!result.meta.changes) {
		const saved = await c.env.DB.prepare('SELECT nick FROM registrants WHERE id=? AND nick_set=1').bind(uid).first<{ nick: string }>();
		if (saved?.nick === nick) return c.json({ nick });
		return c.json({ error: 'nick_locked' }, 409);
	}
	invalidateRanking();
	return c.json({ nick });
}

// Só o identificador público do LinkedIn; vazio apaga
app.put('/me/linkedin', async (c) => {
	const raw = String((await c.req.json().catch(() => null))?.linkedin ?? '').trim();
	const slug = decodeURIComponent(raw.replace(/^(https?:\/\/)?([a-z]+\.)?linkedin\.com\/in\//i, '').replace(/^@/, '').split(/[/?#]/)[0]);
	if (raw && !/^[\p{L}\p{N}_-]{3,100}$/u.test(slug)) return c.json({ error: 'linkedin' }, 400);
	await c.env.DB.prepare('UPDATE registrants SET linkedin = ? WHERE id = ?').bind(raw ? slug : '', c.get('uid')).run();
	return c.json({ linkedin: raw ? slug : '' });
});

app.put('/me/agenda', async (c) => {
	const ids = (await c.req.json().catch(() => null))?.agenda;
	if (!Array.isArray(ids) || ids.length > 200) return c.json({ error: 'agenda' }, 400);
	// Sessão que saiu da grade some da agenda em vez de travar a gravação das demais.
	await c.env.DB.prepare('UPDATE registrants SET agenda = ? WHERE id = ?').bind(JSON.stringify([...new Set(ids.filter((x) => SESSION_IDS.has(x)))]), c.get('uid')).run();
	return c.json({ ok: true });
});

app.get('/me/agenda.ics', async (c) => {
	const row = await c.env.DB.prepare('SELECT agenda FROM registrants WHERE id = ?').bind(c.get('uid')).first<{ agenda: string }>();
	const ids: string[] = JSON.parse(row!.agenda);
	const { results } = await c.env.DB.prepare(MENTORSHIP_LIST).bind(c.get('uid')).all<Mentorship>();
	const mentorships = results.filter((m) => m.status === 'confirmed').map((m) => ({ ...m, id: m.sessionId ?? `mentoria-${m.id}`, track: m.sessionId ? 'workshops' as const : 'geral' as const, sp: [], desc: m.sessionId ? m.description : `Mentoria com ${m.mentor}. ${m.description}` }));
	return c.body(agendaIcs([...SESSIONS.filter((s) => ids.includes(s.id) && !mentorships.some((m) => m.id === s.id)), ...mentorships]), 200, {
		'content-type': 'text/calendar; charset=utf-8',
		'content-disposition': 'inline; filename="devfest-cerrado.ics"'
	});
});

export default app;
