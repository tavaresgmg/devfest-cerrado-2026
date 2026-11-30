<script lang="ts">
	let { color = 'var(--yellow)', flip = false, class: cls = '' }: { color?: string; flip?: boolean; class?: string } = $props();
	const d = 'M30 6 H25 C17 6 15 10 15 18 V46 C15 55 11 59 5 60 C11 61 15 65 15 74 V102 C15 110 17 114 25 114 H30';
</script>

<svg class="brace {cls}" class:flip viewBox="0 0 36 120" preserveAspectRatio="none" aria-hidden="true">
	<path {d} fill="none" stroke="#1e1e1e" stroke-width="13" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
	<path {d} fill="none" stroke={color} stroke-width="8" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
</svg>

<style>
	.brace { display: block; }
	.flip { transform: scaleX(-1); }
</style>
