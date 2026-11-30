<script lang="ts">
	import { app, rate } from '#lib/store.svelte.ts';

	let { sid, title }: { sid: string; title: string } = $props();
	const value = $derived(app.me?.ratings?.[sid] ?? 0);
	const WORDS = ['', 'Fraca', 'Regular', 'Boa', 'Muito boa', 'Excelente'];
</script>

<div class="rating" role="radiogroup" aria-label="Sua nota para {title}">
	<span class="small muted">{value ? WORDS[value] : 'Como foi?'}</span>
	{#each [1, 2, 3, 4, 5] as n}
		<button role="radio" aria-checked={value === n} aria-label="{n} de 5" onclick={() => rate(sid, n)}>
			<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
				<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" fill={n <= value ? 'var(--yellow)' : 'none'} stroke="var(--line)" stroke-width="1.8" stroke-linejoin="round" />
			</svg>
		</button>
	{/each}
</div>

<style>
	.rating { display: flex; align-items: center; gap: 2px; }
	.rating span { min-width: 72px; }
	button { width: 36px; height: 36px; display: grid; place-items: center; border: 0; background: none; padding: 0; border-radius: 50%; }
	@media (prefers-reduced-motion: no-preference) {
		button[aria-checked='true'] svg { animation: pop 0.35s cubic-bezier(0.3, 1.6, 0.5, 1); }
	}
	@keyframes pop { from { transform: scale(0.6); } }
</style>
