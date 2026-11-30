<script lang="ts">
 import { page } from '$app/state';
 import PushCard from '#lib/components/PushCard.svelte';
 import TopBar from '#lib/components/TopBar.svelte';
 import MentorshipList from '#lib/components/MentorshipList.svelte';
</script>
<TopBar back />
<div class="screen wrap">
 <h1 class="page-title">Mentorias e workshops</h1>
 <nav aria-label="Tipo de atividade">
  <a href="/mentorias" class="btn sm" class:primary={!page.url.searchParams.has('workshops')}>Mentorias</a>
  <a href="/mentorias?workshops" class="btn sm" class:primary={page.url.searchParams.has('workshops')}>Workshops</a>
 </nav>
 <PushCard home />
 <details class="small muted"><summary>Como funciona</summary><p>Vagas por ordem de inscrição, a partir do horário de abertura de cada atividade. Se lotar, entre na espera. Cinco minutos antes, o app pergunta se você vai: se não for, a vaga passa para a próxima pessoa. Ao chegar, toque em “Confirmar presença”. Sem confirmação até 10 minutos depois do início, a vaga é liberada. Acompanhe por aqui e pela tela inicial.</p></details>
 <a href="/programacao?minha">Ver minha agenda</a>
 <MentorshipList kind={page.url.searchParams.has('workshops') ? 'workshop' : 'mentoria'} />
</div>
<style>
 summary { cursor: pointer; min-height: 32px; }
 details p { margin-top: 8px; }
</style>
