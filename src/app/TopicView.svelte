<script lang="ts">
  import type { Section } from '../core/model';
  import TextField from './TextField.svelte';
  import type { Editor } from './editor.svelte';
  import { t } from './i18n.svelte';

  let { editor, section }: { editor: Editor; section: Section } = $props();

  const id = $derived(section.id);
  const box = $derived(editor.boxes.get(id)!);
</script>

<div
  class={['sec', `s${section.c}`, { sel: editor.sel?.id === id, gone: !editor.isReached(id) }]}
  role="group"
  aria-label={section.title || t('topic.default')}
  data-id={id}
  style:transform="translate({box.x}px,{box.y}px)"
  style:width="{box.w}px"
  style:height="{box.h}px"
>
  {#if editor.editing?.id === id}
    <TextField {editor} class="st" text={section.title} placeholder={t('topic.ph')} />
  {:else}
    <div class="st" data-ph={t('topic.ph')}>{section.title}</div>
  {/if}
</div>
