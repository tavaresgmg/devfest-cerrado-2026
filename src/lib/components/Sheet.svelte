<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { closeSheet } from '#lib/store.svelte.ts';

	let { children, label }: { children: Snippet; label: string } = $props();
	let panel: HTMLDivElement;
	let dragY = $state(0);
	let startY: number | null = null;

	$effect(() => {
		const prev = document.activeElement as HTMLElement | null;
		panel.focus({ preventScroll: true });
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = '';
			prev?.focus?.({ preventScroll: true });
		};
	});

	// Arrastar a alça para baixo fecha
	const down = (e: PointerEvent) => { startY = e.clientY; (e.target as HTMLElement).setPointerCapture(e.pointerId); };
	const move = (e: PointerEvent) => { if (startY !== null) dragY = Math.max(0, e.clientY - startY); };
	const up = () => { if (dragY > 90) closeSheet(); dragY = 0; startY = null; };
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && closeSheet()} />

<div class="backdrop" transition:fade={{ duration: 150 }} onclick={closeSheet} role="presentation"></div>
<div
	class="sheet wrap"
	role="dialog"
	aria-modal="true"
	aria-label={label}
	tabindex="-1"
	bind:this={panel}
	style:transform={dragY ? `translateY(${dragY}px)` : undefined}
	transition:fly={{ y: 60, duration: 220 }}
>
	<div class="grab" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} role="presentation"><span></span></div>
	{@render children()}
</div>

<style>
	.backdrop { position: fixed; inset: 0; z-index: 40; background: rgba(30, 30, 30, 0.5); }
	.sheet {
		position: fixed; left: 0; right: 0; bottom: 0; z-index: 41; margin: 0 auto; width: 100%; max-width: 440px; max-height: 88vh; overflow-y: auto;
		overscroll-behavior: contain; background: var(--bg); border: var(--stroke) solid var(--line); border-bottom: 0; border-radius: 28px 28px 0 0;
		padding-block: 0 calc(24px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; gap: 18px; outline: none;
	}
	.grab { display: grid; place-items: center; padding-block: 10px 2px; cursor: grab; touch-action: none; }
	.grab span { width: 44px; height: 5px; border-radius: 9px; background: var(--soft-line); }
</style>
