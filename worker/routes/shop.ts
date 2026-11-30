import { Hono } from 'hono';
import { SHOP, couponFor } from '../../src/lib/content';
import type { AppEnv } from '../env';

const app = new Hono<AppEnv>();

app.post('/me/redeem', async (c) => {
	const item = String((await c.req.json().catch(() => null))?.item ?? ''), uid = c.get('uid'), db = c.env.DB;
	const me = await db.prepare('SELECT points FROM registrants WHERE id = ?').bind(uid).first<{ points: number }>();
	const gift = SHOP.gifts.find((g) => g.id === item), coupon = item === 'cupom' ? couponFor(me!.points) : undefined;
	if (item !== 'cupom' && !gift) return c.json({ error: 'item' }, 400);
	if (gift ? me!.points < gift.pts : !coupon) return c.json({ error: 'points' }, 409);
	const detail = coupon ? `${coupon.pct}%` : gift!.name, at = Date.now();
	const ins = await db.prepare('INSERT OR IGNORE INTO redemptions(uid, item, detail, at) VALUES (?, ?, ?, ?)').bind(uid, item, detail, at).run();
	if (!ins.meta.changes) return c.json({ error: 'done' }, 409);
	return c.json({ item, detail, at }, 201);
});

app.get('/staff/redemptions', async (c) => c.json((await c.env.DB.prepare(`SELECT r.nick, r.ticket, d.item, d.detail, d.at
 FROM redemptions d JOIN registrants r ON r.id = d.uid ORDER BY d.at DESC`).all()).results));

export default app;
