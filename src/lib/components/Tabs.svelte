<script lang="ts">
	import { page } from '$app/state';
	import { buzz } from '#lib/haptic.ts';

	const ICONS: Record<string, string> = {
		home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
		prog: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18M7 15h3M7 18h6"/></g>',
		map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
		qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
		more: '<circle cx="5" cy="12" r="2.2" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><circle cx="19" cy="12" r="2.2" fill="currentColor"/>'
	};
	const TABS = [
		{ href: '/', label: 'Início', icon: 'home', match: ['/'] },
		{ href: '/programacao', label: 'Programação', icon: 'prog', match: ['/programacao'] },
		{ href: '/mapa', label: 'Mapa', icon: 'map', match: ['/mapa'] },
		{ href: '/qr', label: 'QR', icon: 'qr', match: ['/qr'] },
		{ href: '/mais', label: 'Mais', icon: 'more', match: ['/mais', '/palestrantes', '/organizacao', '/patrocinadores', '/perfil', '/creditos', '/sobre', '/galeria', '/sorteio', '/lojinha', '/mascote', '/mentorias', '/feedback'] }
	];
	const current = $derived(TABS.find((t) => t.match.includes(page.url.pathname))?.href);
	const idx = $derived(TABS.findIndex((t) => t.href === current));
</script>

<nav class="tabs" aria-label="Navegação principal">
	<div class="row" style:--i={idx}>
		{#if idx >= 0}<span class="pill" aria-hidden="true"></span>{/if}
		{#each TABS as t}
			<a class="tab" href={t.href} aria-current={current === t.href ? 'page' : undefined} onclick={() => current !== t.href && buzz()}>
				<span class="ico"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">{@html ICONS[t.icon]}</svg></span>{t.label}
			</a>
		{/each}
	</div>
</nav>

<style>
	.tabs {
		position: fixed; left: 0; right: 0; bottom: 0; z-index: 25; background: var(--surface); border-top: var(--stroke) solid var(--line);
		padding-bottom: env(safe-area-inset-bottom, 0px); padding-left: env(safe-area-inset-left, 0px); padding-right: env(safe-area-inset-right, 0px);
		view-transition-name: tabs;
	}
	.row { position: relative; max-width: 440px; margin: 0 auto; display: grid; grid-template-columns: repeat(5, 1fr); }
	/* Uma pílula só que desliza entre as abas com mola */
	.pill {
		position: absolute; top: 8px; left: calc(var(--i) * 20% + 10% - 26px); width: 52px; height: 30px; border-radius: 999px;
		background: var(--p-blue); border: var(--stroke) solid var(--line); transition: left 0.45s cubic-bezier(0.3, 1.45, 0.45, 1);
	}
	.tab { padding: 8px 2px 10px; display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 12px; font-weight: 500; color: var(--muted); text-decoration: none; }
	.tab { position: relative; }
	.ico { display: grid; place-items: center; width: 52px; height: 30px; }
	.tab[aria-current='page'] { color: var(--ink); }
	@media (prefers-reduced-motion: no-preference) {
		.tab[aria-current='page'] svg { animation: hop 0.5s cubic-bezier(0.3, 1.6, 0.5, 1); }
	}
	@keyframes hop { 30% { transform: translateY(-5px) scale(1.12, 0.92); } 60% { transform: translateY(1px) scale(0.96, 1.05); } }
</style>
