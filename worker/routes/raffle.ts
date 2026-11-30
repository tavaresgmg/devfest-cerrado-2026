import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { drain } from '../push';
import { pushOn } from '../lib/notify';
import { RAFFLE_ROUND, raffleSay } from '../lib/raffle';

const app = new Hono<AppEnv>();

async function raffleState(db: D1Database, uid = 0) {
	const [count, winners] = await db.batch([
		db.prepare(`SELECT ${RAFFLE_ROUND} AS round, COALESCE((SELECT entries FROM raffle_totals WHERE round = ${RAFFLE_ROUND}), 0) AS n,
		 EXISTS(SELECT 1 FROM raffle_entries WHERE round = ${RAFFLE_ROUND} AND uid = ?) AS mine`).bind(uid),
		db.prepare(`SELECT e.uid, r.nick, r.ticket FROM raffle_entries e JOIN registrants r ON r.id = e.uid
		 WHERE e.round = ${RAFFLE_ROUND} AND e.won_at IS NOT NULL ORDER BY e.won_at DESC, e.uid DESC`)
	]);
	const n = count.results[0] as { n: number; mine: number; round: number };
	const ordered = (winners.results as { uid: number; nick: string; ticket: string }[]).map((winner, index, all) => ({
		...winner, drawOrder: all.length - index
	}));
	return { round: n.round, entries: n.n, entered: !!n.mine, winners: ordered };
}

app.get('/me/raffle', async (c) => {
	const s = await raffleState(c.env.DB, c.get('uid'));
	return c.json({ round: s.round, entered: s.entered, entries: s.entries, winners: s.winners.map((x) => ({ nick: x.nick, me: x.uid === c.get('uid'), drawOrder: x.drawOrder })) });
});

app.get('/staff/raffle', async (c) => {
	const s = await raffleState(c.env.DB);
	return c.json({ round: s.round, entries: s.entries, online: await raffleSay(c.env, { t: 'ping' }), winners: s.winners.map((x) => ({ nick: x.nick, ticket: x.ticket, drawOrder: x.drawOrder })) });
});

function randomIndex(size: number) {
	const range = 2 ** 32;
	const limit = range - range % size;
	const sample = new Uint32Array(1);
	do { crypto.getRandomValues(sample); } while (sample[0] >= limit);
	return sample[0] % size;
}

app.post('/staff/raffle/draw', async (c) => {
	const raw = await c.req.text();
	let input;
	try { input = raw ? JSON.parse(raw) : { count: 1 }; } catch { return c.json({ error: 'count' }, 400); }
	if (!Number.isSafeInteger(input?.count) || input.count < 1) return c.json({ error: 'count' }, 400);
	const count: number = input.count;
	const db = c.env.DB;
	const { results: entries } = await db.prepare(`SELECT e.uid, e.round, e.won_at, r.nick, r.ticket
	 FROM raffle_entries e JOIN registrants r ON r.id=e.uid WHERE e.round=${RAFFLE_ROUND}`)
		.all<{ uid: number; round: number; won_at: number | null; nick: string; ticket: string }>();
	const eligible = entries.filter(e => e.won_at === null);
	const previous = entries.length - eligible.length;
	if (count > eligible.length) return c.json({ error: 'insufficient', available: eligible.length }, 409);
	const round = entries[0].round;
	if ((input.round !== undefined && input.round !== round) || (input.previousWinners !== undefined && input.previousWinners !== previous)) {
		return c.json({ error: 'retry' }, 409);
	}
	const selected = [];
	for (let i = 0; i < count; i++) {
		const index = randomIndex(eligible.length);
		selected.push(eligible[index]);
		eligible[index] = eligible[eligible.length - 1];
		eligible.pop();
	}
	const ids = JSON.stringify(selected.map(e => e.uid));
	const firstAt = entries.reduce((next, e) => Math.max(next, (e.won_at ?? 0) + 1), Date.now());
	const note = { title: 'Você ganhou o sorteio!', body: 'Procure a equipe agora para retirar o prêmio.', url: '/sorteio', tag: 'sorteio' };
	const [draw, queued] = await db.batch([
		db.prepare(`UPDATE raffle_entries SET won_at=? + picked.key FROM json_each(?) AS picked
		 WHERE uid=picked.value AND round=? AND round=${RAFFLE_ROUND} AND won_at IS NULL
		 AND (SELECT entries FROM raffle_totals WHERE round=?)=?
		 AND (SELECT COUNT(*) FROM raffle_entries WHERE round=? AND won_at IS NOT NULL)=?`)
			.bind(firstAt, ids, round, round, entries.length, round, previous),
		db.prepare(`INSERT INTO push_outbox(endpoint,payload,expires) SELECT endpoint,?,? FROM push_subscriptions
		 WHERE changes()=? AND ?=1 AND uid IN (SELECT value FROM json_each(?))`)
			.bind(JSON.stringify(note), Date.now()+900000, count, Number(pushOn(c.env)), ids)
	]);
	if (!draw.meta.changes) return c.json({ error: 'retry' }, 409);
	if (queued.meta.changes) c.executionCtx.waitUntil(drain(c.env));
	await raffleSay(c.env, { t: 'draw', winners: selected.map(({ uid, nick }) => ({ uid, nick })) }).catch(() => {});
	const winners = selected.map(({ nick, ticket }, i) => ({ nick, ticket, drawOrder: previous+i+1 }));
	return c.json({ ...winners[0], winners, left: eligible.length });
});

// Nova rodada: quem entrou antes (num teste, por exemplo) precisa ler o QR de novo
app.post('/staff/raffle/reset', async (c) => {
	const raw = await c.req.text();
	let round: number | null = null;
	if (raw) {
		try { round = JSON.parse(raw)?.round; } catch { return c.json({ error: 'round' }, 400); }
		if (!Number.isSafeInteger(round) || round === null || round < 1) return c.json({ error: 'round' }, 400);
	}
	const result = await c.env.DB.prepare(`UPDATE settings SET value = CAST(value AS INTEGER) + 1
		WHERE key = 'raffle_round' AND (? IS NULL OR CAST(value AS INTEGER) = ?)`).bind(round, round).run();
	if (!result.meta.changes) return c.json({ error: 'retry' }, 409);
	c.executionCtx.waitUntil(raffleSay(c.env, { t: 'reset' }).catch(() => {}));
	return c.json({ ok: true });
});

export default app;
