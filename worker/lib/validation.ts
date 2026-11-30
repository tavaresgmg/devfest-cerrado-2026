export function cpfValid(d: string) {
	if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
	const dv = (n: number) => {
		let s = 0;
		for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i);
		const r = (s * 10) % 11;
		return r === 10 ? 0 : r;
	};
	return dv(9) === +d[9] && dv(10) === +d[10];
}

export const cleanText = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');
export const cleanNick = (v: unknown) => cleanText(v, 20);

// Telefone só com DDD + número: tira +55 e zero à esquerda para bater com a lista exportada
export const phoneDigits = (v: unknown) => {
	let d = String(v ?? '').replace(/\D/g, '').replace(/^0+/, '');
	if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
	return d;
};
