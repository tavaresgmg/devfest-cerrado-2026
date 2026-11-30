<script lang="ts">
	import { goto } from '$app/navigation';
	import { app, toast } from '#lib/store.svelte.ts';
	import Chevrons from './Chevrons.svelte';
	import { setTheme, theme } from '#lib/theme.svelte.ts';

	let { back = false }: { back?: boolean } = $props();

	function toggleTheme(e: MouseEvent) {
		const dark = getComputedStyle(document.documentElement).colorScheme === 'dark';
		setTheme(dark ? 'light' : 'dark', { x: e.clientX, y: e.clientY });
	}

	// Easter egg: 7 toques no logo em até 3 s abrem os créditos
	let taps: number[] = [];
	function tapLogo() {
		const t = Date.now();
		taps = [...taps.filter((x) => t - x < 3000), t];
		if (taps.length === 4) toast('Continue…');
		if (taps.length >= 7) {
			taps = [];
			goto('/creditos');
		} else if (taps.length === 1) goto('/');
	}
</script>

<header class="top wrap">
	{#if back}
		<button class="back" onclick={() => history.back()}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>Voltar</button>
	{:else}
		<button class="brand" onclick={tapLogo} aria-label="Início"><Chevrons /><span>DevFest Cerrado <span class="yr">2026</span></span></button>
	{/if}
	<span class="grow"></span>
	{#if app.offline}<span class="off" role="status" aria-label="Sem conexão" title="Sem conexão"></span>{/if}
	<nav class="actions" aria-label="Acesso rápido">
		<a class="icon" href="/feedback" aria-label="Dar feedback" title="Dar feedback">
			<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<path d="M10 4H5a2 2 0 0 0-2 2v15l4-4h12a2 2 0 0 0 2-2v-5" />
				<path d="m16 3 5 5m-8 3 7-7a2.12 2.12 0 0 0-3-3l-7 7-1 4 4-1Z" />
			</svg>
		</a>
		<button class="icon" aria-label={theme.value === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} title={theme.value === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'} onclick={toggleTheme}>
			{#if theme.value === 'dark'}
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
					<circle cx="12" cy="12" r="4" />
					<path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
				</svg>
			{:else}
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
				</svg>
			{/if}
		</button>
	</nav>
</header>

<style>
	.top { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 20; background: var(--bg); display: flex; align-items: center; gap: 4px; padding-block: 8px; }
	.actions { display: flex; flex: none; }
	.icon { width: 44px; height: 44px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: none; text-decoration: none; }
	.icon:hover { background: var(--surface); }
	.brand { display: flex; align-items: center; gap: 6px; white-space: nowrap; font-weight: 700; font-size: 17px; font-stretch: 95%; background: none; border: 0; padding: 0; min-height: 44px; }
	@media (max-width: 390px) { .yr { display: none; } .brand { font-size: 16px; } }
	.back { display: inline-flex; align-items: center; gap: 6px; background: none; border: 0; padding: 6px 0; font-weight: 500; }
	.yr { font-weight: 500; color: var(--muted); }
	.grow { flex: 1; }
	.off { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--err); }
</style>
