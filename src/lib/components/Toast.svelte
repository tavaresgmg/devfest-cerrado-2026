<script lang="ts">
	import { ui } from '#lib/store.svelte.ts';
	import { fly } from 'svelte/transition';

	let visible = $state(false);
	let timer: ReturnType<typeof setTimeout>;
	$effect(() => {
		if (!ui.toastKey) return;
		visible = true;
		clearTimeout(timer);
		timer = setTimeout(() => (visible = false), 2600);
	});
</script>

{#if visible}
	{#key ui.toastKey}
		<div class="toast" role="status" transition:fly={{ y: 16, duration: 180 }}>{ui.toast}</div>
	{/key}
{/if}

<style>
	.toast {
		position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(var(--tabs-h) + 24px + env(safe-area-inset-bottom, 0px)); z-index: 60;
		width: min(408px, calc(100% - 32px)); background: var(--ink); color: var(--bg); padding: 12px 16px; border-radius: 16px; font-size: 15px; font-weight: 500;
	}
</style>
