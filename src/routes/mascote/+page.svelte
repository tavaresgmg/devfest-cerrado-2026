<script lang="ts">
	// Concurso do nome do mascote: primeiro as sugestões (ninguém vê as dos outros); depois a equipe escolhe as finalistas e abre o voto.
	import { onMount } from 'svelte';
	import { ApiError, api, toast } from '#lib/store.svelte.ts';
	import TopBar from '#lib/components/TopBar.svelte';

	type Data = { mine: string[]; finalists: { id: number; name: string }[]; vote: number | null };
	const MAX = 3;
	let data = $state<Data | null>(null);
	let error = $state(false);
	let name = $state('');
	let busy = $state(false);

	async function load() {
		error = false;
		try { data = await api<Data>('/me/names'); } catch { error = true; }
	}
	onMount(load);

	async function suggest(e: SubmitEvent) {
		e.preventDefault();
		const v = name.trim();
		if (v.length < 2) return toast('O nome precisa de pelo menos 2 letras.');
		busy = true;
		try {
			await api('/me/names', { body: { name: v } });
			name = '';
			toast('Sugestão enviada.');
		} catch (err) {
			toast(err instanceof ApiError && err.status === 409 ? 'Você já sugeriu esse nome, chegou ao limite ou as sugestões foram encerradas.' : 'Não deu para enviar. Tente de novo.');
		} finally {
			busy = false;
			await load();
		}
	}
	async function vote(sid: number) {
		busy = true;
		try { await api('/me/names/vote', { method: 'PUT', body: { sid } }); data!.vote = sid; toast('Voto registrado.'); }
		catch { toast('Não deu para votar. Tente de novo.'); }
		finally { busy = false; }
	}
</script>

<TopBar back />
<div class="screen wrap">
	<h1 class="page-title">Nome do mascote</h1>
	{#if error}<div class="alert" role="alert">Não foi possível carregar.<button class="btn sm" onclick={load}>Tentar novamente</button></div>
	{:else if !data}<p role="status">Carregando…</p>
	{:else if data.finalists.length}
		<p>A organização escolheu as finalistas. Vote em uma; dá para trocar o voto até o encerramento.</p>
		<div class="list" role="radiogroup" aria-label="Nomes finalistas">
			{#each data.finalists as f (f.id)}
				<button class="opt" role="radio" aria-checked={data.vote === f.id} disabled={busy} onclick={() => vote(f.id)}>
					<span class="dot" aria-hidden="true"></span><b>{f.name}</b>{#if data.vote === f.id}<span class="small">seu voto</span>{/if}
				</button>
			{/each}
		</div>
	{:else}
		<p>O mascote do DevFest Cerrado ainda não tem nome. Mande até {MAX} sugestões: a organização escolhe as finalistas e a votação abre aqui mesmo.</p>
		{#if data.mine.length < MAX}
			<form class="row-input" onsubmit={suggest}>
				<label class="sr" for="name">Sugestão de nome</label>
				<input class="input" id="name" maxlength="24" placeholder="Sua sugestão" autocomplete="off" bind:value={name} />
				<button class="btn primary" type="submit" disabled={busy}>Enviar</button>
			</form>
		{/if}
		{#if data.mine.length}
			<section class="sec">
				<div class="sec-h"><h2>Suas sugestões</h2><span class="small muted">{data.mine.length} de {MAX}</span></div>
				<ul class="list mine">{#each data.mine as n}<li>{n}</li>{/each}</ul>
				<p class="small muted">Só a organização vê as sugestões.</p>
			</section>
		{/if}
	{/if}
</div>

<style>
	.opt { display: grid; grid-template-columns: 22px 1fr auto; gap: 12px; align-items: center; padding: 14px 16px; background: none; border: 0; text-align: left; font-size: 18px; }
	.opt[aria-checked='true'] { background: var(--p-yellow); }
	.dot { width: 22px; height: 22px; border-radius: 50%; border: var(--stroke) solid var(--line); background: var(--surface); }
	.opt[aria-checked='true'] .dot { background: radial-gradient(var(--ink) 45%, var(--surface) 50%); }
	.mine { list-style: none; margin: 0; padding: 0; }
	.mine li { padding: 12px 16px; font-weight: 500; }
</style>
