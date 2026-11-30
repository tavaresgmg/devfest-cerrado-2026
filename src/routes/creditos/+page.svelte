<script lang="ts">
	import { AUTHOR, LINKS, CREATOR_BONUS_ID } from '#lib/content.ts';
	import { app, hasScan, openSheet } from '#lib/store.svelte.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import Brace from '#lib/components/Brace.svelte';
	import Petals from '#lib/components/Petals.svelte';
	import Doodles from '#lib/components/Doodles.svelte';

	// Palavras não quebram no meio; o atraso da onda segue a posição da letra no nome todo
	const words = AUTHOR.split(' ').map((w, wi, all) => ({ w, off: all.slice(0, wi).join(' ').length + (wi ? 1 : 0) }));
	const found = $derived(hasScan('mascote', CREATOR_BONUS_ID));
</script>

<TopBar back />
<Petals />
<div class="screen wrap">
	<p class="code muted small">{'{ créditos }'}</p>
	<div class="hero">
		<Doodles set="credits" />
		<Brace class="cb" color="var(--blue)" />
		<h1 aria-label={AUTHOR}>
			{#each words as { w, off }}<span class="word" aria-hidden="true">{#each [...w] as l, i}<span style:animation-delay="{(off + i) * 70}ms">{l}</span>{/each}</span> {/each}
		</h1>
		<Brace class="cb" color="var(--blue)" flip />
	</div>
	<p class="lead">Desenhou, programou e testou este app para o DevFest Cerrado 2026, com o GDG Goiânia.</p>
	<a class="btn block" href={LINKS.author} target="_blank" rel="noopener">Ver o LinkedIn</a>

	<section class="secret">
		<span class="credit-mark" aria-hidden="true">✦</span>
		{#if found}
			<h2>Bônus dos créditos</h2>
			<p class="muted">Você já resgatou este bônus.</p>
		{:else}
			<h2>Tem um bônus aqui</h2>
			<p class="muted">Resgate pontos por encontrar os créditos do app.</p>
			{#if app.authed}
				<button class="btn primary" onclick={() => openSheet({ type: 'scan', code: 'm-cria-gt26' })}>Resgatar bônus</button>
			{:else}
				<a class="btn primary" href="/entrar?next=/creditos">Entrar para pegar</a>
			{/if}
		{/if}
	</section>

	<a class="small tech" href="/sobre">Como o app foi feito</a>
</div>

<style>
	.hero { position: relative; display: grid; grid-template-columns: 30px 1fr 30px; align-items: center; gap: 6px; }
	.hero :global(.cb) { width: 30px; height: 100%; min-height: 140px; }
	h1 { color: var(--blue); font-size: clamp(34px, 10.5vw, 52px); line-height: 0.95; font-weight: 800; letter-spacing: -0.03em; text-align: center; }
	h1 { position: relative; z-index: 1; }
	h1 span { display: inline-block; }
	.word { white-space: nowrap; }
	@media (prefers-reduced-motion: no-preference) {
		.word span { animation: wave 2.6s ease-in-out infinite; }
	}
	@keyframes wave {
		0%, 100% { font-stretch: 85%; font-weight: 600; transform: translateY(0); }
		50% { font-stretch: 112%; font-weight: 800; transform: translateY(-6px); }
	}
	.lead { font-size: 18px; text-align: center; }
	.secret { display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; padding: 22px 18px; border: var(--stroke) dashed var(--muted); border-radius: 24px; }
	.credit-mark { color: var(--blue); font-size: 30px; line-height: 1; }
	.secret h2 { font-size: 22px; }
	.tech { text-align: center; }
</style>
