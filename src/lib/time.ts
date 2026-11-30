import { EVENT, type Session } from './content';

// Minutos desde a meia-noite do dia do evento; -1 antes; 1440 depois
export function realEventNow() {
	const m = Math.floor((Date.now() - EVENT.dayStart) / 60000);
	return m < 0 ? -1 : Math.min(m, 1440);
}

// Dias inteiros até o evento pelo relógio real (o modo demo da véspera conta como 1)
export const daysToEvent = () => Math.max(1, Math.ceil((EVENT.dayStart - Date.now()) / 864e5));

export const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const fmtH = (m: number) => (m % 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m / 60}h`);

export type Status = 'future' | 'current' | 'past';
export const statusAt = (s: Session, now: number): Status => (now < 0 || now < s.start ? 'future' : now >= s.end ? 'past' : 'current');
