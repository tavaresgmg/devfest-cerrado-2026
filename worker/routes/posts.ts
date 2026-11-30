import { Hono } from 'hono';
import { MAX_POSTS, POINTS } from '../../src/lib/content';
import type { AppEnv } from '../env';
import { postPreview } from '../lib/post-preview';
import { award } from '../lib/points';
import { invalidateRanking } from '../lib/ranking';

const app = new Hono<AppEnv>();

app.post('/me/post', async (c) => {
	const url = String((await c.req.json().catch(() => null))?.url ?? '').trim();
	if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(url) || url.length > 300) return c.json({ error: 'url' }, 400);
	const uid = c.get('uid');
	// Em produção a organização valida no painel; no modo demo aprova na hora
	const status = c.env.DEMO === '1' ? 'ok' : 'pending';
	// O limite é verificado na mesma instrução da inserção, inclusive sob concorrência.
	const inserted = await c.env.DB.prepare('INSERT INTO posts (uid, url, status, at) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM posts WHERE uid = ?) < ?')
		.bind(uid, url, status, Date.now(), uid, MAX_POSTS).run();
	if (!inserted.meta.changes) return c.json({ error: 'max' }, 409);
	return c.json({ status, points: status === 'ok' ? await award(c, POINTS.post) : undefined });
});

app.get('/staff/posts', async (c) => {
	const status = c.req.query('status') ?? 'pending';
	if (!['pending','ok','rejected'].includes(status)) return c.json({ error: 'status' }, 400);
	const { results } = await c.env.DB.prepare(`SELECT p.id, p.url, r.nick FROM posts p JOIN registrants r ON r.id = p.uid
	 WHERE p.status = ? ORDER BY CASE WHEN ?='pending' THEN p.id ELSE -p.id END LIMIT 50`).bind(status,status).all();
	return c.json(results);
});

app.get('/staff/posts/:id/preview', async (c) => {
	const post = await c.env.DB.prepare('SELECT url FROM posts WHERE id=?').bind(Number(c.req.param('id'))).first<{url:string}>();
	return post ? c.json(await postPreview(post.url)) : c.notFound();
});

app.put('/staff/posts/:id', async (c) => {
	const id = Number(c.req.param('id'));
	const decision = (await c.req.json().catch(() => null))?.status;
	if (!Number.isSafeInteger(id) || id < 1 || (decision !== 'ok' && decision !== 'rejected')) return c.json({ error: 'post' }, 400);
	const db = c.env.DB;
	const [, result] = await db.batch([
		db.prepare(`UPDATE registrants SET points = points + ? WHERE id = (SELECT uid FROM posts WHERE id = ? AND status = 'pending') AND ? = 'ok'`)
			.bind(POINTS.post, id, decision),
		db.prepare("UPDATE posts SET status = ? WHERE id = ? AND status = 'pending'").bind(decision, id)
	]);
	if (!result.meta.changes) return c.json({ error: 'post' }, 404);
	invalidateRanking();
	return c.json({ ok: true });
});

export default app;
