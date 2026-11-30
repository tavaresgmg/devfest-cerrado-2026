<script lang="ts">
	import { MASCOTS, SPEAKERS, TRACKS, sessionById, type Session } from '#lib/content.ts';
	import { QUICK_POINTS, challengeTalks, compatibleTalks, type QuickGame, type SpeakerQuestion, type DiscoveryRound } from '#lib/quick-challenges.ts';
	import { ApiError, api, app, celebrate, flushAgenda, openSheet, sync } from '#lib/store.svelte.ts';
	import { fmtH } from '#lib/time.ts';

	import DiscoveryGames from './DiscoveryGames.svelte';
	let { question, discovery }: { question: SpeakerQuestion; discovery: DiscoveryRound } = $props();
	let saved = $state<QuickGame[]>([]);
	const done = (game: QuickGame) => saved.includes(game) || !!app.me?.scans.some(s => s.kind === 'challenge' && s.ref === game);
	let busy = $state(false);
	let message = $state<Partial<Record<QuickGame,string>>>({});
	let cards = $state<string[]>(Array(6).fill(''));
	let first = $state<number | null>(null);
	let pairs = $state<number[][]>([]);
	let misses = $state<string[]>([]);
	let firstId = $state(''), secondId = $state('');
	const firstTalk = $derived(challengeTalks.find(s => s.id === firstId));
	const options = $derived(firstTalk ? challengeTalks.filter(s => compatibleTalks(firstTalk!,s)) : []);
	const talkLabel = (s: Session) => `${fmtH(s.start)} · ${TRACKS[s.track]} · ${s.title}`;
	const mascotName = (id: string) => MASCOTS.find(m => m.id === id)?.name ?? '';
	const symbols: Record<string,string> = {lobo:'🐺',tatu:'🐾',pequi:'🌽'};

	async function claim(game: QuickGame, body: object) {
		if (busy || done(game)) return;
		busy = true;
		try {
			if (game === 'itinerary') await flushAgenda();
			const result = await api<{pts:number}>(`/me/challenges/${game}`, {body});
			saved = [...saved,game];
			message[game] = result.pts ? `+${result.pts} pontos!` : 'Pontos já recebidos.';
			if (result.pts) celebrate();
			await sync();
		} catch (e) {
			if (game === 'speaker' && e instanceof ApiError && e.status === 422) {
				misses = [...misses, (body as {speaker:string}).speaker];
				message.speaker = 'Quase! Tente outro nome.';
			} else if (e instanceof ApiError && e.status === 422) message[game] = 'Ainda não. Tente outra resposta.';
			else message[game] = 'Não foi possível confirmar. Tente novamente.';
		} finally { busy = false; }
	}

	async function flip(i: number) {
		if (busy || cards[i] || done('memory')) return;
		busy = true;
		message.memory = '';
		try {
			const { mascot } = await api<{mascot:string}>('/me/challenges/memory/card', {body:{index:i}});
			cards[i] = mascot;
			if (first === null) { first = i; return; }
			const previous = first;
			first = null;
			if (cards[previous] === mascot) pairs = [...pairs,[previous,i]];
			else {
				await new Promise(resolve => setTimeout(resolve,900));
				cards[previous] = cards[i] = '';
			}
		} catch { message.memory = 'Falha ao virar a carta. Toque para tentar de novo.'; }
		finally { busy = false; }
		if (pairs.length === 3) await claim('memory',{pairs});
	}
</script>

{#if discovery}<DiscoveryGames round={discovery} {done} {busy} {claim} {message} />{/if}

<section class="card quick">
	<h2>Memória dos mascotes</h2>
	{#if done('memory')}<p>Três pares encontrados. {QUICK_POINTS.memory} pontos recebidos.</p>
	{:else}
		<p>Vire duas cartas por vez. Encontre os três pares para ganhar {QUICK_POINTS.memory} pontos.</p>
		<div class="board">
			{#each cards as card,i}
				<button class="tile" class:up={!!card} disabled={busy || !!card} onclick={() => flip(i)} aria-label={'Carta '+(i+1)+(card ? ', '+mascotName(card) : ', virar')}>
					<b aria-hidden="true">{card ? symbols[card] : '?'}</b>{#if card}<small>{mascotName(card)}</small>{/if}
				</button>
			{/each}
		</div>
		{#if pairs.length === 3}<button class="btn" disabled={busy} onclick={() => claim('memory',{pairs})}>Receber pontos</button>{/if}
	{/if}
	{#if message.memory}<p role="status">{message.memory}</p>{/if}
</section>
<section class="card quick">
	<h2>De quem é essa palestra?</h2>
	<p>{sessionById(question.session)?.title}</p>
	{#if done('speaker')}
		{@const id = sessionById(question.session)!.sp[0]}
		<p>{SPEAKERS[id].name} · {QUICK_POINTS.speaker} pontos recebidos.</p>
		<button class="btn" onclick={() => openSheet({type:'speaker',id})}>Ver perfil de quem palestra</button>
	{:else}
		<p>Escolha quem apresenta para ganhar {QUICK_POINTS.speaker} pontos.</p>
		{#each question.choices as id}
			<button class="btn answer" disabled={busy || misses.includes(id)} onclick={() => claim('speaker',{session:question.session,speaker:id})}>{SPEAKERS[id].name}</button>
		{/each}
	{/if}
	{#if message.speaker}<p role="status">{message.speaker}</p>{/if}
</section>
<section class="card quick">
	<h2>Monte seu roteiro</h2>
	{#if done('itinerary')}
		<p>Roteiro salvo. {QUICK_POINTS.itinerary} pontos recebidos.</p>
		<a href="/programacao?minha">Ver minha agenda</a>
	{:else}
		<p>Salve duas palestras de trilhas diferentes, sem choque de horário, para ganhar {QUICK_POINTS.itinerary} pontos.</p>
		<label>Primeira palestra<select bind:value={firstId} onchange={() => secondId=''} disabled={busy}>
			<option value="">Escolher palestra</option>{#each challengeTalks as s}<option value={s.id}>{talkLabel(s)}</option>{/each}
		</select></label>
		<label>Segunda palestra<select bind:value={secondId} disabled={busy || !firstTalk}>
			<option value="">Escolher palestra compatível</option>{#each options as s}<option value={s.id}>{talkLabel(s)}</option>{/each}
		</select></label>
		<button class="btn primary" disabled={busy || !secondId} onclick={() => claim('itinerary',{sessions:[firstId,secondId]})}>Salvar roteiro</button>
	{/if}
	{#if message.itinerary}<p role="status">{message.itinerary}</p>{/if}
</section>

<style>
	.quick { display:grid; grid-template-columns:minmax(0,1fr); gap:10px; padding:1.2rem; min-width:0; }
	.board { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
	.tile { min-height:68px; background:var(--p-yellow); border:var(--stroke) solid var(--line); border-radius:12px; display:grid; place-content:center; }
	.tile b { font-size:24px; }
	.tile.up { background:var(--surface); color:var(--ink); opacity:1; }
	.answer { justify-content:flex-start; text-align:left; }
	label { display:grid; grid-template-columns:minmax(0,1fr); gap:4px; min-width:0; }
	select { box-sizing:border-box; width:100%; min-width:0; max-width:100%; text-overflow:ellipsis; min-height:44px; font:inherit; }
</style>
