<script lang="ts">
  import { untrack } from 'svelte';
  import { actionFor, type Action } from '../canvas/keymap';
  import Canvas from './Canvas.svelte';
  import ContextBar from './ContextBar.svelte';
  import DetailPanel from './DetailPanel.svelte';
  import Empty from './Empty.svelte';
  import Gate from './Gate.svelte';
  import Icon from './Icon.svelte';
  import KeysHelp from './KeysHelp.svelte';
  import MapMenu from './MapMenu.svelte';
  import Player from './Player.svelte';
  import Toolbar from './Toolbar.svelte';
  import ZoomBar from './ZoomBar.svelte';
  import { currentLang, t } from './i18n.svelte';
  import { Shell, type Platform } from './shell.svelte';

  let { platform }: { platform: Platform } = $props();

  const shell = untrack(() => new Shell(platform)), { editor } = shell;
  void shell.start();

  $effect(() => {
    document.documentElement.lang = currentLang();
  });
  $effect(() => {
    platform.setWindowTitle(shell.map ? t('window.title', { name: shell.map }) : t('app.name'));
  });

  function play() {
    if (editor.replay) return editor.endReplay();
    shell.popup = null;
    editor.startReplay();
  }

  const ACTIONS: Record<Action, (focused: Element | null) => void> = {
    closePopup: () => (shell.popup = null),
    leavePanel: (focused) => {
      (focused as HTMLElement).blur();
      editor.deselect();
    },
    finish: () => editor.finish(),
    finishThenNext: () => editor.finishThen('next'),
    finishThenBeside: () => editor.finishThen('beside'),
    replayNext: () => editor.replayBy(1),
    replayPrev: () => editor.replayBy(-1),
    replayPause: () => editor.toggleReplay(),
    replayStop: () => editor.endReplay(),
    fit: () => editor.showAll(),
    undo: () => editor.undo(),
    redo: () => editor.redo(),
    add: () => editor.addToSelected(),
    edit: () => editor.editSelected(),
    delete: () => editor.remove(),
    deselect: () => editor.deselect(),
  };

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing || e.keyCode === 229) return;
    const focused = e.target instanceof Element ? e.target : null;
    const action = actionFor(
      { key: e.key, code: e.code, shift: e.shiftKey, mod: e.ctrlKey || e.metaKey },
      {
        popup: !!shell.popup,
        inPanel: !!focused?.closest('#panel'),
        focus: focused?.closest('input,textarea,select') ? 'field' : focused?.closest('button') ? 'button' : 'other',
        editing: !!editor.editing,
        replay: !!editor.replay,
        locked: editor.locked,
        selected: editor.sel?.kind ?? null,
      },
    );
    if (!action) return;
    e.preventDefault();
    if (!editor.dragging) ACTIONS[action](focused);
  }

  function onpointerdown(e: PointerEvent) {
    if (!(e.target as Element).closest('#mMenu,#mBtn,#keys,#bKeys')) shell.popup = null;
  }
</script>

<svelte:window {onkeydown} {onpointerdown} />

<header id="top">
  <div class="brand">
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="1" y="1" width="24" height="24" rx="7" fill="var(--ink)" /><path d="M7 17C10 17 10 9 13 9s3 6 6 6" stroke="var(--bg)" stroke-width="1.8" fill="none" /><circle cx="7" cy="17" r="2.4" fill="var(--bg)" /><circle cx="13" cy="9" r="2.4" fill="var(--acc)" /><circle cx="19" cy="15" r="2.4" fill="var(--bg)" /></svg>
    <span>{t('app.name')}</span>
  </div>
  <MapMenu {shell} />
  <div class="acts">
    <button class="btn" id="bPlay" type="button" title={t('play.tip')} disabled={editor.locked} onclick={play}><Icon name="replay" /><span class="lb">{t('play')}</span></button>
  </div>
</header>
<main id="main" class={{ 'has-panel': editor.panelThought }}>
  <Canvas {editor} />
  <ContextBar {editor} />
  {#if editor.empty}<Empty {shell} />{/if}
  {#if shell.ask}<Gate {shell} saved={shell.ask.saved} />{/if}
  {#if shell.problem}<div id="err" class="float card-box" role="alert"><h2>{t('err.title')}</h2><p id="errMsg">{shell.problem}</p></div>{/if}
  {#if editor.panelThought}<DetailPanel {editor} thought={editor.panelThought} />{/if}
  {#if !editor.readOnly}<Toolbar {editor} />{/if}
  {#if !editor.replay}
    <KeysHelp {shell} />
    <ZoomBar {editor} />
  {:else}
    <Player {editor} replay={editor.replay} />
  {/if}
</main>
<div id="toast" role="status" aria-live="polite" class={{ on: shell.toast.on }}>{shell.toast.text}</div>
