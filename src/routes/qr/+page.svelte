<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { EVENT, EXPLORER_TRACKS, MASCOTS, MAX_POSTS, POINTS, SESSIONS, SPACES, STANDS, TALK_TRACKS, TRACKS } from '#lib/content.ts';
	import { api, app, hasScan, openSheet, toast } from '#lib/store.svelte.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import TrackChip from '#lib/components/TrackChip.svelte';
	import MascotSticker from '#lib/components/MascotSticker.svelte';
	import Scanner from '#lib/components/Scanner.svelte';

	let scanning = $state(page.url.searchParams.has('ler'));
	let postUrl = $state('');
	let codes = $state<{ code: string; label: string }[]>([]);

	const got = $derived(MASCOTS.filter((m) => hasScan('mascote', m.id)).length);
	// Selos por explorar o evento, além dos de trilha
	const badges = $derived.by(() => {
		const count = (kind: 'estande' | 'espaco' | 'mascote', ids: string[]) => ids.filter((id) => hasScan(kind, id)).length;
		const tracks = TALK_TRACKS.filter((t) => SESSIONS.some((s) => s.track === t && hasScan('sessao', s.id))).length;
		const regular = MASCOTS.map((m) => m.id);
		return [
			{ name: 'Explorador de trilhas', how: `Leia o QR de sessões em ${EXPLORER_TRACKS} trilhas diferentes`, d: Math.min(tracks, EXPLORER_TRACKS), a: EXPLORER_TRACKS, color: 'var(--p-blue)' },
			{ name: 'Todos os estandes', how: 'Visite todos os estandes', d: count('estande', STANDS.map((x) => x.id)), a: STANDS.length, color: 'var(--p-green)' },
			{ name: 'Todos os espaços', how: 'Passe por todos os espaços: ' + SPACES.map((x) => x.name.toLowerCase()).join(', '), d: count('espaco', SPACES.map((x) => x.id)), a: SPACES.length, color: 'var(--p-yellow)' },
			{ name: 'Todos os mascotes', how: 'Encontre todos os mascotes', d: count('mascote', regular), a: regular.length, color: 'var(--p-red)' }
		];
	});
	const progress = (t: string) => {
		const all = SESSIONS.filter((s) => s.track === t);
		return [all.filter((s) => hasScan('sessao', s.id)).length, all.length];
	};
	const me = $derived(app.me);
	const ranking = $derived.by(() => {
		const top = app.ranking.top.map((r, i) => ({ ...r, position: r.position ?? i + 1 }));
		const position = app.ranking.rank;
		if (me?.nickSet && position && !top.some((r) => r.position === position)) {
			top.push({ nick: me.nick, points: me.points, position, isMe: true });
		}
		return top;
	});

	$effect(() => {
		if (app.demo && !codes.length) fetch('/api/dev/codes').then((r) => r.json()).then((c) => (codes = c));
	});

	function onCode(raw: string) {
		scanning = false;
		const code = raw.split('/').pop() ?? raw;
		goto('/qr', { replace: true, reset: false });
		openSheet({ type: 'scan', code });
	}
	function tapMascot(m: (typeof MASCOTS)[number]) {
		if (!hasScan('mascote', m.id)) return toast('Esse mascote está escondido em algum lugar do evento.');
		openSheet({ type: 'mascot', id: m.id });
	}

	async function sendPost(e: SubmitEvent) {
		e.preventDefault();
		if (!/^https:\/\/\S+\.\S+/.test(postUrl.trim())) return toast('Cole o link completo do post, começando com https://');
		try {
			const r = await api<{ status: string; points?: number }>('/me/post', { body: { url: postUrl.trim() } });
			app.me!.posts = [...app.me!.posts, { url: postUrl.trim(), status: r.status }];
			if (r.points) { app.me!.points = r.points; toast(`Post validado: +${POINTS.post} pontos`); }
			else toast('Post enviado. A organização valida em breve.');
			postUrl = '';
		} catch {
			toast('Não deu para enviar. Confira o link e tente de novo.');
		}
	}
</script>

{#if scanning}
	<Scanner {onCode} onClose={() => { scanning = false; goto('/qr', { replace: true, reset: false }); }} />
{/if}

<TopBar />
<div class="screen wrap">
	<section class="scan-card">
		<div class="scan-head">
			<h2>Achou um QR?<br />Leia aqui.</h2>
			<div class="score"><strong>{me?.points ?? 0}</strong> <span>pontos</span></div>
		</div>
		<div class="scan-actions">
			<button class="btn primary" onclick={() => (scanning = true)}>Ler QR Code</button>
			<a class="scan-help small" href="/qr/pontos"><span aria-hidden="true">?</span> Como ganhar pontos</a>
		</div>
	</section>

	<section class="sec">
		<div class="sec-h"><h2>Mascotes</h2><span class="small muted">{got} de {MASCOTS.length}</span></div>
		<div class="mascots">
			{#each MASCOTS as m (m.id)}
				{@const has = hasScan('mascote', m.id)}
				<button class="masc" class:locked={!has} onclick={() => tapMascot(m)} aria-label={has ? m.name : 'Mascote escondido'}>
					<MascotSticker artId={has ? m.id : undefined} size={96} locked={!has} />
					<span class="mascot-name">{has ? m.name : 'Escondido'}</span>
				</button>
			{/each}
		</div>
		<a class="btn block mascot-archive" href="/mascotes">Ver mascotes das edições</a>
	</section>

	<section class="sec">
		<h2 class="h2">Selos de trilha</h2>
		<p class="small muted">Leia o QR de todas as sessões de uma trilha para ganhar o selo.</p>
		<div class="badges">
			{#each TALK_TRACKS as t}
				{@const [d, a] = progress(t)}
				<div class="badge">
					<TrackChip track={t} />
					<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax={a} aria-valuenow={d} aria-label="Trilha {TRACKS[t]}"><i style:width="{(d / a) * 100}%"></i></div>
					<span class="small time">{d === a ? 'Selo!' : `${d}/${a}`}</span>
				</div>
			{/each}
		</div>
	</section>

	<section class="sec">
		<h2 class="h2">Selos do evento</h2>
		<div class="seals">
			{#each badges as b (b.name)}
				<div class="seal" class:done={b.d === b.a} style:--c={b.color}>
					<span class="medal" aria-hidden="true">{b.d === b.a ? '★' : `${b.d}/${b.a}`}</span>
					<span><b>{b.name}</b><span class="small muted">{b.d === b.a ? 'Selo conquistado' : b.how}</span></span>
				</div>
			{/each}
		</div>
	</section>

	<section class="sec">
		<div class="sec-h"><h2>Post com {EVENT.hashtag}</h2><span class="small muted">{POINTS.post} pts, até {MAX_POSTS}</span></div>
		<form class="row-input" onsubmit={sendPost}>
			<label class="sr" for="post-url">Link do post</label>
			<input class="input" id="post-url" type="url" placeholder="Cole o link do seu post" bind:value={postUrl} disabled={(me?.posts.length ?? 0) >= MAX_POSTS} />
			<button class="btn" type="submit" disabled={(me?.posts.length ?? 0) >= MAX_POSTS}>Enviar</button>
		</form>
		{#if me?.posts.length}
			<ul class="posts small">
				{#each me.posts as p}<li>{p.status === 'ok' ? `+${POINTS.post} validado` : p.status === 'rejected' ? 'Recusado' : 'Em validação'}: <span class="muted">{p.url.replace(/^https?:\/\//, '').slice(0, 34)}</span></li>{/each}
			</ul>
		{/if}
	</section>


	<section class="sec">
		<div class="sec-h"><h2>Ranking</h2><a class="small" href="/ranking">Ver ranking completo</a></div>
		<ol class="rank">
			{#each ranking as r (r.position)}
				<li class:me={r.isMe}><span class="time">{r.position}</span><span>{r.nick}{r.isMe ? ' (você)' : ''}</span><span class="time">{r.points}</span></li>
			{/each}
		</ol>
	</section>

	{#if app.demo && codes.length}
		<section class="sec">
			<h2 class="h2">Códigos de teste</h2>
			<p class="small muted">Só no modo demonstração. Simule a leitura ou mostre o QR e leia com outro celular.</p>
			<div class="testcodes">
				{#each codes as c}
					<div class="tc">
						<span>{c.label}</span>
						<button class="btn sm" onclick={() => openSheet({ type: 'qr', code: c.code, label: c.label })}>QR</button>
						<button class="btn sm" onclick={() => openSheet({ type: 'scan', code: c.code })}>Simular</button>
					</div>
				{/each}
			</div>
		</section>
	{/if}
</div>

<style>
	.scan-card { display: grid; gap: 9px; padding: 12px; border: var(--stroke) solid var(--line); border-radius: 18px; background: var(--p-blue); }
	.scan-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.scan-card h2 { margin: 0; font-size: clamp(16px, 4.8vw, 21px); line-height: 1.05; }
	.score { display: grid; align-items: center; justify-items: end; line-height: 1; }
	.score strong { font-size: clamp(24px, 8vw, 33px); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
	.score span { margin-top: 3px; font-size: 12px; }
	.scan-actions { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; }
	.scan-actions .btn { min-width: 0; min-height: 44px; padding-inline: 8px; font-size: 14px; }
	.scan-help { min-height: 44px; display: inline-flex; align-items: center; gap: 6px; font-weight: 650; text-decoration: underline; }
	.scan-help span { border: 1px solid currentColor; width: 17px; height: 17px; display: grid; place-items: center; border-radius: 50%; text-decoration: none; line-height: 1; }

	.h2 { font-size: 20px; }
	.mascots { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
	.mascot-archive { margin-top: 12px; }
	.masc { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 13px; font-weight: 650; background: var(--surface); border: var(--stroke) solid var(--soft-line); border-radius: 14px; padding: 4px 4px 8px; min-width: 0; }
	.mascot-name { display: grid; place-items: center; min-height: 2.3em; line-height: 1.15; overflow-wrap: anywhere; }
	.masc.locked { color: var(--muted); }
	.badges { display: flex; flex-direction: column; gap: 14px; }
	/* Nome da trilha em cima, barra e contagem embaixo: os nomes reais são longos demais para uma coluna ao lado */
	.badge { display: grid; grid-template-columns: 1fr 44px; align-items: center; gap: 6px 12px; }
	.badge > :global(.tchip) { grid-column: 1 / -1; justify-self: start; }
	.badge .time { text-align: right; }
	.bar { height: 10px; border-radius: 99px; border: 1.5px solid var(--line); background: var(--surface); overflow: hidden; }
	.bar i { display: block; height: 100%; background: var(--green); transition: width 0.6s cubic-bezier(0.3, 1.4, 0.5, 1); }
	.seals { display: flex; flex-direction: column; gap: 8px; }
	.seal { display: grid; grid-template-columns: 52px 1fr; gap: 12px; align-items: center; padding: 10px 12px; border-radius: 18px; border: var(--stroke) solid var(--soft-line); }
	.seal span:last-child { display: flex; flex-direction: column; }
	.medal { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; border: var(--stroke) dashed var(--muted); font-family: var(--code); font-size: 14px; font-weight: 500; color: var(--muted); }
	.seal.done { border-color: var(--line); background: var(--c); }
	.seal.done .medal { border: var(--stroke) solid #1e1e1e; background: var(--yellow); color: #1e1e1e; font-size: 24px; }
	.posts { margin: 0; padding-left: 20px; }
	.rank { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
	.rank li { display: grid; grid-template-columns: 28px 1fr auto; gap: 10px; padding: 8px 12px; border-radius: 12px; }
	.rank li.me { background: var(--p-yellow); border: var(--stroke) solid var(--line); font-weight: 700; }
	.testcodes { display: flex; flex-direction: column; gap: 8px; }
	.tc { display: grid; grid-template-columns: 1fr auto auto; gap: 8px; align-items: center; font-size: 14px; }
</style>
