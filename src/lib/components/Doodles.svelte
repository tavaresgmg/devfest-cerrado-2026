<script lang="ts">
	// Formas da marca DevFest 2026 (pílula, bolhas, asterisco, onda, globo) que se desenham, caem com mola e ficam flutuando.
	// Tocar numa forma faz ela pular; o celular inclinado ou o dedo arrastando mexe tudo com profundidade.
	import { onMount } from 'svelte';
	import { buzz } from '#lib/haptic.ts';

	type Kind = 'pill' | 'bubbles' | 'star' | 'wave' | 'globe' | 'dot';
	type D = { k: Kind; x: number; y: number; s: number; r?: number; z: number; fill?: string };
	let { set = 'login' }: { set?: 'login' | 'home' | 'credits' } = $props();

	const SETS: Record<string, D[]> = {
		login: [
			{ k: 'pill', x: 30, y: -1, s: 64, r: -8, z: 0.6, fill: 'var(--p-blue)' },
			{ k: 'dot', x: 58, y: 4, s: 12, z: 1.2, fill: 'var(--yellow)' },
			{ k: 'star', x: 86, y: 90, s: 30, z: 0.8 },
			{ k: 'wave', x: 4, y: 93, s: 64, z: 0.5 },
			{ k: 'bubbles', x: 70, y: 86, s: 14, z: 1 }
		],
		home: [{ k: 'star', x: 84, y: 8, s: 30, z: 0.8 }],
		credits: [
			{ k: 'globe', x: 2, y: -8, s: 30, z: 0.8 },
			{ k: 'star', x: 88, y: -4, s: 28, z: 1 },
			{ k: 'wave', x: 30, y: 100, s: 60, z: 0.5 },
			{ k: 'bubbles', x: 76, y: 96, s: 14, z: 1.1 }
		]
	};
	const items = $derived(SETS[set]);

	let tilt = $state({ x: 0, y: 0 });
	let hit = $state<number | null>(null);

	function poke(i: number) {
		hit = null;
		requestAnimationFrame(() => (hit = i));
		buzz(6);
	}

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const pm = (e: PointerEvent) => (tilt = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 });
		// Sem pedir permissão: onde o navegador entrega a orientação, ela vira paralaxe
		const om = (e: DeviceOrientationEvent) => e.gamma !== null && (tilt = { x: Math.max(-1, Math.min(1, e.gamma! / 30)) / 2, y: Math.max(-1, Math.min(1, (e.beta! - 45) / 30)) / 2 });
		addEventListener('pointermove', pm, { passive: true });
		addEventListener('deviceorientation', om, { passive: true });
		return () => {
			removeEventListener('pointermove', pm);
			removeEventListener('deviceorientation', om);
		};
	});
</script>

<div class="doodles" aria-hidden="true">
	{#each items as d, i (set + i)}
		<span class="d" style:left="{d.x}%" style:top="{d.y}%" style:--z={d.z} style:--tx="{tilt.x * 18 * d.z}px" style:--ty="{tilt.y * 14 * d.z}px">
			<button tabindex="-1" class="in k-{d.k}" class:hit={hit === i} style:--delay="{120 + i * 90}ms" style:--r="{d.r ?? 0}deg" onclick={() => poke(i)} onanimationend={(e) => e.animationName.endsWith('poke') && (hit = null)}>
				<span class="float" style:--dur="{5 + (i % 3) * 1.3}s">
					{#if d.k === 'pill'}
						<svg width={d.s} height={d.s * 0.46} viewBox="0 0 100 46"><rect x="2" y="2" width="96" height="42" rx="21" pathLength="1" fill={d.fill} /></svg>
					{:else if d.k === 'bubbles'}
						<svg width={d.s} height={d.s * 2} viewBox="0 0 24 48"><circle cx="12" cy="12" r="10" pathLength="1" fill="var(--halftone-blue)" /><circle cx="12" cy="36" r="10" pathLength="1" fill="var(--p-blue)" /></svg>
					{:else if d.k === 'star'}
						<svg class="spin" width={d.s} height={d.s} viewBox="0 0 40 40"><path pathLength="1" d="M20 2v36M2 20h36M7.3 7.3l25.4 25.4M32.7 7.3 7.3 32.7" /></svg>
					{:else if d.k === 'wave'}
						<svg width={d.s} height={d.s * 0.2} viewBox="0 0 100 20"><path pathLength="1" d="M2 18a8 8 0 0 1 16 0a8 8 0 0 1 16 0a8 8 0 0 1 16 0a8 8 0 0 1 16 0a8 8 0 0 1 16 0a8 8 0 0 1 16 0" /></svg>
					{:else if d.k === 'globe'}
						<svg width={d.s} height={d.s} viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" pathLength="1" fill="none" /><path pathLength="1" d="M3 20h34M20 3c-9 9-9 25 0 34M20 3c9 9 9 25 0 34" /></svg>
					{:else}
						<svg width={d.s} height={d.s} viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" pathLength="1" fill={d.fill} /></svg>
					{/if}
				</span>
			</button>
		</span>
	{/each}
</div>

<style>
	.doodles { position: absolute; inset: 0; pointer-events: none; z-index: 0; }
	.d { position: absolute; translate: var(--tx) var(--ty); transition: translate 0.6s cubic-bezier(0.2, 0.8, 0.3, 1); }
	.in { pointer-events: auto; display: block; background: none; border: 0; padding: 4px; transform: rotate(var(--r)); }
	.float { display: block; }
	svg { display: block; overflow: visible; }
	svg :is(rect, circle, path) { stroke: var(--line); stroke-width: 2; stroke-linecap: round; fill-opacity: 1; vector-effect: non-scaling-stroke; }
	svg path { fill: none; }
	.k-dot circle { stroke-width: 1.5; }

	@media (prefers-reduced-motion: no-preference) {
		/* Entrada: cai com mola, o contorno se desenha e o preenchimento chega por último */
		.in { animation: drop 0.9s var(--delay) cubic-bezier(0.3, 1.5, 0.5, 1) backwards; }
		svg :is(rect, circle, path) { stroke-dasharray: 1; animation: draw 0.8s var(--delay) cubic-bezier(0.6, 0, 0.3, 1) backwards, fill-in 0.4s calc(var(--delay) + 0.5s) backwards; }
		.float { animation: float var(--dur) calc(var(--delay) + 0.9s) ease-in-out infinite alternate; }
		.spin { animation: spin 24s linear infinite; }
		.hit { animation: poke 0.6s cubic-bezier(0.3, 1.6, 0.5, 1); }
		.k-star.hit .spin { animation-duration: 1.2s; }
	}
	@keyframes drop { from { transform: translateY(-28px) rotate(calc(var(--r) - 18deg)) scale(0.6); opacity: 0; } }
	@keyframes draw { from { stroke-dashoffset: 1; } }
	@keyframes fill-in { from { fill-opacity: 0; } }
	@keyframes float { to { transform: translateY(-7px) rotate(4deg); } }
	@keyframes spin { to { transform: rotate(360deg); } }
	@keyframes poke {
		25% { transform: rotate(var(--r)) scale(1.3, 0.75); }
		55% { transform: rotate(calc(var(--r) + 10deg)) scale(0.9, 1.15) translateY(-10px); }
	}
</style>
