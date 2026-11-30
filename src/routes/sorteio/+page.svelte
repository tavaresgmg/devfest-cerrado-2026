<script lang="ts">
	// Sorteio ao vivo: entra quem leu o QR; o resultado chega por WebSocket e a tela muda de cor.
	import { onMount } from 'svelte';
	import { api, celebrate, claim, toast } from '#lib/store.svelte.ts';
	import { buzz } from '#lib/haptic.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import Scanner from '#lib/components/Scanner.svelte';

	type State = { round: number; entered: boolean; entries: number; winners: { nick: string; me: boolean; drawOrder: number }[] };
	let st = $state<State | null>(null);
	let scanning = $state(false);
	let live = $state(false);
	let phase = $state<'idle' | 'rolling' | 'won' | 'lost'>('idle');
	let winner = $state('');
	let requestId = 0;
	let loadFailed = $state(false);
	const myPrize = $derived(st?.winners.find(w => w.me));
	let revealTimer: ReturnType<typeof setTimeout>;
	let showingWin = false;
	let drawCount = $state(1);

	async function load() {
		const id = ++requestId;
		try {
			const next = await api<State>('/me/raffle');
			if (id !== requestId) return;
			const previous = st?.round === next.round ? st : null;
			const mine = next.winners.find(w => w.me);
			if (!previous) {
				clearTimeout(revealTimer);
				phase = mine ? 'won' : 'idle';
				showingWin = !!mine;
				winner = mine?.nick ?? '';
			} else if (next.entered && next.winners.length > previous.winners.length) {
				const added = next.winners.slice(0, next.winners.length - previous.winners.length);
				if (!mine || added.some(w => w.me)) reveal(!!mine, (mine ?? added[0]).nick, added.length);
			}
			st = next;
			loadFailed = false;
		} catch { if (id === requestId) loadFailed = true; }
	}
	function reveal(won: boolean, nick: string, count: number) {
		if (!won && (phase === 'won' || (phase === 'rolling' && showingWin))) return;
		clearTimeout(revealTimer);
		showingWin = won;
		drawCount = count;
		phase = 'rolling';
		winner = nick;
		buzz([20, 60, 20, 60, 20]);
		revealTimer = setTimeout(() => {
			phase = won ? 'won' : 'lost';
			buzz(won ? [60, 40, 60, 40, 200] : 30);
			if (won) celebrate();
			load();
		}, 2600);
	}

	onMount(() => {
		let ws: WebSocket | undefined, closed = false, retry: ReturnType<typeof setTimeout>;
		let failures = 0;
		const connect = () => {
			if (closed) return;
			ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/me/raffle/ws`);
			ws.onopen = () => {
				live = true;
				void load();
				failures = 0;
			};
			ws.onmessage = (e) => {
				if (e.data === 'pong') return;
				void load();
			};
			ws.onclose = () => {
				live = false;
				if (!closed) retry = setTimeout(connect, Math.min(3000 * 2 ** failures++, 30_000) + Math.random() * 3000);
			};
		};
		load();
		connect();
		const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
		document.addEventListener('visibilitychange', onVisible);
		window.addEventListener('online', onVisible);
		const poll = setInterval(() => {
			if (document.visibilityState === 'visible' && !live) load();
		}, 15_000 + Math.random() * 5000);
		const beat = setInterval(() => {
			if (document.visibilityState !== 'visible') return;
			if (ws?.readyState === WebSocket.OPEN) { ws.send('ping'); void load(); }
		}, 30_000);
		// Tela acesa enquanto o sorteio está aberto
		let lock: WakeLockSentinel | undefined;
		navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
		return () => { closed = true; requestId++; document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', onVisible); clearTimeout(revealTimer); clearTimeout(retry); clearInterval(poll); clearInterval(beat); ws?.close(); void lock?.release(); };
	});

	async function onCode(raw: string) {
		scanning = false;
		const r = await claim(raw.split('/').pop() ?? raw).catch(() => null);
		if (!r) return toast('Não foi possível confirmar a inscrição. Tente de novo.');
		if (!r.ok && r.reason === 'queued') return toast('QR guardado. Confira sua inscrição quando a internet voltar.');
		await load();
		if ('kind' in r && (r.kind === 'sorteio' || r.kind === 'fim') && (r.ok || r.reason === 'dup')) {
			if (r.ok) celebrate();
			toast('Você está no sorteio.');
		} else toast('Procure o QR do sorteio ou do encerramento.');
	}
</script>

{#if scanning}<Scanner {onCode} onClose={() => (scanning = false)} />{/if}

<TopBar back />
<div class="screen wrap">
	<h1 class="page-title">Sorteio</h1>
	{#if !st}
		{#if loadFailed}
			<p role="status">Não foi possível carregar o sorteio.</p>
			<button class="btn" onclick={load}>Tentar novamente</button>
		{:else}<p role="status">Carregando…</p>{/if}
	{:else if !st.entered}
		<section class="box">
			<h2>Leia o QR para entrar</h2>
			<p>A organização mostra o QR do sorteio no telão. Quem ler entra e acompanha o resultado nesta tela.</p>
			<button class="btn primary block" onclick={() => (scanning = true)}>Ler QR do sorteio</button>
		</section>
	{:else}
		<section class="box in" class:rolling={phase === 'rolling'} class:lost={phase === 'lost'} aria-live="assertive">
			{#if phase === 'rolling'}
				<div class="dots" aria-hidden="true">{#each ['#ea4335', '#4285f4', '#34a853', '#f9ab00'] as c, i}<i style:background={c} style:--i={i}></i>{/each}</div>
				<h2>Sorteando…</h2>
			{:else if myPrize}
				<h2>Você ganhou nesta rodada</h2>
				<button class="btn" onclick={() => { winner = myPrize!.nick; phase = 'won'; }}>Mostrar meu prêmio</button>
			{:else if phase === 'lost'}
				<h2>Não foi desta vez</h2>
				<p>{#if drawCount === 1}Quem levou: <b>{winner}</b>.{:else}Confira os {drawCount} nomes na lista abaixo.{/if} Continue com a tela aberta para os próximos sorteios.</p>
			{:else}
				<span class="live"><i></i>Você está no sorteio</span>
				<h2>Deixe esta tela aberta</h2>
				<p>O resultado aparece aqui na hora. Quem for sorteado precisa estar presente.</p>
			{/if}
		</section>
		<p class="small muted" role="status">{st.entries} {st.entries === 1 ? 'pessoa' : 'pessoas'} no sorteio · {live ? 'ao vivo' : 'reconectando…'}</p>
	{/if}

	{#if st?.winners.length}
		<section class="sec">
			<h2 class="h2">Ordem do sorteio</h2>
			<ol class="list winners">{#each [...st.winners].reverse() as w (w.drawOrder)}<li class:me={w.me}><b>{w.drawOrder}º sorteado:</b> {w.nick}{w.me ? ' (você)' : ''}</li>{/each}</ol>
		</section>
	{/if}
</div>

{#if phase === 'won'}
	<div class="won" role="alertdialog" aria-modal="true" aria-label="Você ganhou o sorteio">
		<span class="small">Sorteio DevFest Cerrado</span>
		<h2>Você ganhou!</h2>
		<p class="who">{winner}</p>
		<p>Levante o celular e mostre esta tela para a organização.</p>
		<button class="btn" onclick={() => (phase = 'idle')}>Fechar</button>
	</div>
{/if}

<style>
	.box { display: flex; flex-direction: column; gap: 12px; padding: 20px 18px; border: var(--stroke) solid var(--line); border-radius: 24px; background: var(--surface); }
	.box h2 { font-size: 24px; }
	.box.in { background: var(--p-yellow); border-color: #1e1e1e; min-height: 190px; justify-content: center; }
	.box.lost { background: var(--surface); }
	.box.rolling { align-items: center; text-align: center; }
	.dots { display: flex; gap: 6px; height: 48px; align-items: center; }
	.dots i { width: 14px; height: 30px; border-radius: 999px; border: 2px solid #1e1e1e; }
	.h2 { font-size: 20px; }
	.winners { list-style: none; margin: 0; padding: 0; }
	.winners li { padding: 12px 16px; font-weight: 500; }
	.winners li.me { background: var(--p-green); font-weight: 700; }
	.won {
		position: fixed; inset: 0; z-index: 80; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center;
		padding: 24px; background: var(--green); color: #1e1e1e;
	}
	.won h2 { font-size: clamp(48px, 15vw, 72px); font-weight: 800; font-stretch: 110%; letter-spacing: -0.02em; }
	.who { font-size: 26px; font-weight: 700; padding: 6px 22px; border-radius: 999px; border: var(--stroke) solid #1e1e1e; background: #fff; }
	.won .btn { color: #1e1e1e; background: #fff; border-color: #1e1e1e; margin-top: 12px; }
	@media (prefers-reduced-motion: no-preference) {
		.dots i { animation: hop 0.9s calc(var(--i) * 0.12s) cubic-bezier(0.3, 1.5, 0.5, 1) infinite; }
		.won { animation: flash 0.9s steps(2, jump-none) 3; }
		.won h2 { animation: pop 0.6s cubic-bezier(0.3, 1.7, 0.5, 1); }
	}
	@keyframes hop { 0%, 60%, 100% { transform: none; } 25% { transform: translateY(-12px) rotate(-12deg); } }
	@keyframes flash { 50% { background: var(--yellow); } }
	@keyframes pop { from { transform: scale(0.3) rotate(-8deg); } }
</style>
