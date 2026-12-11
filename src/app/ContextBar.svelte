<script lang="ts">
  import { toScreen } from '../canvas/camera';
  import { anchors, clamp } from '../core/geometry';
  import { sectionOf, thoughtOf } from '../core/model';
  import type { Key } from '../i18n';
  import Icon from './Icon.svelte';
  import type { Editor } from './editor.svelte';
  import { t } from './i18n.svelte';

  let { editor }: { editor: Editor } = $props();

  const EDGE = 8; // px
  let w = $state(0), h = $state(0);

  const sel = $derived(editor.readOnly || editor.editing || editor.dragging === 'thing' ? null : editor.sel);
  const topic = $derived(sel?.kind === 'topic' ? sectionOf(editor.shown, sel.id) : undefined);
  const link = $derived(sel?.kind === 'link' ? editor.shown.links.find((l) => l.id === sel.id) : undefined);

  // Over the corner of the topic, or the middle of the link.
  const spot = $derived.by(() => {
    if (topic) {
      const p = toScreen(editor.cam, editor.boxes.get(topic.id)!);
      return { x: p.x, y: p.y - h - 10 };
    }
    const a = link && thoughtOf(editor.shown, link.from), b = link && thoughtOf(editor.shown, link.to);
    if (!a || !b) return null;
    const [x1, y1, x2, y2] = anchors(a, b, editor.heights);
    const p = toScreen(editor.cam, { x: (x1 + x2) / 2, y: (y1 + y2) / 2 });
    return { x: p.x - w / 2, y: p.y - h - 14 };
  });
</script>

{#if spot}
  <div
    id="ctx"
    class="float"
    style:left="{clamp(spot.x, EDGE, editor.width - w - EDGE)}px"
    style:top="{clamp(spot.y, EDGE, editor.height - h - EDGE)}px"
    bind:offsetWidth={w}
    bind:offsetHeight={h}
  >
    {#if topic}
      {#each [0, 1, 2, 3, 4, 5] as c (c)}
        {@const name = t(`color.${c}` as Key)}
        <button class={['sw', `s${c}`, topic.c === c && 'on']} type="button" aria-label={name} title={name} onclick={() => editor.color(c)}></button>
      {/each}
      <span class="dv"></span>
      <button class="tb" type="button" onclick={() => editor.addToSelected()}><Icon name="plus" /><span>{t('ctx.thought')}</span></button>
      <button class="tb ic" type="button" aria-label={t('ctx.deleteTopic')} title={t('ctx.deleteTopic')} onclick={() => editor.remove()}><Icon name="trash" /></button>
    {:else}
      <button class="tb" type="button" onclick={() => editor.remove()}><Icon name="cut" /><span>{t('ctx.cut')}</span></button>
    {/if}
  </div>
{/if}
