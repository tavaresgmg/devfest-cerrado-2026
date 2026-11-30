import { Hono } from 'hono';
import { CREATOR_BONUS_ID, POINTS } from '../../src/lib/content';
import type { AppEnv, Ctx } from '../env';
import type { CodeInfo } from '../keys';
import { eventNow } from '../lib/event-clock';
import { checkIn } from '../lib/mentorships';
import { award, mascotReward } from '../lib/points';
import { eventCodes, mentorshipCode, networkCode } from '../lib/qr-codes';
import { RAFFLE_ROUND, raffleSay } from '../lib/raffle';
import { invalidateRanking } from '../lib/ranking';
import { VISITOR_TICKET } from '../lib/ticket';

const app = new Hono<AppEnv>();

async function connectPeer(c: Ctx, code: string) {
	const uid=c.get('uid'), db=c.env.DB, peer=Number(/^n-(\d+)-/.exec(code)?.[1]);
	if (!Number.isSafeInteger(peer) || code !== await networkCode(c.env,peer)) return c.json({ok:false,reason:'unknown'});
	const unavailable = (label:string) => c.json({ok:false,reason:'network',label});
	if (peer===uid) return unavailable('Mostre seu QR a outra pessoa.');
	if (eventNow(c)<0 || eventNow(c)>=1440) return unavailable('Os encontros valem no dia do evento.');
	const at=Date.now();
	const [pair,,,state]=await db.batch([
		db.prepare(`INSERT OR IGNORE INTO scans(uid,code,kind,ref,pts,at)
			SELECT ?,?,'network',?,15,? WHERE (SELECT COUNT(*) FROM registrants WHERE id IN (?,?) AND ticket<>?)=2
			AND NOT EXISTS (SELECT uid FROM scans WHERE kind='network' AND uid IN (?,?) GROUP BY uid HAVING COUNT(*)>=5)`)
			.bind(uid,'peer-'+peer,String(peer),at,uid,peer,VISITOR_TICKET,uid,peer),
		db.prepare("INSERT INTO scans(uid,code,kind,ref,pts,at) SELECT ?,?,'network',?,15,? WHERE changes()=1")
			.bind(peer,'peer-'+uid,String(uid),at),
		db.prepare('UPDATE registrants SET points=points+15 WHERE changes()=1 AND id IN (?,?)').bind(uid,peer),
		db.prepare('SELECT points, EXISTS(SELECT 1 FROM scans WHERE uid=? AND code=?) AS paired FROM registrants WHERE id=?').bind(uid,'peer-'+peer,uid)
	]);
	const row=state.results[0] as {points:number;paired:number};
	if (!pair.meta.changes) return unavailable(row.paired ? 'Vocês já ganharam os pontos deste encontro.' : 'Cada pessoa pode pontuar com até cinco colegas. Use uma conta de participante.');
	invalidateRanking();
	return c.json({ok:true,kind:'network',ref:String(peer),pts:15,points:row.points,label:'Encontro registrado. Cada pessoa ganhou 15 pontos.'});
}

async function scanRaffle(c: Ctx, code: string, closing: boolean) {
	const db = c.env.DB, uid = c.get('uid'), at = Date.now();
	const bonusOpen = closing && eventNow(c) >= 17 * 60 + 30;
	const [entry, bonus, , total] = await db.batch([
		db.prepare(`INSERT OR IGNORE INTO raffle_entries(round,uid,at) VALUES (${RAFFLE_ROUND},?,?)`).bind(uid,at),
		db.prepare(`INSERT OR IGNORE INTO scans(uid,code,kind,ref,pts,at)
		 SELECT ?,?,'fim',NULL,?,? WHERE ?=1`).bind(uid,code,POINTS.fim,at,Number(bonusOpen)),
		db.prepare('UPDATE registrants SET points=points+? WHERE id=? AND changes()=1').bind(POINTS.fim,uid),
		db.prepare('SELECT points FROM registrants WHERE id=?').bind(uid)
	]);
	if (entry.meta.changes) c.executionCtx.waitUntil(raffleSay(c.env, { t:'entry' }).catch(() => {}));
	const pts = bonus.meta.changes ? POINTS.fim : 0;
	if (pts) invalidateRanking();
	const kind = bonusOpen && (pts || !entry.meta.changes) ? 'fim' : 'sorteio';
	const label = closing && !bonusOpen ? 'Leia este QR de novo a partir das 17h30 para receber os 100 pontos do encerramento.' : undefined;
	if (!entry.meta.changes && !pts) return c.json({ok:false,reason:'dup',kind,ref:null,label});
	return c.json({ok:true,kind,ref:null,label,pts,points:(total.results[0] as {points:number}).points});
}

app.post('/me/scan', async (c) => {
	const raw = String((await c.req.json().catch(() => null))?.code ?? '').trim();
	const scanned = raw.split('/').pop()!.split('?')[0].toLowerCase();
	if (scanned.startsWith('n-')) return connectPeer(c,scanned);
	const { codes, printedAliases } = await eventCodes(c.env);
	const code = printedAliases.get(scanned) ?? scanned;
	const uid = c.get('uid'), db = c.env.DB;
	let info: CodeInfo | undefined = codes[code];
	if (!info && code.startsWith('mt-')) {
		const { results } = await db.prepare('SELECT id FROM mentorships WHERE active = 1').all<{ id: string }>();
		for (const m of results) if ((await mentorshipCode(c.env, m.id)) === code) { info = { kind: 'mentoria', mentorship: m.id }; break; }
	}
	// Feedback rende pontos apenas por envio autenticado, não por compartilhar um QR.
	if (!info || info.kind === 'feedback') return c.json({ ok: false, reason: 'unknown' });
	if (info.kind === 'sorteio' || info.kind === 'fim') return scanRaffle(c,code,info.kind === 'fim');
	const now = eventNow(c);
	if (now < 0 && info.kind !== 'sessao' && info.kind !== 'mentoria') return c.json({ ok: false, reason: 'early' });

	let ref: string | null = null, pts: number, label: string | undefined;
	if (info.kind === 'mascote') {
		ref = info.mascot;
		pts = POINTS.mascote;
		if (ref === CREATOR_BONUS_ID) label = 'Bônus dos créditos';
	}
	else if (info.kind === 'estande') { ref = info.stand; pts = POINTS.estande; }
	else if (info.kind === 'espaco') { ref = info.space; pts = POINTS.espaco; }
	else if (info.kind === 'sessao') {
		ref = info.session; pts = POINTS.sessao;
	} else if (info.kind === 'mentoria') {
		return checkIn(c, info.mentorship, 'qr');
	} else return c.json({ok:false,reason:'unknown'});

	const insert = db.prepare('INSERT OR IGNORE INTO scans (uid, code, kind, ref, pts, at) VALUES (?, ?, ?, ?, ?, ?)')
		.bind(uid, code, info.kind, ref, pts, Date.now());
	if (info.kind === 'sessao') {
		const [scan, , reward, , total] = await db.batch([
			insert,
			db.prepare('UPDATE registrants SET points=points+? WHERE id=? AND changes()=1').bind(pts,uid),
			...await mascotReward(c, info.session, 'sessao'),
			db.prepare('SELECT points FROM registrants WHERE id=?').bind(uid)
		]);
		if (!scan.meta.changes) return c.json({ ok: false, reason: 'dup', kind: info.kind, ref });
		invalidateRanking();
		return c.json({ ok: true, kind: info.kind, ref, mascot: (reward.results[0] as { ref: string } | undefined)?.ref,
			pts: pts + (reward.results.length ? POINTS.mascote : 0), points: (total.results[0] as { points: number }).points });
	}
	const ins = await insert.run();
	if (!ins.meta.changes) return c.json({ ok: false, reason: 'dup', kind: info.kind, ref, label });
	return c.json({ ok: true, kind: info.kind, ref, label, pts, points: await award(c, pts) });
});

// Espaço que não tem QR físico: a cabine pontua na primeira vez em que é aberta pelo app, no dia do evento
app.post('/me/visit', async (c) => {
	const place = String((await c.req.json().catch(() => null))?.place ?? '');
	if (place !== 'cabine') return c.json({ error: 'place' }, 400);
	if (eventNow(c) < 0) return c.json({ ok: false, reason: 'early' });
	const ins = await c.env.DB.prepare('INSERT OR IGNORE INTO scans (uid, code, kind, ref, pts, at) VALUES (?, ?, ?, ?, ?, ?)')
		.bind(c.get('uid'), 'visit-' + place, 'espaco', place, POINTS.espaco, Date.now()).run();
	if (!ins.meta.changes) return c.json({ ok: false, reason: 'dup', kind: 'espaco', ref: place });
	return c.json({ ok: true, kind: 'espaco', ref: place, pts: POINTS.espaco, points: await award(c, POINTS.espaco) });
});

export default app;
