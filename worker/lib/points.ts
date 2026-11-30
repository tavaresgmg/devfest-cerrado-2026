import { CREATOR_BONUS_ID, POINTS } from '../../src/lib/content';
import type { Ctx } from '../env';
import { invalidateRanking } from './ranking';
import { eventCodes } from './qr-codes';

export async function award(c: Ctx, pts: number) {
	const r = await c.env.DB.prepare('UPDATE registrants SET points = points + ? WHERE id = ? RETURNING points').bind(pts, c.get('uid')).first<{ points: number }>();
	invalidateRanking();
	return r!.points;
}

export async function mascotReward(c: Ctx, activity: string, kind: 'sessao' | 'mentoria') {
	const { codes } = await eventCodes(c.env);
	const choices = Object.entries(codes).flatMap(([code, item]) =>
		item.kind === 'mascote' && item.mascot !== CREATOR_BONUS_ID ? [[code, item.mascot]] : []);
	const otherScan = kind === 'sessao'
		? "kind='mentoria' AND ref IN (SELECT id FROM mentorships WHERE session_id=?)"
		: "kind='sessao' AND ref IN (SELECT session_id FROM mentorships WHERE id=?)";
	const uid = c.get('uid'), db = c.env.DB;
	return [
		db.prepare(`WITH candidates(code,ref) AS (VALUES ${choices.map(() => '(?,?)').join(',')})
			INSERT OR IGNORE INTO scans(uid,code,kind,ref,pts,at)
			SELECT ?,code,'mascote',ref,?,? FROM candidates c
			WHERE changes()=1 AND NOT EXISTS (SELECT 1 FROM scans WHERE uid=? AND code=c.code)
			AND NOT EXISTS (SELECT 1 FROM scans WHERE uid=? AND ${otherScan})
			ORDER BY random() LIMIT 1 RETURNING ref`)
			.bind(...choices.flat(),uid,POINTS.mascote,Date.now(),uid,uid,activity),
		db.prepare('UPDATE registrants SET points=points+? WHERE id=? AND changes()=1').bind(POINTS.mascote,uid)
	];
}
