import { MENTORSHIP, POINTS } from '../../src/lib/content';
import type { Ctx } from '../env';
import { NO_SHOW_CANCEL, NO_SHOW_DUE, NO_SHOW_MARK } from '../mentorship';
import { eventNow } from './event-clock';
import { mascotReward } from './points';
import { mentorshipCode } from './qr-codes';
import { invalidateRanking } from './ranking';

// Libera as vagas de quem não fez check-in nos primeiros minutos. Só escreve quando há mentoria vencendo o prazo.
export async function sweepNoShows(c: Ctx) {
	const now = eventNow(c), db = c.env.DB, after = MENTORSHIP.noShowAfter;
	if (now < 0 || !(await db.prepare(NO_SHOW_DUE).bind(after, now).first())) return;
	await db.batch([db.prepare(NO_SHOW_CANCEL).bind(Date.now(), after, now), db.prepare(NO_SHOW_MARK).bind(after, now)]);
}

export async function checkIn(c: Ctx, id: string, source: 'qr' | 'booking') {
	if (source === 'booking') await sweepNoShows(c);
	const uid = c.get('uid'), db = c.env.DB, now = eventNow(c), at = Date.now();
	const code = await mentorshipCode(c.env, id);
	const [, scan, , reward, , state] = await db.batch([
		db.prepare(`UPDATE mentorship_bookings SET checked_in_at=? WHERE checked_in_at IS NULL AND id IN (
		 SELECT q.id FROM mentorship_queue_positions q JOIN mentorships m ON m.id=q.mid
		 WHERE m.active=1 AND m.id=? AND q.uid=? AND q.position<=m.capacity
		 AND ? BETWEEN m.start-? AND m.end)`).bind(at, id, uid, now, MENTORSHIP.checkinBefore),
		db.prepare(`INSERT OR IGNORE INTO scans(uid,code,kind,ref,pts,at)
		 SELECT ?,?,'mentoria',id,?,? FROM mentorships WHERE active=1 AND id=?
		 AND (?='qr' OR changes()=1)`).bind(uid, code, POINTS.mentoria, at, id, source),
		db.prepare('UPDATE registrants SET points=points+? WHERE id=? AND changes()=1').bind(POINTS.mentoria, uid),
		...await mascotReward(c, id, 'mentoria'),
		db.prepare(`SELECT m.title,m.start,m.capacity,q.position,q.checked_in_at,r.points
		 FROM mentorships m JOIN registrants r ON r.id=? LEFT JOIN mentorship_queue_positions q ON q.mid=m.id AND q.uid=r.id
		 WHERE m.active=1 AND m.id=?`).bind(uid,id)
	]);
	const row = state.results[0] as { title: string; start: number; capacity: number; position: number | null; checked_in_at: number | null; points: number } | undefined;
	const result = { kind: 'mentoria', ref: id, label: row?.title, start: row?.start };
	if (!scan.meta.changes) {
		if (!row) return c.json({ ok: false, reason: 'unknown' });
		const reason = source === 'qr' ? 'dup' : !row.position ? 'mt-none' : row.position > row.capacity ? 'mt-wait' : row.checked_in_at !== null ? 'dup' : 'mt-window';
		return c.json({ ok: false, reason, ...result });
	}
	invalidateRanking();
	return c.json({ ok: true, ...result, mascot: (reward.results[0] as { ref: string } | undefined)?.ref, pts: POINTS.mentoria + (reward.results.length ? POINTS.mascote : 0), points: row!.points });
}
