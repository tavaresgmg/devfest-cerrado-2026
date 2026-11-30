import { Hono } from 'hono';
import { MENTORSHIP, SPEAKERS, sessionById } from '../../src/lib/content';
import type { AppEnv } from '../env';
import { BOOK_MENTORSHIP, MENTORSHIP_LIST, type Mentorship } from '../mentorship';
import { eventNow } from '../lib/event-clock';
import { checkIn, sweepNoShows } from '../lib/mentorships';
import { mentorshipCode } from '../lib/qr-codes';

const app = new Hono<AppEnv>();

app.get('/me/mentorships', async (c) => {
	await sweepNoShows(c);
	return c.json((await c.env.DB.prepare(MENTORSHIP_LIST).bind(c.get('uid')).all<Mentorship>()).results);
});

// Pré-confirmação: "vou" só marca; "não vou" é o cancelamento (DELETE), que já chama a próxima pessoa.
app.put('/me/mentorships/:id/going', async (c) => {
	const uid = c.get('uid'), now = eventNow(c), db = c.env.DB;
	const results = await db.batch([
		db.prepare(`UPDATE mentorship_bookings SET going_at = ? WHERE uid = ? AND mid = ? AND cancelled_at IS NULL
		 AND EXISTS (SELECT 1 FROM mentorships WHERE id = mid AND start - ? <= ? AND start > ?)`).bind(Date.now(), uid, c.req.param('id'), MENTORSHIP.confirmFrom, now, now),
		db.prepare(MENTORSHIP_LIST).bind(uid)
	]);
	if (!results[0].meta.changes) return c.json({ error: 'window' }, 409);
	return c.json(results[1].results);
});

app.put('/me/mentorships/:id/checkin', (c) => checkIn(c, c.req.param('id'), 'booking'));

app.post('/me/mentorships/:id', async (c) => {
	const uid = c.get('uid'), id = c.req.param('id'), db = c.env.DB;
	const results = await db.batch([
		db.prepare(BOOK_MENTORSHIP).bind(uid, Date.now(), id, eventNow(c), eventNow(c), uid, uid),
		db.prepare(MENTORSHIP_LIST).bind(uid)
	]);
	const list = results[1].results as Mentorship[];
	const booking = list.find((m) => m.id === id);
	if (!booking?.status) return c.json({ error: 'unavailable_or_conflict' }, 409);
	return c.json(list);
});

app.delete('/me/mentorships/:id', async (c) => {
	const results = await c.env.DB.batch([
		c.env.DB.prepare(`UPDATE mentorship_bookings SET cancelled_at = ? WHERE uid = ? AND mid = ? AND cancelled_at IS NULL
		 AND EXISTS (SELECT 1 FROM mentorships WHERE id = mid AND start > ?)`).bind(Date.now(), c.get('uid'), c.req.param('id'), eventNow(c)),
		c.env.DB.prepare(MENTORSHIP_LIST).bind(c.get('uid'))
	]);
	if ((results[1].results as Mentorship[]).some((m) => m.id === c.req.param('id') && m.status)) return c.json({ error: 'started' }, 409);
	return c.json(results[1].results);
});

app.post('/staff/mentorships', async (c) => {
	const m = await c.req.json().catch(() => null);
	if (m?.sessionId != null) {
		const session = sessionById(m.sessionId);
		if (session?.track !== 'workshops') return c.json({ error: 'workshop' }, 400);
		Object.assign(m, { title: session.title, mentor: session.sp.map((id) => SPEAKERS[id].name).join(' e '),
			description: session.desc, start: session.start, end: session.end, room: session.room });
	}
	if (!m || !['title', 'mentor', 'description', 'room'].every((k) => typeof m[k] === 'string') ||
		m.title.trim().length < 3 || m.title.length > 160 || m.mentor.trim().length < 2 || m.mentor.length > 120 ||
		m.room.trim().length < 2 || m.room.length > 120 || m.description.length > 2000 ||
		!Number.isInteger(m.start) || !Number.isInteger(m.end) || m.start < 0 || m.end > 1440 || m.end <= m.start ||
		m.start <= eventNow(c) || !Number.isInteger(m.capacity) || m.capacity < 1 || m.capacity > 500)
		return c.json({ error: 'mentorship' }, 400);
	const opensAt = m.opensAt ?? -1;
	if (!Number.isInteger(opensAt) || opensAt < -1 || opensAt >= m.start) return c.json({ error: 'mentorship' }, 400);
	const id = crypto.randomUUID();
	const inserted = await c.env.DB.prepare(`INSERT INTO mentorships(id, title, mentor, description, start, end, room, capacity, opens_at, session_id)
	 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	 ON CONFLICT(session_id) WHERE active = 1 AND session_id IS NOT NULL DO NOTHING`)
		.bind(id, m.title.trim(), m.mentor.trim(), m.description.trim(), m.start, m.end, m.room.trim(), m.capacity, opensAt, m.sessionId ?? null).run();
	if (!inserted.meta.changes) return c.json({ error: 'exists' }, 409);
	return c.json({ id, code: await mentorshipCode(c.env, id) }, 201);
});

app.post('/staff/mentorships/absence', async (c) => {
	const id = (await c.req.json().catch(() => null))?.bookingId;
	if (!Number.isSafeInteger(id) || id < 1) return c.json({ error: 'booking' }, 400);
	const result = await c.env.DB.prepare(`UPDATE mentorship_bookings SET cancelled_at = ?, cancellation_reason = 'staff_absence'
	 WHERE id = ? AND cancelled_at IS NULL AND EXISTS (SELECT 1 FROM mentorships m WHERE m.id = mid AND m.start <= ? AND m.end > ?)`)
		.bind(Date.now(), id, eventNow(c), eventNow(c)).run();
	return result.meta.changes ? c.json({ ok: true }) : c.json({ error: 'window' }, 409);
});

app.get('/staff/mentorships', async (c) => {
	await sweepNoShows(c);
	const result = await c.env.DB.prepare(`SELECT q.id AS bookingId, m.title, m.mentor, m.start, m.end, m.room, r.ticket, r.nick, q.position,
	 q.going_at IS NOT NULL AS going, q.checked_in_at IS NOT NULL AS checkedIn,
	 CASE WHEN q.position <= m.capacity THEN 'confirmed' ELSE 'waiting' END AS status
	 FROM mentorship_queue_positions q JOIN mentorships m ON m.id = q.mid JOIN registrants r ON r.id = q.uid
	 ORDER BY m.start, m.id, q.position`).all();
	return c.json(result.results);
});

export default app;
