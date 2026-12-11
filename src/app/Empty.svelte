<script lang="ts">
  import { t } from './i18n.svelte';
  import type { Shell } from './shell.svelte';

  let { shell }: { shell: Shell } = $props();

  let title = $state('');
  let input: HTMLInputElement;

  function onsubmit(e: SubmitEvent) {
    e.preventDefault();
    if (title.trim()) shell.editor.start(title.trim());
    else input.focus();
  }
</script>

<div id="empty" class="float card-box">
  <h2>{t('empty.title')}</h2>
  <p>{t('empty.body')}</p>
  <form class="ef" {onsubmit}>
    <input id="eIn" placeholder={t('empty.ph')} aria-label={t('empty.aria')} autocomplete="off" bind:value={title} bind:this={input} />
    <button class="btn pri" type="submit">{t('empty.go')}</button>
  </form>
  <p>{t(shell.folder?.kind !== 'memory' ? 'empty.aiFolder' : shell.platform.canPickFolder() ? 'empty.aiPick' : 'empty.aiNone')}</p>
</div>
