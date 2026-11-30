<script lang="ts">
	import { AUTHOR } from '#lib/content.ts';
	import { app, openSheet, setDemoNow } from '#lib/store.svelte.ts';
	import { setTheme, theme, type Theme } from '#lib/theme.svelte.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import PushCard from '#lib/components/PushCard.svelte';

	const CLOCKS = [
		{ v: '', label: 'Horário real' },
		{ v: '-1', label: 'Véspera, 27/11 às 20h' },
		{ v: '520', label: 'Sábado, 8h40' },
		{ v: '645', label: 'Sábado, 10h45' },
		{ v: '760', label: 'Sábado, 12h40 (almoço)' },
		{ v: '860', label: 'Sábado, 14h20' },
		{ v: '1060', label: 'Sábado, 17h40' },
		{ v: '1140', label: 'Sábado, 19h (encerrado)' }
	];
	const THEMES: { v: Theme; label: string }[] = [{ v: 'light', label: 'Claro' }, { v: 'dark', label: 'Escuro' }, { v: 'auto', label: 'Automático' }];
	const standalone = typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches;
	const ios = typeof navigator !== 'undefined' && /iPhone|iPad/.test(navigator.userAgent);
</script>

<TopBar />
<div class="screen wrap">
	<h1 class="page-title">Mais</h1>
	<!-- Ordem combinada em 15/11: galeria no começo; mentorias e agenda juntas; depois pessoas e instituições -->
	<nav class="list menu">
		<a href="/galeria"><span class="gl" style:background="var(--p-green)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 5 1-2h6l1 2h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg></span><span>Galeria<small>Cabine de fotos e álbum</small></span><span aria-hidden="true">›</span></a>
		<a href="/sorteio"><span class="gl" style:background="var(--p-yellow)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1Z"/><path d="M14 5v2m0 4v2m0 4v2"/></svg></span><span>Sorteio<small>Leia o QR e acompanhe ao vivo</small></span><span aria-hidden="true">›</span></a>
		<a href="/mentorias"><span class="gl" style:background="var(--p-blue)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.5a6 6 0 0 1 3 5.5"/></svg></span><span>Mentorias e workshops<small>Vagas, confirmação e check-in</small></span><span aria-hidden="true">›</span></a>
		<a href="/programacao?minha"><span class="gl" style:background="var(--p-green)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18"/><path d="m9 16 2 2 4-4"/></svg></span><span>Minha agenda<small>Sessões escolhidas e calendário</small></span><span aria-hidden="true">›</span></a>
		<a href="/lojinha"><span class="gl" style:background="var(--p-red)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1 12H6Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg></span><span>Lojinha<small>Troque pontos por desconto e brindes</small></span><span aria-hidden="true">›</span></a>
		<a href="/mascote"><span class="gl" style:background="var(--p-yellow)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 14.6 8.6 20.5 9.3 16.1 13.4 17.3 19.4 12 16.4 6.7 19.4 7.9 13.4 3.5 9.3 9.4 8.6Z"/></svg></span><span>Nome do mascote<small>Sugira um nome e vote</small></span><span aria-hidden="true">›</span></a>
		<a href="/palestrantes"><span class="gl" style:background="var(--p-blue)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span><span>Palestrantes<small>Bio, links e sessões</small></span><span aria-hidden="true">›</span></a>
		<a href="/organizacao"><span class="gl" style:background="var(--p-green)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg></span><span>Organização<small>Comitê e comunidade</small></span><span aria-hidden="true">›</span></a>
		<a href="/patrocinadores"><span class="gl" style:background="var(--p-yellow)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.600-7 10-7 10Z"/></svg></span><span>Patrocinadores<small>Quem faz o evento acontecer</small></span><span aria-hidden="true">›</span></a>
		<a href="/perfil"><span class="gl" style:background="var(--p-red)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.500 18.200a6.500 6.500 0 0 1 11 0"/></svg></span><span>Meu perfil<small>Apelido, LinkedIn e sair</small></span><span aria-hidden="true">›</span></a>
		<a href="/sobre"><span class="gl" style:background="var(--halftone-blue)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.01"/></svg></span><span>Sobre o app<small>Quem fez e como foi feito</small></span><span aria-hidden="true">›</span></a>
	</nav>

	<section class="field">
		<span id="theme-lbl" class="h">Aparência</span>
		<div class="seg" role="group" aria-labelledby="theme-lbl">
			{#each THEMES as t}<button type="button" aria-pressed={theme.value === t.v} onclick={(e) => setTheme(t.v, { x: e.clientX, y: e.clientY })}>{t.label}</button>{/each}
		</div>
	</section>

	<PushCard />

	{#if app.install}
		<button class="card install" onclick={() => app.install?.prompt().finally(() => (app.install = null))}>
			<b>Instalar o app</b>
			<span class="small muted">Um toque. Abre em tela cheia e funciona sem internet.</span>
		</button>
	{:else if ios && !standalone}
		<button class="card install" onclick={() => openSheet({ type: 'install' })}>
			<b>Instale o app no iPhone</b>
			<span class="small muted">Abre em tela cheia e funciona sem internet.</span>
		</button>
	{/if}

	{#if app.demo}
		<section class="card">
			<h2 class="h">Modo demonstração</h2>
			<p class="small muted">Mude o horário simulado para ver o app antes, durante e depois do evento. O servidor usa o mesmo horário.</p>
			<label class="sr" for="clock">Horário simulado</label>
			<select class="input" id="clock" value={app.demoNow === null ? '' : String(app.demoNow)} onchange={(e) => setDemoNow(e.currentTarget.value === '' ? null : +e.currentTarget.value)}>
				{#each CLOCKS as c}<option value={c.v}>{c.label}</option>{/each}
			</select>
		</section>
	{/if}

	<a class="credit" href="/sobre">
		<img src="/img/guilherme.webp" alt="" width="56" height="56" loading="lazy" />
		<span class="by">Desenvolvido por</span>
		<span class="name">{AUTHOR}</span>
	</a>
</div>

<style>
	.menu a { display: grid; grid-template-columns: 36px 1fr auto; align-items: center; gap: 12px; padding: 14px 16px; text-decoration: none; font-weight: 500; font-size: 17px; }
	.menu small { display: block; font-weight: 400; font-size: 14px; color: var(--muted); }
	.gl { width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center; border: 1.5px solid var(--line); font-weight: 800; color: var(--ink); font-size: 15px; }
	.install { text-align: left; background: var(--p-blue); border-color: #1e1e1e; gap: 2px; }
	.h { font-size: 18px; font-weight: 700; }
	.field { display: flex; flex-direction: column; gap: 8px; }
	.seg { display: grid; grid-template-columns: repeat(3, 1fr); border: var(--stroke) solid var(--line); border-radius: 999px; padding: 3px; background: var(--surface); }
	.seg button { border: 0; background: none; height: 40px; border-radius: 999px; font-weight: 500; font-size: 15px; transition: background 0.15s; }
	.seg button[aria-pressed='true'] { background: var(--p-blue); box-shadow: inset 0 0 0 var(--stroke) var(--line); }
	.credit img { width: 56px; height: 56px; border-radius: 50%; border: var(--stroke) solid var(--line); margin-bottom: 6px; object-fit: cover; }
	.credit { display: flex; flex-direction: column; align-items: center; gap: 2px; padding-block: 18px 6px; text-decoration: none; }
	.by { font-size: 14px; color: var(--muted); }
	.name { font-size: 22px; font-weight: 800; font-stretch: 115%; letter-spacing: -0.01em; color: var(--blue); }
</style>
