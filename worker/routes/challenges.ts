import { Hono } from 'hono';
import { SPEAKERS, sessionById } from '../../src/lib/content';
import { QUICK_POINTS, challengeTalks, compatibleTalks, discoveryAnswer, discoveryRound, type QuickGame } from '../../src/lib/quick-challenges';
import type { AppEnv, Ctx } from '../env';
import { attendedActivities } from '../lib/activities';
import { hmac } from '../lib/crypto';
import { networkCode } from '../lib/qr-codes';
import { invalidateRanking } from '../lib/ranking';
import { VISITOR_TICKET } from '../lib/ticket';

const app = new Hono<AppEnv>();

app.get('/me/challenges', async (c) => {
	const uid=c.get('uid');
	const me=await c.env.DB.prepare('SELECT ticket FROM registrants WHERE id=?').bind(uid).first<{ticket:string}>();
	return c.json({code:me?.ticket === VISITOR_TICKET ? null : await networkCode(c.env,uid),
		question:speakerQuestion(uid), discovery:discoveryRound(uid), activities:[...(await attendedActivities(c)).values()]});
});

function speakerQuestion(uid: number) {
	const talks = challengeTalks.filter(s => s.sp.length === 1);
	const session = talks[uid % talks.length];
	const correct = session.sp[0];
	const others = [...new Set(challengeTalks.flatMap(s => s.sp))].filter(id => SPEAKERS[id].name !== SPEAKERS[correct].name);
	const start = uid % others.length;
	const choices = [others[start], others[(start + 1) % others.length]];
	choices.splice(uid % 3, 0, correct);
	return { session: session.id, choices };
}

async function memoryDeck(c: Ctx) {
	const seed = await hmac(c.env.HMAC_KEY, 'memory-deck:' + c.get('uid'));
	const deck = ['lobo', 'tatu', 'pequi', 'lobo', 'tatu', 'pequi'];
	for (let i = deck.length - 1; i > 0; i--) {
		const j = seed.charCodeAt(i) % (i + 1);
		[deck[i], deck[j]] = [deck[j], deck[i]];
	}
	return deck;
}

app.post('/me/challenges/memory/card', async c => {
	const index = (await c.req.json().catch(() => null))?.index;
	if (!Number.isInteger(index) || index < 0 || index >= 6) return c.json({ error: 'card' }, 400);
	return c.json({ mascot: (await memoryDeck(c))[index] });
});

app.post('/me/challenges/:game', async c => {
	const game = c.req.param('game');
	const body = await c.req.json().catch(() => null);
	if (!body || !Object.hasOwn(QUICK_POINTS, game)) return c.json({ error: 'challenge' }, 400);
	const uid = c.get('uid'), db = c.env.DB;
	const pts = QUICK_POINTS[game as QuickGame];
	let plan: string[] = [];
	if (game === 'memory') {
		const pairs = body.pairs;
		const deck = await memoryDeck(c);
		if (!Array.isArray(pairs) || pairs.length !== 3 || !pairs.every(pair =>
			Array.isArray(pair) && pair.length === 2 && pair.every(i => Number.isInteger(i) && i >= 0 && i < deck.length) && deck[pair[0]] === deck[pair[1]])
			|| new Set(pairs.flat()).size !== deck.length) return c.json({ error: 'pairs' }, 400);
	} else if (game === 'speaker') {
		const question = speakerQuestion(uid);
		if (body.session !== question.session || !question.choices.includes(body.speaker)) return c.json({ error: 'question' }, 400);
		if (!sessionById(question.session)!.sp.includes(body.speaker)) return c.json({ error: 'answer' }, 422);
	} else if (game === 'itinerary') {
		if (!Array.isArray(body.sessions) || body.sessions.length !== 2) return c.json({ error: 'sessions' }, 400);
		const [a,b] = body.sessions.map((id: unknown) => challengeTalks.find(s => s.id === id));
		if (!a || !b || !compatibleTalks(a,b)) return c.json({ error: 'sessions' }, 400);
		plan = [a.id,b.id];
	} else if (!discoveryAnswer(game, body.answer, discoveryRound(uid))) {
		return c.json({error:'answer'},422);
	}
	const [credit,,state] = await db.batch([
		db.prepare(`INSERT OR IGNORE INTO scans(uid,code,kind,ref,pts,at)
		 SELECT id,?,'challenge',?,?,? FROM registrants WHERE id=? AND ticket<>?`)
			.bind('challenge-'+game,game,pts,Date.now(),uid,VISITOR_TICKET),
		db.prepare(`UPDATE registrants SET points=points+?, agenda=CASE WHEN ?='itinerary' THEN
		 (SELECT json_group_array(value) FROM (SELECT value FROM json_each(registrants.agenda) UNION ALL SELECT value FROM json_each(?) WHERE value NOT IN (SELECT value FROM json_each(registrants.agenda))))
		 ELSE agenda END WHERE id=? AND changes()=1`).bind(pts,game,JSON.stringify(plan),uid),
		db.prepare('SELECT points,ticket FROM registrants WHERE id=?').bind(uid)
	]);
	const me = state.results[0] as {points:number;ticket:string};
	if (me.ticket === VISITOR_TICKET) return c.json({ error:'visitor' },403);
	if (credit.meta.changes) invalidateRanking();
	return c.json({ pts:credit.meta.changes ? pts : 0, points:me.points });
});

export default app;
