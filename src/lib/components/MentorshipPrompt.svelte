<script lang="ts">
 import { MENTORSHIP } from '#lib/content.ts';
 import { bookMentorship, checkIn, confirmGoing, mentorship } from '#lib/mentorship.svelte.ts';
 import { now } from '#lib/store.svelte.ts';
 import { fmtH } from '#lib/time.ts';
 import type { Mentorship } from '../../../worker/mentorship';
 let { m }: { m: Mentorship } = $props();
 const n = $derived(now());
 const asking = $derived(m.status === 'confirmed' && !m.going && !m.checkedIn && n >= m.start - MENTORSHIP.confirmFrom && n < m.start);
 const checkin = $derived(m.status === 'confirmed' && !m.checkedIn && n >= m.start - MENTORSHIP.checkinBefore && n <= m.end);
</script>

{#if asking}
 <div class="prompt" role="group" aria-label="Confirmar presença">
  <span class="small">Começa às {fmtH(m.start)}, em {m.room}</span>
  <b>Você vai {m.sessionId ? 'ao workshop' : 'à mentoria'} {m.title}?</b>
  <div class="row">
   <button class="btn sm primary" disabled={!!mentorship.busy} onclick={() => confirmGoing(m.id)}>Vou</button>
   <button class="btn sm" disabled={!!mentorship.busy} onclick={() => bookMentorship(m.id, true)}>Não vou</button>
  </div>
  <span class="small">Se você não for, a vaga passa para a próxima pessoa.</span>
 </div>
{/if}
{#if checkin}
 <div class="prompt">
  <span class="small">{n < m.start ? `Começa às ${fmtH(m.start)}` : 'Acontecendo agora'}, em {m.room}</span>
  <b>Já chegou? Confirme sua presença {m.sessionId ? 'no workshop' : 'na mentoria'} {m.title}</b>
  <span class="small">{n <= m.start + MENTORSHIP.noShowAfter ? `Sem confirmação até ${fmtH(m.start + MENTORSHIP.noShowAfter)}, a vaga é liberada.` : 'Sua vaga está disponível para confirmação.'}</span>
  <button class="btn sm primary" disabled={!!mentorship.busy} onclick={() => checkIn(m.id)}>Confirmar presença</button>
 </div>
{/if}

<style>
 .prompt { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 14px 16px; border-radius: 20px; border: var(--stroke) solid #1e1e1e; background: var(--p-yellow); color: var(--ink); width: 100%; }
 .prompt b { font-size: 17px; }
 .row { display: flex; gap: 8px; padding-block: 4px; }
</style>
