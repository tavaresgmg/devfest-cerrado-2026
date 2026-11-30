<script lang="ts">
	// Flores de ipê-amarelo caindo devagar (só onde o movimento é permitido)
	const P = Array.from({ length: 12 }, (_, i) => ({ x: (i * 37) % 100, d: (i * 1.7) % 9, t: 9 + (i % 4) * 2, s: 10 + (i % 3) * 4, r: (i * 53) % 360 }));
</script>

<div class="petals" aria-hidden="true">
	{#each P as p}
		<i style:left="{p.x}%" style:--d="{p.d}s" style:--t="{p.t}s" style:--s="{p.s}px" style:--r="{p.r}deg"></i>
	{/each}
</div>

<style>
	.petals { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 1; display: none; }
	i {
		position: absolute; top: -24px; width: var(--s); height: calc(var(--s) * 0.8); background: var(--yellow);
		border: 1.5px solid #1e1e1e; border-radius: 80% 10% 80% 20%;
	}
	@media (prefers-reduced-motion: no-preference) {
		.petals { display: block; }
		i { animation: fall var(--t) var(--d) linear infinite backwards; }
	}
	@keyframes fall {
		0% { transform: translate(0, 0) rotate(var(--r)); }
		25% { transform: translate(24px, 25vh) rotate(calc(var(--r) + 90deg)); }
		50% { transform: translate(-16px, 50vh) rotate(calc(var(--r) + 180deg)); }
		75% { transform: translate(20px, 75vh) rotate(calc(var(--r) + 270deg)); }
		100% { transform: translate(0, 105vh) rotate(calc(var(--r) + 360deg)); }
	}
</style>
