<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { staffFetch } from '#lib/staff.ts';
	import { STAFF_AREAS, staffArea, staffAreaUrl } from '#lib/staff-areas.ts';

	let { children } = $props();
	let state = $state<'loading' | 'ready' | 'error'>('loading');
	const selected = $derived(page.url.pathname === '/equipe/qrs' ? 'qrs' : staffArea(page.url.searchParams.get('area')));

	async function check() {
		state = 'loading';
		try {
			const response = await staffFetch('session');
			if (response.ok) state = 'ready';
			else if (response.status !== 401) state = 'error';
		} catch {
			state = 'error';
		}
	}

	onMount(() => {
		try { sessionStorage.removeItem('dfc26:staff'); } catch {}
		void check();
	});
</script>

<svelte:head><title>Central da equipe | DevFest Cerrado</title></svelte:head>

{#if state === 'ready'}
	<div class="team">
		<header class="team-header">
			<div class="header-inner">
				<a href="/equipe" class="brand" aria-label="Central da equipe, voltar à visão geral">
					<span class="accent" aria-hidden="true"></span>
					<span><span class="event">DevFest Cerrado 2026</span><strong>Central da equipe</strong></span>
				</a>
				<form action="/api/staff/logout" method="post"><button class="btn sm signout" type="submit">Sair da equipe</button></form>
			</div>
		</header>
		<div class="team-grid">
			<nav aria-label="Ferramentas da equipe">
				{#each STAFF_AREAS as area (area.id)}
					<a href={staffAreaUrl(area.id)} aria-current={selected === area.id ? 'page' : undefined}>{area.label}</a>
				{/each}
			</nav>
			<main id="team-main">{@render children()}</main>
		</div>
	</div>
{:else}
	<div class="wrap load">
		{#if state === 'loading'}
			<p role="status">Confirmando acesso da equipe…</p>
		{:else}
			<p role="alert">Não deu para confirmar o acesso à área da equipe.</p>
			<button class="btn" type="button" onclick={check}>Tentar novamente</button>
		{/if}
	</div>
{/if}

<style>
	.team {
		--surface: #fff; --line: #203044; --soft-line: #dce4ef; --ink: #182538; --muted: #49586b;
		--bg: #eef3f9; --p-blue: #e2edff; --p-yellow: #fff0ba; --p-green: #d9f5e2; --p-red: #ffe1df;
		color: var(--ink); background: var(--bg); min-height: 100vh; color-scheme: light;
	}
	.team-header { color: #fff; background: #192a43; border-bottom: 3px solid #ffbf24; }
	.header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: min(100%, 1280px); padding: 15px clamp(16px, 4vw, 42px); margin: auto; }
	.brand { display: flex; align-items: center; gap: 10px; color: inherit; text-decoration: none; line-height: 1.15; }
	.brand strong { display: block; font-size: clamp(17px, 4vw, 23px); }
	.event { color: #c7d8f0; font-size: 12px; }
	.accent { display: block; width: 5px; height: 31px; background: #ffbf24; border-radius: 2px; }
	.signout { background: transparent; color: #fff; border-color: #9aacc5; white-space: nowrap; }
	.team-grid { width: min(100%, 1280px); margin: auto; display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 26px; padding: 24px clamp(16px, 4vw, 42px) 48px; }
	nav { display: grid; align-content: start; gap: 4px; }
	nav a { border-radius: 9px; padding: 10px 12px; color: var(--ink); font-weight: 550; text-decoration: none; }
	nav a[aria-current='page'] { background: #dce9fd; color: #163768; font-weight: 750; }
	nav a:hover { background: #e6edf7; }
	main { min-width: 0; }
	.load { padding-top: 32px; }
	@media (max-width: 760px) {
		.team-grid { display: block; padding-top: 0; }
		nav { display: flex; overflow-x: auto; padding-block: 10px; margin-bottom: 12px; border-bottom: 1px solid var(--soft-line); }
		nav a { flex: none; font-size: 14px; }
	}
	@media print {
		.team { background: white; }
		.team-header, nav { display: none; }
		.team-grid { display: block; width: 100%; padding: 0; }
	}
</style>
