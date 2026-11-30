<script lang="ts">
	import { tick } from 'svelte';
	import { ApiError, app, previewNick, saveNick, sync } from '#lib/store.svelte.ts';

	let { onDone }: { onDone: () => void } = $props();
	let step = $state<'choose' | 'review' | 'final'>('choose');
	let draft = $state('');
	let candidate = $state<{ nick: string; proof: string } | null>(null);
	let error = $state('');
	let busy = $state(false);
	let input = $state<HTMLInputElement>();
	let heading = $state<HTMLHeadingElement>();
	const offensive = 'Escolha outro apelido, sem ofensas, links ou telefones.';

	async function edit() {
		error = '';
		step = 'choose';
		await tick();
		input?.focus();
	}

	async function review(e: SubmitEvent) {
		e.preventDefault();
		error = '';
		busy = true;
		try {
			candidate = await previewNick(draft);
			draft = candidate.nick;
			step = 'review';
			await tick();
			heading?.focus();
		} catch (cause) {
			error = cause instanceof ApiError && cause.message === 'nick_offensive'
				? offensive
				: cause instanceof ApiError && cause.message === 'nick'
					? 'Use pelo menos dois caracteres, incluindo uma letra ou um número.'
					: 'Não deu para verificar o apelido. Tente de novo.';
			input?.focus();
		} finally {
			busy = false;
		}
	}

	async function confirm() {
		step = 'final';
		await tick();
		heading?.focus();
	}

	async function finish() {
		if (!candidate) return;
		error = '';
		busy = true;
		try {
			await saveNick(candidate);
			onDone();
		} catch (cause) {
			if (cause instanceof ApiError && cause.message === 'nick_locked') {
				await sync();
				if (app.me?.nickSet) return onDone();
			}
			if (cause instanceof ApiError && cause.message === 'nick_review') {
				await edit();
				error = 'Confira o apelido novamente antes de salvar.';
			} else if (cause instanceof ApiError && cause.message === 'nick_offensive') {
				await edit();
				error = offensive;
			} else {
				error = 'Não deu para salvar. Tente de novo.';
			}
		} finally {
			busy = false;
		}
	}
</script>

<section class="sec" aria-labelledby="nickname-heading">
	{#if step === 'choose'}
		<h1 class="page-title" id="nickname-heading">Escolha seu apelido</h1>
		<p>O apelido é obrigatório e aparece no ranking. Você pode revisá-lo antes de salvar.</p>
		<form class="sec" onsubmit={review}>
			<label for="nick">Apelido</label>
			<input bind:this={input} class="input" id="nick" bind:value={draft} minlength="2" maxlength="20" required autocomplete="nickname" aria-invalid={!!error} aria-describedby={error ? 'nickname-error' : undefined} oninput={() => (error = '')} />
			{#if error}<p id="nickname-error" class="small" role="alert">{error}</p>{/if}
			<button class="btn primary block" type="submit" disabled={busy}>{busy ? 'Verificando…' : 'Continuar'}</button>
		</form>
	{:else}
		<h1 bind:this={heading} tabindex="-1" class="page-title" id="nickname-heading">{step === 'review' ? 'O apelido está certo?' : 'Tem certeza?'}</h1>
		<div class="card alias">{candidate?.nick}</div>
		{#if step === 'review'}
			<p>É assim que você vai aparecer no ranking. Depois de salvar, o apelido será definitivo.</p>
			<button class="btn primary block" onclick={confirm}>Sim, está certo</button>
		{:else}
			<p>Confira mais uma vez. Depois de confirmar, você não poderá trocar o apelido.</p>
			{#if error}<p class="small" role="alert">{error}</p>{/if}
			<button class="btn primary block" disabled={busy} onclick={finish}>{busy ? 'Salvando…' : 'Confirmar apelido definitivo'}</button>
		{/if}
		<button class="btn block" disabled={busy} onclick={edit}>Editar antes de salvar</button>
	{/if}
</section>

<style>
	.alias { background: var(--p-yellow); font-size: 24px; font-weight: 800; overflow-wrap: anywhere; }
	label { font-weight: 600; }
</style>
