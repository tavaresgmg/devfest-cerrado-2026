<script lang="ts">
	// Destino dos QR impressos: a câmera nativa abre este link e o código é validado na hora
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { app } from '#lib/store.svelte.ts';
	import ScanResult from '#lib/components/ScanResult.svelte';
	import Chevrons from '#lib/components/Chevrons.svelte';
</script>

<div class="wrap q">
	<Chevrons size={56} />
	{#if app.authed && app.me?.nickSet}
	{#key page.params.code}
		<ScanResult code={page.params.code!} onDone={(destination) => goto(destination ?? '/qr', { replace: true })} />
	{/key}
	{/if}
</div>

<style>
	.q { display: flex; flex-direction: column; align-items: center; gap: 20px; padding-block: 40px; }
	.q :global(.btn) { max-width: 360px; }
</style>
