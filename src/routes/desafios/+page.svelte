<script lang="ts">
 import { onMount } from 'svelte';
 import { api, app, now, sync } from '#lib/store.svelte.ts';
 import { qrSvg, claimUrl } from '#lib/qr.ts';
 import QuickChallenges from '#lib/components/QuickChallenges.svelte';
 import type { SpeakerQuestion, DiscoveryRound } from '#lib/quick-challenges.ts';
 import Rating from '#lib/components/Rating.svelte';
 import TopBar from '#lib/components/TopBar.svelte';
 type Challenges = {code:string|null; question:SpeakerQuestion; discovery:DiscoveryRound; activities:{id:string;title:string;end:number}[]};
 let data=$state<Challenges|null>(null), failed=$state(false);
 async function load(){failed=false;try{data=await api<Challenges>('/me/challenges');await sync()}catch{failed=true}}
 onMount(()=>{void load()});
 const reviews=$derived(data?.activities.filter(x=>x.end<=now())??[]);
</script>
<svelte:head><title>Desafios | DevFest Cerrado</title></svelte:head>
<TopBar back />
<div class="screen wrap">
 <h1>Desafios do evento</h1>
 {#if failed}<button class="btn" onclick={load}>Tentar carregar os desafios novamente</button>
 {:else if !data}<p>Carregando desafios…</p>
 {:else if !data.code}<p>Entre com sua conta de participante para ganhar pontos nos desafios.</p>
 {:else}
 <QuickChallenges question={data.question} discovery={data.discovery} />
 <section class="card"><h2>Conheça um colega</h2>
 <p>Mostre este QR ou escaneie o de outra pessoa. Cada dupla ganha 15 pontos por pessoa, uma vez, até cinco colegas.</p>
 <div class="qr" aria-label="Meu QR de networking">{#await qrSvg(claimUrl(data.code)) then svg}{@html svg}{/await}</div>
 <p>{app.me?.scans.filter(x=>x.kind==='network').length??0} de 5 encontros</p>
 <a class="btn primary" href="/qr?ler">Ler QR de um colega</a></section>
 <section class="card"><h2>Avalie sua experiência</h2>
 <p>Depois que a atividade terminar, dê sua nota. As três primeiras avaliações com presença registrada valem 10 pontos cada.</p>
 <p>{app.me?.scans.filter(x=>x.kind==='review').length??0} de 3 avaliações premiadas</p>
 {#each reviews as x}<h3>{x.title}</h3><Rating sid={x.id} title={x.title} />{:else}<p>Suas atividades aparecem aqui após a confirmação de presença e o término da sessão.</p>{/each}
 </section>{/if}
</div>
<style>.card{padding:1.2rem}.qr{background:white;max-width:220px;margin:1rem auto}.qr :global(svg){display:block;width:100%}</style>
