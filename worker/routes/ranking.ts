import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { publicRanking, readRanking } from '../lib/ranking';

const app = new Hono<AppEnv>();

app.get('/staff/ranking', async (c) => c.json({ entries: publicRanking(await readRanking(c.env.DB), 0) }));

app.get('/me/ranking', async (c) => c.json({ entries: publicRanking(await readRanking(c.env.DB), c.get('uid')) }));

export default app;
