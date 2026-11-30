// Tema escolhido pela pessoa; sem escolha é claro (pedido da organização), 'auto' segue o sistema. O script em app.html aplica antes da primeira pintura
export type Theme = 'auto' | 'light' | 'dark';
const KEY = 'dfc26:tema';

const stored = (): Theme => {
	try { const v = localStorage.getItem(KEY); return v === 'auto' || v === 'dark' ? v : 'light'; } catch { return 'light'; }
};

export const theme = $state({ value: stored() });

// A troca abre em círculo a partir do botão tocado
export function setTheme(v: Theme, from?: { x: number; y: number }) {
	theme.value = v;
	try { localStorage.setItem(KEY, v); } catch { /* armazenamento indisponível */ }
	const root = document.documentElement;
	const apply = () => {
		if (v === 'auto') root.removeAttribute('data-theme');
		else root.setAttribute('data-theme', v);
		syncThemeColor();
	};
	if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply();
	root.style.setProperty('--vt-x', `${from?.x ?? innerWidth / 2}px`);
	root.style.setProperty('--vt-y', `${from?.y ?? innerHeight / 2}px`);
	root.dataset.vt = 'theme';
	document.startViewTransition(apply).finished.finally(() => delete root.dataset.vt);
}

// A barra do navegador acompanha o fundo real, inclusive com tema forçado ou o Cerrado à noite
const SYSTEM: Record<string, string> = { '(prefers-color-scheme: light)': '#f0f0f0', '(prefers-color-scheme: dark)': '#1e1e1e' };
export function syncThemeColor() {
	const root = document.documentElement;
	const forced = root.hasAttribute('data-theme') || root.hasAttribute('data-night');
	const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
	for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) m.content = forced ? bg : SYSTEM[m.media];
}
