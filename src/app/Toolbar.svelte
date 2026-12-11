<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Editor } from './editor.svelte';
  import { t } from './i18n.svelte';

  let { editor }: { editor: Editor } = $props();
</script>

<div id="tools" class="float" role="toolbar" aria-label={t('tools.aria')}>
  <button class="tb" type="button" title={t('tools.topicTip')} onclick={() => editor.newTopic()}><Icon name="topic" /><span>{t('tools.topic')}</span></button>
  <button class="tb" type="button" title={t('tools.thoughtTip')} onclick={() => editor.newThought()}><Icon name="thought" /><span>{t('tools.thought')}</span></button>
  <span class="dv"></span>
  <button class="tb ic" type="button" aria-label={t('undo')} title={t('undo.tip')} disabled={!editor.canUndo && !editor.editing?.docIfEmpty} onclick={() => editor.undo()}><Icon name="undo" /></button>
  <button class="tb ic" type="button" aria-label={t('redo')} title={t('redo.tip')} disabled={!editor.canRedo} onclick={() => editor.redo()}><Icon name="redo" /></button>
</div>
