<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Editor } from './editor.svelte';
  import { t } from './i18n.svelte';

  let { editor }: { editor: Editor } = $props();

  // A press takes the focus off the text being written, which would end the writing before the click comes.
  const keepWriting = (e: MouseEvent) => editor.editing && e.preventDefault();
</script>

<div id="tools" class="float" role="toolbar" aria-label={t('tools.aria')}>
  <button class="tb" type="button" title={t('tools.topicTip')} onmousedown={keepWriting} onclick={() => editor.newTopic()}><Icon name="topic" /><span>{t('tools.topic')}</span></button>
  <button class="tb" type="button" title={t('tools.thoughtTip')} onmousedown={keepWriting} onclick={() => editor.newThought()}><Icon name="thought" /><span>{t('tools.thought')}</span></button>
  <span class="dv"></span>
  <button class="tb ic" type="button" aria-label={t('undo')} title={t('undo.tip')} disabled={!editor.canUndo && !editor.editing?.docIfEmpty} onmousedown={keepWriting} onclick={() => editor.undo()}><Icon name="undo" /></button>
  <button class="tb ic" type="button" aria-label={t('redo')} title={t('redo.tip')} disabled={!editor.canRedo} onmousedown={keepWriting} onclick={() => editor.redo()}><Icon name="redo" /></button>
</div>
