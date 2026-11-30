<script lang="ts">
	import { SPONSORS } from '#lib/content.ts';
</script>

{#each SPONSORS as t}
	<section class="tier">
		<p><span class="pill" style:background={t.color}>{t.tier}</span></p>
		<div class="logos" style:grid-template-columns="repeat({t.cols}, 1fr)">
			{#each t.items as i}
				{#if i.url}
					<a class="logo" class:big={t.cols === 1} class:viajadoras={i.n === 'Viajadoras'} href={i.url} target="_blank" rel="noopener noreferrer" aria-label="{i.n} (abre em nova aba)"><img src={i.image} alt={i.n} width="300" height="100" loading="lazy" /></a>
				{:else}
					<div class="logo" class:big={t.cols === 1} class:viajadoras={i.n === 'Viajadoras'}><img src={i.image} alt={i.n} width="300" height="100" loading="lazy" /></div>
				{/if}
			{/each}
		</div>
	</section>
{/each}

<style>
	.logo img { width: 100%; max-width: 300px; height: auto; }
	.logo.viajadoras { overflow: hidden; }
	.logo.viajadoras img { transform: scale(1.55); }
	.tier { display: flex; flex-direction: column; gap: 10px; }
	.pill { display: inline-flex; height: 26px; align-items: center; padding: 0 12px; border-radius: 999px; border: 1.5px solid #1e1e1e; color: #1e1e1e; font-size: 14px; font-weight: 600; }
	.logos { display: grid; gap: 10px; }
	.logo { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 84px; padding: 12px; border-radius: 18px; border: var(--stroke) solid var(--line); background: white; text-align: center; font-weight: 700; text-decoration: none; }
	.logo.big { min-height: 120px; font-size: 22px; }
</style>
