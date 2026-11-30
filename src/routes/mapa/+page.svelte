<script lang="ts">
	import { page } from '$app/state';
	import { LINKS, ROOM_ZONE, SESSIONS } from '#lib/content.ts';
	import { now, openSheet } from '#lib/store.svelte.ts';
	import { fmtH, statusAt } from '#lib/time.ts';
	import { ZONES, zoneById } from '#lib/venue.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import VenueMap from '#lib/components/VenueMap.svelte';

	const QUICK = ['plenaria', 'sala40', 'trios', 'credenciamento'] as const;
	const destinations = [...ZONES].sort((a, b) => a.label.localeCompare(b.label));
	const placeName = (id: string, label: string) => id === 'banheiro1' ? 'Banheiros (à esquerda na planta)' : id === 'banheiro2' ? 'Banheiros (à direita na planta)' : label;
	let selected = $state<string | null>(page.url.searchParams.get('z'));
	let route = $state(page.url.searchParams.has('rota'));
	// Origem da rota; ?de=<área> deixa um QR "você está aqui" afixado na área abrir o mapa já com ela
	let from = $state<string | null>(page.url.searchParams.get('de'));
	const ORIGINS = destinations.filter((z) => z.id !== 'credenciamento');
	const zone = $derived(selected ? zoneById(selected) : undefined);
	const here = $derived(
		zone ? SESSIONS.filter((s) => ROOM_ZONE[s.room] === zone.id && statusAt(s, now()) !== 'past').sort((a, b) => a.start - b.start).slice(0, 2) : []
	);
</script>

<TopBar />
<div class="screen wrap">
	<div class="sec">
		<header class="map-title">
			<h1 class="page-title">Mapa</h1>
			<p class="small muted">Espaço Equatore · planta esquemática</p>
		</header>
		<VenueMap bind:selected bind:route {from} />
		<div class="map-key small">
			<span><i class="route-key"></i>Rota indicada</span>
			<span><i class="live-key"></i>Sessão agora</span>
		</div>
		<label class="destination">
			<span>Para onde você quer ir?</span>
			<select class="input" value={selected ?? ''} onchange={(event) => {
				selected = event.currentTarget.value || null;
				route = selected !== null;
			}}>
				<option value="">Escolha um espaço</option>
				{#each destinations as z (z.id)}<option value={z.id}>{placeName(z.id, z.label)}</option>{/each}
			</select>
		</label>
		<div class="quick" role="group" aria-label="Destinos frequentes">
			{#each QUICK as id (id)}
				<button class="chip" aria-pressed={selected === id} onclick={() => { selected = id; route = true; }}>{zoneById(id)?.label}</button>
			{/each}
		</div>
		{#if zone}
			<div class="card zone">
				<div class="zh"><h2>{zone.label}</h2><button class="btn sm" class:primary={!route} onclick={() => (route = !route)}>{route ? 'Esconder rota' : 'Como chegar'}</button></div>
				<p class="muted">{zone.info}</p>
				{#if route}
					<label class="from small">
						<span class="muted">Saindo de</span>
						<select class="input" bind:value={from}>
							<option value={null}>Entrada</option>
							{#each ORIGINS as z (z.id)}{#if z.id !== zone.id}<option value={z.id}>{placeName(z.id, z.label)}</option>{/if}{/each}
						</select>
					</label>
				{/if}
				{#each here as s (s.id)}
					<button class="sess" onclick={() => openSheet({ type: 'session', id: s.id })}>
						{#if statusAt(s, now()) === 'current'}<span class="live"><i></i>Agora</span>{:else}<span class="small muted">Às {fmtH(s.start)}</span>{/if}
						<b>{s.title}</b>
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<section class="card">
		<h2 class="h">Código de conduta</h2>
		<ul class="small">
			<li>Respeito com todas as pessoas, em qualquer espaço do evento.</li>
			<li>Assédio de qualquer tipo leva à saída do evento.</li>
			<li>Viu ou sofreu algo? Fale com alguém com credencial vermelha.</li>
		</ul>
		<a class="small" href={LINKS.conduta} target="_blank" rel="noopener">Ler o código completo</a>
	</section>

	<section class="card">
		<h2 class="h">Ajuda</h2>
		<dl class="kv">
			<dt>Organização</dt><dd>Credencial vermelha, em todos os espaços</dd>
			<dt>Achados</dt><dd>Mesa do credenciamento</dd>
		</dl>
	</section>
</div>

<style>
	.map-title { display: grid; gap: 3px; }
	.map-title p { margin: 0; }
	.map-key { display: flex; flex-wrap: wrap; gap: 8px 20px; margin-top: -2px; color: var(--muted); }
	.map-key span { display: inline-flex; align-items: center; gap: 7px; }
	.map-key i { display: inline-block; flex-shrink: 0; }
	.route-key { width: 16px; height: 3px; border-radius: 3px; background: var(--blue); }
	.live-key { width: 8px; height: 8px; border-radius: 50%; background: #d13d36; }
	.destination { display: grid; gap: 6px; font-weight: 600; }
	.destination select { min-height: 44px; width: 100%; font-weight: 400; }
	.zone { gap: 10px; }
	.quick { display: flex; flex-wrap: wrap; gap: 6px; }
	.chip { min-height: 38px; padding: 0 11px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); font-size: 14px; font-weight: 500; }
	.chip[aria-pressed='true'] { background: var(--ink); color: var(--bg); }
	.zh { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	.zh h2 { font-size: 20px; }
	.from { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 10px; }
	.from .input { min-height: 40px; }
	.sess { display: flex; flex-direction: column; gap: 2px; text-align: left; padding: 10px 12px; border-radius: 14px; border: 1.5px solid var(--line); background: var(--bg); }
	.h { font-size: 18px; }
	ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
	.kv { display: grid; grid-template-columns: auto 1fr; gap: 4px 14px; font-size: 15px; margin: 0; }
	.kv dt { color: var(--muted); }
	.kv dd { margin: 0; font-weight: 500; }
</style>
