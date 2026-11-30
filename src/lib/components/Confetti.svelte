<script lang="ts">
	// Chuva de glifos da marca. Desenhada em canvas para não criar centenas de nós no DOM.
	import { onMount } from 'svelte';

	let { onDone }: { onDone?: () => void } = $props();
	let canvas: HTMLCanvasElement;

	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return onDone?.();
		const ctx = canvas.getContext('2d')!;
		const dpr = Math.min(devicePixelRatio, 2);
		const W = (canvas.width = innerWidth * dpr), H = (canvas.height = innerHeight * dpr);
		const glyphs = ['{ }', '#', '//', ';', '<3', '@', '+', '</>'];
		const colors = ['#4285f4', '#34a853', '#f9ab00', '#ea4335', '#ff7daf', '#57caff'];
		const parts = Array.from({ length: 70 }, () => ({
			x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.45,
			vx: (Math.random() - 0.5) * 22 * dpr, vy: (-14 - Math.random() * 16) * dpr,
			r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
			g: glyphs[(Math.random() * glyphs.length) | 0], c: colors[(Math.random() * colors.length) | 0], s: (18 + Math.random() * 18) * dpr
		}));
		let raf = 0, t0 = performance.now();
		const tick = (t: number) => {
			ctx.clearRect(0, 0, W, H);
			for (const p of parts) {
				p.vy += 0.9 * dpr; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
				ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
				ctx.font = `800 ${p.s}px "Google Sans Flex", system-ui`;
				ctx.lineWidth = 3 * dpr; ctx.strokeStyle = '#1e1e1e'; ctx.fillStyle = p.c; ctx.textAlign = 'center';
				ctx.strokeText(p.g, 0, 0); ctx.fillText(p.g, 0, 0); ctx.restore();
			}
			if (t - t0 < 2200) raf = requestAnimationFrame(tick);
			else onDone?.();
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
	canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 80; }
</style>
