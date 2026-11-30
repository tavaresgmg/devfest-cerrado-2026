<script lang="ts">
	// Folha de impressão dos QR codes. Cada QR aponta para o endereço em que esta página está aberta:
	// imprima a partir do endereço final do app, senão a câmera do celular abre o lugar errado.
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { staffFetch } from '#lib/staff.ts';
	import { qrSvg, claimUrl } from '#lib/qr.ts';

	type Code = { code: string; kind: string; label: string; sub: string; at?: number };
	const GROUPS: [string, string][] = [['sorteio', 'Sorteio e encerramento'], ['fim', ''], ['sessao', 'Sessões'], ['workshop', 'Workshops'], ['mentoria', 'Mentorias'], ['estande', 'Estandes'], ['espaco', 'Espaços'], ['mascote', 'Mascotes escondidos']];
	const types: Record<string, string> = { sorteio: 'Sorteio', fim: 'Encerramento', sessao: 'Sessão', workshop: 'Workshop', mentoria: 'Mentoria', estande: 'Estande', espaco: 'Espaço', mascote: 'Mascote' };
	let codes = $state<(Code & { svg: string })[]>([]);
	let error = $state('');
	let only = $state('');
	let printCode = $state('');
	let projector: HTMLDialogElement;
	const raffle = $derived(codes.find(({ kind }) => kind === 'sorteio'));
	const shown = $derived(GROUPS.flatMap(([kind]) => codes.filter((c) => c.kind === kind && (!only || only === kind || (only === 'sorteio' && kind === 'fim'))).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))));

	async function load() {
		error = '';
		const res = await staffFetch('codes').catch(() => null);
		if (!res?.ok) { error = 'Não deu para carregar. Tente de novo.'; return; }
		try {
			const list: Code[] = await res.json();
			codes = await Promise.all(list.filter(c => c.kind in types).map(async c => ({
				...c,
				kind: c.kind === 'mentoria' && c.label.startsWith('Check-in do workshop ') ? 'workshop' : c.kind,
				label: c.label.replace(/^Check-in (do workshop|da mentoria) /, ''),
				svg: await qrSvg(claimUrl(c.code))
			})));
		} catch {
			error = 'Não deu para preparar os códigos para impressão.';
		}
	}
	onMount(() => {
		if (page.url.searchParams.get('grupo') === 'sorteio') only = 'sorteio';
		void load();
	});
</script>

<svelte:window onafterprint={() => printCode = ''} />

<div class="wrap page">
	<header class="no-print">
		<a href="/equipe">Voltar</a>
		<h1 class="page-title">QR codes para imprimir</h1>
		<p class="small muted">Os QR desta folha abrem <b>{typeof location === 'undefined' ? '' : location.origin}</b>. Se o endereço do app mudar, gere e imprima de novo.</p>
		{#if error}
			<p class="alert" role="alert">{error}</p>
			<button class="btn" type="button" onclick={load}>Tentar novamente</button>
		{:else if !codes.length}
			<p role="status">Carregando códigos…</p>
		{:else}
			<div class="bar">
				<label class="sr" for="only">Grupo</label>
				<select class="input" id="only" bind:value={only}>
					<option value="">Todos ({codes.length})</option>
					{#each GROUPS.filter(([, name]) => name) as [kind, name]}<option value={kind}>{name}</option>{/each}
				</select>
				<button class="btn primary" onclick={() => { printCode = ''; print(); }}>Imprimir</button>
				{#if only === 'sorteio' && raffle}<button class="btn" type="button" onclick={() => projector.showModal()}>Projetar QR do sorteio</button>{/if}
			</div>
		{/if}
	</header>
	<div class="sheet">
		{#each shown as c (c.code)}
			<article class:hidden-print={!!printCode && printCode !== c.code}>
				<span class="brand">DevFest Cerrado 2026</span>
				{#if c.label !== types[c.kind]}<span class="kind">{types[c.kind]}</span>{/if}
				<b>{c.label.replace(/^(Mascote|Estande|Sessão)\s+/i, '')}</b>
				<span class="sub">{c.kind === 'sessao' ? c.sub.split(' · ').at(-1) : c.sub}{#if (c.kind === 'mentoria' || c.kind === 'workshop') && c.at !== undefined} · {Math.floor(c.at / 60)}h{String(c.at % 60).padStart(2, '0')}{/if}</span>
				<div class="qr">{@html c.svg}</div>
				<span class="how">Escaneie com a câmera do celular ou pelo app.</span>
				<span class="code">{c.code}</span>
				<button type="button" class="btn no-print" onclick={async () => { printCode = c.code; await tick(); window.print(); }}>Imprimir este QR</button>
			</article>
		{/each}
	</div>
</div>

<dialog bind:this={projector} class="projector" aria-labelledby="projector-title">
	{#if raffle}
		<h2 id="projector-title">DevFest Cerrado · Sorteio</h2>
		<p>Leia para entrar no sorteio</p>
		<div class="qr">{@html raffle.svg}</div>
		<button class="btn" type="button" onclick={() => projector.close()}>Fechar projeção</button>
	{/if}
</dialog>

<style>
	.page { max-width: none; padding-block: 20px; }
	header { display: flex; flex-direction: column; gap: 12px; max-width: 440px; margin-bottom: 20px; }
	.bar { display: flex; flex-wrap: wrap; gap: 8px; }
	.sheet { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
	.projector { width: min(92vw, 600px); min-height: 0; border-radius: 18px; border: 2px solid #151b27; padding: 24px; color: #152438; background: white; text-align: center; }
	.projector::backdrop { background: #111927da; }
	.projector .qr { width: min(66vw, 440px, 57vh); margin: 14px auto; }
	article { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; padding: 18px 14px; border: 2px solid #1e1e1e; border-radius: 18px; background: #fff; color: #1e1e1e; break-inside: avoid; }
	article b { font-size: 18px; line-height: 1.2; text-wrap: balance; }
	.brand { font-weight: 700; font-size: 13px; letter-spacing: 0.02em; }
	.qr { width: 190px; }
	.qr :global(svg) { display: block; width: 100%; height: auto; }
	.sub { font-size: 14px; }
	.how, .code { font-size: 11px; color: #5a5a5a; }
	.kind { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: .1em; }
	@page dfcqr { size: A4 portrait; margin: 15mm; }
	@media print {
		.no-print, .projector { display: none !important; }
		.page { padding: 0; page: dfcqr; }
		.sheet { display: block; }
		.hidden-print { display: none; }
		article { width: 100%; min-height: 263mm; justify-content: center; padding: 10mm 8mm; gap: 3mm; border: .5mm solid; break-after: page; }
		article:last-child { break-after: auto; }
		.brand { font-size: 15pt; }
		.kind { font-size: 17pt; }
		article b { font-size: 29pt; overflow-wrap: anywhere; }
		.sub, .how { font-size: 14pt; }
		.code { font-size: 10pt; }
		.qr { width: 104mm; }
		:global(html), :global(body) { background: white !important; }
		:global(.app) { max-width: none !important; padding: 0 !important; }
	}
</style>
