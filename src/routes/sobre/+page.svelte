<script lang="ts">
	import { AUTHOR, LINKS } from '#lib/content.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import Chevrons from '#lib/components/Chevrons.svelte';

	const S = __STACK__;
	const STACK = [
		{ name: 'Svelte', v: S.svelte, why: 'Interface. Gera pouco JavaScript e já traz as animações.' },
		{ name: 'SvelteKit', v: S.kit, why: 'Rotas, navegação e o funcionamento offline.' },
		{ name: 'Vite', v: S.vite, why: 'Build rápido e arquivos com cache para sempre.' },
		{ name: 'Cloudflare Workers', v: `Wrangler ${S.wrangler}`, why: 'Servidor perto de você, sem máquina para manter.' },
		{ name: 'Cloudflare D1', v: 'SQLite', why: 'Agenda, pontos e ranking.' },
		{ name: 'Hono', v: S.hono, why: 'API pequena e rápida dentro do Worker.' },
		{ name: 'ZXing em WebAssembly', v: S.zxing, why: 'Lê QR Code com a câmera, inclusive no Safari.' },
		{ name: 'Google Sans Flex', v: 'fonte variável', why: 'A fonte da marca; os nomes animados mudam de largura e peso.' }
	];
</script>

<TopBar back />
<div class="screen wrap">
	<h1 class="page-title">Sobre o app</h1>

	<section class="me">
		<img class="photo" src="/img/guilherme.webp" alt="Foto de {AUTHOR}" width="96" height="96" />
		<div>
			<p class="small muted">Feito por</p>
			<h2>{AUTHOR}</h2>
			<p class="small">Codex Ambassador em Goiânia</p>
		</div>
	</section>
	<p class="lead">
		Organizo o Codex Community Goiânia e ajudo a fazer o DevFest Cerrado com o GDG Goiânia. Desenhei e programei este app para o evento caber no seu bolso:
		programação, agenda, mapa e as conquistas do dia.
	</p>
	<a class="btn primary block" href={LINKS.author} target="_blank" rel="noopener">Ver meu LinkedIn</a>

	<section class="sec">
		<h2 class="h">Como foi feito</h2>
		<div class="list stack">
			{#each STACK as t}
				<div><span><b>{t.name}</b><small>{t.why}</small></span><span class="code small">{t.v}</span></div>
			{/each}
		</div>
		<p class="small muted">
			Seus dados: o CPF, o e-mail e o telefone ficam guardados só como uma impressão criptográfica, usada para conferir o login. No ranking aparece apenas o apelido.
		</p>
	</section>

	<div class="foot"><Chevrons size={40} /><span class="small muted">DevFest Cerrado 2026, Goiânia</span></div>
</div>

<style>
	.me { display: grid; grid-template-columns: 96px 1fr; gap: 14px; align-items: center; }
	.photo { width: 96px; height: 96px; border-radius: 28px; border: var(--stroke) solid var(--line); object-fit: cover; background: var(--halftone-blue); }
	.me h2 { font-size: 26px; font-stretch: 105%; }
	.lead { font-size: 17px; }
	.h { font-size: 20px; }
	.stack > div { display: grid; grid-template-columns: 1fr auto; gap: 12px; padding: 12px 16px; align-items: start; }
	.stack small { display: block; font-size: 14px; color: var(--muted); }
	.stack .code { white-space: nowrap; padding-top: 2px; }
	.foot { display: flex; align-items: center; justify-content: center; gap: 10px; padding-top: 8px; }
</style>
