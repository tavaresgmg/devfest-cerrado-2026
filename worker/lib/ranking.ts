import { nicknameAllowed } from './nickname';
import { VISITOR_TICKET } from './ticket';

type RankingRow = { id: number; nick: string; points: number };
let rankCache: { at: number; rows: RankingRow[] } | null = null;
let rankRevision = 0;

export function invalidateRanking() {
	rankRevision++;
	rankCache = null;
}

export async function readRanking(db: D1Database) {
	if (rankCache && Date.now() - rankCache.at < 10_000) return rankCache.rows;
	const revision = rankRevision;
	const { results } = await db.prepare('SELECT id, nick, points FROM registrants WHERE nick_set = 1 AND points > 0 AND ticket <> ? ORDER BY points DESC, points_at, id').bind(VISITOR_TICKET).all<RankingRow>();
	const rows = results.filter(({ nick }) => nicknameAllowed(nick));
	if (revision === rankRevision) rankCache = { at: Date.now(), rows };
	return rows;
}

export function publicRanking(rows: RankingRow[], uid: number) {
	return rows.map(({ id, nick, points }, i) => ({ nick, points, position: i + 1, isMe: id === uid }));
}
