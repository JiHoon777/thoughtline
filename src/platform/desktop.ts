// Desktop app: a real folder on disk through Tauri's fs plugin.
// Loaded only inside the desktop app, so browser builds never pull in Tauri.

import { documentDir, join } from '@tauri-apps/api/path';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { open } from '@tauri-apps/plugin-dialog';
import { exists, mkdir, readDir, readTextFile, rename, watch, writeTextFile } from '@tauri-apps/plugin-fs';
import { openPath } from '@tauri-apps/plugin-opener';
import type { FolderFS } from '../core/folder';

const PATH_KEY = 'thoughtline.folder';

class DesktopFolder implements FolderFS {
  readonly kind = 'desktop';
  constructor(readonly label: string) {}
  private path(file: string) {
    return join(this.label, file);
  }
  async list() {
    return (await readDir(this.label)).filter((e) => e.isFile).map((e) => e.name);
  }
  async read(file: string) {
    const p = await this.path(file);
    return (await exists(p)) ? readTextFile(p) : null;
  }
  async write(file: string, text: string) {
    await writeTextFile(await this.path(file), text);
  }
  async rename(from: string, to: string) {
    await rename(await this.path(from), await this.path(to));
  }
  watch(onChange: (files: string[]) => void) {
    return watch(this.label, (ev) => onChange(ev.paths.map((p) => p.split(/[\\/]/).pop() ?? '')), { delayMs: 250 });
  }
  async reveal() {
    await openPath(this.label);
  }
}

// The folder used last time, or Documents/<defaultName>, created when missing.
export async function restore(defaultName: string): Promise<FolderFS> {
  const saved = localStorage.getItem(PATH_KEY);
  if (saved) {
    try {
      if (await exists(saved)) return new DesktopFolder(saved);
    } catch {}
  }
  const path = await join(await documentDir(), defaultName);
  await mkdir(path, { recursive: true });
  localStorage.setItem(PATH_KEY, path);
  return new DesktopFolder(path);
}

export async function pick(title: string): Promise<FolderFS | null> {
  const path = await open({ directory: true, multiple: false, title });
  if (typeof path !== 'string') return null;
  localStorage.setItem(PATH_KEY, path);
  return new DesktopFolder(path);
}

export function setTitle(title: string) {
  getCurrentWindow().setTitle(title).catch(() => {});
}

export function onClose(fn: () => Promise<void>) {
  getCurrentWindow()
    .onCloseRequested(async () => {
      await fn();
    })
    .catch(() => {});
}
