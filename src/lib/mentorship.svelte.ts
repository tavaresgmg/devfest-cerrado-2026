import { MASCOTS } from './content';
import { api, ApiError, app, sync, toast, type ScanResult } from './store.svelte';
import type { Mentorship } from '../../worker/mentorship';
let revision = 0;
let owner = '';
export const mentorship = $state({ list: [] as Mentorship[], loaded: false, error: '', busy: '' });

export async function loadMentorships() {
 const ticket = app.me?.ticket ?? '';
 const current = ++revision;
 if (owner !== ticket) { mentorship.list = []; mentorship.loaded = false; owner = ticket; }
 try {
  const list = await api<Mentorship[]>('/me/mentorships');
  if (current !== revision || ticket !== app.me?.ticket) return;
  mentorship.list = list;
  if (app.me) app.me.mentorships = list.filter((m) => m.status);
  mentorship.error = '';
  mentorship.loaded = true;
 } catch {
  if (current !== revision || ticket !== app.me?.ticket) return;
  mentorship.error = 'Não foi possível atualizar as inscrições. Confira a conexão e tente novamente.';
 }
}

export async function bookMentorship(id: string, cancel = false) {
 if (mentorship.busy) return;
 mentorship.busy = id;
 ++revision;
 try {
  mentorship.list = await api<Mentorship[]>('/me/mentorships/' + encodeURIComponent(id), { method: cancel ? 'DELETE' : 'POST' });
  if (app.me) app.me.mentorships = mentorship.list.filter((m) => m.status);
  const m = mentorship.list.find((m) => m.id === id);
  toast(cancel ? 'Inscrição cancelada. A vaga foi liberada.' : m?.status === 'confirmed' ? 'Vaga confirmada na sua agenda.' : 'Você entrou na lista de espera.');
  mentorship.error = '';
 } catch (e) {
  toast(e instanceof ApiError && e.status === 409 ? 'Inscrição indisponível: ainda não abriu, horário em conflito, fila cheia ou atividade já iniciada. Atualize a lista.' : 'Não foi possível confirmar a alteração. Atualize a lista e confira sua inscrição.');
  await loadMentorships();
 } finally { mentorship.busy = ''; }
}

// "Vou": só marca a presença prevista. "Não vou" é bookMentorship(id, true), que libera a vaga.
export async function confirmGoing(id: string) {
 if (mentorship.busy) return;
 mentorship.busy = id;
 ++revision;
 try {
  mentorship.list = await api<Mentorship[]>('/me/mentorships/' + encodeURIComponent(id) + '/going', { method: 'PUT' });
  mentorship.loaded = true;
  if (app.me) app.me.mentorships = mentorship.list.filter((m) => m.status);
  toast('Combinado. Confirme sua presença no app quando chegar.');
 } catch {
  toast('Não deu para confirmar agora. Tente de novo.');
  await loadMentorships();
 } finally { mentorship.busy = ''; }
}

export async function checkIn(id: string) {
 if (mentorship.busy) return;
 mentorship.busy = id;
 try {
  const result = await api<ScanResult>('/me/mentorships/' + encodeURIComponent(id) + '/checkin', { method: 'PUT' });
  if (result.ok && result.mascot) toast('Presença confirmada. Você ganhou o mascote ' + MASCOTS.find((m) => m.id === result.mascot)?.name + '!');
  else if (result.ok || result.reason === 'dup') toast('Presença confirmada.');
  else if (result.reason === 'mt-wait') toast('Você está na fila de espera.');
  else if (result.reason === 'mt-window') toast('Confira o horário de confirmação da presença.');
  else toast('Você precisa de uma vaga confirmada.');
  await Promise.all([loadMentorships(), sync()]);
 } catch {
  toast('Confira a conexão e tente confirmar novamente.');
 } finally { mentorship.busy = ''; }
}
