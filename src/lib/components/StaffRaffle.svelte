<script lang="ts">
	import { onMount } from 'svelte';
	import { staffFetch } from '#lib/staff.ts';

	type Winner = { nick: string; ticket: string; drawOrder: number };
	type Raffle = { round: number; entries: number; online: number; winners: Winner[] };

	let raffle = $state<Raffle | null>(null);
	let live = $state(false);
	let busy = $state(false);
	let quantity = $state<number | undefined>(1);
	const available = $derived(raffle ? raffle.entries - raffle.winners.length : 0);
	const valid = $derived(quantity !== undefined && Number.isInteger(quantity) && quantity >= 1 && quantity <= available);
	let confirmReset = $state<number | null>(null);
	let message = $state('');
	let loadId = 0;

	async function refresh(showError = false) {
		const id = ++loadId;
		try {
			const response = await staffFetch('raffle');
			if (!response.ok) throw new Error();
			const next = await response.json() as Raffle;
			if (id === loadId) raffle = next;
		} catch {
			if (id === loadId && (showError || !raffle)) message = 'Não foi possível atualizar o sorteio.';
		}
	}

	async function act(action: 'draw' | 'reset') {
		if (busy || (action === 'draw' && (!valid || !raffle))) return;
		busy = true;
		message = '';
		try {
			const response = await staffFetch('raffle/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action === 'draw' ? { count: quantity, round: raffle!.round, previousWinners: raffle!.winners.length } : { round: confirmReset }) });
			if (response.status === 409) {
				confirmReset = null;
				message = 'A lista mudou. Confira os sorteados e tente novamente.';
			} else if (!response.ok) {
				message = 'Não foi possível concluir. Confira a lista antes de tentar de novo.';
			} else if (action === 'draw') {
				const { winners } = await response.json() as { winners: Winner[] };
				message = winners.length === 1 ? `${winners[0].drawOrder}º sorteado: ${winners[0].nick}` : `${winners.length} pessoas sorteadas. Confira os nomes abaixo.`;
			} else {
				confirmReset = null;
				message = 'Nova rodada aberta. Todos precisam ler o QR de novo.';
			}
		} catch {
			message = 'Conexão interrompida. Confira a lista antes de tentar de novo.';
		} finally {
			await refresh();
			busy = false;
		}
	}

	onMount(() => {
		let socket: WebSocket | undefined;
		let reconnect: ReturnType<typeof setTimeout>;
		let refreshTimer: ReturnType<typeof setTimeout> | undefined;
		let closed = false;

		const connect = () => {
			if (closed) return;
			socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/staff/raffle/ws`);
			socket.onopen = () => { live = true; void refresh(); };
			socket.onmessage = ({ data }) => {
				if (data !== 'refresh' || refreshTimer) return;
				refreshTimer = setTimeout(() => {
					refreshTimer = undefined;
					void refresh();
				}, 350);
			};
			socket.onclose = () => {
				live = false;
				if (!closed) reconnect = setTimeout(connect, 4000);
			};
		};

		void refresh();
		connect();
		const fallback = setInterval(() => { if (!live) void refresh(); }, 5000);
		const heartbeat = setInterval(() => { if (socket?.readyState === WebSocket.OPEN) socket.send('ping'); }, 25000);

		return () => {
			closed = true;
			clearTimeout(reconnect);
			clearTimeout(refreshTimer);
			clearInterval(fallback);
			clearInterval(heartbeat);
			socket?.close();
		};
	});
</script>

<section class="raffle">
	<div class="headline">
		<h1>Sorteio</h1>
		<span class="live" class:connected={live}>{live ? 'Ao vivo' : 'Atualizando periodicamente'}</span>
	</div>
	<p class="muted">Mostre o QR do sorteio no telão. Cada inscrito tem a mesma chance. Quem já ganhou nesta rodada sai dos próximos sorteios.</p>
	<div class="stats">
		<div><strong>{raffle?.entries ?? '—'}</strong><span>Inscritos nesta rodada</span></div>
		<div><strong>{raffle?.online ?? '—'}</strong><span>Com a tela aberta</span></div>
		<div><strong>{raffle?.winners.length ?? '—'}</strong><span>Pessoas sorteadas</span></div>
	</div>
	<label class="quantity">Quantas pessoas sortear?
		<input type="number" min="1" max={available} step="1" bind:value={quantity} disabled={busy || !available} aria-describedby="raffle-available" />
	</label>
	{#if raffle}<p class="small muted" id="raffle-available">{available} {available === 1 ? 'pessoa disponível' : 'pessoas disponíveis'} nesta rodada.</p>{/if}
	<div class="actions">
		<button class="btn primary" disabled={busy || !valid} onclick={() => act('draw')}>Sortear</button>
		<button class="btn" disabled={busy} onclick={() => refresh(true)}>Atualizar</button>
		<a class="btn" href="/equipe/qrs?grupo=sorteio">Abrir QR do sorteio</a>
	</div>
	{#if message}<p class="alert" role="status">{message}</p>{/if}
	<section class="results" aria-label="Ordem do sorteio">
		<h2>Ordem do sorteio</h2>
		{#if raffle?.winners.length}
			<ol>
				{#each [...raffle.winners].reverse() as w (w.drawOrder)}
					<li><b>{w.drawOrder}º sorteado: {w.nick}</b><span class="small muted">Ingresso {w.ticket}</span></li>
				{/each}
			</ol>
		{:else if raffle}<p class="muted">Ninguém foi sorteado nesta rodada.</p>{:else}<p role="status">Carregando…</p>{/if}
	</section>
	{#if raffle}
		{#if confirmReset}
			<div class="alert"><b>Abrir nova rodada?</b><span class="small">As inscrições e os sorteados da rodada atual saem da tela. Todos precisarão ler o QR de novo.</span>
				<div class="actions"><button class="btn sm primary" disabled={busy} onclick={() => act('reset')}>Abrir nova rodada</button><button class="btn sm" onclick={() => (confirmReset = null)}>Cancelar</button></div>
			</div>
		{:else}<button class="btn sm" disabled={busy} onclick={() => (confirmReset = raffle?.round ?? null)}>Nova rodada</button>{/if}
	{/if}
</section>

<style>
	.raffle { display: grid; gap: 16px; }
	.headline { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
	.headline h1 { font-size: clamp(28px, 5vw, 38px); }
	.live { border-radius: 999px; padding: 5px 10px; font-size: 12px; font-weight: 700; background: var(--p-yellow); }
	.live.connected { background: var(--p-green); color: #17472b; }
	.stats { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 8px; }
	.stats div { display: grid; align-content: start; gap: 2px; border: 1px solid var(--soft-line); background: var(--surface); border-radius: 12px; padding: clamp(8px, 2vw, 16px); }
	.stats strong { display: block; font-size: clamp(23px, 5vw, 34px); font-variant-numeric: tabular-nums; }
	.stats span { font-size: 13px; }
	.actions { display: flex; flex-wrap: wrap; gap: 8px; }
	.quantity { display: grid; justify-items: start; gap: 6px; font-weight: 700; }
	.quantity input { width: 7rem; padding: 8px; font: inherit; }
	.results { display: grid; gap: 10px; background: var(--surface); border: 1px solid var(--soft-line); border-radius: 12px; padding: 15px; }
	.results h2 { font-size: 20px; }
	ol { list-style: none; padding: 0; margin: 0; }
	li { border-top: 1px solid var(--soft-line); padding-block: 10px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; }
	.raffle > button { justify-self: start; }
</style>
