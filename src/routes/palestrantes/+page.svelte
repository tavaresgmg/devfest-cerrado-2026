<script lang="ts">
	import { SESSIONS, SPEAKERS } from '#lib/content.ts';
	import { openSheet } from '#lib/store.svelte.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import SpeakerAvatar from '#lib/components/SpeakerAvatar.svelte';

	// Keynotes no topo, na ordem da planilha; os demais em ordem alfabética.
	const keynote = new Set(SESSIONS.filter((s) => s.keynote || s.track === 'geral').flatMap((s) => s.sp));
	const ids = Object.keys(SPEAKERS).sort((a, b) => keynote.has(a) || keynote.has(b)
		? +keynote.has(b) - +keynote.has(a)
		: SPEAKERS[a].name.localeCompare(SPEAKERS[b].name, 'pt-BR'));
</script>

<TopBar back />
<div class="screen wrap">
	<h1 class="page-title">Palestrantes</h1>
	<div class="people">
		{#each ids as id}
			{@const p = SPEAKERS[id]}
			<button class="person" onclick={() => openSheet({ type: 'speaker', id })}>
				<SpeakerAvatar speaker={p} />
				<span><b>{p.name}</b><br /><span class="small muted">{p.role}</span></span>
			</button>
		{/each}
	</div>
</div>

<style>
	.people { display: flex; flex-direction: column; gap: 8px; }
	.person { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: center; padding: 10px 12px; border-radius: 18px; border: var(--stroke) solid var(--line); background: var(--surface); text-align: left; width: 100%; overflow-wrap: anywhere; }
</style>
