export type RankingEntry = { nick: string; points: number; position: number; isMe: boolean };
export type Ranking = { top: RankingEntry[]; rank: number | null };

export function normalizeRankingSearch(value: string): string {
	return value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
}
