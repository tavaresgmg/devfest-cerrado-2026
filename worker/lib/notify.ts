import type { Ctx, Env } from '../env';
import { drain, enqueue, type Note } from '../push';

// Sem as chaves VAPID configuradas, tudo aqui vira "indisponível" e o resto do app segue igual.
export const pushOn = (env: Env) => !!(env.VAPID_PRIVATE && env.VAPID_PUBLIC);
export async function notify(c: Ctx, uid: number | null, note: Note, ttlMin: number) {
	if (!pushOn(c.env)) return 0;
	const n = await enqueue(c.env.DB, uid, note, ttlMin);
	if (n) c.executionCtx.waitUntil(drain(c.env));
	return n;
}
