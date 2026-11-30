<script lang="ts">
	let { on }: { on: boolean } = $props();
	// Os raios só aparecem quando a estrela acabou de ser marcada, não ao carregar a lista
	let fresh = $state(false);
	let first = true;
	$effect(() => {
		on;
		if (first) return void (first = false);
		fresh = on;
	});
	const RAYS = [0, 60, 120, 180, 240, 300];
</script>

<span class="star" class:on class:fresh>
	<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
		<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" fill={on ? 'var(--yellow)' : 'none'} stroke="var(--line)" stroke-width="1.8" stroke-linejoin="round" />
	</svg>
	{#if fresh}
		{#each RAYS as a, i}<i style:--a="{a}deg" style:background={['var(--blue)', 'var(--red)', 'var(--green)'][i % 3]}></i>{/each}
	{/if}
</span>

<style>
	.star { position: relative; display: inline-grid; place-items: center; }
	i { position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; opacity: 0; }
	@media (prefers-reduced-motion: no-preference) {
		.fresh svg { animation: spin-pop 0.5s cubic-bezier(0.3, 1.6, 0.5, 1); }
		.on:not(.fresh) svg { animation: none; }
		i { animation: ray 0.55s cubic-bezier(0.2, 0.8, 0.3, 1) forwards; }
	}
	@keyframes spin-pop { from { transform: scale(0.4) rotate(-72deg); } }
	@keyframes ray {
		0% { opacity: 1; transform: rotate(var(--a)) translateY(-4px) scale(1); }
		100% { opacity: 0; transform: rotate(var(--a)) translateY(-22px) scale(0.4); }
	}
</style>
