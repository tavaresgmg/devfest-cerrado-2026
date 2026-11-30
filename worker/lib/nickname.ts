import { Profanity } from '@2toad/profanity';
import { createFilter, normalize } from 'toxibr';

const profanity = new Profanity({ languages: ['pt', 'en'], wholeWord: true, unicodeWordBoundaries: true });
profanity.addWords(['bosta']);
const brazilianFilter = createFilter({ blockDigitsOnly: false });
const results = new Map<string, boolean>();

export function nicknameAllowed(nick: string): boolean {
	const cached = results.get(nick);
	if (cached !== undefined) return cached;

	const text = nick.replace(/_/g, ' ').replace(/([\p{L}]{2}) +\d{1,3}$/u, '$1');
	const normalized = normalize(text).replace(/\b(?:[a-z] ){2,}[a-z]\b/g, (word) => word.replaceAll(' ', ''));
	const filtered = brazilianFilter(text);
	const allowed = !profanity.exists(normalized) && (
		filtered.allowed || filtered.reason === 'fuzzy_match' || filtered.reason === 'stem_match'
	);
	if (results.size >= 2048) results.clear();
	results.set(nick, allowed);
	return allowed;
}
