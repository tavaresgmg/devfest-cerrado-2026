<script lang="ts">
	import { push, enablePush, disablePush } from '#lib/push.svelte.ts';
	let { home = false }: { home?: boolean } = $props();
	const show = $derived(push.state !== 'unsupported' && !(home && push.state === 'on'));
</script>

{#if show}
	<section class="card push-card" aria-labelledby="push-title">
		<b id="push-title">Avisos no celular</b>
		{#if push.state === 'on'}
			<span class="small muted">Ativados neste aparelho: lembrete das suas sessões, chamada da mentoria e resultado do sorteio.</span>
			<div class="acts"><button class="btn sm" disabled={push.busy} onclick={disablePush}>Desativar</button></div>
		{:else if push.state === 'blocked'}
			<span class="small muted">Os avisos estão bloqueados neste navegador. Para ativar, libere as notificações deste site nas configurações.</span>
		{:else if push.state === 'install'}
			<span class="small muted">No iPhone, os avisos só funcionam com o app instalado na tela inicial.</span>
			<div class="acts"><button class="btn sm primary" onclick={enablePush}>Como instalar</button></div>
		{:else}
			<span class="small muted">Receba lembretes da sua agenda e saiba quando abrir uma vaga ou chegar a hora de confirmar presença na mentoria ou no workshop.</span>
			<div class="acts"><button class="btn sm primary" disabled={push.busy} onclick={enablePush}>Ativar notificações</button></div>
		{/if}
	</section>
{/if}

<style>
	.push-card { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
	.acts { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
</style>
