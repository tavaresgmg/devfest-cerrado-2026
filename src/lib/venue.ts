import type { ZoneId } from './content';

// Planta baseada no "layout mais atual" da organização (coordenadas no mesmo espaço da imagem, 1040 × 590)
export type ZoneKind = 'stage' | 'room' | 'food' | 'kids' | 'stand' | 'service' | 'wc' | 'entry';
export type Zone = { id: ZoneId; x: number; y: number; w: number; h: number; label: string; short?: string; kind: ZoneKind; info: string };

export const ZONES: Zone[] = [
	{ id: 'aberto', x: 474, y: 44, w: 396, h: 36, label: 'Espaço aberto', kind: 'room', info: 'Ao lado do auditório.' },
	{ id: 'plenaria', x: 474, y: 86, w: 396, h: 172, label: 'Auditório', kind: 'stage', info: 'Palco principal.' },
	{ id: 'banheiro2', x: 922, y: 288, w: 100, h: 110, label: 'Banheiros', kind: 'wc', info: 'Feminino, masculino e acessível.' },
	{ id: 'kids', x: 296, y: 22, w: 164, h: 56, label: 'Espaço kids', kind: 'kids', info: 'Atividades para crianças com monitores.' },
	{ id: 'wmdg', x: 96, y: 86, w: 110, h: 32, label: 'WMDG/Cyberbee', kind: 'stand', info: 'Experiência de 13 × 3 m.' },
	{ id: 'stand1', x: 221, y: 79, w: 43, h: 29, label: 'Estande SENAI', kind: 'stand', info: 'Estande do SENAI.' },
	{ id: 'stand2', x: 279, y: 79, w: 42, h: 29, label: 'Estande', kind: 'stand', info: 'Estande 3 × 2 m. Cada estande tem um QR que vale pontos.' },
	{ id: 'mentorias', x: 330, y: 86, w: 130, h: 126, label: 'Exposição Robótica', kind: 'stand', info: 'Exposição de robótica.' },
	{ id: 'lanche1', x: 132, y: 124, w: 190, h: 100, label: 'Lanche', kind: 'food', info: 'Distribuição de lanche.' },
	{ id: 'foto', x: 98, y: 176, w: 28, h: 42, label: 'Café DFC', kind: 'food', info: 'Espaço do Café DFC.' },
	{ id: 'lojinha', x: 98, y: 222, w: 34, h: 52, label: 'Lojinha', kind: 'service', info: 'Camisetas, adesivos e brindes.' },
	{ id: 'bercario', x: 50, y: 238, w: 44, h: 46, label: 'Berçário', kind: 'service', info: 'Trocador e espaço para amamentar.' },
	{ id: 'trios', x: 330, y: 222, w: 130, h: 82, label: 'Mentorias', kind: 'room', info: 'Consulte os horários e reserve sua vaga no app.' },
	{ id: 'banheiro1', x: 56, y: 296, w: 104, h: 92, label: 'Banheiros', kind: 'wc', info: 'Feminino, masculino e acessível.' },
	{ id: 'rampa', x: 8, y: 305, w: 34, h: 154, label: 'Rampa lateral', kind: 'service', info: 'Acesso lateral por rampa.' },
	{ id: 'sala40', x: 296, y: 310, w: 166, h: 106, label: 'Workshops', kind: 'room', info: 'Sessões em sala menor.' },
	{ id: 'hall', x: 226, y: 466, w: 180, h: 58, label: 'Hall de entrada', short: 'Hall', kind: 'entry', info: 'Entrada principal do evento.' },
	{ id: 'credenciamento', x: 262, y: 474, w: 130, h: 22, label: 'Credenciamento', kind: 'entry', info: 'Mostre o ingresso do Doity para retirar o crachá.' },
	{ id: 'trucks', x: 223, y: 584, w: 186, h: 46, label: 'Food trucks', kind: 'food', info: 'Na área externa, logo abaixo da entrada na planta.' },
];

export const zoneById = (id: string) => ZONES.find((z) => z.id === id);

// Caminho da entrada até a área; o lado direito passa pelo pátio coberto
export const ENTRANCE = { x: 316, y: 540 };
type Pt = { x: number; y: number };
function fromEntrance(z: Zone): Pt[] {
	const c = { x: z.x + z.w / 2, y: z.y + z.h / 2 };
	if (z.id === 'rampa') return [ENTRANCE, { x: 25, y: ENTRANCE.y }, c];
	if (z.id === 'trucks') return [ENTRANCE, c];
	if (c.x > 470 && c.y > 400) return [ENTRANCE, { x: 500, y: 548 }, { x: c.x, y: 548 }, c];
	const pts = [ENTRANCE, { x: 316, y: 456 }, { x: 276, y: 420 }, { x: 276, y: 300 }];
	if (c.x > 470) pts.push({ x: 470, y: 300 }, { x: Math.min(c.x, 860), y: 300 });
	return [...pts, c];
}
// De A para B: volta pelo caminho de A até o ponto em comum com o de B e segue por ele (sem origem, sai da entrada)
export function routeTo(to: Zone, from?: Zone) {
	const a = from ? fromEntrance(from) : [ENTRANCE], b = fromEntrance(to);
	let k = 1;
	while (k < a.length && k < b.length && a[k].x === b[k].x && a[k].y === b[k].y) k++;
	const pts = [...a.slice(k).reverse(), a[k - 1], ...b.slice(k)];
	// Ponto de virada alinhado com os vizinhos (mesmo corredor) vira linha reta, sem ir e voltar
	const i = a.length - k;
	const [p, m, n] = [pts[i - 1], pts[i], pts[i + 1]];
	if (m !== ENTRANCE && p && n && ((p.y === m.y && m.y === n.y) || (p.x === m.x && m.x === n.x))) pts.splice(i, 1);
	return 'M' + pts.map((q) => `${q.x} ${q.y}`).join(' L');
}
