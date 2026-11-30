<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { EVENT } from '#lib/content.ts';
	import { ApiError, app, login, loginSpeaker, sync, toast } from '#lib/store.svelte.ts';
	import Brace from '#lib/components/Brace.svelte';
	import Chevrons from '#lib/components/Chevrons.svelte';
	import ChooseNickname from '#lib/components/ChooseNickname.svelte';
	import Doodles from '#lib/components/Doodles.svelte';

	const speaker = $derived(page.url.pathname === '/entrar/palestrantes');
	let step = $state<'login' | 'nick'>(app.authed && app.me && !app.me.nickSet ? 'nick' : 'login');
	let mode = $state<'email' | 'phone'>('email');
	let cpf = $state('');
	let value = $state('');
	let cpfErr = $state('');
	let notFound = $state(false);
	let busy = $state(false);
	let hug = $state(false);
	let loginError = $state('');

	const next = () => {
		const n = page.url.searchParams.get('next');
		return n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/entrar') ? n : '/';
	};

	$effect(() => {
		if (!app.authed || !app.me) return;
		if (app.me.nickSet) void goto(next(), { replace: true });
		else step = 'nick';
	});

	const digits = (v: string) => v.replace(/\D/g, '').slice(0, 11);
	const mask = (d: string) =>
		d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
	function cpfValid(d: string) {
		if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
		const dv = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
		return dv(9) === +d[9] && dv(10) === +d[10];
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		const fields = new FormData(e.currentTarget as HTMLFormElement);
		const d = digits(String(fields.get('cpf') ?? ''));
		const contact = String(fields.get(speaker || mode === 'phone' ? 'phone' : 'email') ?? '').trim();
		loginError = '';
		cpfErr = speaker ? '' : !d ? 'Digite seu CPF.' : !cpfValid(d) ? 'Esse CPF não é válido. Confira os números.' : '';
		notFound = false;
		if (cpfErr) return;
		if (!contact) return toast(!speaker && mode === 'email' ? 'Digite o e-mail da inscrição.' : 'Digite o telefone da inscrição, com DDD.');
		busy = true;
		try {
			if (speaker) await loginSpeaker(contact);
			else await login(d, mode, contact);
			hug = true;
			
		} catch (err) {
			if (err instanceof ApiError && err.status === 401 && err.body.error === 'auth') {
				loginError = 'Seus dados foram aceitos, mas o navegador não manteve a sessão. Abra o app diretamente em outro navegador e entre novamente.';
			} else if (app.authed && !app.me) loginError = 'Você entrou. Falta carregar o perfil.';
			else if (err instanceof ApiError && err.status === 404) notFound = true;
			else if (speaker && err instanceof ApiError && err.status === 400) toast('Confira o telefone com DDD.');
			else if (err instanceof ApiError && err.status === 429) toast('Muitas tentativas. Aguarde um minuto e tente novamente.');
			else loginError = !navigator.onLine ? 'Você está sem internet. Reconecte e tente novamente.' : err instanceof ApiError && err.status === 400 ? 'Confira os dados de entrada.' : 'Não foi possível acessar o serviço de login agora. Tente novamente.';
		} finally {
			busy = false;
		}
	}

	function fillDemo() {
		cpf = '529.982.247-25';
		mode = 'email';
		value = 'ana@exemplo.com';
		cpfErr = '';
		notFound = false;
	}
</script>

<section class="login wrap">
	<div class="hero">
	<Doodles set="login" />
	<div class="hero-row"><Chevrons size={62} /><span class="year">{EVENT.year}</span></div>

	<div class="lockup" class:hug>
		<Brace class="b" />
		<div class="mid">
			<span class="word">DevFest</span>
			<span class="loc-pill">Cerrado</span>
		</div>
		<Brace class="b" flip />
	</div>
	</div>

	 {#if app.authed && !app.me && loginError}
		<p role="status">{loginError}</p>
		<button class="btn primary block" disabled={busy} onclick={async () => {
			busy = true;
			try { await sync(); } finally { busy = false; }
		}}>{busy ? 'Carregando…' : 'Tentar carregar o perfil'}</button>
	{:else if step === 'login'}
		<p class="when">{EVENT.dateLabel}, em {EVENT.city}. {speaker ? 'Acesso de palestrantes.' : 'Entre com os dados da sua inscrição.'}</p>
		<form class="form" autocomplete="on" method="post" onsubmit={submit} novalidate>
			{#if speaker}
				<div class="field"><label for="speaker-phone">WhatsApp do palestrante com DDD</label><input class="input" id="speaker-phone" name="phone" type="tel" autocomplete="tel" placeholder="(62) 90000-0000" bind:value /></div>
			{:else}
			<div class="field">
				<label for="cpf">CPF</label>
				<input class="input" id="cpf" name="cpf" inputmode="numeric" autocomplete="username" placeholder="000.000.000-00" maxlength="14"
					value={cpf} oninput={(e) => (cpf = e.currentTarget.value = mask(digits(e.currentTarget.value)))} aria-invalid={!!cpfErr} aria-describedby="cpf-err" />
				<span class="ferr" id="cpf-err">{cpfErr}</span>
			</div>
			<div class="field">
				<span id="confirm-lbl" class="lbl">Confirme com</span>
				<div class="seg" role="group" aria-labelledby="confirm-lbl">
					<button type="button" aria-pressed={mode === 'email'} onclick={() => { mode = 'email'; value = ''; notFound = false; }}>E-mail</button>
					<button type="button" aria-pressed={mode === 'phone'} onclick={() => { mode = 'phone'; value = ''; notFound = false; }}>Telefone</button>
				</div>
			</div>
			{#if mode === 'email'}
				<div class="field"><label for="email">E-mail da inscrição</label><input class="input" id="email" name="email" type="email" inputmode="email" autocomplete="email" placeholder="voce@email.com" bind:value /></div>
			{:else}
				<div class="field"><label for="phone">Telefone da inscrição, com DDD</label><input class="input" id="phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(62) 90000-0000" bind:value /></div>
			{/if}
			{/if}
			{#if loginError}<p role="alert">{loginError}</p>{/if}
			{#if notFound}
				<div class="alert" role="alert">
					<strong>{speaker ? 'Telefone não encontrado' : 'Não achamos sua inscrição'}</strong>
					{#if speaker}<p>Confira o número com DDD informado à organização. Se precisar atualizar seu WhatsApp, procure o credenciamento.</p>{:else}
					<p>Confira se o CPF e o {mode === 'email' ? 'e-mail' : 'telefone'} são os mesmos da compra do ingresso. O app é para quem já tem ingresso; se os dados estiverem certos, procure a organização.</p>{/if}
				</div>
			{/if}
			<button class="btn primary block" type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
			<a class="btn block" href={(speaker ? '/entrar' : '/entrar/palestrantes') + page.url.search}>{speaker ? 'Voltar para participantes' : 'Palestrantes'}</a>
			{#if !speaker}<p class="hint">Sem senha. Você continua conectado neste celular. Seu CPF não aparece no app.</p>{/if}
		</form>
		{#if !speaker && import.meta.env.VITE_DEMO === '1'}
			<div class="demo">
				<p><b>Para testar:</b> CPF <span class="code">529.982.247-25</span> com <span class="code">ana@exemplo.com</span>.</p>
				<button class="btn sm" onclick={fillDemo}>Preencher dados de teste</button>
			</div>
		{/if}
	{:else}
		<ChooseNickname onDone={() => goto(next(), { replace: true })} />
	{/if}
</section>

<style>
	.login { display: flex; flex-direction: column; gap: 26px; padding-block: 28px 8px; }
	.hero { position: relative; display: flex; flex-direction: column; gap: 26px; padding-block: 8px 18px; }
	.hero > :not(:global(.doodles)) { position: relative; z-index: 1; pointer-events: none; }
	@media (prefers-reduced-motion: no-preference) {
		/* Abertura: as chaves entram pelos lados, a palavra sobe e o local encaixa no meio */
		.lockup :global(.b:first-child) { animation: in-l 0.8s 0.1s cubic-bezier(0.3, 1.4, 0.5, 1) backwards; }
		.lockup :global(.b:last-child) { animation: in-r 0.8s 0.1s cubic-bezier(0.3, 1.4, 0.5, 1) backwards; }
		.word { animation: rise 0.7s 0.25s cubic-bezier(0.3, 1.4, 0.5, 1) backwards, breathe-w 5s 1.2s ease-in-out infinite; }
		.loc-pill { animation: pop 0.6s 0.5s cubic-bezier(0.3, 1.7, 0.5, 1) backwards; }
		.year { animation: pop 0.6s 0.7s cubic-bezier(0.3, 1.7, 0.5, 1) backwards; }
		.hero-row :global(svg) { animation: rise 0.7s cubic-bezier(0.3, 1.4, 0.5, 1) backwards; }
	}
	@keyframes in-l { from { transform: translateX(-60px) rotate(-12deg); opacity: 0; } }
	@keyframes in-r { from { transform: translateX(60px) scaleX(-1) rotate(-12deg); opacity: 0; } }
	@keyframes rise { from { transform: translateY(24px); opacity: 0; } }
	@keyframes pop { from { transform: scale(0.3); opacity: 0; } }
	.hero-row { display: flex; align-items: center; justify-content: space-between; }
	.year { display: inline-grid; place-items: center; height: 40px; padding: 0 18px; border-radius: 999px; border: var(--stroke) solid #1e1e1e; background: var(--yellow); color: var(--on-color); font-size: 18px; font-weight: 500; }
	.lockup { display: grid; grid-template-columns: 34px 1fr 34px; align-items: center; gap: 2px; }
	.lockup :global(.b) { width: 34px; height: 132px; transition: transform 0.5s cubic-bezier(0.5, 1.8, 0.5, 1); }
	.hug :global(.b:first-child) { transform: translateX(14px); }
	.hug :global(.b:last-child) { transform: translateX(-14px) scaleX(-1); }
	.mid { display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 0; }
	.word { font-size: clamp(52px, 17vw, 72px); font-weight: 800; letter-spacing: -0.03em; line-height: 0.95; font-stretch: 100%; }
	@keyframes breathe-w { 50% { font-stretch: 112%; font-weight: 700; } }
	.loc-pill { display: inline-block; padding: 4px 26px; border-radius: 999px; border: var(--stroke) solid var(--line); background: var(--surface); font-size: 22px; font-weight: 500; }
	.when { font-size: 17px; line-height: 1.35; }
	.form { display: flex; flex-direction: column; gap: 16px; }
	.field { display: flex; flex-direction: column; gap: 6px; }
	.field label, .lbl { font-weight: 500; font-size: 15px; }
	.hint { font-size: 14px; color: var(--muted); }
	.ferr { font-size: 14px; color: var(--err); font-weight: 500; min-height: 0; }
	.ferr:empty { display: none; }
	.seg { display: grid; grid-template-columns: 1fr 1fr; border: var(--stroke) solid var(--line); border-radius: 999px; padding: 3px; background: var(--surface); }
	.seg button { border: 0; background: none; height: 40px; border-radius: 999px; font-weight: 500; font-size: 15px; transition: background 0.15s; }
	.seg button[aria-pressed='true'] { background: var(--p-blue); box-shadow: inset 0 0 0 var(--stroke) var(--line); }
	.demo { border: var(--stroke) dashed var(--muted); border-radius: 18px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; font-size: 14px; align-items: flex-start; }
</style>
