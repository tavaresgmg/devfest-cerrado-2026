import { Hono } from 'hono';
import type { AppEnv } from '../env';

const app = new Hono<AppEnv>();

app.get('/staff/session', (c) => c.body(null, 204));

app.get('/staff/overview', async (c) => {
	const totals = await c.env.DB.prepare(`SELECT
	 (SELECT COUNT(*) FROM registrants) AS registrants,
	 (SELECT COUNT(*) FROM mentorships WHERE active = 1) AS activities,
	 (SELECT COUNT(*) FROM mentorship_bookings WHERE cancelled_at IS NULL) AS bookings,
	 (SELECT COUNT(*) FROM redemptions) AS redemptions,
	 (SELECT COUNT(*) FROM posts WHERE status = 'pending') AS pendingPosts`).first();
	const day = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
	const usage = await c.env.DB.prepare('SELECT metric,total FROM usage_counts WHERE day=?').bind(day).all<{metric:string;total:number}>();
	return c.json({ ...totals, usage: Object.fromEntries(usage.results.map((row) => [row.metric, row.total])) });
});

export default app;
