import type { Env } from '../env';

// Rodada atual do sorteio; devolve true só na primeira entrada da pessoa
export const RAFFLE_ROUND = `(SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'raffle_round')`;

// O banco guarda quem entrou e quem ganhou; o Durable Object só mantém os WebSockets e avisa todo mundo na hora.
export const raffleStub = (env: Env) => env.RAFFLE?.get(env.RAFFLE.idFromName('main'));
export async function raffleSay(env: Env, msg: unknown) {
	const res = await raffleStub(env)?.fetch('https://raffle/say', { method: 'POST', body: JSON.stringify(msg) });
	return res ? ((await res.json()) as { online: number }).online : 0;
}
