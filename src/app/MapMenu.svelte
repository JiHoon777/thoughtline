<script lang="ts">
  import { LANGS, setLang } from '../i18n';
  import Icon from './Icon.svelte';
  import { currentLang, t } from './i18n.svelte';
  import type { Shell } from './shell.svelte';

  let { shell }: { shell: Shell } = $props();

  let newName = $state<string | null>(null);
  const open = $derived(shell.popup === 'menu');
  const path = $derived(shell.folder ? shell.folder.label || t('menu.browserStorage') : '');

  function onkeydown(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    if (e.key === 'Escape') newName = null;
    if (e.key === 'Escape' || (e.key === 'Enter' && !e.isComposing)) e.currentTarget.blur();
  }

  async function rename() {
    const name = newName;
    if (name === null) return;
    await shell.session.rename(name);
    if (newName === name) newName = null;
  }

  function toggle() {
    shell.popup = open ? null : 'menu';
    if (shell.popup) void shell.session.listMaps();
  }

  const choose = (action: () => unknown) => () => {
    shell.popup = null;
    action();
  };
</script>

{#snippet item(label: string, icon: 'plus' | 'folder' | 'arrow', action: () => unknown, kind = '')}
  <button class={['mi', kind]} type="button" onclick={choose(action)}><span class="ck"><Icon name={icon} /></span><span>{label}</span></button>
{/snippet}

<div class="mt">
  <input id="mTitle" aria-label={t('title.aria')} title={t('title.tip')} autocomplete="off" spellcheck="false" value={newName ?? shell.map} oninput={(e) => (newName = e.currentTarget.value)} onblur={rename} {onkeydown} />
  <button class="ib sm" id="mBtn" type="button" aria-label={t('menu.open')} title={t('menu.open')} aria-expanded={open} onclick={toggle}><Icon name="down" /></button>
  {#if open}
    <div id="mMenu" class="float pop">
      <div class="pt">{t('menu.maps')}</div>
      <div id="mList">
        {#each shell.names as name (name)}
          <button class="mi" type="button" onclick={choose(() => name !== shell.map && shell.session.openMap(name))}>
            <span class="ck">{#if name === shell.map}<Icon name="check" />{/if}</span><span class="mn">{name}</span>
          </button>
        {/each}
      </div>
      {@render item(t('menu.new'), 'plus', () => shell.session.newMap(), 'acc')}
      <div class="msep"></div>
      <div class="mfold"><span>{t('menu.folder')}</span><span id="mPath" title={path}>{path}</span></div>
      {#if shell.folder?.reveal}{@render item(t('menu.reveal'), 'folder', () => shell.revealFolder())}{/if}
      {#if shell.platform.canPickFolder()}{@render item(t(shell.folder?.kind === 'memory' ? 'menu.pickFirst' : 'menu.pick'), 'arrow', () => shell.pickFolder())}{/if}
      <div class="msep"></div>
      <div class="mlang">
        <span>{t('menu.lang')}</span>
        <div class="seg" role="group">
          {#each LANGS as { id, name } (id)}
            <button type="button" aria-pressed={id === currentLang()} class={{ on: id === currentLang() }} onclick={() => setLang(id)}>{name}</button>
          {/each}
        </div>
      </div>
    </div>
  {/if}
</div>
