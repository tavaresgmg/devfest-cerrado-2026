<script lang="ts">
	import TopBar from '#lib/components/TopBar.svelte';
	import MascotSticker from '#lib/components/MascotSticker.svelte';
	import { MASCOTS, MASCOT_ARCHIVE } from '#lib/content.ts';
	import { hasScan } from '#lib/store.svelte.ts';

	const collected = $derived(MASCOTS.filter((mascot) => hasScan('mascote', mascot.id)));
	const complete = $derived(collected.length === MASCOTS.length);
	const editions = $derived([
		...collected.map((mascot) => ({ id: mascot.id, label: String(mascot.year), name: mascot.name })),
		...(complete ? MASCOT_ARCHIVE : [])
	].sort((a, b) => b.label.localeCompare(a.label)));
</script>

<svelte:head><title>Mascotes das edições | DevFest Cerrado</title></svelte:head>

<TopBar back />
<div class="screen wrap">
	<h1 class="page-title">Mascotes das edições</h1>
	{#if !complete}
		<p class="small muted">Resgate os seis mascotes pelos QR Codes do evento para abrir o acervo histórico.</p>
	{/if}
	{#if editions.length}
		<ul class="editions">
			{#each editions as edition (edition.id)}
				<li>
					<MascotSticker artId={edition.id} size={154} idle />
					<h2>{edition.name}</h2>
					{#if edition.label}<p class="small muted">{edition.label}</p>{/if}
				</li>
				{#if edition.id === 'tatu'}
					<li>
						<MascotSticker artId="tatu-2" size={154} idle />
						<h2>Tatu-canastra enrolado</h2>
						<p class="small muted">{edition.label}</p>
					</li>
				{/if}
			{/each}
		</ul>
	{/if}
</div>

<style>
	.editions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 12px 0; padding: 0; list-style: none; }
	.editions li {
		display: grid; justify-items: center; align-content: start; gap: 2px; min-width: 0; padding: 5px 6px 10px;
		border: var(--stroke) solid var(--soft-line); border-radius: 16px; background: var(--surface); text-align: center;
	}
	h2 { margin: 0; font-size: clamp(13px, 3.7vw, 16px); }
	p { margin: 0; }
</style>
