<script lang="ts">
  import { sectionOf, thoughtOf } from '../core/model';
  import Icon from './Icon.svelte';
  import type { Editor } from './editor.svelte';
  import { t } from './i18n.svelte';

  let { editor, replay }: { editor: Editor; replay: NonNullable<Editor['replay']> } = $props();

  const total = $derived(replay.order.length);
  const last = $derived(replay.i >= total - 1);
  const thought = $derived(thoughtOf(editor.shown, replay.order[replay.i]));
  const topic = $derived(thought && sectionOf(editor.shown, thought.sid));
  const mode = $derived(replay.playing ? 'pause' : last ? 'again' : 'play');
</script>

<div id="player" class="float">
  <span class="pg"><i style:width="{((replay.i + 1) / total) * 100}%"></i></span>
  <button class="ib sm" type="button" aria-label={t('player.prev')} title={t('player.prevTip')} disabled={replay.i <= 0} onclick={() => editor.replayBy(-1)}><Icon name="left" /></button>
  <button class="ib" id="rPlay" type="button" aria-label={t(`player.${mode}`)} onclick={() => editor.toggleReplay()}><Icon name={mode} /></button>
  <button class="ib sm" type="button" aria-label={t('player.next')} title={t('player.nextTip')} disabled={last} onclick={() => editor.replayBy(1)}><Icon name="right" /></button>
  <div class="rt">
    <div class="rm">
      <b>{replay.i + 1} / {total}</b>
      {#if topic}<span class="psec s{topic.c}"><i></i><span>{topic.title}</span></span>{/if}
    </div>
    <div id="rT">{thought?.text}</div>
  </div>
  <button class="ib sm" type="button" aria-label={t('player.stop')} title={t('player.stopTip')} onclick={() => editor.endReplay()}><Icon name="close" /></button>
</div>
