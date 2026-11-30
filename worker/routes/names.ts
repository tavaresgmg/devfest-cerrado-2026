import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { cleanText } from '../lib/validation';

const app = new Hono<AppEnv>();

const MAX_NAMES = 3;
app.get('/me/names', async (c) => {
	const uid = c.get('uid'), db = c.env.DB;
	const [mine, finalists, vote] = await db.batch([
		db.prepare('SELECT name FROM name_suggestions WHERE uid = ? ORDER BY id').bind(uid),
		db.prepare('SELECT id, name FROM name_suggestions WHERE finalist = 1 ORDER BY name'),
		db.prepare('SELECT sid FROM name_votes WHERE uid = ?').bind(uid)
	]);
	return c.json({ mine: mine.results.map((r) => (r as { name: string }).name), finalists: finalists.results, vote: (vote.results[0] as { sid: number } | undefined)?.sid ?? null });
});

app.post('/me/names', async (c) => {
	const name = cleanText((await c.req.json().catch(() => null))?.name, 24), uid = c.get('uid');
	if (name.length < 2) return c.json({ error: 'name' }, 400);
	// Limite e fase conferidos na mesma instrução da inserção
	const ins = await c.env.DB.prepare(`INSERT OR IGNORE INTO name_suggestions(uid, name, at) SELECT ?, ?, ?
	 WHERE (SELECT COUNT(*) FROM name_suggestions WHERE uid = ?) < ? AND NOT EXISTS (SELECT 1 FROM name_suggestions WHERE finalist = 1)`)
		.bind(uid, name, Date.now(), uid, MAX_NAMES).run();
	if (!ins.meta.changes) return c.json({ error: 'closed_or_max' }, 409);
	return c.json({ name }, 201);
});

app.put('/me/names/vote', async (c) => {
	const sid = (await c.req.json().catch(() => null))?.sid;
	if (!Number.isSafeInteger(sid)) return c.json({ error: 'vote' }, 400);
	const ins = await c.env.DB.prepare(`INSERT INTO name_votes(uid, sid, at) SELECT ?, id, ? FROM name_suggestions WHERE id = ? AND finalist = 1
	 ON CONFLICT(uid) DO UPDATE SET sid = excluded.sid, at = excluded.at`).bind(c.get('uid'), Date.now(), sid).run();
	return ins.meta.changes ? c.json({ sid }) : c.json({ error: 'vote' }, 409);
});

app.get('/staff/names', async (c) => c.json((await c.env.DB.prepare(`SELECT MIN(s.id) AS id, MIN(s.name) AS name, COUNT(*) AS n, MAX(s.finalist) AS finalist,
 (SELECT COUNT(*) FROM name_votes v JOIN name_suggestions f ON f.id = v.sid WHERE lower(f.name) = lower(s.name)) AS votes
 FROM name_suggestions s GROUP BY lower(s.name) ORDER BY finalist DESC, votes DESC, n DESC, name`).all()).results));

app.post('/staff/names/finalist', async (c) => {
	const body = await c.req.json().catch(() => null);
	if (!Number.isSafeInteger(body?.id) || typeof body?.finalist !== 'boolean') return c.json({ error: 'finalist' }, 400);
	// O grupo inteiro (mesmo nome sugerido por várias pessoas) sai; só a primeira sugestão vira a opção de voto
	await c.env.DB.batch([
		c.env.DB.prepare('UPDATE name_suggestions SET finalist = 0 WHERE lower(name) = (SELECT lower(name) FROM name_suggestions WHERE id = ?)').bind(body.id),
		c.env.DB.prepare('UPDATE name_suggestions SET finalist = ? WHERE id = ?').bind(+body.finalist, body.id)
	]);
	return c.json({ ok: true });
});

export default app;
