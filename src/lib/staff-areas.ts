export const STAFF_AREAS = [
	{ id: 'inicio', label: 'Visão geral' },
	{ id: 'credenciamento', label: 'Credenciamento' },
	{ id: 'ranking', label: 'Ranking' },
	{ id: 'sorteio', label: 'Sorteio' },
	{ id: 'mentorias', label: 'Mentorias e workshops' },
	{ id: 'lojinha', label: 'Lojinha' },
	{ id: 'posts', label: 'Posts' },
	{ id: 'mascote', label: 'Nome do mascote' },
	{ id: 'avisos', label: 'Avisos' },
	{ id: 'qrs', label: 'QR Codes' }
] as const;

export type StaffArea = (typeof STAFF_AREAS)[number]['id'];

export function staffArea(value: string | null): StaffArea {
	return STAFF_AREAS.find(({ id }) => id === value)?.id ?? 'inicio';
}

export function staffAreaUrl(area: StaffArea) {
	if (area === 'inicio') return '/equipe';
	if (area === 'qrs') return '/equipe/qrs';
	return '/equipe?area=' + area;
}
