<script lang="ts">
	import { LINKS, ORGANIZERS } from '#lib/content.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import SpeakerAvatar from '#lib/components/SpeakerAvatar.svelte';
</script>

<TopBar back />
<div class="screen wrap">
	<h1 class="page-title">Organização</h1>
	<a class="community" href={LINKS.community} target="_blank" rel="noopener noreferrer">
		<span><b>GDG Goiânia</b><span class="small muted">A comunidade que faz o DevFest Cerrado. Conheça e participe dos próximos encontros.</span></span>
		<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
	</a>
	<div class="people">
		{#each ORGANIZERS as person (person.name)}
			<div class="person">
				<SpeakerAvatar speaker={person} />
				<span><b>{person.name}</b><br /><span class="small muted">Comitê organizador</span></span>
			</div>
		{/each}
	</div>
</div>

<style>
	.community { display: grid; grid-template-columns: 1fr auto; gap: 12px; align-items: center; padding: 14px 16px; border: var(--stroke) solid var(--line); border-radius: 20px; background: var(--p-blue); text-decoration: none; }
	.community span { display: flex; flex-direction: column; gap: 2px; }
	.people { display: flex; flex-direction: column; gap: 8px; }
	.person { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: center; padding: 10px 12px; border-radius: 18px; border: var(--stroke) solid var(--line); background: var(--surface); }
</style>
