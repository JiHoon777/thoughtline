<script lang="ts">
  import { anchors, cardRect, pathD } from '../core/geometry';
  import type { Editor } from './editor.svelte';

  let { editor }: { editor: Editor } = $props();

  const cards = $derived(new Map(editor.shown.thoughts.map((th) => [th.id, th])));

  function pathOf(from: string, to: string) {
    const a = cards.get(from), b = cards.get(to);
    return a && b && editor.isShown(from) && editor.isShown(to) ? pathD(...anchors(a, b, editor.heights)) : null;
  }

  const pulled = $derived.by(() => {
    const a = editor.pulledLink && cards.get(editor.pulledLink.from);
    if (!a) return null;
    const r = cardRect(a, editor.heights), { x, y } = editor.pulledLink!.to;
    return pathD(r.x + r.w, r.y + r.h / 2, x, y, 'h');
  });
</script>

{#snippet head(id: string, size: number, fill: string)}
  <marker {id} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth={size} markerHeight={size} orient="auto"><path d="M0 1 9 5 0 9z" {fill} /></marker>
{/snippet}

<svg id="edges" aria-hidden="true">
  <defs>
    {@render head('ar', 6, 'var(--edge)')}
    {@render head('ar2', 5, 'var(--acc)')}
  </defs>
  {#each editor.shown.links as { id, from, to } (id)}
    {@const d = pathOf(from, to)}
    {#if d}
      {@const sel = editor.sel?.id === id}
      {@const now = editor.nowId === to}
      <path class="hit" data-id={id} {d} />
      <path class={['e', { sel, now }]} {d} pathLength="1" marker-end="url(#{sel || now ? 'ar2' : 'ar'})" />
    {/if}
  {/each}
  {#if pulled}<path class="e tmp" d={pulled} marker-end="url(#ar2)" />{/if}
</svg>
