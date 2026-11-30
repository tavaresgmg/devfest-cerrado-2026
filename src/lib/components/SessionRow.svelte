<script lang="ts">
	import { SPEAKERS, type Session } from '#lib/content.ts';
	import { app, now, openSheet, toggleAgenda, toast } from '#lib/store.svelte.ts';
	import { fmt, statusAt } from '#lib/time.ts';
	import TrackChip from './TrackChip.svelte';
	import Star from './Star.svelte';

	let { s, showTime = false }: { s: Session; showTime?: boolean } = $props();
	const plain = $derived(s.track === 'geral' && !s.sp.length);
	const on = $derived(!!app.me?.agenda.includes(s.id));
	const st = $derived(statusAt(s, now()));
	const meta = $derived([s.room, s.sp.map((id) => SPEAKERS[id].name).join(', ')].filter(Boolean).join(', '));

	function star() {
		const added = toggleAgenda(s.id);
		toast(added ? 'Adicionada à sua agenda' : 'Removida da sua agenda');
	}
</script>

<article class="srow {st}" class:plain>
	<div class="body">
		<button class="open" onclick={() => openSheet({ type: 'session', id: s.id })}>
			{#if showTime}<span class="time small">{fmt(s.start)}–{fmt(s.end)}</span><br />{/if}{s.title}
		</button>
		<div class="meta">
			<TrackChip session track={s.track} keynote={s.keynote} /><span>{meta}</span>
			{#if st === 'current'}<span class="live"><i></i>Agora</span>{/if}
		</div>
	</div>
	{#if !plain}
		<button class="star" onclick={star} aria-pressed={on} aria-label={on ? 'Remover da minha agenda' : 'Adicionar à minha agenda'}><Star {on} /></button>
	{/if}
</article>

<style>
	.srow {
		position: relative; display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: start;
		padding: 12px 8px 12px 14px; border-radius: 16px; background: var(--surface); border: var(--stroke) solid var(--line);
	}
	.plain { background: transparent; border-style: dashed; border-color: var(--soft-line); grid-template-columns: 1fr; }
	.body { min-width: 0; }
	.open { background: none; border: 0; padding: 0; text-align: left; font-weight: 500; font-size: 16px; line-height: 1.3; }
	.open::after { content: ''; position: absolute; inset: 0; border-radius: 16px; }
	.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 6px; font-size: 14px; color: var(--muted); }
	.star { position: relative; z-index: 1; width: 40px; height: 40px; display: grid; place-items: center; border-radius: 50%; border: 0; background: none; }
	.past { opacity: 0.62; }
	.current { box-shadow: 4px 4px 0 var(--line); }
</style>
