<script lang="ts">
	import '../app.css';
	import { afterNavigate, goto, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { fly } from 'svelte/transition';
	import { AUTHOR, sessionById } from '#lib/content.ts';
	import { app, boot, sync, now, openSheet, toast, ui } from '#lib/store.svelte.ts';
	import { fmtH } from '#lib/time.ts';
	import Tabs from '#lib/components/Tabs.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import SheetHost from '#lib/components/SheetHost.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import Chevrons from '#lib/components/Chevrons.svelte';
	import { syncThemeColor } from '#lib/theme.svelte.ts';
	import { initPush } from '#lib/push.svelte.ts';

	let { children } = $props();

	const PUBLIC = ['/entrar', '/entrar/palestrantes', '/creditos', '/sobre'];
	const teamArea = $derived(page.url.pathname === '/equipe' || page.url.pathname.startsWith('/equipe/'));
	const bare = $derived(page.url.pathname.startsWith('/entrar') || page.url.pathname.startsWith('/q/'));

	// Rotas protegidas mandam para o login, guardando o destino
	$effect(() => {
		const p = page.url.pathname;
		if (teamArea) return;
		if (!app.authed && app.sessionCheck === 'done' && !PUBLIC.includes(p)) goto('/entrar?next=' + encodeURIComponent(p + page.url.search), { replace: true });
		else if (app.authed && app.me && !app.me.nickSet && !p.startsWith('/entrar')) {
			const params = new URLSearchParams({ apelido: '1', next: p + page.url.search });
			goto('/entrar?' + params, { replace: true });
		}
	});

	let workerStarted = false;
	afterNavigate(({ to }) => {
		if (!to || teamArea || workerStarted || import.meta.env.DEV || !('serviceWorker' in navigator)) return;
		const { pathname, searchParams } = to.url;
		if (pathname.startsWith('/q/') || (pathname.startsWith('/entrar') && searchParams.get('next')?.startsWith('/q/'))) return;
		workerStarted = true;
		navigator.serviceWorker.register('/service-worker.js', { type: 'module' }).then(initPush).catch(() => { workerStarted = false; });
	});

	let opened = false;
	let lastScreen = '';
	afterNavigate(({ to }) => {
		if (!to || !app.authed || teamArea || bare) return;
		const url = to.url;
		const screens: Record<string,string> = { '/': 'inicio', '/programacao': 'programacao', '/mapa': 'mapa', '/qr': 'qr', '/mais': 'mais', '/mentorias': url.searchParams.has('workshops') ? 'workshops' : 'mentorias' };
		const screen = screens[url.pathname] ?? '';
		const events: string[] = [];
		if (!opened) events.push('abertura');
		opened = true;
		if (screen && screen !== lastScreen) events.push(screen);
		lastScreen = screen;
		if (screen === 'programacao' && url.searchParams.get('aviso') === 'programacao' && !history.state?.avisoContado) {
			events.push('push_programacao');
			history.replaceState({ ...history.state, avisoContado: true }, '');
		}
		if (events.length) void fetch('/api/me/usage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ events }), keepalive: true }).catch(() => {});
	});

	// Transição com direção: aba à direita ou tela nova entra pela direita; voltar entra pela esquerda
	const ORDER = ['/', '/programacao', '/mapa', '/qr', '/mais'];
	onNavigate((nav) => {
		if (teamArea || bare || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const a = ORDER.indexOf(nav.from?.url.pathname ?? ''), b = ORDER.indexOf(nav.to?.url.pathname ?? '');
		const back = (nav.type === 'popstate' && (nav.delta ?? 0) < 0) || (a >= 0 && b >= 0 && b < a) || (a < 0 && b >= 0 && nav.type === 'popstate');
		document.documentElement.style.setProperty('--vt-dir', back ? '-1' : '1');
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await nav.complete;
			});
		});
	});

	// Lembrete dentro do app: aparece 10 min antes de cada sessão da agenda
	// Guardado na aba para o aviso não voltar a cada recarga
	const SEEN = 'dfc26:reminded';
	let reminded = new Set<string>((() => { try { return JSON.parse(sessionStorage.getItem(SEEN) ?? '[]'); } catch { return []; } })());
	// e, até 15 min depois do fim, pede a nota de quem tinha a sessão na agenda
	let reminder = $state<{ title: string; room: string; at: number; rate?: string } | null>(null);
	$effect(() => {
		const n = now();
		const sessions = app.me?.agenda.map(sessionById) ?? [];
		const next = sessions.find((s) => s && s.start - n <= 10 && s.start - n > 0 && !reminded.has(s.id));
		const ended = sessions.find((s) => s && n >= s.end && n - s.end <= 15 && !app.me?.ratings?.[s.id] && !reminded.has('r' + s.id));
		const s = next ?? ended;
		if (s) {
			reminded.add(next ? s.id : 'r' + s.id);
			try { sessionStorage.setItem(SEEN, JSON.stringify([...reminded])); } catch { /* sem armazenamento */ }
			reminder = { title: s.title, room: s.room, at: s.start, rate: next ? undefined : s.id };
			setTimeout(() => (reminder = null), 8000);
		}
	});

	// Easter egg: Konami por deslizes (↑↑↓↓←→←→) ou teclado (+ B A) liga o "Cerrado à noite"
	const KONAMI = ['U', 'U', 'D', 'D', 'L', 'R', 'L', 'R'];
	let seq: string[] = [];
	function push(dir: string) {
		seq = [...seq, dir].slice(-KONAMI.length);
		if (seq.join() === KONAMI.join()) {
			seq = [];
			const on = !document.documentElement.hasAttribute('data-night');
			document.documentElement.toggleAttribute('data-night', on);
			syncThemeColor();
			toast(on ? 'Cerrado à noite. Olha o lobo-guará passando.' : 'Bom dia, Cerrado.');
		}
	}
	let t0: { x: number; y: number } | null = null;
	const tStart = (e: TouchEvent) => (t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY });
	function tEnd(e: TouchEvent) {
		if (!t0) return;
		const dx = e.changedTouches[0].clientX - t0.x, dy = e.changedTouches[0].clientY - t0.y;
		t0 = null;
		if (Math.max(Math.abs(dx), Math.abs(dy)) < 50) return;
		push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U');
	}
	const KEYS: Record<string, string> = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R' };
	const key = (e: KeyboardEvent) => KEYS[e.key] && push(KEYS[e.key]);

	onMount(() => {
		if (teamArea) return;
		boot();
		syncThemeColor();
		console.log(
			`%c\n   { DevFest Cerrado 2026 }\n\n      /\\_/\\    feito em Goiânia por\n     ( o.o )   ${AUTHOR}\n      > ^ <    curioso? toque 7 vezes no logo.\n`,
			'font: 600 13px/1.4 monospace; color: #f9ab00'
		);
		initPush();
	});
</script>

<svelte:window onkeydown={teamArea ? undefined : key} ontouchstart={teamArea ? undefined : tStart} ontouchend={teamArea ? undefined : tEnd} />

{#if teamArea}
	{@render children()}
{:else}

<div class="app" class:bare>
	{#if !app.authed && app.sessionCheck !== 'done' && !PUBLIC.includes(page.url.pathname)}
		<section class="screen wrap" role="status">
			{#if app.sessionCheck === 'retry'}
				<p>Conecte-se para recuperar sua sessão.</p>
				<button class="btn" onclick={() => sync()}>Tentar novamente</button>
			{:else}<p>Recuperando sua sessão…</p>{/if}
		</section>
	{:else}{@render children()}{/if}
</div>

{#if app.authed && !bare && page.url.pathname !== '/galeria'}<Tabs />{/if}

{#if reminder}
	{@const r = reminder}
	<div class="push" role="status" transition:fly={{ y: -40, duration: 220 }}>
		<Chevrons size={40} />
		{#if r.rate}
			<button class="rate" onclick={() => { openSheet({ type: 'session', id: r.rate! }); reminder = null; }}><b>Como foi? Dê sua nota</b><span class="small">{r.title}</span></button>
		{:else}
			<div><b>Começa às {fmtH(r.at)}</b><span class="small">{r.title}, {r.room}</span></div>
		{/if}
	</div>
{/if}

<Toast />
<SheetHost />
{#key ui.confetti}{#if ui.confetti}<Confetti />{/if}{/key}
{/if}

<style>
	.app { max-width: 440px; margin: 0 auto; min-height: 100vh; padding-bottom: calc(var(--tabs-h) + 16px + env(safe-area-inset-bottom, 0px)); }
	.app.bare { padding-bottom: 32px; }
	.push {
		position: fixed; top: calc(10px + env(safe-area-inset-top, 0px)); left: 50%; transform: translateX(-50%); z-index: 70; width: min(408px, calc(100% - 32px));
		display: grid; grid-template-columns: 40px 1fr; gap: 12px; align-items: center; padding: 12px 14px; border-radius: 20px; background: var(--surface);
		border: var(--stroke) solid var(--line); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
	}
	.push b { display: block; }
	.rate { background: none; border: 0; padding: 0; text-align: left; }
</style>
