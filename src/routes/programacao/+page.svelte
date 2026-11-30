<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { EVENT, ROOMS, SCHEDULE_SOURCE, SESSIONS, TALK_TRACKS, TRACKS } from '#lib/content.ts';
	import { app, flushAgenda, now, toast } from '#lib/store.svelte.ts';
	import { fmt, statusAt } from '#lib/time.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import SessionRow from '#lib/components/SessionRow.svelte';
	import Rating from '#lib/components/Rating.svelte';
	import MentorshipList from '#lib/components/MentorshipList.svelte';
	import { mentorship } from '#lib/mentorship.svelte.ts';

	const mine = $derived(page.url.searchParams.has('minha'));
	let track = $state('all');
	let room = $state('all');

	const list = $derived(
		SESSIONS.filter((s) => (track === 'all' || s.track === track || s.track === 'geral') && (room === 'all' || s.room === room))
	);
	const starts = $derived([...new Set(list.map((s) => s.start))]);
	const agenda = $derived((app.me?.agenda ?? []).map((id) => SESSIONS.find((s) => s.id === id)).filter((s) => s !== undefined).sort((a, b) => a.start - b.start));
	const clash = (id: string) => { const s = agenda.find((x) => x.id === id)!; return agenda.some((o) => o.id !== id && o.start < s.end && s.start < o.end); };
	// O calendário continua para todos mesmo com o push: o aviso por push depende de a pessoa ativar e não tem entrega garantida
	let saved = $state(false);

	async function calendar() {
		try {
		 await flushAgenda();
		 saved = true;
		 location.href = '/api/me/agenda.ics';
		} catch { toast('Sem conexão. Sincronize sua agenda antes de salvar no calendário.'); }
	}
</script>

<TopBar />
<div class="screen wrap">
	<div class="sec">
		<div class="seg" role="tablist" aria-label="Ver">
			<button role="tab" aria-selected={!mine} onclick={() => goto('/programacao', { replace: true, reset: false })}>Programação</button>
			<button role="tab" aria-selected={mine} onclick={() => goto('/programacao?minha', { replace: true, reset: false })}>Minha agenda{agenda.length ? ` (${agenda.length})` : ''}</button>
		</div>
	</div>

	{#if !mine}
		<p class="muted small">Horários e locais sujeitos a alterações. <a href={SCHEDULE_SOURCE} target="_blank" rel="noopener">Site oficial do evento</a>.</p>
 <a class="btn" href="/mentorias">Ver mentorias e workshops</a>
 <p class="muted small">{EVENT.dateLabel}. Toque na estrela para pôr na sua agenda.</p>
		<div class="filters">
			<div class="chips" role="group" aria-label="Trilha">
				<span class="lbl">Trilha</span>
				{#each [['all', 'Todas'], ...TALK_TRACKS.map((t) => [t, TRACKS[t]])] as [v, l]}
					<button class="chip" data-track={v === 'all' ? undefined : v} aria-pressed={track === v} onclick={() => (track = v)}>{l}</button>
				{/each}
			</div>
			<div class="chips" role="group" aria-label="Sala">
				<span class="lbl">Sala</span>
				{#each [['all', 'Todas'], ...ROOMS.map((r) => [r, r])] as [v, l]}
					<button class="chip" aria-pressed={room === v} onclick={() => (room = v)}>{l}</button>
				{/each}
			</div>
		</div>
		<div class="slots">
			{#each starts as t (t)}
				<div class="slot">
					<span class="time" class:live-t={list.some((s) => s.start === t && statusAt(s, now()) === 'current')}>{fmt(t)}</span>
					<div class="rows">{#each list.filter((s) => s.start === t) as s (s.id)}<SessionRow {s} />{/each}</div>
				</div>
			{/each}
		</div>
	{:else}
		<section class="sec">
			<h2>Minhas inscrições</h2>
			<MentorshipList mine />
			<a href="/mentorias">Explorar mentorias e workshops</a>
		</section>
	{#if agenda.length || mentorship.list.some((m) => m.status === 'confirmed')}
		<div class="cal">
			<p class="small">{saved ? 'Mudou a agenda? Salve de novo.' : 'Aviso 10 min antes de cada sessão.'}</p>
			<button class="btn sm" class:primary={!saved} onclick={calendar}>{saved ? 'Atualizar calendário' : 'Salvar no calendário'}</button>
		</div>
		<div class="tl">
			{#each agenda as s (s.id)}
				<div class="tl-item {statusAt(s, now())}">
					<span class="time">{fmt(s.start)}–{fmt(s.end)}</span>
					{#if clash(s.id)}<span class="conflict">Mesmo horário de outra sessão escolhida</span>{/if}
					<SessionRow {s} />
					{#if statusAt(s, now()) === 'past'}<Rating sid={s.id} title={s.title} />{/if}
				</div>
			{/each}
		</div>
	{:else}
		<div class="empty">
			<h2 style="font-size:19px">Sua agenda está vazia</h2>
			<p class="muted">Escolha as sessões na programação com a estrela. Elas aparecem aqui em ordem de horário.</p>
			<button class="btn primary" onclick={() => goto('/programacao', { replace: true })}>Abrir programação</button>
		</div>
	{/if}
	{/if}
</div>

<style>
	.seg { display: grid; grid-template-columns: 1fr 1fr; border: var(--stroke) solid var(--line); border-radius: 999px; padding: 3px; background: var(--surface); }
	.seg button { border: 0; background: none; height: 42px; border-radius: 999px; font-weight: 500; font-size: 15px; }
	.seg button[aria-selected='true'] { background: var(--ink); color: var(--bg); }
	.filters { display: flex; flex-direction: column; gap: 8px; margin-top: -12px; }
	.chips {
		display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding-block: 2px;
		margin-inline: calc(-1 * max(16px, env(safe-area-inset-left, 0px))); padding-inline: max(16px, env(safe-area-inset-left, 0px));
	}
	.chips::-webkit-scrollbar { display: none; }
	.chip { flex: none; height: 36px; padding: 0 14px; border-radius: 999px; border: var(--stroke) solid var(--line); background: var(--surface); font-size: 14px; font-weight: 500; }
	.chip[aria-pressed='true'] { background: var(--ink); color: var(--bg); }
	.chip[data-track] { background: var(--track-bg); color: var(--ink); }
	.chip[data-track][aria-pressed='true'] { box-shadow: inset 0 0 0 2px var(--ink); font-weight: 750; }
	.lbl { flex: none; align-self: center; font-size: 13px; color: var(--muted); width: 40px; }
	.slots { display: flex; flex-direction: column; gap: 18px; }
	.slot { display: grid; grid-template-columns: 56px 1fr; gap: 12px; }
	.slot > .time { font-size: 15px; padding-top: 14px; }
	.live-t { color: var(--red); }
	.rows { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
	.cal { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 8px 8px 16px; border: var(--stroke) solid var(--line); border-radius: 18px; background: var(--surface); }
	.cal .btn { flex: none; }
	.tl { position: relative; display: flex; flex-direction: column; gap: 14px; padding-left: 26px; }
	.tl::before { content: ''; position: absolute; left: 7px; top: 8px; bottom: 8px; width: var(--stroke); background: var(--line); }
	.tl-item { position: relative; display: flex; flex-direction: column; gap: 4px; }
	.tl-item::before { content: ''; position: absolute; left: -26px; top: 4px; width: 16px; height: 16px; border-radius: 50%; border: var(--stroke) solid var(--line); background: var(--surface); }
	.tl-item.current::before { background: var(--red); }
	.tl-item.past::before { background: var(--soft-line); }
	.tl-item .time { font-size: 14px; }
	.conflict { font-size: 13px; font-weight: 500; color: var(--err); }
</style>
