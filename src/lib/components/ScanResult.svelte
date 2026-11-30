<script lang="ts">
	import { CREATOR_BONUS_ID, MASCOTS, SPACES, STANDS, sessionById } from '#lib/content.ts';
	import { app, celebrate, claim, type ScanResult } from '#lib/store.svelte.ts';
	import MascotSticker from './MascotSticker.svelte';

	let { code, onDone }: { code: string; onDone: (destination?: '/sorteio') => void } = $props();
	let res = $state<ScanResult | null>(null);
	let failed = $state(false);

	$effect(() => {
		const started = Date.now();
		claim(code)
			.then(async (r) => {
				// Mantém a animação de validação visível por um instante para o resultado não "piscar"
				await new Promise((ok) => setTimeout(ok, Math.max(0, 650 - (Date.now() - started))));
				res = r;
				if (r.ok && (r.kind === 'mascote' || r.kind === 'fim' || r.kind === 'sorteio')) celebrate();
			})
			.catch(() => (failed = true));
	});

	const mascot = $derived(res && 'ref' in res && res.kind === 'mascote' ? MASCOTS.find((m) => m.id === res!.ref) : undefined);
	const label = $derived.by(() => {
		if (res && 'kind' in res && res.kind === 'feedback') return 'O feedback';
		if (res && 'label' in res && res.label) return res.label;
		if (!res || !('kind' in res) || !res.ref) return '';
		if (res.kind === 'espaco') return SPACES.find((s) => s.id === res!.ref)?.name ?? '';
		if (res.kind === 'estande') return STANDS.find((s) => s.id === res!.ref)?.name ?? '';
		if (res.kind === 'sessao') return sessionById(res.ref)?.title ?? '';
		return mascot?.name ?? '';
	});
	const left = $derived(MASCOTS.filter((m) => !app.me?.scans.some((s) => s.kind === 'mascote' && s.ref === m.id)).length);
</script>

<div class="reveal" aria-live="polite">
	{#if failed}
		<span class="badge" style:background="var(--p-red)">!</span>
		<h2>Não deu para validar</h2>
		<p class="muted">Tente de novo em instantes.</p>
	{:else if !res}
		<div class="spinner" aria-hidden="true">{#each ['#ea4335', '#4285f4', '#34a853', '#f9ab00'] as c, i}<i style:background={c} style:--i={i}></i>{/each}</div>
		<h2>Validando…</h2>
		<p class="muted small">Conferindo o código com o servidor.</p>
	{:else if res.ok}
		{#if mascot}
			<div class="burst"><span class="rays" aria-hidden="true"></span><MascotSticker artId={mascot.id} peel size={180} /></div>
			<h2>Você achou {mascot.art} {mascot.name}!</h2>
			<p><b>+{res.pts} pontos.</b> {mascot.line}</p>
			<p class="muted small">{left ? `Faltam ${left} mascotes.` : 'Você tem todos os mascotes!'}</p>
		{:else if res.kind === 'sorteio'}
			<span class="badge pop" style:background="var(--p-yellow)">✓</span>
			<h2>Você está no sorteio!</h2>
			<p class="muted">{res.label ?? 'Sua inscrição na rodada está confirmada.'}</p>
		{:else}
			<span class="badge pop" style:background="var(--p-green)">+{res.pts}</span>
			<h2>{res.kind === 'mascote' && res.ref === CREATOR_BONUS_ID ? 'Bônus dos créditos resgatado' : res.kind === 'fim' ? 'Você está no sorteio!' : res.kind === 'feedback' ? 'Obrigado pelo feedback!' : 'Pontos garantidos'}</h2>
			{#if label}<p class="muted">{label}</p>{/if}
			{#if res.mascot}<p>Mascote desbloqueado: <strong>{MASCOTS.find((m) => res?.ok && m.id === res.mascot)?.name}</strong></p>{/if}
		{/if}
	{:else if res.reason === 'network'}
		<h2>Encontro de colegas</h2><p>{res.label}</p>
	{:else if res.reason === 'queued'}
		<span class="badge" style:background="var(--p-blue)">↻</span>
		<h2>QR guardado</h2>
		<p class="muted">Sem internet agora. Validamos quando a conexão voltar.</p>
	{:else if res.reason === 'dup' && (res.kind === 'sorteio' || res.kind === 'fim')}
		<span class="badge" style:background="var(--p-yellow)">✓</span>
		<h2>Você já está no sorteio</h2>
		<p class="muted">{res.label ?? 'Você tem uma inscrição nesta rodada.'}</p>
	{:else if res.reason === 'dup'}
		<span class="badge" style:background="var(--surface)">✓</span>
		<h2>Você já leu esse QR</h2>
		<p class="muted">{label || 'Ele'} já está nas suas conquistas.</p>
	{:else if res.reason === 'early'}
		<span class="badge" style:background="var(--p-blue)">…</span>
		<h2>Ainda não começou</h2>
		<p class="muted">Os QR valem a partir do credenciamento, no dia do evento.</p>
	{:else if res.reason === 'fim-early'}
		<span class="badge" style:background="var(--p-yellow)">⏱</span>
		<h2>Ainda não é a hora</h2>
		<p class="muted">O QR do encerramento vale a partir das 17h30.</p>
	{:else}
		<span class="badge" style:background="var(--p-red)">?</span>
		<h2>QR não reconhecido</h2>
		<p class="muted">Esse código não é do DevFest Cerrado. Procure os QR com a marca do evento.</p>
	{/if}
</div>
{#if res && 'kind' in res && (res.kind === 'sorteio' || res.kind === 'fim') && (res.ok || res.reason === 'dup')}
	<button class="btn primary block" onclick={() => onDone('/sorteio')}>Acompanhar o sorteio</button>
{:else if res || failed}<button class="btn primary block" onclick={() => onDone()}>Continuar</button>{/if}

<style>
	.reveal { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; padding-block: 8px; min-height: 240px; justify-content: center; }
	.reveal h2 { font-size: 26px; font-stretch: 95%; }
	.badge { width: 120px; height: 120px; border-radius: 30%; display: grid; place-items: center; border: 3px solid #1e1e1e; font-size: 40px; font-weight: 800; color: #1e1e1e; }
	/* Quatro pílulas da marca pulando em sequência enquanto o servidor confere */
	.spinner { display: flex; gap: 6px; height: 48px; align-items: center; }
	.spinner i { width: 14px; height: 30px; border-radius: 999px; border: 2px solid #1e1e1e; }
	.burst { position: relative; display: grid; place-items: center; }
	.rays {
		position: absolute; width: 280px; height: 280px; border-radius: 50%; opacity: 0.55;
		background: repeating-conic-gradient(from 0deg, var(--p-yellow) 0 10deg, transparent 10deg 22deg);
		-webkit-mask: radial-gradient(circle, #000 30%, transparent 70%); mask: radial-gradient(circle, #000 30%, transparent 70%);
	}
	@media (prefers-reduced-motion: no-preference) {
		.spinner i { animation: hop 0.9s calc(var(--i) * 0.12s) cubic-bezier(0.3, 1.5, 0.5, 1) infinite; }
		.rays { animation: spin 14s linear infinite, grow 0.8s cubic-bezier(0.3, 1.4, 0.5, 1); }
		.pop { animation: pop 0.45s cubic-bezier(0.3, 1.6, 0.5, 1); }
	}
	@keyframes spin { to { transform: rotate(360deg); } }
	@keyframes hop { 0%, 60%, 100% { transform: none; } 25% { transform: translateY(-12px) rotate(-12deg); } }
	@keyframes grow { from { scale: 0; } }
	@keyframes pop { from { transform: scale(0.3) rotate(-14deg); } }
</style>
