import schedule from './schedule.json';
// Conteúdo público do evento, importado da planilha da organização.
// Compartilhado entre o app e o Worker. Nada secreto aqui (códigos e respostas ficam em worker/keys.ts).

export const EVENT = {
	name: 'DevFest Cerrado',
	year: 2026,
	date: '2026-11-28',
	dateLabel: 'Sábado, 28 de novembro',
	city: 'Goiânia',
	hashtag: '#DevFestCerrado',
	// Meia-noite de 28/11/2026 em Goiânia (UTC-3) em epoch ms
	dayStart: Date.UTC(2026, 10, 28, 3, 0)
};

export type TrackId = 'ia' | 'web' | 'cloud' | 'seguranca' | 'carreira' | 'workshops' | 'geral';
// Nomes das trilhas vêm do cabeçalho da grade na planilha.
export const TRACKS: Record<TrackId, string> = { ...schedule.tracks, geral: 'Geral' };
export const TALK_TRACKS: TrackId[] = ['ia', 'cloud', 'seguranca', 'web', 'carreira', 'workshops'];

export type ZoneId =
	| 'plenaria' | 'aberto' | 'kids' | 'stand1' | 'stand2' | 'wmdg' | 'mentorias' | 'trios' | 'lanche1'
	| 'lojinha' | 'foto' | 'desc1' | 'sala40' | 'palestrantes' | 'credenciamento' | 'hall'
	| 'banheiro1' | 'banheiro2' | 'bercario' | 'rampa' | 'trucks';

export const ROOMS = Array.from(new Set(schedule.sessions.map((s) => s.room)));
export const ROOM_ZONE: Record<string, ZoneId> = {
	'Auditório': 'plenaria',
	'Workshops': 'sala40',
	'Salão': 'sala40',
	'Mentorias': 'trios',
	'Espaço aberto': 'aberto',
	'Credenciamento': 'credenciamento',
	'Lanche': 'lanche1',
	'Food trucks': 'trucks'
};

export type Speaker = { name: string; role: string; color: string; bio: string; photo?: string; photoPosition?: string; links: { label: string; url: string }[] };
export const SPEAKERS: Record<string, Speaker> = schedule.speakers;

export const ORGANIZERS = [
	{ name: 'Bruna' },
	{ name: 'Dani' },
	{ name: 'Diego Sampaio' },
	{ name: 'Guilherme Tavares', photo: '/img/guilherme.webp' },
	{ name: 'Jamilly' },
	{ name: 'Joyce' },
	{ name: 'Suellen Bastos' },
	{ name: 'Wendel' }
].map((person) => ({ ...person, color: 'var(--p-green)' }));

export type Quiz = { q: string; o: string[] }[];
export type Session = { id: string; start: number; end: number; title: string; track: TrackId; room: string; sp: string[]; desc: string; keynote?: boolean; quiz?: Quiz };

export const SCHEDULE_SOURCE = schedule.source;
export const SESSIONS: Session[] = schedule.sessions as Session[];
export const sessionById = (id: string) => SESSIONS.find((s) => s.id === id);

export type Mascot = { id: string; year: number; name: string; art: 'o' | 'a'; line: string; source?: string };
export const CREATOR_BONUS_ID = 'criador';
export const MASCOTS: Mascot[] = [
	{ id: 'tatu', year: 2026, name: 'Tatu-canastra', art: 'o', line: 'Mascote oficial do DevFest Cerrado 2026.' },
	{ id: 'lobo', year: 2025, name: 'Lobo Caramelo', art: 'o', line: 'Mascote oficial do DevFest Cerrado 2025.', source: 'https://www.instagram.com/devfest_cerrado/reel/DSnhj8dAdJ-/' },
	{ id: 'arara', year: 2024, name: 'Violeiro dos 10 anos', art: 'o', line: 'Mascote da edição de 10 anos do DevFest Cerrado.' },
	{ id: 'pequi', year: 2023, name: 'Pamonha', art: 'a', line: 'Android vestido de pamonha na edição de 2023.' },
	{ id: 'tamandua', year: 2022, name: 'Queijo', art: 'o', line: 'Mascote de queijo da edição de 2022.' },
	{ id: 'seriema', year: 2016, name: 'Violeiro de 2016', art: 'o', line: 'Android caipira com chapéu e violão da edição de 2016.' }
];
export const REGULAR_MASCOT_IDS = MASCOTS.map((mascot) => mascot.id);

export const MASCOT_ARCHIVE = [
	{ id: '2018', label: '2018', name: 'Android e dinossauro' },
	{ id: '2017', label: '2017', name: 'Dupla caipira' },
	{ id: 'onca', label: '', name: 'Onça-pintada' }
];

export const STANDS = [
	{ id: 'gdg', name: 'Estande GDG Goiânia' },
	{ id: 'wtm', name: 'Women Techmakers' },
	{ id: 'flutter', name: 'Comunidade Flutter Goiás' },
	{ id: 'wmdg', name: 'WMDG' },
	{ id: 'fiap', name: 'FIAP' },
	{ id: 'senai', name: 'SESI/SENAI' },
	{ id: 'robotica', name: 'Exposição de Robótica' },
	{ id: 'portera', name: 'Portera' },
	{ id: 'credenciamento', name: 'Credenciamento' }
];

// Espaços do evento que também pontuam. A cabine conta ao abrir pelo app; os outros têm QR no local.
export const SPACES = [
	{ id: 'cabine', name: 'Cabine de fotos' },
	{ id: 'lojinha', name: 'Lojinha' },
	{ id: 'mentorias', name: 'Área de mentorias' }
];

export const SPONSORS: { tier: string; color: string; cols: number; items: { n: string; image: string; url?: string }[] }[] = [
 { tier: 'Master', color: 'var(--blue)', cols: 1, items: [{ n: 'Google', image: '/img/sponsors/google.png', url: 'https://developers.google.com/' }] },
 { tier: 'Ouro', color: 'var(--yellow)', cols: 2, items: [{ n: 'SESI/SENAI', image: '/img/sponsors/sesi-senai.png' }, { n: 'Forlex', image: '/img/sponsors/forlex.png' }] },
 { tier: 'Prata', color: 'var(--green)', cols: 2, items: [{ n: 'FIAP', image: '/img/sponsors/fiap.png' }, { n: 'Escola do Futuro', image: '/img/sponsors/escolaDoFuturo.webp' }] },
 { tier: 'Parceiros', color: 'var(--p-blue)', cols: 2, items: [
  { n: 'Fonseca', image: '/img/sponsors/fonseca.webp' },
  { n: 'Cyber Bee', image: '/img/sponsors/cyberBee.webp' },
  { n: 'WMDG', image: '/img/sponsors/wmdg.webp' },
  { n: 'Viajadoras', image: '/img/sponsors/viajadoras.webp' },
  { n: 'Red Bull', image: '/img/sponsors/redBull.webp' }
 ] }
];

export const POINTS = { mascote: 50, sessao: 20, mentoria: 20, quiz: 10, estande: 15, espaco: 10, post: 30, feedback: 30, fim: 100 } as const;
// Selo de explorador: ler QR de sessões em pelo menos este número de trilhas
export const EXPLORER_TRACKS = 3;

// Mentorias: pré-confirmação abre N min antes; check-in por QR vale de N min antes até o fim;
// vaga confirmada sem check-in N min depois do início é liberada para a fila.
export const MENTORSHIP = { confirmFrom: 5, checkinBefore: 10, noShowAfter: 10 } as const;

// Lojinha: os pontos não são gastos (o ranking não muda); cada pessoa usa um cupom e retira cada brinde uma vez.
export const SHOP = {
	coupons: [{ pts: 800, pct: 15 }, { pts: 1200, pct: 25 }],
	gifts: [{ id: 'adesivos', name: 'Pack de figurinhas', pts: 1000 }]
} as const;
export const couponFor = (points: number) => [...SHOP.coupons].reverse().find((c) => points >= c.pts);
export const MAX_POSTS = 3;

export const LINKS = {
	feedback: '/feedback',
	mentoria: '/mentorias',
	gallery: 'https://whelydameira.com/devfestcerrado',
 galleryAuthor: 'https://www.linkedin.com/in/whelyda-meira',
 conduta: 'https://developers.google.com/community/gdg/code-of-conduct',
	community: 'https://gdg.community.dev/gdg-goiania/',
	author: 'https://www.linkedin.com/in/tavaresgmg/'
};

export const AUTHOR = 'Guilherme Tavares';
