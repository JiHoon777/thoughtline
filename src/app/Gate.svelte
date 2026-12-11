<script lang="ts">
  import { t } from './i18n.svelte';
  import type { Shell } from './shell.svelte';

  let { shell, saved }: { shell: Shell; saved: string | null } = $props();
</script>

<div id="gate" class="float card-box">
  <h2>{t('gate.title')}</h2>
  <p>{t('gate.body')}</p>
  <div class="gbtns">
    {#if saved}<button class="btn pri" type="button" onclick={() => shell.reopenFolder()}>{t('gate.reopen', { name: saved })}</button>{/if}
    <button class={['btn', !saved && 'pri']} type="button" onclick={() => shell.pickFolder()}>{t(saved ? 'gate.pickOther' : 'gate.pick')}</button>
  </div>
  <button class="lnk" type="button" onclick={() => shell.useFolder(shell.platform.browserStorage())}>{t('gate.memory')}</button>
</div>
