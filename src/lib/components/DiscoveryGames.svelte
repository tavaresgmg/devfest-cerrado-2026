<script lang="ts">
	import { MASCOTS, POINTS, TRACKS, sessionById } from '#lib/content.ts';
	import { ZONES, zoneById } from '#lib/venue.ts';
	import { QUICK_POINTS, standAreas, type DiscoveryRound, type QuickGame } from '#lib/quick-challenges.ts';

	let { round, done, busy, claim, message }: {
		round: DiscoveryRound;
		done: (game: QuickGame) => boolean;
		busy: boolean;
		claim: (game: QuickGame, body: object) => Promise<void>;
		message: Partial<Record<QuickGame,string>>;
	} = $props();
	const areaName = $derived(zoneById(round.stand)!.label);
	const areaLetter = $derived(String.fromCharCode(65 + standAreas.indexOf(round.stand)));
	let hint = $state(false);
	let order = $state<string[]>([]);
	const mascot = (id: string) => MASCOTS.find(m => m.id === id)!;
	const landmarks = ['kids','lanche1','trios','hall'];
	let selected = $state<number | null>(null);
	let moves = $state<number[][]>([]);
	let positions = $derived.by(() => {
		const board = [...round.tiles];
		const history = [board.join('')];
		for (const [a,b] of moves) {
			[board[a],board[b]] = [board[b],board[a]];
			history.push(board.join(''));
		}
		return {board,history};
	});
	const solved = $derived(positions.board.every((v,i) => v === i));
	async function swap(i: number) {
		if (busy || solved) return;
		if (selected === null) { selected = i; return; }
		const a = selected;
		selected = null;
		if (a === i) return;
		const board = [...positions.board];
		[board[a],board[i]] = [board[i],board[a]];
		const seen = positions.history.indexOf(board.join(''));
		moves = seen >= 0 ? moves.slice(0,seen) : [...moves,[a,i]];
		if (board.every((v,j) => v === j)) await claim('poster',{answer:moves});
	}
	async function pickMascot(id: string) {
		if (order.length >= 3 || order.includes(id)) return;
		order = [...order,id];
		if (order.length === 3) await claim('timeline',{answer:order});
	}
</script>

<section class="card game">
	<h2>Cadê o estande?</h2>
	{#if done('stand')}
		<p>Área {areaLetter} · {areaName}. Você ganhou {QUICK_POINTS.stand} pontos.</p>
		<p>Passe por lá no intervalo. O QR no estande vale mais {POINTS.estande} pontos na primeira leitura.</p>
		<a href={'/mapa?z='+round.stand+'&rota=1'}>Ver caminho até o estande</a>
	{:else}
		<p>Onde fica {areaName}? Toque em A, B ou C no mapa para ganhar {QUICK_POINTS.stand} pontos.</p>
		<div class="map">
			<svg viewBox="35 0 505 555" aria-hidden="true">
				{#each ZONES.filter(z => z.x < 540 && z.y < 550) as z}
					<rect x={z.x} y={z.y} width={z.w} height={z.h} rx="4" fill={standAreas.some(a => a === z.id) ? 'var(--p-yellow)' : 'var(--surface)'} stroke="var(--soft-line)" stroke-width="3"/>
					{#if landmarks.includes(z.id)}<text x={z.x+z.w/2} y={z.y+z.h/2+6} text-anchor="middle">{z.short ?? z.label}</text>{/if}
				{/each}
			</svg>
			{#each standAreas as id,i}
				{@const z = zoneById(id)!}
				<button class="pin" style:left={(z.x+z.w/2-35)/505*100+'%'} style:top={(z.y+z.h/2)/555*100+'%'} disabled={busy} aria-label={'Área '+String.fromCharCode(65+i)} onclick={() => claim('stand',{answer:id})}>{String.fromCharCode(65+i)}</button>
			{/each}
		</div>
	{/if}
	{#if message.stand}<p role="status">{message.stand}</p>{/if}
</section>

<section class="card game">
	<h2>Qual é a trilha?</h2>
	<p>{sessionById(round.talk)?.title}</p>
	{#if done('track')}
		<p>{TRACKS[sessionById(round.talk)!.track]} · {QUICK_POINTS.track} pontos recebidos.</p>
	{:else}
		<p>Escolha a trilha da palestra para ganhar {QUICK_POINTS.track} pontos.</p>
		{#each round.tracks as track}<button class="btn" disabled={busy} onclick={() => claim('track',{answer:track})}>{TRACKS[track]}</button>{/each}
		{#if hint}<p role="status">Outra palestra dessa trilha é “{sessionById(round.hint)?.title}”.</p>
		{:else}<button class="btn sm" onclick={() => hint=true}>Revelar pista</button>{/if}
	{/if}
	{#if message.track}<p role="status">{message.track}</p>{/if}
</section>

<section class="card game">
	<h2>Quem veio primeiro?</h2>
	{#if done('timeline')}
		<p>{QUICK_POINTS.timeline} pontos recebidos. Veja as edições em ordem.</p>
		<ol>{#each [...round.mascots].sort((a,b) => mascot(a).year-mascot(b).year) as id}<li>{mascot(id).year} · {mascot(id).name}</li>{/each}</ol>
	{:else}
		<p>Toque nos três mascotes do mais antigo ao mais recente. A sequência vale {QUICK_POINTS.timeline} pontos.</p>
		{#each round.mascots as id}<button class="btn" disabled={busy || order.includes(id)} onclick={() => pickMascot(id)}>{order.includes(id) ? (order.indexOf(id)+1)+'º · ' : ''}{mascot(id).name}</button>{/each}
		{#if order.length}<button class="btn sm" disabled={busy} onclick={() => order=[]}>Recomeçar sequência</button>{/if}
	{/if}
	{#if message.timeline}<p role="status">{message.timeline}</p>{/if}
</section>

<section class="card game">
	<h2>Cartaz embaralhado</h2>
	{#if done('poster')}
		<img class="poster" src="/img/cerrado.webp" alt="Ilustração do Cerrado com ipê-amarelo, buriti e lobo-guará"/>
		<p>Cartaz montado. {QUICK_POINTS.poster} pontos recebidos.</p>
	{:else}
		<p>Toque em duas peças para trocar suas posições. Monte a imagem e ganhe {QUICK_POINTS.poster} pontos.</p>
		<div class="puzzle">
			{#each positions.board as tile,i}
				<button class="piece" class:chosen={selected===i} aria-pressed={selected===i} aria-label={'Posição '+(i+1)+', fragmento '+['superior esquerdo','superior direito','inferior esquerdo','inferior direito'][tile]} style:background-position={(tile%2)*100+'% '+Math.floor(tile/2)*100+'%'} disabled={busy || solved} onclick={() => swap(i)}></button>
			{/each}
		</div>
		{#if solved}<button class="btn" disabled={busy} onclick={() => claim('poster',{answer:moves})}>Receber pontos</button>{/if}
	{/if}
	{#if message.poster}<p role="status">{message.poster}</p>{/if}
</section>

<style>
	.game { display:grid; gap:10px; padding:1.2rem; min-width:0; }
	.map { position:relative; width:100%; max-width:355px; aspect-ratio:505/555; background:var(--p-mint,var(--surface)); border:1px solid var(--soft-line); border-radius:12px; overflow:hidden; }
	.map svg { display:block; width:100%; height:100%; }
	.map text { font-size:16px; fill:var(--ink); }
	.pin { position:absolute; transform:translate(-50%,-50%); width:44px; height:44px; border:2px solid var(--ink); border-radius:100%; background:var(--p-yellow); font-weight:800; }
	.puzzle { display:grid; grid-template-columns:repeat(2,1fr); gap:3px; }
	.piece { aspect-ratio:16/9; background-image:url('/img/cerrado.webp'); background-size:200% 200%; padding:0; border:0; border-radius:3px; }
	.piece.chosen { box-shadow:inset 0 0 0 4px var(--ink),inset 0 0 0 7px white; }
	.poster { width:100%; border-radius:6px; }
</style>
