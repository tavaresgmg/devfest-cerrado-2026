<script lang="ts">
	import { TRACKS, type TrackId } from '#lib/content.ts';
	let { track, keynote = false, session = false }: { track: TrackId | 'mentorias'; keynote?: boolean; session?: boolean } = $props();
</script>

<span class="tchip" data-track={keynote ? 'keynote' : track}><i></i>{keynote ? 'Keynote' : track === 'mentorias' ? 'Mentoria' : track === 'workshops' ? 'Workshop' : (session && track !== 'geral' ? 'Palestra · ' : '') + TRACKS[track]}</span>

<style>
	.tchip {
		display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border-radius: 999px;
		font-size: 13px; font-weight: 500; color: var(--ink); border: 1.5px solid var(--line); min-height: 24px; height: auto; max-width: 100%; padding-block: 3px;
	}
	i { flex: none; width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid #1e1e1e; }
	.tchip { background: var(--track-bg); }
	i { background: var(--track-accent); }
</style>
