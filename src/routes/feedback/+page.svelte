<script lang="ts">
 import { onMount } from 'svelte';
 import TopBar from '#lib/components/TopBar.svelte';
 import { api, app, sync } from '#lib/store.svelte.ts';
 let stars = $state(0), message = $state(''), busy = $state(false), loaded = $state(false), saved = $state(false), error = $state('');
 const DRAFT = 'dfc26:feedback-draft:' + (app.me?.ticket ?? '');
 async function load() {
  error = '';
  try {
   const data = await api<{ stars: number; message: string } | null>('/me/feedback');
   const draft = (() => { try { return JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); } catch { return null; } })();
   if (draft || data) { stars = (draft || data).stars; message = (draft || data).message; }
   saved = !!data; loaded = true;
  } catch { error = 'Não foi possível carregar seu feedback. Tente novamente.'; }
 }
 onMount(load);
 function draft() { saved = false; try { sessionStorage.setItem(DRAFT, JSON.stringify({ stars, message })); } catch { /* formulário permanece em memória */ } }
 async function send(e: SubmitEvent) {
  e.preventDefault(); busy = true; error = '';
  try {
   await api('/me/feedback', { method: 'PUT', body: { stars, message } });
   saved = true; try { sessionStorage.removeItem(DRAFT); } catch { /* envio já confirmado */ } await sync();
  } catch { error = 'Não foi possível confirmar o envio. Seu texto foi mantido. Tente novamente.'; }
  finally { busy = false; }
 }
</script>
<TopBar back />
<div class="screen wrap">
 <h1 class="page-title">Feedback</h1>
 {#if error}<div class="alert" role="alert">{error}{#if !loaded}<button class="btn sm" onclick={load}>Tentar novamente</button>{/if}</div>{/if}
 {#if !loaded && !error}<p role="status">Carregando…</p>{/if}
 {#if loaded}
 <form onsubmit={send}>
  <fieldset disabled={busy}><legend>Como foi sua experiência?</legend><div class="scores">{#each [1,2,3,4,5] as n}<label class:selected={stars === n}><input type="radio" name="stars" value={n} bind:group={stars} onchange={draft} required />{n}</label>{/each}</div></fieldset>
  <label for="message">Quer contar mais? <span class="muted">(opcional)</span></label>
  <textarea class="input" id="message" rows="6" maxlength="2000" bind:value={message} oninput={draft} disabled={busy}></textarea>
  <span class="small muted">A organização lerá sua resposta. Evite dados pessoais.</span>
  {#if saved}<p class="alert" style:background="var(--p-green)" role="status">Feedback salvo. Obrigado!</p>{/if}
  <button class="btn primary" disabled={busy || !stars}>{busy ? 'Salvando…' : saved ? 'Atualizar' : 'Enviar'}</button>
 </form>
 {/if}
</div>
<style>
 form { display:flex; flex-direction:column; gap:12px; }
 fieldset { border:0; padding:0; margin:0 0 8px; }
 legend { font-weight:600; margin-bottom:12px; }
 .scores { display:flex; gap:8px; }
 .scores label { display:flex; align-items:center; justify-content:center; gap:6px; min-height:48px; flex:1; border:var(--stroke) solid var(--line); border-radius:12px; background:var(--surface); }
 .scores label.selected { background:var(--p-yellow); color:var(--ink); }
 input { accent-color:var(--blue); }
 textarea.input { resize:vertical; min-height:160px; padding:14px 16px; }
</style>
