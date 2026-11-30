import { Hono } from 'hono';
import { sessionById } from '../../src/lib/content';
import type { AppEnv } from '../env';
import { attendedActivities } from '../lib/activities';
import { eventNow } from '../lib/event-clock';
import { invalidateRanking } from '../lib/ranking';
import { VISITOR_TICKET } from '../lib/ticket';

const app = new Hono<AppEnv>();

app.get('/me/feedback', async (c) => c.json(await c.env.DB.prepare('SELECT stars, message FROM event_feedback WHERE uid = ?').bind(c.get('uid')).first()));
app.put('/me/feedback', async (c) => {
	const body = await c.req.json().catch(() => null);
	if (!Number.isInteger(body?.stars) || body.stars < 1 || body.stars > 5 || typeof body?.message !== 'string' || body.message.length > 2000)
		return c.json({ error: 'feedback' }, 400);
	const at = Date.now();
	await c.env.DB.prepare(`INSERT INTO event_feedback(uid, stars, message, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
	 ON CONFLICT(uid) DO UPDATE SET stars = excluded.stars, message = excluded.message, updated_at = excluded.updated_at`)
		.bind(c.get('uid'), body.stars, body.message.trim(), at, at).run();
	invalidateRanking();
	return c.json({ ok: true });
});

app.get('/staff/feedback', async (c) => c.json((await c.env.DB.prepare('SELECT stars, message, created_at, updated_at FROM event_feedback ORDER BY created_at').all()).results));

app.put('/me/rating', async (c) => {
	const body=await c.req.json().catch(()=>null), sid=String(body?.sid), stars=body?.stars;
	const attended=(await attendedActivities(c)).get(sid), activity=attended ?? sessionById(sid);
	if (!activity || !Number.isInteger(stars) || stars<1 || stars>5) return c.json({error:'rating'},400);
	if (eventNow(c)<activity.end) return c.json({error:'not_yet'},409);
	const uid=c.get('uid'), db=c.env.DB;
	const me=await db.prepare('SELECT agenda,ticket FROM registrants WHERE id=?').bind(uid).first<{agenda:string;ticket:string}>();
	if (!attended && !JSON.parse(me!.agenda).includes(sid)) return c.json({error:'agenda'},409);
	const [,credit,,total]=await db.batch([
		db.prepare('INSERT INTO ratings(uid,sid,stars) VALUES(?,?,?) ON CONFLICT(uid,sid) DO UPDATE SET stars=excluded.stars').bind(uid,sid,stars),
		db.prepare(`INSERT OR IGNORE INTO scans(uid,code,kind,ref,pts,at) SELECT ?,?,'review',?,10,?
			WHERE ?=1 AND (SELECT COUNT(*) FROM scans WHERE uid=? AND kind='review')<3`)
			.bind(uid,'review-'+sid,sid,Date.now(),Number(!!attended && me!.ticket!==VISITOR_TICKET && eventNow(c)<1440),uid),
		db.prepare('UPDATE registrants SET points=points+10 WHERE id=? AND changes()=1').bind(uid),
		db.prepare('SELECT points FROM registrants WHERE id=?').bind(uid)
	]);
	if (credit.meta.changes) invalidateRanking();
	return c.json({ok:true,pts:credit.meta.changes?10:0,points:(total.results[0] as {points:number}).points});
});

export default app;
