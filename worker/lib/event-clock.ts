import { EVENT } from '../../src/lib/content';
import type { Ctx } from '../env';

// Minutos desde a meia-noite do dia do evento; -1 antes do dia; 1440 depois.
export function eventNow(c: Ctx) {
	const demo = c.req.header('x-demo-now');
	if (c.env.DEMO === '1' && demo) return +demo;
	const m = Math.floor((Date.now() - EVENT.dayStart) / 60000);
	return m < 0 ? -1 : Math.min(m, 1440);
}
