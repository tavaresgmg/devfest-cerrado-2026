<script lang="ts">
 import { onMount } from 'svelte';
 import { mentorship, loadMentorships, bookMentorship } from '#lib/mentorship.svelte.ts';
 import { app, now } from '#lib/store.svelte.ts';
 import { SESSIONS } from '#lib/content.ts';
 import { fmt, fmtH } from '#lib/time.ts';
 import TrackChip from './TrackChip.svelte';
 import MentorshipPrompt from './MentorshipPrompt.svelte';
 let { mine = false, kind }: { mine?: boolean; kind?: 'mentoria' | 'workshop' } = $props();
 const list = $derived(mentorship.list.filter((m) => (!mine || m.status) && (!kind || Boolean(m.sessionId) === (kind === 'workshop'))));
 onMount(() => {
  loadMentorships();
  const timer = setInterval(loadMentorships, 30000);
  const visible = () => { if (document.visibilityState === 'visible') loadMentorships(); };
  document.addEventListener('visibilitychange', visible);
  return () => { clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
 });
</script>

<section class="mentorships" aria-label={mine ? 'Minhas inscrições' : 'Atividades com inscrição'}>
 {#if mentorship.error}<div class="alert" role="alert">{mentorship.error}<button class="btn sm" onclick={loadMentorships}>Tentar novamente</button></div>{/if}
 {#if !mentorship.loaded && !mentorship.error}<p role="status">Carregando mentorias…</p>
 {:else if !list.length}<p class="muted">{mine ? 'Nenhuma inscrição ainda.' : 'Inscrições disponíveis em breve.'}</p>{/if}
 {#each list as m (m.id)}
  <article>
   <TrackChip track={m.sessionId ? 'workshops' : 'mentorias'} />
   <div class="time">{fmt(m.start)}–{fmt(m.end)}</div>
   <h2>{m.title}</h2>
   <p><b>{m.mentor}</b> · {m.room}</p>
   {#if m.description}<details class="small muted"><summary>{m.sessionId ? 'Sobre o workshop' : 'Sobre a mentoria'}</summary><p>{m.description}</p></details>{/if}
   {#if SESSIONS.some((s) => app.me?.agenda.includes(s.id) && s.start < m.end && m.start < s.end)}<p class="small">Coincide com uma sessão da sua agenda.</p>{/if}
   {#if m.checkedIn}<p class="status confirmed">Presença confirmada</p>
   {:else if m.status === 'confirmed'}<p class="status confirmed">{m.going ? 'Vaga confirmada · você avisou que vai' : 'Vaga confirmada'}</p>
   {:else if m.status === 'waiting'}<p class="status">Em espera · posição {m.position! - m.capacity}</p>
   {:else}<p class="small muted">{Math.max(0, m.capacity - m.enrolled)} vagas disponíveis</p>{/if}
   <MentorshipPrompt {m} />
   {#if !m.status && now() < m.opensAt}
    <button class="btn" disabled>Inscrições abrem às {fmtH(m.opensAt)}</button>
   {:else if now() < m.start}
    <button class="btn" class:primary={!m.status} disabled={!!mentorship.busy || (!m.status && m.enrolled >= m.capacity + Math.ceil(m.capacity * 0.35))} onclick={() => bookMentorship(m.id, !!m.status)}>
     {mentorship.busy === m.id ? 'Confirmando…' : m.status ? 'Cancelar inscrição' : m.enrolled < m.capacity ? 'Reservar vaga' : m.enrolled < m.capacity + Math.ceil(m.capacity * 0.35) ? 'Entrar na espera' : 'Inscrições esgotadas'}
    </button>
   {:else if !m.status}<p class="small muted">Inscrições encerradas</p>{/if}
  </article>
 {/each}
</section>

<style>
 .mentorships { display: flex; flex-direction: column; gap: 20px; }
 article { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding-block: 18px; border-top: 1px solid var(--soft-line); }
 h2 { font-size: 21px; text-wrap: balance; }
 .time { font-size: 14px; color: var(--muted); }
 .status { font-size: 14px; font-weight: 600; }
 summary { cursor: pointer; }
 details p { margin-top: 8px; }
 .confirmed { background: var(--p-green); color: var(--ink); padding: 8px 12px; border-radius: 12px; }
</style>
