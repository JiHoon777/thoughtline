<script lang="ts">
  import type { Thought } from '../core/model';
  import Icon from './Icon.svelte';
  import TextField from './TextField.svelte';
  import type { Editor } from './editor.svelte';
  import { t } from './i18n.svelte';

  let { editor, thought }: { editor: Editor; thought: Thought } = $props();

  const id = $derived(thought.id);
</script>

<div
  class={[
    'card',
    `s${editor.colorOf(thought.sid)}`,
    {
      sel: editor.sel?.id === id,
      by: thought.by,
      gone: !editor.isShown(id),
      now: editor.nowId === id,
      ed: editor.editing?.id === id,
      fresh: editor.justArrived.has(id),
    },
  ]}
  role="article"
  aria-label={thought.text || t('thought.empty')}
  data-id={id}
  style:transform="translate({thought.x}px,{thought.y}px)"
  {@attach editor.sizes.track(id)}
>
  {#if editor.editing?.id === id}
    <TextField {editor} class="tx" text={thought.text} placeholder={t('card.ph')} />
  {:else}
    <div class="tx" data-ph={t('card.ph')}>{thought.text}</div>
  {/if}
  {#if thought.by || thought.note}
    <div class="meta">
      {#if thought.by}<span class="who">{t('card.by', { name: thought.by })}</span>{/if}
      {#if thought.note}<span class="nt"><Icon name="note" />{t('card.memo')}</span>{/if}
    </div>
  {/if}
  {#if editor.replay}<span class="no">{editor.replay.rank.get(id)! + 1}</span>{/if}
  <button class="qa r" type="button" tabindex="-1" data-mode="next" title={t('card.nextTip')} aria-label={t('card.next')}><Icon name="plus" /></button>
  <button class="qa b" type="button" tabindex="-1" data-mode="beside" title={t('card.sideTip')} aria-label={t('card.side')}><Icon name="plus" /></button>
</div>
