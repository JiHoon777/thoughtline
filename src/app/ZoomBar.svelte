<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Editor } from './editor.svelte';
  import { t } from './i18n.svelte';

  let { editor }: { editor: Editor } = $props();

  const STEP = 1.25;
</script>

<div id="zoom" class="float">
  <button class="ib" type="button" aria-label={t('zoom.out')} title={t('zoom.out')} onclick={() => editor.zoomBy(1 / STEP)}><Icon name="minus" /></button>
  <span id="zl">{Math.round(editor.cam.z * 100)}%</span>
  <button class="ib" type="button" aria-label={t('zoom.in')} title={t('zoom.in')} onclick={() => editor.zoomBy(STEP)}><Icon name="plus" /></button>
  <button class="ib" type="button" aria-label={t('zoom.fit')} title={t('zoom.fitTip')} onclick={() => editor.showAll()}><Icon name="fit" /></button>
</div>
