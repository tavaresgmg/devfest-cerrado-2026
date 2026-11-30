<script lang="ts">
 import { SESSIONS } from '#lib/content.ts';
 const workshops = SESSIONS.filter((s) => s.track === 'workshops');
 import { staffFetch } from '#lib/staff.ts';
 const EMPTY = { sessionId: '', title: '', mentor: '', description: '', start: '', end: '', opens: '', room: '', capacity: 1 };
 let form = $state({ ...EMPTY });
 let busy = $state(false), message = $state('');
 type Attendee = { bookingId: number; title: string; mentor: string; ticket: string; nick: string; position: number; status: string; start: number; end: number; going: number; checkedIn: number };
 let attendees = $state<Attendee[]>([]), feedback = $state<{ stars: number; message: string }[]>([]);
 const minutes = (v: string) => { const [h,m] = v.split(':').map(Number); return h * 60 + m; };
 async function request(path: string, method = 'GET', body?: unknown) {
  const response = await staffFetch(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!response.ok) throw new Error('Não foi possível confirmar a alteração. Confira os dados e tente novamente.');
  return response.json();
 }
 async function create(e: SubmitEvent) {
  e.preventDefault(); busy = true; message = '';
  try {
   await request('mentorships', 'POST', { ...form, sessionId: form.sessionId || null, start: minutes(form.start), end: minutes(form.end), opensAt: form.opens ? minutes(form.opens) : -1 });
   message = 'Atividade cadastrada. Participantes confirmam a presença pelo app.';
   form = { ...EMPTY };
  } catch (e) { message = (e as Error).message; }
  finally { busy = false; }
 }
 async function refresh() {
  busy = true; message = '';
  try { attendees = await request('mentorships'); feedback = await request('feedback'); }
  catch (e) { message = (e as Error).message; }
  finally { busy = false; }
 }
 async function absence(bookingId: number) {
  busy = true; message = '';
  try { await request('mentorships/absence', 'POST', { bookingId }); attendees = await request('mentorships'); message = 'Ausência registrada. A fila foi atualizada. Avise a próxima pessoa confirmada.'; }
  catch (e) { message = (e as Error).message; }
  finally { busy = false; }
 }
</script>
<section>
 <h1>Mentorias e workshops</h1>
 <p class="small muted">Cadastre somente horários, locais e vagas confirmados. A lista de espera terá 35% de vagas extras. Quem tem vaga e não confirma a presença até 10 minutos depois do início perde a vaga, e o app chama a próxima pessoa.</p>
 <form onsubmit={create}>
  <label>Atividade
   <select class="input" bind:value={form.sessionId}>
    <option value="">Mentoria</option>
    {#each workshops as workshop (workshop.id)}<option value={workshop.id}>{workshop.title}</option>{/each}
   </select>
  </label>
  {#if !form.sessionId}
  <label>Tema<input class="input" bind:value={form.title} required minlength="3" maxlength="160" /></label>
  <label>Mentor ou mentora<input class="input" bind:value={form.mentor} required minlength="2" maxlength="120" /></label>
  <label>Descrição<textarea class="input" bind:value={form.description} maxlength="2000"></textarea></label>
  <div class="times"><label>Início<input class="input" type="time" bind:value={form.start} required /></label><label>Fim<input class="input" type="time" bind:value={form.end} required /></label></div>
  <label>Local<input class="input" bind:value={form.room} required minlength="2" maxlength="120" /></label>
  {/if}
  <label><span>Inscrições abrem às <span class="muted">(vazio = já abertas)</span></span><input class="input" type="time" bind:value={form.opens} /></label>
  <label>Vagas confirmadas<input class="input" type="number" min="1" max="500" step="1" bind:value={form.capacity} required /></label>
  <button class="btn primary" disabled={busy}>Cadastrar atividade</button>
 </form>
 {#if message}<p class="alert" role="status">{message}</p>{/if}
 <button class="btn" disabled={busy} onclick={refresh}>Atualizar inscrições e feedback</button>
 {#each attendees as a (a.bookingId)}
  <article><b>{a.title}</b><p>{a.nick} · ingresso {a.ticket}</p><p class="small">Ordem {a.position} · {a.status === 'confirmed' ? 'Confirmado' : 'Em espera'}{a.checkedIn ? ' · presente' : a.going ? ' · avisou que vai' : ''}</p>
  {#if a.status === 'confirmed' && !a.checkedIn}<button class="btn sm" disabled={busy} onclick={() => absence(a.bookingId)}>Liberar vaga por ausência</button>{/if}</article>
 {/each}
 {#if attendees.length}<p class="small muted">A liberação por ausência fica disponível durante o horário da mentoria. Confira a presença antes de liberar a vaga.</p>{/if}
 {#if feedback.length}<h2>Feedback do evento</h2>{/if}
 {#each feedback as f}<article><b>Nota {f.stars}/5</b><p>{f.message || 'Sem comentário.'}</p></article>{/each}
</section>
<style>
 section, form { display:flex; flex-direction:column; gap:16px; }
 h1 { font-size: clamp(28px, 5vw, 38px); }
 h2 { font-size:22px; }
 textarea.input { min-height:110px; padding:12px 16px; resize:vertical; }
 label { display:flex; flex-direction:column; gap:6px; font-size:15px; font-weight:500; }
 .times { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
 article { border-top:1px solid var(--soft-line); padding-top:16px; display:flex; flex-direction:column; gap:8px; overflow-wrap:anywhere; }
</style>
