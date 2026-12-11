<script lang="ts">
  import { t } from './i18n.svelte';
  import type { Shell } from './shell.svelte';

  let { shell }: { shell: Shell } = $props();

  const open = $derived(shell.popup === 'keys');
</script>

<div id="kbw">
  <button class="float" id="bKeys" type="button" aria-label={t('keys.open')} title={t('keys.open')} aria-expanded={open} onclick={() => (shell.popup = open ? null : 'keys')}>?</button>
  {#if open}
    <div id="keys" class="float pop">
      <div class="pt">{t('keys.title')}</div>
      <dl class="kl">
        <div><dt><kbd>Tab</kbd></dt><dd>{t('keys.tab')}</dd></div>
        <div><dt><kbd>Enter</kbd></dt><dd>{t('keys.enter')}</dd></div>
        <div><dt><kbd>Esc</kbd></dt><dd>{t('keys.esc')}</dd></div>
        <div><dt>{t('keys.dbl')}</dt><dd>{t('keys.dblDo')}</dd></div>
        <div><dt>{t('keys.drag')}</dt><dd>{t('keys.dragDo')}</dd></div>
        <div><dt><kbd>Delete</kbd></dt><dd>{t('keys.del')}</dd></div>
        <div><dt><kbd>Ctrl+Z</kbd></dt><dd>{t('keys.undo')}</dd></div>
        <div><dt><kbd>Shift+1</kbd></dt><dd>{t('keys.fit')}</dd></div>
        <div><dt>{t('keys.wheel')}</dt><dd>{t('keys.wheelDo')}</dd></div>
      </dl>
      <p class="kai"><b>{t('keys.aiTitle')}</b><br /><span>{t('keys.ai')}</span></p>
    </div>
  {/if}
</div>
