<script lang="ts">
	import { QUICK_TOTAL } from '#lib/quick-challenges.ts';
	import { POINTS } from '#lib/content.ts';
	import TopBar from '#lib/components/TopBar.svelte';
</script>

<svelte:head><title>Como ganhar pontos | DevFest Cerrado</title></svelte:head>

<TopBar back />
<div class="screen wrap">
	<h1 class="page-title">Como ganhar pontos</h1>
	<p>Cada palestra, mentoria ou workshop pode liberar um mascote que falta na sua coleção e mais {POINTS.mascote} pontos. São seis mascotes para descobrir.</p>
	<section class="card">
		<h2>Passe nos estandes</h2>
		<p>No intervalo, conheça WMDG, FIAP, SESI/SENAI, Portera e a Exposição de Robótica. Leia o QR de cada estande para ganhar {POINTS.estande} pontos na primeira visita.</p>
		<a href="/qr?ler" class="btn primary">Ler QR do estande</a>
	</section>
	<section class="sec">
		<p><a href="/desafios">Jogar os desafios rápidos</a> · até {QUICK_TOTAL} pontos pelo app.</p>
		<div class="list ways">
			<div><span>QR escondido pelo evento, com mascote</span><b>{POINTS.mascote}</b></div>
			<div><span>QR mostrado na palestra</span><b>{POINTS.sessao}</b></div>
			<div><span>Quiz depois da palestra, por acerto</span><b>{POINTS.quiz}</b></div>
			<div><span>Presença confirmada pelo app em mentoria ou workshop</span><b>{POINTS.mentoria}</b></div>
			<div><span>QR de estande ou comunidade</span><b>{POINTS.estande}</b></div>
			<div><span>Cabine de fotos e QR dos espaços</span><b>{POINTS.espaco}</b></div>
			<div><span>Post com a hashtag oficial</span><b>{POINTS.post}</b></div>
			<div><span>Responder o feedback do evento</span><b>{POINTS.feedback}</b></div>
			<div><span>QR do encerramento, que também vale o sorteio</span><b>{POINTS.fim}</b></div>
		</div>
		<p class="small muted">Empate no ranking: fica na frente quem chegou primeiro à pontuação. Com seus pontos você também pega <a href="/lojinha">desconto e brindes na lojinha</a>.</p>
	</section>
</div>

<style>
	.ways > div { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; padding: 12px 16px; align-items: baseline; }
	.ways b { font-variant-numeric: tabular-nums; }
</style>
