<script lang="ts">
	import { app, logout, saveLinkedin, toast } from '#lib/store.svelte.ts';
	import { qrSvg } from '#lib/qr.ts';
	import TopBar from '#lib/components/TopBar.svelte';

	let linkedin = $state(app.me?.linkedin ?? '');
	let confirm = $state(false);
	const url = $derived(app.me?.linkedin ? `https://www.linkedin.com/in/${app.me.linkedin}` : '');

	async function saveIn(e: SubmitEvent) {
		e.preventDefault();
		try { linkedin = await saveLinkedin(linkedin.trim()); toast(linkedin ? 'LinkedIn salvo' : 'LinkedIn removido'); }
		catch { toast('Confira o link: precisa ser do seu perfil, como linkedin.com/in/seu-nome.'); }
	}
</script>

<TopBar back />
<div class="screen wrap">
	<h1 class="page-title">Meu perfil</h1>
	<dl class="nickname card">
		<dt class="lbl">Apelido no ranking</dt>
		<dd>{app.me?.nick}</dd>
		<dd class="small muted">Apelido definitivo.</dd>
	</dl>
	<a class="btn primary" href="/desafios">Meu QR de networking</a>
	<form onsubmit={saveIn}>
		<label for="in" class="lbl">LinkedIn <span class="muted">(opcional)</span></label>
		<div class="row-input"><input class="input" id="in" maxlength="160" placeholder="linkedin.com/in/seu-nome" autocapitalize="off" autocomplete="off" bind:value={linkedin} /><button class="btn" type="submit">Salvar</button></div>
		<span class="small muted">Só você vê. Use o QR abaixo para se conectar com quem estiver ao seu lado.</span>
	</form>
	{#if url}
		<section class="share">
			<div class="qr" aria-label="QR do seu LinkedIn">{#await qrSvg(url) then svg}{@html svg}{/await}</div>
			<span class="nick">{app.me?.nick}</span>
			<p class="small">Mostre para a pessoa ler com a câmera.</p>
		</section>
	{/if}
	{#if confirm}
		<div class="card">
			<b>Sair deste celular?</b>
			<p class="small muted">Suas conquistas ficam salvas. Para voltar, entre de novo com CPF e e-mail ou telefone.</p>
			<div class="row"><button class="btn sm primary" onclick={logout}>Sair</button><button class="btn sm" onclick={() => (confirm = false)}>Cancelar</button></div>
		</div>
	{:else}
		<button class="btn block" onclick={() => (confirm = true)}>Sair</button>
	{/if}
</div>

<style>
	.share { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 22px 18px; border: var(--stroke) solid #1e1e1e; border-radius: 28px; background: var(--p-blue); text-align: center; }
	.qr { aspect-ratio: 1; background: #fff; border: var(--stroke) solid #1e1e1e; border-radius: 18px; padding: 10px; width: 210px; max-width: 100%; }
	.qr :global(svg) { display: block; width: 100%; height: auto; }
	.nick { font-size: 24px; font-weight: 800; }
	form { display: flex; flex-direction: column; gap: 6px; }
	.lbl { font-weight: 500; font-size: 15px; }
	.nickname, .nickname dd { margin: 0; }
	.nickname dd:first-of-type { font-size: 20px; font-weight: 700; overflow-wrap: anywhere; }
	.row { display: flex; gap: 8px; }
</style>
