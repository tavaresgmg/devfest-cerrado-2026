import { MASCOTS, SESSIONS, type TrackId, type Session } from './content';

export const QUICK_POINTS = { memory: 40, speaker: 30, itinerary: 25, stand: 25, track: 20, timeline: 25, poster: 30 } as const;
export type QuickGame = keyof typeof QUICK_POINTS;
export type SpeakerQuestion = { session: string; choices: string[] };
export const challengeTalks = SESSIONS.filter(s => s.track !== 'geral' && s.track !== 'workshops' && s.sp.length > 0);
export function compatibleTalks(a: Session, b: Session) {
	return a.track !== b.track && (a.end <= b.start || b.end <= a.start);
}

export const QUICK_TOTAL = Object.values(QUICK_POINTS).reduce((sum, points) => sum + points, 0);
export const standAreas = ['wmdg', 'mentorias', 'sala40'] as const;
export type DiscoveryRound = {
	stand: typeof standAreas[number];
	talk: string;
	hint: string;
	tracks: TrackId[];
	mascots: string[];
	tiles: number[];
};

export function discoveryRound(uid: number): DiscoveryRound {
	const talk = challengeTalks[uid % challengeTalks.length];
	const hint = challengeTalks.find(s => s.track === talk.track && s.id !== talk.id);
	const others = [...new Set(challengeTalks.map(s => s.track))].filter(track => track !== talk.track);
	const tracks = [others[uid % others.length], others[(uid + 1) % others.length]];
	tracks.splice(uid % 3, 0, talk.track);
	const mascots = [0, 1, 3].map(offset => MASCOTS[(uid + offset) % MASCOTS.length]).sort((a,b) => a.year-b.year);
	const tiles = [[2,0,3,1], [3,2,0,1], [1,3,0,2]];
	const order = [[1,2,0], [2,1,0], [1,0,2], [2,0,1], [0,2,1]][uid % 5];
	return { stand: uid % 2 ? 'mentorias' : 'wmdg', talk: talk.id, hint: hint?.id ?? talk.id, tracks,
		mascots: order.map(i => mascots[i].id), tiles: tiles[uid % tiles.length] };
}

export function discoveryAnswer(game: string, answer: unknown, round: DiscoveryRound) {
	if (game === 'stand') return answer === round.stand;
	if (game === 'track') return answer === challengeTalks.find(s => s.id === round.talk)?.track;
	if (!Array.isArray(answer)) return false;
	if (game === 'timeline') {
		const sorted = MASCOTS.filter(m => round.mascots.includes(m.id)).sort((a,b) => a.year-b.year);
		return answer.length === sorted.length && sorted.every((m,i) => answer[i] === m.id);
	}
	if (game !== 'poster' || !answer.length || answer.length > 256) return false;
	const tiles = [...round.tiles];
	for (const swap of answer) {
		if (!Array.isArray(swap) || swap.length !== 2 || swap[0] === swap[1] ||
			!swap.every(i => Number.isInteger(i) && i >= 0 && i < tiles.length)) return false;
		const [a,b] = swap;
		[tiles[a],tiles[b]] = [tiles[b],tiles[a]];
	}
	return tiles.every((tile,i) => tile === i);
}
