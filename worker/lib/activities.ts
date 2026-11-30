import { sessionById } from '../../src/lib/content';
import type { Ctx } from '../env';

export async function attendedActivities(c: Ctx) {
	const rows = await c.env.DB.prepare(`SELECT DISTINCT s.kind,s.ref,m.session_id,m.title,m.end
		FROM scans s LEFT JOIN mentorships m ON s.kind='mentoria' AND m.id=s.ref
		WHERE s.uid=? AND s.kind IN ('sessao','mentoria')`).bind(c.get('uid')).all<{kind:string;ref:string;session_id:string|null;title:string|null;end:number|null}>();
	const activities = new Map<string,{id:string;title:string;end:number}>();
	for (const row of rows.results) {
		const id = row.session_id ?? row.ref;
		const session = sessionById(id);
		if (session) activities.set(id,{id,title:session.title,end:session.end});
		else if (row.title && row.end !== null) activities.set(id,{id,title:row.title,end:row.end});
	}
	return activities;
}
