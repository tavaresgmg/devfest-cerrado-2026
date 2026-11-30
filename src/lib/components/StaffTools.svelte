<script lang="ts">
 import type { StaffArea } from '#lib/staff-areas.ts';
 let { area }: { area: StaffArea } = $props();
 import { staffFetch } from '#lib/staff.ts';
 type Push = { on: boolean; people: number; devices: number; pending: number };
 let pushInfo = $state<Push | null>(null), note = $state({ title: '', body: '' }), confirmPush = $state(false);
 type Name = { id: number; name: string; n: number; finalist: number; votes: number };
 type Redemption = { nick: string; ticket: string; item: string; detail: string; at: number };
 type Post = { id: number; url: string; nick: string };
 let names = $state<Name[] | null>(null), redemptions = $state<Redemption[] | null>(null);
 let posts = $state<Post[] | null>(null);
 let busy = $state(false), message = $state('');
 const voting = $derived(!!names?.some((n) => n.finalist));
 const hour = (at: number) => new Date(at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

 async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await staffFetch(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!response.ok) throw new Error(response.status === 409 ? 'Não há mais ninguém para sortear nesta rodada.' : 'Não foi possível concluir. Tente novamente.');
  return response.json();
 }
 async function run(action: () => Promise<void>) {
  busy = true; message = '';
  try { await action(); } catch (e) { message = (e as Error).message; } finally { busy = false; }
 }
 const loadNames = () => run(async () => { names = await request<Name[]>('names'); });
 const finalist = (n: Name) => run(async () => { await request('names/finalist', 'POST', { id: n.id, finalist: !n.finalist }); names = await request<Name[]>('names'); });
 const loadRedemptions = () => run(async () => { redemptions = await request<Redemption[]>('redemptions'); });
 type Preview = {title?:string;description?:string;embed?:string;message?:string};
 let previews = $state<Record<number,Preview>>({}), opened = $state<number|null>(null);
 let postStatus = $state('pending');
 const showPreview = (id:number) => run(async () => {
  if (opened === id) { opened = null; return; }
  previews[id] ??= await request<Preview>(`posts/${id}/preview`);
  opened = id;
 });
 const loadPosts = () => run(async () => { posts = await request<Post[]>('posts?status='+postStatus); });
 const reviewPost = (id: number, status: 'ok' | 'rejected') => run(async () => {
  await request(`posts/${id}`, 'PUT', { status });
  posts = await request<Post[]>('posts?status='+postStatus);
 });
 const loadPush = () => run(async () => { pushInfo = await request<Push>('push'); });
 const sendPush = () => run(async () => {
  const r = await request<{ queued: number }>('push', 'POST', { title: note.title, body: note.body });
  confirmPush = false; note = { title: '', body: '' }; pushInfo = await request<Push>('push');
  message = r.queued ? `Aviso enviado para ${r.queued} ${r.queued === 1 ? 'aparelho' : 'aparelhos'}. Com muita gente, a entrega leva alguns minutos.` : 'Ninguém ativou os avisos ainda; nada foi enviado.';
 });

</script>

{#if area === 'mascote'}
<section>
 <h1>Nome do mascote</h1>
 <p class="small muted">Marque as finalistas. Assim que existir uma finalista, as sugestões fecham e a votação abre no app. {voting ? 'Votação aberta.' : 'Recebendo sugestões.'}</p>
 <button class="btn" disabled={busy} onclick={loadNames}>Ver sugestões e votos</button>
 {#if names && !names.length}<p class="muted">Nenhuma sugestão ainda.</p>{/if}
 {#each names ?? [] as n (n.id)}
  <article class="name"><span><b>{n.name}</b><span class="small">{n.n} {n.n === 1 ? 'sugestão' : 'sugestões'}{n.finalist ? ` · ${n.votes} ${n.votes === 1 ? 'voto' : 'votos'}` : ''}</span></span>
  <button class="btn sm" class:primary={!n.finalist} disabled={busy} onclick={() => finalist(n)}>{n.finalist ? 'Tirar das finalistas' : 'Finalista'}</button></article>
 {/each}
</section>

{:else if area === 'lojinha'}
<section>
 <h1>Lojinha</h1>
 <p class="small muted">Cada pessoa usa um cupom e retira cada brinde uma vez. A tela verde no celular dela mostra o horário do resgate; aqui fica a lista para conferir.</p>
 <button class="btn" disabled={busy} onclick={loadRedemptions}>Ver resgates</button>
 {#if redemptions && !redemptions.length}<p class="muted">Nenhum resgate ainda.</p>{/if}
 {#each redemptions ?? [] as r}<article><b>{r.item === 'cupom' ? `Cupom de ${r.detail}` : r.detail}</b><p class="small">{r.nick} · ingresso {r.ticket} · {hour(r.at)}</p></article>{/each}
</section>

{:else if area === 'posts'}
<section>
 <h1>Posts do evento</h1>
 <label>Publicações <select bind:value={postStatus} disabled={busy} onchange={loadPosts}>
  <option value="pending">Pendentes</option><option value="ok">Aprovadas</option><option value="rejected">Recusadas</option>
 </select></label>
 <button class="btn" disabled={busy} onclick={loadPosts}>Carregar publicações</button>
 {#if posts && !posts.length}<p class="muted">Nenhuma publicação nesta lista.</p>{/if}
 {#each posts ?? [] as post (post.id)}
  <article>
   <p><b>{post.nick}</b> · <a href={post.url} target="_blank" rel="noopener noreferrer">Abrir post</a></p>
   <button class="btn sm" disabled={busy} aria-expanded={opened===post.id} onclick={()=>showPreview(post.id)}>{opened===post.id?'Fechar prévia':'Ver prévia'}</button>
   {#if opened===post.id && previews[post.id]}
    {@const preview=previews[post.id]}
    {#if preview.title}<h3>{preview.title}</h3>{/if}
    {#if preview.description}<p>{preview.description}</p>{/if}
    {#if preview.embed}<iframe src={preview.embed} title="Prévia da publicação no Instagram" referrerpolicy="no-referrer" style="width:100%;height:480px;border:0"></iframe>{/if}
    {#if preview.message}<p class="small muted">{preview.message}</p>{/if}
   {/if}
   {#if postStatus==='pending'}<div class="row">
    <button class="btn sm primary" disabled={busy} onclick={() => reviewPost(post.id, 'ok')}>Aprovar</button>
    <button class="btn sm" disabled={busy} onclick={() => reviewPost(post.id, 'rejected')}>Recusar</button>
   </div>{/if}
  </article>
 {/each}
</section>

{:else if area === 'avisos'}
<section>
 <h1>Avisos por push</h1>
 <p class="small muted">Manda uma notificação para o celular de quem ativou os avisos, mesmo com o app fechado. Use para quiz relâmpago, mudança de sala ou chamada para o encerramento. Lembretes de sessão, mentoria e sorteio saem sozinhos.</p>
 <button class="btn" disabled={busy} onclick={loadPush}>Ver quantos ativaram</button>
 {#if pushInfo}<p>{#if pushInfo.on}<b>{pushInfo.people}</b> {pushInfo.people === 1 ? 'pessoa ativou' : 'pessoas ativaram'} · <b>{pushInfo.devices}</b> {pushInfo.devices === 1 ? 'aparelho' : 'aparelhos'}{pushInfo.pending ? ` · ${pushInfo.pending} na fila de envio` : ''}{:else}Push desligado neste ambiente (faltam as chaves).{/if}</p>{/if}
 <label>Título<input class="input" bind:value={note.title} maxlength="60" placeholder="Quiz relâmpago valendo pontos" /></label>
 <label>Mensagem<input class="input" bind:value={note.body} maxlength="160" placeholder="Abra o app agora. Vale por 5 minutos." /></label>
 {#if confirmPush}
  <div class="alert"><b>Enviar para todo mundo?</b><span class="small">Não dá para desfazer depois de enviado.</span>
   <div class="row"><button class="btn sm primary" disabled={busy} onclick={sendPush}>Enviar aviso</button><button class="btn sm" onclick={() => (confirmPush = false)}>Cancelar</button></div></div>
 {:else}<button class="btn primary" disabled={busy || note.title.trim().length < 3} onclick={() => (confirmPush = true)}>Enviar aviso</button>{/if}
</section>

{/if}
{#if message}<p class="alert" role="status" style:background="var(--p-yellow)">{message}</p>{/if}

<style>
 section { display: flex; flex-direction: column; gap: 14px; align-items: flex-start; }
 h1 { font-size: clamp(28px, 5vw, 38px); }
 label { display: flex; flex-direction: column; gap: 4px; width: 100%; font-weight: 500; }
 .row { display: flex; gap: 8px; flex-wrap: wrap; }
 article { width: 100%; border-top: 1px solid var(--soft-line); padding-top: 12px; overflow-wrap: anywhere; }
 .name { display: grid; grid-template-columns: 1fr auto; gap: 12px; align-items: center; }
 .name span { display: flex; flex-direction: column; }
</style>
