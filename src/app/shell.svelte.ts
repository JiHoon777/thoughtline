// The app around the canvas: the folder, which of its maps is open, and what lies over the screen.

import AGENTS_MD from '../core/agents-template.md?raw';
import type { FolderFS } from '../core/folder';
import { FormatError } from '../core/format';
import { sample } from '../core/sample';
import { DocStore } from '../core/store';
import { Session, type SessionEvent, type Starter } from '../session/session';
import { Editor } from './editor.svelte';
import { currentLang, t, type Say } from './i18n.svelte';

// What differs between the browser and the desktop app.
export interface Platform {
  // The folder to open at start, or what to ask the person when the browser needs a click first.
  restoreFolder(defaultName: string): Promise<{ fs: FolderFS } | { ask: Ask }>;
  canPickFolder(): boolean;
  pickFolder(title: string): Promise<FolderFS | null>;
  reopenFolder(): Promise<FolderFS | null>;
  browserStorage(): FolderFS;
  setWindowTitle(title: string): void;
  onAppClose(fn: () => Promise<void>): void;
}

interface Ask {
  saved: string | null; // the folder used last time
}

const LAST_KEY = 'thoughtline.last';
const DEFAULT_FOLDER = 'Thoughtline';
const TOAST = 3200; // ms

const STARTER: Starter = {
  files: { 'AGENTS.md': AGENTS_MD, 'CLAUDE.md': '@AGENTS.md\n' },
  map: () => sample(currentLang()),
  untitled: () => t('map.untitled'),
};

const textOf = (e: unknown) =>
  e instanceof FormatError ? t(`format.${e.code}`, { detail: e.detail }) : e instanceof Error ? e.message : String(e);

export class Shell {
  folder = $state.raw<FolderFS | null>(null);
  names = $state.raw<string[]>([]);
  map = $state(''); // the open one
  ask = $state.raw<Ask | null>(null);
  popup = $state.raw<'menu' | 'keys' | null>(null);
  toast = $state.raw({ text: '', on: false });

  private broken = $state.raw<{ error: unknown } | null>(null); // the open map's file could not be read
  private noFolder = $state.raw<{ error: unknown } | null>(null);
  readonly problem = $derived(
    this.broken ? t('lock.read', { name: this.map, error: textOf(this.broken.error) })
    : this.noFolder && !this.map ? t('lock.folder', { error: textOf(this.noFolder.error) })
    : '',
  );

  private store = new DocStore();
  readonly editor: Editor;
  readonly session: Session;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(readonly platform: Platform) {
    this.editor = new Editor(this.store, this.say, () => this.session.idle());
    this.session = new Session(this.store, { isBusy: () => this.editor.busy, heights: () => this.editor.heights }, (e) => this.hear(e));
  }

  async start() {
    this.platform.onAppClose(this.session.flush);
    try {
      const r = await this.platform.restoreFolder(DEFAULT_FOLDER);
      if ('fs' in r) await this.useFolder(r.fs);
      else this.ask = r.ask;
    } catch (error) {
      this.noFolder = { error };
    }
  }

  readonly say: Say = (key, slots) => {
    this.toast = { text: t(key, slots), on: true };
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (this.toast = { ...this.toast, on: false }), TOAST);
  };

  // ---- the folder

  async useFolder(fs: FolderFS) {
    this.ask = null;
    await this.session.useFolder(fs, STARTER, localStorage.getItem(LAST_KEY));
  }

  async pickFolder() {
    await this.tryFolder(() => this.platform.pickFolder(t('menu.pickTitle')));
  }

  async reopenFolder() {
    if (!(await this.tryFolder(() => this.platform.reopenFolder()))) this.say('gate.denied');
  }

  private async tryFolder(get: () => Promise<FolderFS | null>) {
    try {
      const fs = await get();
      if (fs) await this.useFolder(fs);
      return !!fs;
    } catch (e) {
      this.say('toast.pickFailed', { error: textOf(e) });
      return false;
    }
  }

  async revealFolder() {
    try {
      await this.folder?.reveal?.();
    } catch (e) {
      this.say('toast.revealFailed', { error: textOf(e) });
    }
  }

  // ---- what the session tells

  private hear(e: SessionEvent) {
    switch (e.k) {
      case 'state':
        return this.copyState();
      case 'opened':
        this.editor.opened();
        if (e.created) document.getElementById('eIn')?.focus();
        return;
      case 'outside':
        if (e.added.length) this.editor.flash(e.added);
        return e.added.length ? this.say('toast.added', { n: e.added.length }) : this.say('toast.redrawn');
      case 'gone':
        return this.say('toast.gone', { name: e.name });
      case 'missing':
        return this.say('toast.notFound', { name: e.name });
      case 'taken':
        return this.say('toast.exists', { name: e.name });
      case 'failed':
        return this.say(({ save: 'toast.saveFailed', rename: 'toast.renameFailed', files: 'toast.agentsFailed' } as const)[e.what], { error: textOf(e.error) });
    }
  }

  private copyState() {
    const { folder, names, map, broken } = this.session;
    Object.assign(this, { folder, names, map, broken });
    if (map) localStorage.setItem(LAST_KEY, map);
    const locked = !map || !!broken;
    if (!locked) this.editor.locked = false;
    else if (!this.editor.locked) this.editor.lock();
  }
}
