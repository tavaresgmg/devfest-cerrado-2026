<script lang="ts">
 import { page } from '$app/state';
 import { goto } from '$app/navigation';
 import { LINKS, POINTS } from '#lib/content.ts';
 import { visit } from '#lib/store.svelte.ts';
 // Aviso combinado em 15/11: a cabine é de uma parceira e as fotos ficam com ela. Aceito uma vez por aparelho.
 const CONSENT = 'dfc26:galeria-aviso';
 let agreed = $state((() => { try { return localStorage.getItem(CONSENT) === '1'; } catch { return false; } })());
 function agree() {
  agreed = true;
  try { localStorage.setItem(CONSENT, '1'); } catch { /* vale só nesta visita */ }
 }
 $effect(() => { if (agreed && !album) visit('cabine'); });
 let loading = $state(true);
 let slow = $state(false);
 let attempt = $state(0);
 const album = $derived(page.url.searchParams.get('ver') === 'album');
 const source = $derived(LINKS.gallery + (album ? '/album' : ''));
 $effect(() => {
  void source; void attempt;
  loading = true; slow = false;
  const timer = setTimeout(() => { if (loading) slow = true; }, 15000);
  return () => clearTimeout(timer);
 });
 function switchView(value: boolean) {
  if (value !== album) goto(value ? '/galeria?ver=album' : '/galeria', { reset: false });
 }
</script>
<div class="gallery">
 <div class="gallery-head wrap">
  <a class="back" href="/mais" aria-label="Voltar ao app" title="Voltar ao app"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></a>
  <nav class="switch" aria-label="Galeria">
   <button aria-pressed={!album} onclick={() => switchView(false)}>
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m8 5 1-2h6l1 2h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><circle cx="12" cy="12" r="4"/></svg>
    Cabine
   </button>
   <button aria-pressed={album} onclick={() => switchView(true)}>
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m21 15-5-5-9 11"/></svg>
    Álbum
   </button>
  </nav>
 </div>
 <section class="embed" aria-label={album ? 'Álbum de fotos do evento' : 'Cabine de fotos do evento'} aria-busy={agreed && loading}>
  {#if !agreed}
   <div class="notice">
    <h1>{album ? 'Antes de abrir o álbum' : 'Antes de abrir a cabine'}</h1>
    <p>A cabine e o álbum são uma ferramenta de <b>Whelyda Meira</b>, parceira do evento. Daqui em diante você usa o site dela.</p>
    <ul>
     <li>As fotos que você enviar ficam guardadas <b>com ela</b> e aparecem no álbum público do evento.</li>
     <li>Abrir a cabine pelo app vale {POINTS.espaco} pontos no dia do evento.</li>
    </ul>
    <a class="small" href={LINKS.gallery + '/privacidade'} target="_blank" rel="noopener noreferrer">Tratamento de dados e privacidade</a>
    <button class="btn primary block" onclick={agree}>{album ? 'Entendi, abrir o álbum' : 'Entendi, abrir a cabine'}</button>
    <a class="btn block" href="/mais">Agora não</a>
   </div>
  {:else}
  {#key source + attempt}
   <iframe
    src={source}
    title={album ? 'Álbum público do DevFest, por Whelyda Meira' : 'Cabine de fotos do DevFest, por Whelyda Meira'}
    allow={album ? '' : 'camera https://whelydameira.com; web-share https://whelydameira.com'}
    sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-popups"
    referrerpolicy="strict-origin-when-cross-origin"
    onload={() => { loading = false; slow = false; }}
   ></iframe>
  {/key}
  {#if loading}
   <div class="loading" role="status">
    <p>{slow ? 'Não carregou?' : album ? 'Abrindo álbum…' : 'Abrindo cabine…'}</p>
    {#if slow}<button class="btn sm" onclick={() => attempt++}>Tentar novamente</button><a class="small" href={source} target="_blank" rel="noopener noreferrer">Abrir no navegador</a>{/if}
   </div>
  {/if}
  {/if}
 </section>
 <footer class="wrap">
  <a class="credit" href={LINKS.galleryAuthor} target="_blank" rel="noopener noreferrer">Por Whelyda Meira</a>
  <details class="help">
   <summary>Ajuda</summary>
   <p>{album ? 'O álbum é público. A parceira informa o prazo de disponibilidade das fotos.' : 'A câmera pede sua permissão. Se o navegador bloquear, você pode abrir a cabine diretamente.'} <a href={source} target="_blank" rel="noopener noreferrer">Abrir no navegador</a></p>
  </details>
 </footer>
</div>
<style>
 .gallery { position: fixed; inset: 0; z-index: 40; height: 100dvh; display: flex; flex-direction: column; background: var(--bg); }
 .gallery-head { width: 100%; max-width: 440px; align-self: center; display: flex; align-items: center; gap: 8px; padding-block: max(6px, env(safe-area-inset-top, 0px)) 6px; }
 .back { display: grid; place-items: center; width: 40px; height: 44px; flex: none; border-radius: 50%; }
 .back:hover { background: var(--surface); }
 .credit { font-size: 12px; color: var(--muted); text-underline-offset: 3px; }
 .switch { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; border-radius: 999px; padding: 3px; background: var(--surface); border: var(--stroke) solid var(--line); }
 .switch button { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 40px; border: 0; border-radius: 999px; background: none; font-size: 14px; font-weight: 600; }
 .switch button[aria-pressed='true'] { background: var(--ink); color: var(--bg); }
 .embed { position: relative; flex: 1; width: 100%; max-width: 440px; align-self: center; min-height: 0; background: #f2f2f2; }
 iframe { display: block; width: 100%; height: 100%; border: 0; color-scheme: light; }
 .notice { position: absolute; inset: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; padding: 24px 18px; background: var(--bg); color: var(--ink); }
 .notice h1 { font-size: 26px; }
 .notice ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; }
 .loading { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 12px; background: var(--bg); }
 footer { position: relative; width: 100%; max-width: 440px; align-self: center; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-block: 4px max(4px, env(safe-area-inset-bottom, 0px)); font-size: 12px; color: var(--muted); }
 summary { cursor: pointer; min-height: 28px; display: flex; align-items: center; }
 .help p { position: absolute; bottom: 100%; left: 16px; right: 16px; padding: 16px; background: var(--surface); color: var(--ink); border-radius: 12px; box-shadow: 0 4px 18px #0003; line-height: 1.5; }
</style>
