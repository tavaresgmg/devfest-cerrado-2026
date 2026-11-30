<script lang="ts">
 import type { Speaker } from '#lib/content.ts';
 let { speaker, large = false }: { speaker: Pick<Speaker, 'name' | 'color' | 'photo' | 'photoPosition'>; large?: boolean } = $props();
 let failed = $state(false);
 const initials = $derived(speaker.name.split(' ').filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join(''));
 $effect(() => { void speaker.photo; failed = false; });
</script>

<span class="avatar" class:large style:--avatar-color={speaker.color} aria-hidden="true">
 {#if speaker.photo && !failed}
  <img src={speaker.photo} alt="" width={large ? 96 : 56} height={large ? 96 : 56} style:object-position={speaker.photoPosition} loading="lazy" decoding="async" onerror={() => failed = true} />
 {:else}{initials}{/if}
</span>

<style>
 .avatar { --size: 56px; position: relative; width: var(--size); height: var(--size); flex: none; border-radius: 18px; border: var(--stroke) solid var(--line); display: grid; place-items: center; overflow: hidden; background: var(--avatar-color); font-weight: 700; font-size: 20px; color: var(--ink); }
 .large { --size: 96px; border-radius: 28px; font-size: 34px; }
 img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 30%; }
</style>
