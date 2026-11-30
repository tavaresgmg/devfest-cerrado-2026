<script lang="ts">
	let { size = 34 }: { size?: number } = $props();
	const caps = [
		{ x: 28, y: 19, a: -34.5, c: '#ea4335' },
		{ x: 28, y: 41, a: 34.5, c: '#4285f4' },
		{ x: 82, y: 19, a: 34.5, c: '#34a853' },
		{ x: 82, y: 41, a: -34.5, c: '#f9ab00' }
	];
</script>

<svg viewBox="-3 -7 116 74" width={size} height={size * 0.638} aria-hidden="true">
	{#each caps as k}
		<rect x="-28.4" y="-9" width="56.8" height="18" rx="9" transform="translate({k.x} {k.y}) rotate({k.a})" fill={k.c} stroke="#1e1e1e" stroke-width="2.6" />
	{/each}
</svg>
