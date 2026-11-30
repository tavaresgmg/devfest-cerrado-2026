<script lang="ts">
	import { ROOM_ZONE, SESSIONS, TRACKS } from '#lib/content.ts';
	import { now, toast } from '#lib/store.svelte.ts';
	import { statusAt } from '#lib/time.ts';
	import { ZONES, ENTRANCE, routeTo, zoneById, type Zone } from '#lib/venue.ts';

	let { selected = $bindable<string | null>(null), route = $bindable(false), from = null }: { selected?: string | null; route?: boolean; from?: string | null } = $props();

	const PW = 1040, PH = 644, RATIO = 1040 / 660;
	const FULL = { x: 0, y: (PH - PW / RATIO) / 2, w: PW, h: PW / RATIO };
	let vb = $state({ ...FULL });
	let svg: SVGSVGElement;

	const live = $derived(new Set(SESSIONS.filter((s) => statusAt(s, now()) === 'current').map((s) => ROOM_ZONE[s.room])));
	const sel = $derived(selected ? zoneById(selected) : undefined);
	const routeD = $derived(sel && route ? routeTo(sel, from ? zoneById(from) : undefined) : '');

	// ---------- Câmera: arrastar, pinça, roda e foco animado ----------
	const clampVb = (v: typeof vb) => {
		const w = Math.min(PW, Math.max(220, v.w)), h = w / RATIO;
		const y = h >= PH ? (PH - h) / 2 : Math.min(PH - h, Math.max(0, v.y));
		return { w, h, x: Math.min(PW - w, Math.max(0, v.x)), y };
	};
	let anim = 0;
	function animateTo(target: typeof vb, ms = 450) {
		cancelAnimationFrame(anim);
		const from = { ...vb }, to = clampVb(target), t0 = performance.now();
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (vb = to);
		const step = (t: number) => {
			const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
			vb = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e };
			if (k < 1) anim = requestAnimationFrame(step);
		};
		anim = requestAnimationFrame(step);
	}
	function focusZone(z: Zone) {
		const w = Math.max(270, z.w * 1.55, z.h * RATIO * 1.65);
		animateTo({ x: z.x + z.w / 2 - w / 2, y: z.y + z.h / 2 - w / RATIO / 2, w, h: w / RATIO });
	}
	const zoom = (f: number, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2) => {
		const w = vb.w * f, h = vb.h * f;
		vb = clampVb({ x: cx - ((cx - vb.x) / vb.w) * w, y: cy - ((cy - vb.y) / vb.h) * h, w, h });
	};
	const toSvg = (cx: number, cy: number) => {
		const r = svg.getBoundingClientRect();
		return { x: vb.x + ((cx - r.left) / r.width) * vb.w, y: vb.y + ((cy - r.top) / r.height) * vb.h, scale: vb.w / r.width };
	};

	const pointers = new Map<number, { x: number; y: number }>();
	let moved = 0, pinch = 0;
	function down(e: PointerEvent) {
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		moved = 0;
		cancelAnimationFrame(anim);
		if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
	}
	function move(e: PointerEvent) {
		const p = pointers.get(e.pointerId);
		if (!p) return;
		const dx = e.clientX - p.x, dy = e.clientY - p.y;
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		moved += Math.abs(dx) + Math.abs(dy);
		// Só captura depois de arrastar, para o toque simples continuar chegando na área tocada
		if (moved > 8 && !svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
		if (pointers.size === 1) {
			const { scale } = toSvg(0, 0);
			vb = clampVb({ ...vb, x: vb.x - dx * scale, y: vb.y - dy * scale });
		} else if (pointers.size === 2) {
			const [a, b] = [...pointers.values()];
			const d = Math.hypot(a.x - b.x, a.y - b.y), m = toSvg((a.x + b.x) / 2, (a.y + b.y) / 2);
			if (pinch) zoom(pinch / d, m.x, m.y);
			pinch = d;
		}
	}
	function up(e: PointerEvent) { pointers.delete(e.pointerId); pinch = 0; }
	function wheel(e: WheelEvent) { e.preventDefault(); const m = toSvg(e.clientX, e.clientY); zoom(e.deltaY > 0 ? 1.12 : 0.89, m.x, m.y); }

	function pick(z: Zone) {
		if (moved > 8) return;
		selected = selected === z.id ? null : z.id;
		route = false;
	}
	function onKey(e: KeyboardEvent, z: Zone) {
		if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); moved = 0; pick(z); }
	}

	let lastView: string | null = null;
	$effect(() => {
		if (!svg) return;
		const next = sel ? (route ? 'route' : sel.id) : null;
		if (next === lastView) return;
		lastView = next;
		if (!sel || route) animateTo(FULL);
		else focusZone(sel);
	});

	const labels: Partial<Record<Zone['id'], string[]>> = {
		mentorias: ['Exposição', 'Robótica'], stand1: ['SENAI'], foto: ['Café', 'DFC'],
		wmdg: ['WMDG/', 'Cyberbee'], credenciamento: ['Credenciamento']
	};
	const wc = 'M6 3a2 2 0 1 0 .01 0M4 9h4v6H7v6H5v-6H4zM17 3a2 2 0 1 0 .01 0M16 9h3l2 7h-3v5h-2v-5h-3z';
	const icons: Partial<Record<Zone['id'], [number, number, number, string]>> = {
		plenaria: [516,198,36,'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8'],
		sala40: [362,319,31,'M3 4h18v13H3zM1 20h22m-13-7-3-3 3-3m4 6 3-3-3-3'],
		mentorias: [378,96,32,'M4 8h16v12H4zM12 8V4m-2 0h4M8 12v2m8-2v2m-7 3h6M1 11v5m22-5v5'],
		trios: [382,225,26,'M3 3h14v10H9l-4 4v-4H3zM10 16h6l4 4v-4h2V8h-2'],
		trucks: [230,593,29,'M2 5h12v12H2zM14 9h5l4 5v3h-9M5 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0m11 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0'],
		banheiro1: [93,299,30,wc], banheiro2: [957,299,30,wc],
		lanche1: [212,128,28,'M4 3v5a3 3 0 0 0 6 0V3M7 3v18M18 3c-3 3-4 7-4 10h4m0-10v18'],
		rampa: [11,311,28,'M2 20h20V5z'],
		kids: [304,34,30,'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z']
	};
	const blocks = [
		{ x: 488, w: 62, number: 5, track: 'carreira' },
		{ x: 567, w: 62, number: 4, track: 'web' },
		{ x: 646, w: 62, number: 3, track: 'seguranca' },
		{ x: 727, w: 62, number: 2, track: 'cloud' },
		{ x: 816, w: 48, number: 1, track: 'ia' }
	] as const;
</script>

<div class="map">
	<svg
		bind:this={svg}
		viewBox="{vb.x} {vb.y} {vb.w} {vb.h}"
		role="group"
		aria-label="Planta do local. Arraste para mover, use dois dedos para aproximar e toque numa área para ver detalhes."
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
		onwheel={wheel}
	>
		<defs>
			<pattern id="venue-pavers" width="24" height="16" patternUnits="userSpaceOnUse">
				<path d="M0 0H24M0 8H24M12 0V8M0 8V16" class="paver" />
			</pattern>
		</defs>
		<g aria-hidden="true">
			<path class="ground" d="M28 19H1030V539Q1030 566 1003 566H55Q28 566 28 539Z" />
			<path fill="url(#venue-pavers)" d="M37 419H1030V550H37Z" />
			<path class="building" d="M88 76H286V10H460V36H875V80H1030V410H468V449H460V528H414V567H216V528H154V570H42V428H49V242H88Z" />
			<path class="circulation" d="M316 522V461H218V426H268V402L249 382V286H468M468 269H889V410M269 286V196M269 286H136" />
			<path class="edge" d="M265 549h103m-103 5h103m-103 5h103M471 81H875M883 83V192M473 258H875M467 107V258M473 400H919M157 295V426M219 427H295M296 420V465M218 468H404" />
		</g>
		{#each ZONES as z (z.id)}
			{@const isLive = live.has(z.id)}
			{@const cx = z.x + z.w / 2}
			{@const cy = z.y + z.h / 2}
			{@const icon = icons[z.id]}
			{@const labelX = z.id === 'trucks' ? cx + 16 : cx}
			{@const lines = labels[z.id] ?? [z.short ?? z.label]}
			<g
				class="zone k-{z.kind}"
				class:sel={selected === z.id}
				class:dim={!!selected && selected !== z.id}
				role="button"
				tabindex="0"
				aria-label="{z.label}{isLive ? ', sessão acontecendo agora' : ''}"
				aria-pressed={selected === z.id}
				onclick={() => pick(z)}
				onkeydown={(e) => onKey(e, z)}
			>
				<rect class="floor" x={z.x} y={z.y} width={z.w} height={z.h} rx={z.id === 'trucks' ? 13 : 4} />
				<g class="furniture" aria-hidden="true">
					{#if z.id === 'plenaria'}
						<path class="track-line" d="M502 183H843m-9-7 9 7-9 7" />
						{#each blocks as block}
							<rect data-track={block.track} class="track-pill" x={block.x} y="109" width={block.w} height="55" rx="12" />
							<text class="track-digit" x={block.x + block.w / 2} y="148">{block.number}</text>
						{/each}
					{:else if z.id === 'trios'}
						{#each [349, 370, 392, 414, 436, 450] as x}
							<circle class="fixture" cx={x} cy="281" r="5" />
							<path class="detail" d="M{x - 7} 281h-3m17 0h3m-10 7v3" />
						{/each}
					{:else if z.id === 'lanche1'}
						{#each [160, 206, 252, 298] as x}
							<rect class="fixture" x={x - 13} y="185" width="26" height="13" rx="5" />
							<path class="detail" d="M{x - 9} 181h18m-18 21h18" />
						{/each}
					{/if}
				</g>
				{#if icon}
					<g class="map-icon" aria-hidden="true" transform={`translate(${icon[0]} ${icon[1]}) scale(${icon[2] / 24})`}><path d={icon[3]} /></g>
				{/if}
				<text
					class="lbl"
					class:tiny={z.w < 80 || z.h < 26}
					class:big={z.id === 'plenaria'}
					transform={z.id === 'rampa' ? `rotate(-90 ${cx} ${cy})` : undefined}
					x={labelX}
					y={z.id === 'plenaria' ? 232 : z.id === 'hall' ? 518 : z.id === 'lanche1' || z.id === 'trios' ? cy - 5 : cy + 5 - (lines.length - 1) * 7}
				>
					{#each lines as line, i}<tspan x={labelX} dy={i ? 15 : 0}>{line}</tspan>{/each}
				</text>
				{#if isLive}
					<circle class="dot" cx={z.x + z.w - 14} cy={z.y + 14} r="7" />
				{/if}
			</g>
		{/each}

		<g class="entrance" aria-hidden="true">
			<circle cx={ENTRANCE.x} cy={ENTRANCE.y} r="12" />
			<path d="M316 545v-10m-4 4 4-4 4 4" />
			<text x={ENTRANCE.x + 19} y={ENTRANCE.y + 6}>Entrada</text>
		</g>

		{#if routeD && sel}
			<g class="wayfinding" aria-hidden="true">
				<path class="route-bg" d={routeD} />
				<path class="route" d={routeD} />
				<circle class="destination" cx={sel.x + sel.w / 2} cy={sel.y + sel.h / 2} r="7" />
			</g>
		{/if}
		<g class="pequi" role="button" tabindex="0" aria-label="Pequi escondido"
			onclick={() => moved < 8 && toast('Achou um pequi no mapa! Os QR de verdade estão escondidos pelo evento.')}
			onkeydown={(event) => {
				if (event.key === 'Enter' || event.key === ' ') {
					event.preventDefault();
					toast('Achou um pequi no mapa! Os QR de verdade estão escondidos pelo evento.');
				}
			}}>
			<circle cx="1006" cy="548" r="7" />
			<path d="M1006 541q3-5 7-4" />
		</g>
	</svg>

	<div class="toolbar"><span>Toque em um espaço</span><div class="ctrl">
		<button onclick={() => zoom(0.75)} aria-label="Aproximar">+</button>
		<button onclick={() => zoom(1.33)} aria-label="Afastar">−</button>
		<button onclick={() => { selected = null; route = false; animateTo(FULL); }} aria-label="Ver mapa inteiro">⤢</button>
	</div></div>
</div>
<section class="track-guide" aria-label="Trilhas do auditório">
	<header><strong>Trilhas do auditório</strong><span>Da esquerda para a direita →</span></header>
	<ol>{#each blocks as block}<li><b data-track={block.track}>{block.number}</b>{TRACKS[block.track]}</li>{/each}</ol>
	<p>Food trucks: na área externa, logo abaixo da entrada.</p>
</section>

<style>
	.map {
		--ground: #e5ede5;
		--building: #fbfaf5;
		--wall: #87978f;
		--path: #e9e4d9;
		--structure: #53665d;
		--label: #202f29;
		--stage-fill: #fff0bf;
		--room-fill: #dfe9f7;
		--food-fill: #f9e4d4;
		--expo-fill: #d9ebdb;
		--entry-fill: #c8e8e0;
		--support-fill: #f4f0e5;
		--route-ink: #075bc4;
		position: relative;
		border: 1px solid var(--wall);
		border-radius: 20px;
		background: var(--ground);
		overflow: hidden;
	}
	:global(:root[data-theme='dark']) .map, :global(:root[data-night]) .map { color-scheme: dark; }
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .map { color-scheme: dark; }
	}
	.map {
		--ground: light-dark(#e5ede5, #202f28);
		--building: light-dark(#fbfaf5, #303b34);
		--wall: light-dark(#87978f, #72867b);
		--path: light-dark(#e9e4d9, #434b43);
		--structure: light-dark(#53665d, #b4c0b7);
		--label: light-dark(#202f29, #eef6ee);
		--stage-fill: light-dark(#fff0bf, #534921);
		--room-fill: light-dark(#dfe9f7, #2b425c);
		--food-fill: light-dark(#f9e4d4, #53382f);
		--expo-fill: light-dark(#d9ebdb, #2c4a37);
		--entry-fill: light-dark(#c8e8e0, #265449);
		--support-fill: light-dark(#f4f0e5, #41473f);
		--route-ink: light-dark(#075bc4, #82b9ff);
	}
	svg { display: block; width: 100%; aspect-ratio: 1040 / 660; touch-action: none; user-select: none; }
	.ground { fill: var(--ground); stroke: var(--wall); stroke-width: 1; }
	.building { fill: var(--building); stroke: var(--structure); stroke-width: 5; stroke-linejoin: round; }
	.circulation { fill: none; stroke: var(--path); stroke-width: 28; stroke-linejoin: round; stroke-linecap: round; }
	.edge { fill: none; stroke: var(--wall); stroke-width: 2; }
	.paver { fill: none; stroke: var(--wall); stroke-width: .8; opacity: .26; }
	.zone { cursor: pointer; transition: opacity .2s; }
	.floor { fill: var(--support-fill); stroke: var(--wall); stroke-width: 1.6; }
	.k-stage .floor { fill: var(--stage-fill); }
	.k-room .floor { fill: var(--room-fill); }
	.k-food .floor { fill: var(--food-fill); }
	.k-stand .floor, .k-kids .floor { fill: var(--expo-fill); }
	.k-entry .floor { fill: var(--entry-fill); }
	.zone:focus-visible { outline: none; }
	.zone:focus-visible .floor, .sel .floor { stroke: var(--route-ink); stroke-width: 4; }
	.dim { opacity: .62; }
	.lbl { font: 680 17px var(--sans); fill: var(--label); text-anchor: middle; pointer-events: none; }
	.lbl.tiny { font-size: 12px; }
	.lbl.big { font-size: 23px; }
	.furniture, .entrance, .wayfinding { pointer-events: none; }
	.fixture { fill: var(--structure); opacity: .35; }
	.platform { fill: var(--structure); }
	.truck { fill: var(--building); stroke: var(--structure); stroke-width: 1.6; }
	.detail { fill: none; stroke: var(--structure); stroke-width: 1; opacity: .68; }
	.dot { fill: #d13d36; stroke: var(--building); stroke-width: 3; }
	.entrance circle { fill: var(--entry-fill); stroke: var(--structure); stroke-width: 2; }
	.entrance path { fill: none; stroke: var(--label); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
	.entrance text { font: 700 17px var(--sans); fill: var(--label); }
	.route-bg, .route { fill: none; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
	.route-bg { stroke: var(--building); stroke-width: 7; }
	.route { stroke: var(--route-ink); stroke-width: 3; }
	.destination { fill: var(--route-ink); stroke: var(--building); stroke-width: 2; }
	.pequi { cursor: pointer; }
	.pequi circle { fill: #ffd427; stroke: var(--structure); stroke-width: 1.8; }
	.pequi path { fill: none; stroke: var(--structure); stroke-width: 2; }
	.toolbar { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 10px; border-top:1px solid var(--wall); background:var(--building); color:var(--label); font-size:13px; }
	.ctrl { display:flex; gap:6px; }
	.map-icon { fill:none; stroke:var(--label); stroke-width:1.9; stroke-linecap:round; stroke-linejoin:round; pointer-events:none; }
	.track-line { fill:none; stroke:var(--structure); stroke-width:4; stroke-linecap:round; stroke-linejoin:round; }
	.track-pill { fill:#202e42; }
	.track-digit { fill:white; text-anchor:middle; font:750 36px var(--sans); }
	.track-guide { padding:14px; border:1px solid var(--line); border-radius:16px; background:var(--surface); }
	.track-guide header { display:flex; align-items:baseline; justify-content:space-between; flex-wrap:wrap; gap:4px 12px; }
	.track-guide header span, .track-guide p { color:var(--muted); font-size:13px; }
	.track-guide ol { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr)); gap:7px 20px; list-style:none; margin:12px 0; padding:0; }
	.track-guide li { display:flex; align-items:center; gap:8px; font-size:14px; }
	.track-guide b { flex:none; width:24px; height:24px; display:grid; place-items:center; border-radius:6px; background:#202e42; color:white; }
	.track-guide p { margin:0; border-top:1px solid var(--line); padding-top:9px; }
	.ctrl button { width: 42px; height: 42px; border-radius: 11px; border: 1px solid var(--wall); background: var(--building); color: var(--label); font-size: 21px; font-weight: 700; line-height: 1; }
	.track-pill[data-track] { fill: color-mix(in srgb, var(--track-accent) 58%, white); stroke: #263238; }
	.track-digit { fill: #182024; }
	.track-guide b[data-track] { background: var(--track-bg); color: var(--ink); }
</style>
