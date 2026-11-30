<script lang="ts">
	let { artId, size = 140, locked = false, peel = false, idle = false }: {
		artId?: string; size?: number; locked?: boolean; peel?: boolean; idle?: boolean;
	} = $props();

	const src = $derived(artId ? `/api/me/mascot-art/${artId}` : undefined);
	let frame: HTMLSpanElement;

	function shine(event: PointerEvent) {
		if (event.pointerType === 'touch' && event.buttons === 0) return;
		const box = frame.getBoundingClientRect();
		const x = (event.clientX - box.left) / box.width;
		const y = (event.clientY - box.top) / box.height;
		frame.style.setProperty('--light', `${(1 - x) * 100}%`);
		frame.style.setProperty('--tilt-x', `${(0.5 - y) * 12}deg`);
		frame.style.setProperty('--tilt-y', `${(x - 0.5) * 12}deg`);
	}

	function rest() {
		for (const property of ['--light', '--tilt-x', '--tilt-y']) frame.style.removeProperty(property);
	}
</script>

<span
	bind:this={frame}
	class="sticker"
	class:locked
	class:peel
	class:idle
	style:--size="{size}px"
	onpointermove={locked ? undefined : shine}
	onpointerleave={rest}
	onpointercancel={rest}
	onpointerup={rest}
	aria-hidden="true"
>
	{#if locked}
		<span class="question">?</span>
	{:else if src}
		<span class="art" style:--mask={`url("${src}")`}>
			<img {src} alt="" width={size} height={size} loading={peel ? 'eager' : 'lazy'} decoding="async" draggable="false" />
			<span class="holo"></span>
		</span>
	{/if}
</span>

<style>
	.sticker {
		position: relative; display: grid; place-items: center; width: min(100%, var(--size)); aspect-ratio: 1; min-width: 0;
	}
	.art { position: absolute; inset: 6%; isolation: isolate; }
	img {
		display: block; width: 100%; height: 100%; object-fit: contain; object-position: center;
		filter: drop-shadow(0 3px 2px #19151c44); user-select: none;
	}
	.question { color: var(--muted); font-size: 28px; font-weight: 800; }
	.holo {
		position: absolute; inset: 0; pointer-events: none; mix-blend-mode: screen; opacity: 0.42;
		-webkit-mask: var(--mask) center / contain no-repeat;
		mask: var(--mask) center / contain no-repeat;
		background: linear-gradient(115deg, transparent 33%, #73d2f6a0 43%, #ffdf77b3 50%, #ff99c5a3 57%, transparent 67%) var(--light, 78%) 0 / 240% 100% no-repeat;
	}
	@media (prefers-reduced-motion: no-preference) {
		.art { transform: perspective(600px) rotateX(var(--tilt-x, 0deg)) rotateY(var(--tilt-y, 0deg)); transition: transform 180ms ease-out; }
		.idle:not(:hover) .art { animation: float 3.8s ease-in-out infinite; }
		.idle:not(:hover) .holo { animation: sheen 5.8s ease-in-out infinite; }
		.peel { animation: reveal 620ms cubic-bezier(0.2, 0.8, 0.3, 1.2) both; }
	}
	@keyframes float { 50% { transform: translateY(-4%) rotate(-2deg); } }
	@keyframes sheen { 0%, 50% { background-position: 0% 0; } 100% { background-position: 100% 0; } }
	@keyframes reveal {
		from { opacity: 0; transform: perspective(500px) rotateX(32deg) rotateZ(-10deg) scale(0.78); }
		to { opacity: 1; transform: none; }
	}
</style>
