import { Hono } from 'hono';
import { POINTS, sessionById } from '../../src/lib/content';
import type { AppEnv } from '../env';
import { QUIZ_KEYS } from '../keys';
import { eventNow } from '../lib/event-clock';
import { award } from '../lib/points';

const app = new Hono<AppEnv>();

app.post('/me/quiz', async (c) => {
	const body = await c.req.json().catch(() => null);
	const s = sessionById(String(body?.sid)), keys = s && QUIZ_KEYS[s.id];
	const answers = body?.answers;
	if (!s || !keys || !Array.isArray(answers) || answers.length !== keys.length) return c.json({ error: 'quiz' }, 400);
	if (eventNow(c) < s.end) return c.json({ error: 'not_yet' }, 409);
	const hits = keys.filter((k, i) => k === answers[i]).length;
	const ins = await c.env.DB.prepare('INSERT OR IGNORE INTO quiz (uid, sid, hits) VALUES (?, ?, ?)').bind(c.get('uid'), s.id, hits).run();
	if (!ins.meta.changes) return c.json({ error: 'done' }, 409);
	return c.json({ hits, keys, points: await award(c, hits * POINTS.quiz) });
});

export default app;
