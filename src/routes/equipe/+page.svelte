<script lang="ts">
	import { page } from '$app/state';
	import { staffArea, staffAreaUrl } from '#lib/staff-areas.ts';
	import StaffMentorships from '#lib/components/StaffMentorships.svelte';
	import { staffFetch } from '#lib/staff.ts';
	import StaffTools from '#lib/components/StaffTools.svelte';
	import RankingList from '#lib/components/RankingList.svelte';
	import StaffRaffle from '#lib/components/StaffRaffle.svelte';

	const area = $derived(staffArea(page.url.searchParams.get('area')));
	const metrics = { abertura: 'Aberturas do app', push_programacao: 'Acessos pelo aviso da programação', inicio: 'Início', programacao: 'Programação', mapa: 'Mapa', qr: 'QR', mais: 'Mais', mentorias: 'Mentorias', workshops: 'Workshops' };
	type Overview = { usage?: Record<string,number>; registrants: number; activities: number; bookings: number; redemptions: number; pendingPosts: number };
	let overview = $state<Overview | null>(null);
	let failed = $state(false);

	async function loadOverview() {
		failed = false;
		try {
			const response = await staffFetch('overview');
			if (!response.ok) throw new Error();
			overview = await response.json();
		} catch { failed = true; }
	}
	$effect(() => { if (area === 'inicio') void loadOverview(); });

	let f = $state({ name: '', cpf: '', email: '', phone: '', ticket: '' });
	let busy = $state(false);
	let msg = $state<{ ok: boolean; text: string } | null>(null);
	let lookup = $state('');
	let lookupBusy = $state(false);
	let lookupError = $state(false);
	let matches = $state<{ ticket: string; nickname: string | null; byPhone: number }[] | null>(null);

	async function findRegistrant(event: SubmitEvent) {
		event.preventDefault();
		matches = null;
		lookupError = false;
		lookupBusy = true;
		try {
			const response = await staffFetch('registrants/lookup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: lookup }) });
			if (!response.ok) throw new Error();
			matches = await response.json();
		} catch { lookupError = true; }
		finally { lookupBusy = false; }
	}

	const ERR: Record<string, string> = {
		cpf: 'CPF inválido.',
		email: 'E-mail inválido.',
		phone: 'Telefone inválido. Use DDD + número.',
		exists: 'Este CPF já está cadastrado. A pessoa já pode entrar no app.'
	};

	async function send(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		msg = null;
		try {
			const res = await staffFetch('registrant', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(f) });
			const d = await res.json().catch(() => ({}));
			if (res.ok) {
				msg = { ok: true, text: `${f.name || 'Pessoa'} cadastrada. Ela entra no app com CPF e e-mail ou telefone. Ingresso ${d.ticket}.` };
				f = { name: '', cpf: '', email: '', phone: '', ticket: '' };
			} else msg = { ok: false, text: ERR[d.error] ?? 'Não deu para cadastrar. Tente de novo.' };
		} catch {
			msg = { ok: false, text: 'Sem conexão. Tente de novo.' };
		} finally {
			busy = false;
		}
	}
</script>

{#if area === 'inicio'}
	<section class="overview">
		<div class="intro">
			<div><h1>Visão geral</h1><p class="muted">Opere o evento a partir da central da equipe.</p></div>
			<button class="btn sm" type="button" onclick={loadOverview}>Atualizar números</button>
		</div>
		{#if failed}<p role="alert">Não foi possível carregar os dados do evento.</p>
		{:else if !overview}<p role="status">Carregando dados do evento…</p>
		{:else}
			<dl class="summary">
				<div><dt>Cadastros no app</dt><dd>{overview.registrants}</dd></div>
				<div><dt>Atividades com reserva</dt><dd>{overview.activities}</dd></div>
				<div><dt>Reservas ativas</dt><dd>{overview.bookings}</dd></div>
				<div><dt>Resgates na lojinha</dt><dd>{overview.redemptions}</dd></div>
				<div><dt>Posts pendentes</dt><dd>{overview.pendingPosts}</dd></div>
			</dl>
			<h2>Uso do app hoje</h2>
			<dl class="summary">
				{#each Object.entries(metrics) as [key, label]}
					<div><dt>{label}</dt><dd>{overview.usage?.[key] ?? 0}</dd></div>
				{/each}
			</dl>
		{/if}
		<div class="shortcuts">
			<a href={staffAreaUrl('ranking')}><strong>Ranking</strong><span>Consulte a classificação por pontos.</span></a>
			<a href={staffAreaUrl('credenciamento')}><strong>Credenciamento</strong><span>Cadastre ingressos vendidos no dia.</span></a>
			<a href={staffAreaUrl('sorteio')}><strong>Sorteio ao vivo</strong><span>Acompanhe as inscrições e chame cada pessoa sorteada.</span></a>
			<a href={staffAreaUrl('qrs')}><strong>Folha de QR Codes</strong><span>Abra os códigos para imprimir ou projetar.</span></a>
		</div>
	</section>
{:else if area === 'credenciamento'}
	<section class="registration">
		<h1>Credenciamento</h1>
		<p class="muted">Consulte um ingresso ou cadastre quem comprou no dia.</p>
		<form onsubmit={findRegistrant}>
			<h2>Consultar cadastro</h2>
			<label for="registrant-query">CPF ou código do ingresso</label>
			<div class="lookup"><input class="input" id="registrant-query" bind:value={lookup} maxlength="50" autocomplete="off" required />
				<button class="btn" type="submit" disabled={lookupBusy}>{lookupBusy ? 'Buscando…' : 'Buscar'}</button></div>
			{#if lookupError}<p role="alert">Não foi possível consultar o cadastro.</p>
			{:else if matches}<div role="status">
				{#if !matches.length}<p>Nenhum cadastro encontrado.</p>{/if}
				{#each matches as match}
					<p><b>Ingresso {match.ticket}</b>{match.nickname ? ` · ${match.nickname}` : ''}</p>
					<p class="muted small">Entra no app com CPF e {match.byPhone ? 'e-mail ou telefone' : 'e-mail'}.</p>
				{/each}
			</div>{/if}
		</form>
		<form onsubmit={send}>
			<h2>Cadastrar na hora</h2>
			<label>Nome<input class="input" bind:value={f.name} autocomplete="off" required /></label>
			<label>CPF<input class="input" bind:value={f.cpf} inputmode="numeric" autocomplete="off" required /></label>
			<label>E-mail<input class="input" type="email" bind:value={f.email} autocomplete="off" required /></label>
			<label><span>Telefone com DDD <span class="muted">(opcional)</span></span><input class="input" type="tel" bind:value={f.phone} autocomplete="off" /></label>
			<label><span>Código do ingresso <span class="muted">(opcional)</span></span><input class="input" bind:value={f.ticket} autocomplete="off" /></label>
			{#if msg}<div class="alert" role="status" style:background={msg.ok ? 'var(--p-green)' : 'var(--p-red)'}>{msg.text}</div>{/if}
			<button class="btn primary block" type="submit" disabled={busy}>{busy ? 'Cadastrando…' : 'Cadastrar'}</button>
		</form>
	</section>
{:else if area === 'ranking'}
	<RankingList staff />
{:else if area === 'mentorias'}
	<StaffMentorships />
{:else if area === 'sorteio'}
	<StaffRaffle />
{:else if area === 'qrs'}
	<h1>QR Codes</h1><a class="btn" href={staffAreaUrl('qrs')}>Abrir folha de QR Codes</a>
{:else}
	{#key area}<StaffTools {area} />{/key}
{/if}

<style>
	.overview, .registration { display: grid; gap: 18px; }
	h1 { font-size: clamp(28px, 5vw, 38px); }
	.intro { display: flex; justify-content: space-between; align-items: start; flex-wrap: wrap; gap: 10px; }
	.intro p { margin-top: 5px; }
	.summary, .shortcuts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 144px), 1fr)); gap: 9px; margin: 0; }
	.summary div, .shortcuts a { display: flex; flex-direction: column; gap: 5px; background: var(--surface); padding: 13px; border: 1px solid var(--soft-line); border-radius: 12px; }
	.summary dt { color: var(--muted); font-size: 13px; }
	.summary dd { margin: 0; font-weight: 770; font-size: 28px; font-variant-numeric: tabular-nums; }
	.shortcuts { grid-template-columns: repeat(auto-fit, minmax(min(100%, 224px), 1fr)); }
	.shortcuts a { color: inherit; text-decoration: none; }
	.shortcuts a:hover { border-color: #6287be; }
	.shortcuts span { color: var(--muted); font-size: 14px; }
	form { display: grid; gap: 14px; background: var(--surface); padding: 16px; border: 1px solid var(--soft-line); border-radius: 12px; max-width: 620px; }
	.lookup { display: flex; gap: 8px; }
	.lookup input { min-width: 0; flex: 1; }
	h2 { font-size: 21px; }
	label { display: flex; flex-direction: column; gap: 6px; font-weight: 550; font-size: 15px; }
</style>
