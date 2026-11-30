<script lang="ts">
	import { QUICK_TOTAL } from '#lib/quick-challenges.ts';
	import { LINKS, SESSIONS, SPEAKERS } from '#lib/content.ts';
	import { app, now, openSheet } from '#lib/store.svelte.ts';
	import { daysToEvent, fmt, fmtH, statusAt } from '#lib/time.ts';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import Doodles from '#lib/components/Doodles.svelte';
	import TopBar from '#lib/components/TopBar.svelte';
	import Brace from '#lib/components/Brace.svelte';
	import TrackChip from '#lib/components/TrackChip.svelte';
	import SessionRow from '#lib/components/SessionRow.svelte';
	import SponsorList from '#lib/components/SponsorList.svelte';
	import MentorshipPrompt from '#lib/components/MentorshipPrompt.svelte';
	import PushCard from '#lib/components/PushCard.svelte';
	import { onMount } from 'svelte';
	import { MENTORSHIP } from '#lib/content.ts';
	import { sync } from '#lib/store.svelte.ts';

	// Mentorias reservadas que pedem ação agora: confirmar presença ou ler o QR da sala
	const due = $derived((app.me?.mentorships ?? []).filter((m) => m.status === 'confirmed' && !m.checkedIn && now() >= m.start - MENTORSHIP.checkinBefore && now() <= m.end));
	// Quem tem mentoria reservada recebe a fila atualizada a cada minuto enquanto a tela está aberta
	onMount(() => {
		const timer = setInterval(() => { if (app.me?.mentorships?.length && document.visibilityState === 'visible') sync(); }, 60_000);
		return () => clearInterval(timer);
	});

	const n = $derived(now());
	const current = $derived(SESSIONS.filter((s) => statusAt(s, n) === 'current'));
	const nextStart = $derived(SESSIONS.map((s) => s.start).filter((t) => t > n).sort((a, b) => a - b)[0]);
	const next = $derived(SESSIONS.filter((s) => s.start === nextStart));
	const mineNext = $derived(app.me?.agenda.map((id) => SESSIONS.find((s) => s.id === id)).filter((s) => s !== undefined).filter((s) => s.start > n).sort((a, b) => a.start - b.start)[0]);
	const days = $derived(app.demoNow === -1 ? 1 : daysToEvent());
	// O número de dias sobe contando ao abrir a tela
	const shown = new Tween(0, { duration: 900, easing: cubicOut });
	$effect(() => void (shown.target = days));
	const who = (ids: string[]) => ids.map((id) => SPEAKERS[id].name).join(', ');
</script>

<TopBar />
<div class="screen wrap">
	<section class="hello">
		<div class="scene">
			<img src="/img/cerrado.webp" alt="Ilustração do Cerrado com ipê-amarelo, buriti e um lobo-guará" width="960" height="540" fetchpriority="high" />
			<Doodles set="home" />
		</div>
		<a class="mentoria-link" href={LINKS.mentoria}>
			<span>Mentorias e workshops</span>
			<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
		</a>
		<p class="hi">Oi, <b>{app.me?.nick}</b></p>
		{#if n < 0}
			<h1 class="count">
				{#if days === 1}É amanhã!{:else}<span class="num">{Math.round(shown.current)}</span> dias para o DevFest Cerrado{/if}
			</h1>
		{/if}
	</section>

	<section class="card"><h2>Desafios do evento</h2><p>Encontre o estande no mapa, monte o cartaz do Cerrado e explore a programação. Os sete desafios rápidos valem até {QUICK_TOTAL} pontos.</p><a class="btn primary" href="/desafios">Participar dos desafios</a></section>
	<PushCard home />

	<section class="sec">
		{#if n < 0}
			<div class="now">
				<Brace color="var(--blue)" class="nb" />
				<div class="body">
					<span class="live">{days === 1 ? 'Amanhã' : 'No dia'}, a partir das 7h</span>
					<h3>Credenciamento no Hall</h3>
					<p class="muted">A entrada é com o ingresso do Doity. Este app não substitui o ingresso.</p>
				</div>
				<Brace color="var(--blue)" flip class="nb" />
			</div>
		{:else if n >= 18 * 60 + 30}
			<div class="now">
				<Brace color="var(--green)" class="nb" />
				<div class="body">
					<span class="live">Evento encerrado</span>
					<h3>Obrigado por vir ao DevFest Cerrado</h3>
					<p class="muted">Conte como foi. Leva 2 minutos.</p>
					<a class="btn sm primary" href={LINKS.feedback}>Responder feedback</a>
				</div>
				<Brace color="var(--green)" flip class="nb" />
			</div>
		{:else if current.length}
			<div class="now">
				<Brace class="nb" />
				<div class="body">
					{#each current as s (s.id)}
						<button class="item" onclick={() => openSheet({ type: 'session', id: s.id })}>
							<span class="live"><i></i>Agora até {fmtH(s.end)}</span>
							<h3>{s.title}</h3>
							<span class="meta"><TrackChip session track={s.track} keynote={s.keynote} /><span class="muted">{[s.room, who(s.sp)].filter(Boolean).join(', ')}</span></span>
						</button>
					{/each}
				</div>
				<Brace flip class="nb" />
			</div>
		{:else}
			<p class="muted">Intervalo entre sessões. A próxima começa às {fmtH(nextStart)}.</p>
		{/if}
	</section>

	{#each due as m (m.id)}<MentorshipPrompt {m} />{/each}

	{#if mineNext && mineNext.start - n <= 90}
		<button class="mine" onclick={() => openSheet({ type: 'session', id: mineNext.id })}>
			<span class="small">Na sua agenda, às {fmtH(mineNext.start)}</span>
			<b>{mineNext.title}</b>
			<span class="small">{mineNext.room}</span>
		</button>
	{/if}

	{#if app.notices.length}
		<section class="sec">
			<h2 class="h2">Avisos</h2>
			<div class="list">
				{#each app.notices.slice(0, 3) as x, i}
					<div class="notice" class:fresh={i === 0}><span class="time">{x.at < 0 ? 'Ontem' : fmt(x.at)}</span><p>{x.text}</p></div>
				{/each}
			</div>
		</section>
	{/if}

	{#if next.length}
		<section class="sec">
			<div class="sec-h"><h2>A seguir, às <span class="time">{fmt(nextStart)}</span></h2><a class="small" href="/programacao">Programação</a></div>
			<div class="rows">{#each next as s (s.id)}<SessionRow {s} />{/each}</div>
		</section>
	{/if}
	<section class="sec" aria-labelledby="sponsors-title">
		<h2 id="sponsors-title">Patrocinadores</h2>
		<SponsorList />
	</section>
</div>

<style>
	.hello { display: flex; flex-direction: column; gap: 6px; }
	.mentoria-link { display: flex; align-items: center; justify-content: space-between; min-height: 50px; margin-top: 4px; padding: 10px 16px; border: var(--stroke) solid var(--line); border-radius: 14px; background: var(--p-blue); font-weight: 600; text-decoration: none; }
	.mentoria-link:hover { background: var(--surface); }
	.scene {
		position: relative; aspect-ratio: 16 / 8; border-radius: 24px; border: var(--stroke) solid var(--line); overflow: hidden;
		background: var(--p-blue);
	}
	.scene img { width: 100%; height: 118%; object-fit: cover; object-position: 50% 70%; display: block; }
	@supports (animation-timeline: scroll()) {
		@media (prefers-reduced-motion: no-preference) {
			/* Paralaxe: a paisagem desce mais devagar que a página */
			.scene img { animation: parallax linear both; animation-timeline: scroll(); animation-range: 0 300px; }
		}
	}
	@keyframes parallax { to { transform: translateY(-14%) scale(1.04); } }
	.hi { font-size: 17px; padding-top: 8px; }
	.count { font-size: 30px; font-stretch: 100%; letter-spacing: -0.02em; }
	.num { display: inline-block; min-width: 1.2em; font-size: 64px; font-weight: 800; font-stretch: 120%; line-height: 0.9; color: var(--blue); font-variant-numeric: tabular-nums; vertical-align: -0.08em; }
	.now { display: grid; grid-template-columns: 26px 1fr 26px; gap: 4px; }
	.now :global(.nb) { width: 26px; height: 100%; min-height: 120px; }
	.body { display: flex; flex-direction: column; gap: 10px; padding-block: 6px; min-width: 0; align-items: flex-start; }
	.body h3 { font-size: 22px; font-stretch: 95%; }
	.item { display: flex; flex-direction: column; gap: 6px; background: none; border: 0; padding: 0; text-align: left; width: 100%; }
	.item + .item { border-top: var(--stroke) solid var(--soft-line); padding-top: 12px; }
	.meta { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; font-size: 14px; }
	.mine {
		display: flex; flex-direction: column; gap: 2px; text-align: left; padding: 14px 16px; border-radius: 20px; border: var(--stroke) solid #1e1e1e;
		background: var(--p-green); color: var(--ink);
	}
	.mine b { font-size: 17px; }
	.h2 { font-size: 20px; }
	.notice { display: grid; grid-template-columns: 52px 1fr; gap: 10px; padding: 12px 16px; }
	.notice .time { font-size: 14px; color: var(--muted); padding-top: 1px; }
	.fresh { background: var(--p-yellow); }
	.rows { display: flex; flex-direction: column; gap: 8px; }
</style>
