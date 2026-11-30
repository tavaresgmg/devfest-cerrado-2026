import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { drain, parseSub, tick, type Note } from '../push';
import { notify, pushOn } from '../lib/notify';

const app = new Hono<AppEnv>();

app.get('/me/push', (c) => c.json({ key: pushOn(c.env) ? c.env.VAPID_PUBLIC : null }));

app.post('/me/push', async (c) => {
	const s = parseSub(await c.req.json().catch(() => null));
	if (!s || !pushOn(c.env)) return c.json({ error: 'push' }, 400);
	const uid = c.get('uid'), db = c.env.DB;
	const fresh = !(await db.prepare('SELECT 1 FROM push_subscriptions WHERE endpoint = ? AND uid = ?').bind(s.endpoint, uid).first());
	const hello: Note = { title: 'Avisos ativados', body: 'Você recebe por aqui o lembrete das suas sessões, a confirmação da sua vaga e o resultado do sorteio.', url: '/', tag: 'hello' };
	await db.batch([
		db.prepare(`INSERT INTO push_subscriptions(endpoint, uid, p256dh, auth, at) VALUES (?, ?, ?, ?, ?)
		 ON CONFLICT(endpoint) DO UPDATE SET uid = excluded.uid, p256dh = excluded.p256dh, auth = excluded.auth`).bind(s.endpoint, uid, s.p256dh, s.auth, Date.now()),
		// No máximo 5 aparelhos por pessoa
		db.prepare('DELETE FROM push_subscriptions WHERE uid = ? AND endpoint NOT IN (SELECT endpoint FROM push_subscriptions WHERE uid = ? ORDER BY at DESC LIMIT 5)').bind(uid, uid),
		...(fresh ? [db.prepare('INSERT INTO push_outbox(endpoint, payload, expires) VALUES (?, ?, ?)').bind(s.endpoint, JSON.stringify(hello), Date.now() + 600000)] : [])
	]);
	if (fresh) c.executionCtx.waitUntil(drain(c.env));
	return c.json({ ok: true });
});

app.delete('/me/push', async (c) => {
	const endpoint = (await c.req.json().catch(() => null))?.endpoint;
	if (typeof endpoint !== 'string') return c.json({ error: 'push' }, 400);
	await c.env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND uid = ?').bind(endpoint, c.get('uid')).run();
	return c.json({ ok: true });
});

app.get('/staff/push', async (c) => c.json({ on: pushOn(c.env), ...(await c.env.DB.prepare(`SELECT (SELECT COUNT(DISTINCT uid) FROM push_subscriptions) AS people,
 (SELECT COUNT(*) FROM push_subscriptions) AS devices, (SELECT COUNT(*) FROM push_outbox) AS pending`).first()) }));

// Aviso geral: vai para todos os aparelhos inscritos
app.post('/staff/push', async (c) => {
	const b = await c.req.json().catch(() => null);
	const title = typeof b?.title === 'string' ? b.title.trim() : '', body = typeof b?.body === 'string' ? b.body.trim() : '', url = b?.url ?? '/';
	if (title.length < 3 || title.length > 60 || body.length > 160 || typeof url !== 'string' || !/^\/[\w\-/?=&]*$/.test(url)) return c.json({ error: 'push' }, 400);
	if (!pushOn(c.env)) return c.json({ error: 'off' }, 503);
	return c.json({ queued: await notify(c, null, { title, body, url, tag: 'aviso-' + Date.now() }, 120) });
});

// Só no modo demonstração: roda os lembretes como se fosse o minuto informado (o cron usa o relógio real)
app.post('/staff/push/tick', async (c) => {
	const now = (await c.req.json().catch(() => null))?.now;
	if (c.env.DEMO !== '1' || !Number.isInteger(now)) return c.notFound();
	const queued = await tick(c.env, now);
	return c.json({ queued, ...(await drain(c.env)) });
});

export default app;
