<script lang="ts">
	// Pontos viram desconto e brinde. Os pontos não são gastos: o ranking continua igual.
	// O resgate vale uma vez e é feito no caixa, na frente de quem atende.
	import { SHOP, couponFor } from '#lib/content.ts';
	import { ApiError, api, app, celebrate, toast, type Redemption } from '#lib/store.svelte.ts';
	import TopBar from '#lib/components/TopBar.svelte';

	const points = $derived(app.me?.points ?? 0);
	const coupon = $derived(couponFor(points));
	const next = $derived(SHOP.coupons.find((c) => c.pts > points));
	const used = (item: string) => app.me?.redemptions?.find((r) => r.item === item);
	let asking = $state('');
	let busy = $state(false);
	const hour = (at: number) => new Date(at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

	async function redeem(item: string) {
		busy = true;
		try {
			const r = await api<Redemption>('/me/redeem', { body: { item } });
			app.me!.redemptions = [...(app.me!.redemptions ?? []), r];
			celebrate();
		} catch (e) {
			toast(e instanceof ApiError && e.status === 409 ? 'Esse resgate já foi usado ou ainda faltam pontos.' : 'Sem conexão. Tente de novo no caixa.');
		} finally {
			busy = false;
			asking = '';
		}
	}
</script>

<TopBar back />
<div class="screen wrap">
	<h1 class="page-title">Lojinha</h1>
	<p>Você tem <b>{points} pontos</b>. Eles continuam contando no ranking após o resgate.</p>
	<p class="card cashier"><b>Confirme no caixa.</b> Abra o app e toque em confirmar na frente de quem atende.</p>

	{#snippet voucher(r: Redemption, title: string)}
		<div class="voucher">
			<span class="small">Resgatado às {hour(r.at)} por {app.me?.nick}</span>
			<b class="big">{title}</b>
			<span class="small">Mostre a confirmação a quem está atendendo no caixa.</span>
		</div>
	{/snippet}
	{#snippet confirm(item: string, what: string)}
		<div class="card">
			<b>Usar {what} agora?</b>
			<p class="small muted">Confirme só na frente de quem atende. Depois, este resgate fica registrado como usado.</p>
			<div class="row"><button class="btn sm primary" disabled={busy} onclick={() => redeem(item)}>{busy ? 'Confirmando…' : 'Confirmar no caixa'}</button><button class="btn sm" onclick={() => (asking = '')}>Ainda não</button></div>
		</div>
	{/snippet}

	<section class="sec">
		<div class="sec-h"><h2>Cupom de desconto</h2><span class="small muted">1 por pessoa</span></div>
		{#if used('cupom')}
			{@render voucher(used('cupom')!, `${used('cupom')!.detail} de desconto`)}
		{:else}
			<div class="list tiers">
				{#each SHOP.coupons as c}
					<div class:on={coupon?.pts === c.pts} class:off={points < c.pts}><span>A partir de {c.pts} pontos</span><b>{c.pct}%</b></div>
				{/each}
			</div>
			{#if asking === 'cupom'}
				{@render confirm('cupom', `o cupom de ${coupon!.pct}%`)}
			{:else if coupon}
				<button class="btn primary block" onclick={() => (asking = 'cupom')}>Usar cupom de {coupon.pct}%</button>
				{#if next}<p class="small muted">Com {next.pts} pontos o desconto sobe para {next.pct}%. Você escolhe a hora de usar.</p>{/if}
			{:else}
				<p class="small muted">Faltam {SHOP.coupons[0].pts - points} pontos para o primeiro cupom.</p>
			{/if}
		{/if}
	</section>

	<section class="sec">
		<div class="sec-h"><h2>Brindes</h2><span class="small muted">enquanto durar o estoque</span></div>
		{#each SHOP.gifts as g (g.id)}
			{#if used(g.id)}
				{@render voucher(used(g.id)!, g.name)}
			{:else if asking === g.id}
				{@render confirm(g.id, g.name.toLowerCase())}
			{:else}
				<div class="gift">
					<span><b>{g.name}</b><span class="small muted">{g.pts} pontos</span></span>
					<button class="btn sm" class:primary={points >= g.pts} disabled={points < g.pts} onclick={() => (asking = g.id)}>{points >= g.pts ? 'Retirar' : `Faltam ${g.pts - points}`}</button>
				</div>
			{/if}
		{/each}
	</section>
	<a class="small" href="/qr/pontos">Como ganhar pontos</a>
</div>

<style>
	.cashier { background: var(--p-yellow); }
	.tiers > div { display: grid; grid-template-columns: 1fr auto; gap: 12px; padding: 12px 16px; align-items: baseline; }
	.tiers b { font-size: 18px; font-family: var(--code); }
	.tiers .off { color: var(--muted); }
	.tiers .on { background: var(--p-yellow); font-weight: 700; }
	.row { display: flex; flex-wrap: wrap; gap: 8px; }
	.gift { display: grid; grid-template-columns: 1fr auto; gap: 12px; align-items: center; padding: 14px 16px; border: var(--stroke) solid var(--line); border-radius: 20px; background: var(--surface); }
	.gift span { display: flex; flex-direction: column; }
	.voucher { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; padding: 22px 18px; border: var(--stroke) dashed #1e1e1e; border-radius: 24px; background: var(--p-green); color: var(--ink); }
	.big { font-size: 32px; font-weight: 800; font-stretch: 105%; line-height: 1.1; }
</style>
