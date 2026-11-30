<script lang="ts">
	import { goto } from '$app/navigation';
	import { MASCOTS, ROOM_ZONE, SESSIONS, SPEAKERS, TALK_TRACKS, sessionById } from '#lib/content.ts';
	import { ApiError, api, app, celebrate, closeSheet, now, openSheet, toast, toggleAgenda, ui } from '#lib/store.svelte.ts';
	import { fmt, statusAt } from '#lib/time.ts';
	import { qrSvg, claimUrl } from '#lib/qr.ts';
	import Sheet from './Sheet.svelte';
	import TrackChip from './TrackChip.svelte';
	import SessionRow from './SessionRow.svelte';
	import ScanResult from './ScanResult.svelte';
	import MascotSticker from './MascotSticker.svelte';
	import Rating from './Rating.svelte';
	import SpeakerAvatar from './SpeakerAvatar.svelte';

	// Quiz
	let answers = $state<number[]>([]);
	let result = $state<{ hits: number; keys: number[] } | null>(null);
	let sending = $state(false);
	$effect(() => {
		if (ui.sheet?.type === 'quiz') { answers = []; result = null; }
	});
	async function sendQuiz(id: string, total: number) {
		if (answers.filter((a) => a !== undefined).length < total) return toast('Responda todas as perguntas.');
		sending = true;
		try {
			const r = await api<{ hits: number; keys: number[]; points: number }>('/me/quiz', { body: { sid: id, answers } });
			result = r;
			app.me!.points = r.points;
			app.me!.quiz = { ...app.me!.quiz, [id]: r.hits };
			if (r.hits === total) celebrate();
		} catch (e) {
			toast(e instanceof ApiError && e.message === 'done' ? 'Você já respondeu este quiz.' : 'Não deu para enviar. Tente de novo.');
		} finally {
			sending = false;
		}
	}
</script>

{#if ui.sheet?.type === 'session'}
	{@const s = sessionById(ui.sheet.id)!}
	{@const st = statusAt(s, now())}
	{@const on = !!app.me?.agenda.includes(s.id)}
	{@const talk = TALK_TRACKS.includes(s.track)}
	<Sheet label={s.title}>
		<div class="chips"><TrackChip session track={s.track} keynote={s.keynote} />{#if st === 'current'}<span class="live"><i></i>Agora</span>{/if}</div>
		<h2>{s.title}</h2>
		<div class="meta">
			<span><span class="time">{fmt(s.start)}–{fmt(s.end)}</span>, sábado</span>
			{#if ROOM_ZONE[s.room]}
				<button class="link" onclick={() => { closeSheet(); goto(`/mapa?z=${ROOM_ZONE[s.room]}&rota=1`); }}>{s.room}: ver no mapa</button>
			{:else}<span>{s.room}</span>{/if}
		</div>
		<p>{s.desc}</p>
		{#if s.sp.length}
			<div class="people">
				{#each s.sp as id}
					{@const p = SPEAKERS[id]}
					<button class="person" onclick={() => openSheet({ type: 'speaker', id })}>
						<SpeakerAvatar speaker={p} />
						<span><b>{p.name}</b><br /><span class="small muted">{p.role}</span></span>
					</button>
				{/each}
			</div>
		{/if}
		<div class="actions">
			{#if s.track === 'workshops'}<a class="btn block" href="/mentorias?workshops" onclick={closeSheet}>Ver inscrições para workshops</a>{/if}
			{#if talk || s.sp.length}
				<button class="btn block" class:primary={!on} onclick={() => toast(toggleAgenda(s.id) ? 'Adicionada à sua agenda' : 'Removida da sua agenda')}>
					{on ? 'Remover da minha agenda' : 'Adicionar à minha agenda'}
				</button>
			{/if}
			{#if st === 'past' && on}<Rating sid={s.id} title={s.title} />{/if}
			{#if st === 'current' && talk}
				<button class="btn block" onclick={() => { closeSheet(); goto('/qr?ler=1'); }}>Ler QR da sessão</button>
			{/if}
			{#if s.quiz}
				{#if s.id in (app.me?.quiz ?? {})}
					<p class="small">Quiz respondido: {app.me!.quiz[s.id]} de {s.quiz.length} certas.</p>
				{:else if st === 'past'}
					<button class="btn primary block" onclick={() => openSheet({ type: 'quiz', id: s.id })}>Responder quiz ({s.quiz.length} perguntas)</button>
				{:else}
					<p class="small muted">O quiz desta sessão abre quando ela terminar.</p>
				{/if}
			{/if}
		</div>
	</Sheet>
{:else if ui.sheet?.type === 'speaker'}
	{@const p = SPEAKERS[ui.sheet.id]}
	{@const id = ui.sheet.id}
	<Sheet label={p.name}>
		<SpeakerAvatar speaker={p} large />
		<div><h2>{p.name}</h2><p class="muted">{p.role}</p></div>
		<p>{p.bio}</p>
		<div class="links">{#each p.links as l}<a class="btn sm" href={l.url} target="_blank" rel="noopener">{l.label}</a>{/each}</div>
		<div class="list-plain">
			<h3>Sessões</h3>
			{#each SESSIONS.filter((s) => s.sp.includes(id)) as s (s.id)}<SessionRow {s} showTime />{/each}
		</div>
	</Sheet>
{:else if ui.sheet?.type === 'quiz'}
	{@const s = sessionById(ui.sheet.id)!}
	<Sheet label="Quiz">
		<h2>Quiz: {s.title}</h2>
		<p class="small muted">Cada acerto vale 10 pontos. Você responde uma vez.</p>
		<form class="quiz" onsubmit={(e) => { e.preventDefault(); sendQuiz(s.id, s.quiz!.length); }}>
			{#each s.quiz! as q, i}
				<fieldset disabled={!!result}>
					<legend>{i + 1}. {q.q}</legend>
					{#each q.o as o, j}
						<label class="opt" class:right={result && result.keys[i] === j} class:wrong={result && answers[i] === j && result.keys[i] !== j}>
							<input type="radio" name="q{i}" value={j} bind:group={answers[i]} />{o}
						</label>
					{/each}
				</fieldset>
			{/each}
			{#if result}
				<div class="alert" style:background="var(--p-green)"><strong>{result.hits} de {s.quiz!.length} certas, +{result.hits * 10} pontos</strong></div>
				<button class="btn block" type="button" onclick={closeSheet}>Fechar</button>
			{:else}
				<button class="btn primary block" type="submit" disabled={sending}>{sending ? 'Enviando…' : 'Enviar respostas'}</button>
			{/if}
		</form>
	</Sheet>
{:else if ui.sheet?.type === 'scan'}
	<Sheet label="Leitura de QR">
		{#key ui.sheet.code}<ScanResult code={ui.sheet.code} onDone={(destination) => { closeSheet(); if (destination) goto(destination); }} />{/key}
	</Sheet>
{:else if ui.sheet?.type === 'qr'}
	<Sheet label="QR de teste">
		<h2>{ui.sheet.label}</h2>
		<p class="small muted">Leia com a câmera de outro celular. O link abre o app e valida o código.</p>
		<div class="qrbox">{#await qrSvg(claimUrl(ui.sheet.code)) then svg}{@html svg}{/await}</div>
		<p class="code small" style="text-align:center">{ui.sheet.code}</p>
		<button class="btn block" onclick={closeSheet}>Fechar</button>
	</Sheet>
{:else if ui.sheet?.type === 'mascot'}
	{@const m = MASCOTS.find((x) => x.id === (ui.sheet as { id: string }).id)!}
	<Sheet label={m.name}>
		<div class="masc"><MascotSticker artId={m.id} size={182} idle /></div>
		<h2 class="masc-name">{m.name}</h2>
		<p class="masc-line">{m.line}</p>
		{#if m.id === 'tatu'}<a class="btn block" href="/mascotes" onclick={closeSheet}>Ver a outra pose</a>{/if}
		{#if m.source}<a class="btn block" href={m.source} target="_blank" rel="noopener noreferrer">Ver fonte oficial</a>{/if}
		<button class="btn block" onclick={closeSheet}>Fechar</button>
	</Sheet>
{:else if ui.sheet?.type === 'install'}
	<Sheet label="Instalar o app">
		<h2>Coloque o app na Tela de Início</h2>
		<p class="muted">Assim ele abre em tela cheia e funciona sem internet. Precisa ser pelo Safari.</p>
		<ol class="steps">
			<li>Toque em <b>Compartilhar</b> <span aria-hidden="true">⬆︎</span> na barra do Safari.</li>
			<li>Escolha <b>Adicionar à Tela de Início</b>.</li>
			<li>Toque em <b>Adicionar</b> e abra o app pelo ícone.</li>
		</ol>
		<button class="btn primary block" onclick={closeSheet}>Entendi</button>
	</Sheet>
{/if}

<style>
	.masc { display: grid; place-items: center; padding-top: 4px; }
	.masc-name { text-align: center; font-size: 28px; font-stretch: 110%; }
	.masc-line { text-align: center; font-size: 18px; color: var(--muted); text-wrap: balance; }
	h2 { font-size: 24px; font-stretch: 95%; }
	h3 { font-size: 17px; }
	.chips { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
	.meta { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; font-size: 15px; }
	.actions { display: flex; flex-direction: column; gap: 10px; }
	.people, .list-plain { display: flex; flex-direction: column; gap: 8px; }
	.person { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: center; padding: 10px 12px; border-radius: 18px; border: var(--stroke) solid var(--line); background: var(--surface); text-align: left; width: 100%; overflow-wrap: anywhere; }
	.links { display: flex; flex-wrap: wrap; gap: 8px; }
	.quiz { display: flex; flex-direction: column; gap: 18px; }
	fieldset { border: 0; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
	legend { font-weight: 700; margin-bottom: 8px; font-size: 17px; }
	.opt { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 14px; border: var(--stroke) solid var(--line); background: var(--surface); }
	.opt input { width: 20px; height: 20px; accent-color: var(--blue); }
	.opt.right { background: var(--p-green); }
	.opt.wrong { background: var(--p-red); }
	.qrbox { align-self: center; width: 260px; max-width: 100%; background: #fff; border: var(--stroke) solid #1e1e1e; border-radius: 18px; padding: 10px; }
	.qrbox :global(svg) { display: block; width: 100%; height: auto; }
	.steps { margin: 0; padding-left: 22px; display: flex; flex-direction: column; gap: 10px; font-size: 17px; }
</style>
