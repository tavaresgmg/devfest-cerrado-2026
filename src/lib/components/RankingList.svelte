<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { staffFetch } from '#lib/staff.ts';
	let { staff = false }: { staff?: boolean } = $props();
	import { normalizeRankingSearch, type RankingEntry } from '#lib/ranking.ts';
	import { api } from '#lib/store.svelte.ts';

	const pageSize = 25;
	let entries = $state<RankingEntry[]>([]);
	let query = $state('');
	let page = $state(0);
	let loading = $state(true);
	let failed = $state(false);

	const mine = $derived(entries.find((entry) => entry.isMe));
	const indexed = $derived(entries.map((entry) => ({ entry, name: normalizeRankingSearch(entry.nick) })));
	const matches = $derived.by(() => {
		const term = normalizeRankingSearch(query);
		return indexed.filter(({ name }) => name.includes(term)).map(({ entry }) => entry);
	});
	const pages = $derived(Math.max(1, Math.ceil(matches.length / pageSize)));
	const shown = $derived(matches.slice(page * pageSize, (page + 1) * pageSize));

	async function load() {
		loading = true;
		failed = false;
		try {
			if (staff) {
				const res = await staffFetch('ranking');
				if (!res.ok) throw new Error();
				entries = (await res.json()).entries;
			} else entries = (await api<{ entries: RankingEntry[] }>('/me/ranking')).entries;
			page = Math.min(page, pages - 1);
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	async function findMyPosition() {
		if (!mine) return;
		query = '';
		page = Math.floor((mine.position - 1) / pageSize);
		await tick();
		document.getElementById('my-ranking-row')?.focus();
	}

	onMount(() => { void load(); });
</script>

<div class:screen={!staff} class:wrap={!staff}>
	<div class="sec-h">
		<h1 class="page-title">Ranking</h1>
		<p class="small muted">A classificação é simbólica, sem premiação.</p>
		<button class="btn sm" onclick={load} disabled={loading}>Atualizar</button>
	</div>
	{#if mine}
		<section class="my-position" aria-label="Sua posição">
			<div><span class="small">Sua posição</span><strong class="time">{mine.position}º <span>{mine.points} pts</span></strong></div>
			<button class="btn sm" onclick={findMyPosition}>Ver na lista</button>
		</section>
	{/if}
	<section class="sec" aria-label="Classificação geral">
		<label for="ranking-search">Buscar por apelido</label>
		<input id="ranking-search" class="input" type="search" maxlength="20" placeholder="Digite um apelido" bind:value={query} oninput={() => (page = 0)} />
		{#if failed}<p role="alert" class="small">Não deu para atualizar o ranking. Tente novamente.</p>{/if}
		{#if loading && !entries.length}
			<p role="status">Carregando ranking…</p>
		{:else if !entries.length && !failed}
			<p>Assim que alguém pontuar, o ranking aparece aqui.</p>
		{:else if entries.length && !matches.length}
			<p role="status">Nenhum apelido encontrado.</p>
		{:else if shown.length}
			<div class="columns small muted" aria-hidden="true"><span>Pos.</span><span>Apelido</span><span>Pontos</span></div>
			<ol class="list rows" aria-label="Participantes por pontuação">
				{#each shown as entry (entry.position)}
					<li class:mine={entry.isMe} id={entry.isMe ? 'my-ranking-row' : undefined} tabindex="-1" value={entry.position}>
						<span class="time">{entry.position}º</span>
						<span class="alias">{entry.nick}{#if entry.isMe}<small>(você)</small>{/if}</span>
						<strong class="time">{entry.points}</strong>
					</li>
				{/each}
			</ol>
			{#if pages > 1}
				<nav class="pagination" aria-label="Páginas do ranking">
					<button class="btn sm" onclick={() => page--} disabled={page === 0}>Anterior</button>
					<span class="small" aria-live="polite">{page + 1} de {pages}</span>
					<button class="btn sm" onclick={() => page++} disabled={page + 1 === pages}>Próxima</button>
				</nav>
			{/if}
		{/if}
	</section>
</div>

<style>
	.my-position { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; padding: 14px 16px; border: var(--stroke) solid var(--line); border-radius: 16px; background: var(--p-yellow); }
	.my-position strong { display: block; font-size: 26px; line-height: 1.1; }
	.my-position strong span { font-size: 16px; }
	label { font-weight: 650; }
	.columns, li { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 10px 12px; }
	.columns { padding-block: 0; }
	.rows { margin: 0; padding: 0; list-style: none; }
	li.mine { background: var(--p-yellow); }
	li:focus { outline: 2px solid var(--blue); outline-offset: -3px; }
	.alias { overflow-wrap: anywhere; }
	.alias small { margin-inline-start: 4px; }
	.pagination { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
</style>
