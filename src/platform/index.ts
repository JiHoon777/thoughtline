// Picks the folder implementation for where the app runs, and the few window hooks that differ.

import type { FolderFS } from '../core/folder';
import * as browser from './browser';
import { MemoryFolder } from './memory';

export const isDesktop = () => '__TAURI_INTERNALS__' in window;
const desktop = () => import('./desktop');
const MODE_KEY = 'thoughtline.mode'; // browser only: 'folder' or 'memory'

export type Restored = { fs: FolderFS } | { ask: { saved: string | null } };

// The folder to open at start. In a browser that has folder access but no permission yet,
// returns `ask` so the app can show a button: the permission prompt needs a click.
export async function restoreFolder(defaultName: string): Promise<Restored> {
  if (isDesktop()) return { fs: await (await desktop()).restore(defaultName) };
  if (!browser.supported()) return { fs: new MemoryFolder() };
  if (localStorage.getItem(MODE_KEY) === 'memory') return { fs: new MemoryFolder() };
  const r = await browser.restore();
  if (r && 'fs' in r) return r;
  return { ask: { saved: r ? r.ask : null } };
}

export const canPickFolder = () => isDesktop() || browser.supported();

export async function pickFolder(title: string): Promise<FolderFS | null> {
  if (isDesktop()) return (await desktop()).pick(title);
  const fs = await browser.pick();
  if (fs) localStorage.setItem(MODE_KEY, 'folder');
  return fs;
}

export async function reopenFolder(): Promise<FolderFS | null> {
  const fs = await browser.reopen();
  if (fs) localStorage.setItem(MODE_KEY, 'folder');
  return fs;
}

export function browserStorage(): FolderFS {
  localStorage.setItem(MODE_KEY, 'memory');
  return new MemoryFolder();
}

export function setWindowTitle(title: string) {
  document.title = title;
  if (isDesktop()) void desktop().then((d) => d.setTitle(title));
}

export function onAppClose(fn: () => Promise<void>) {
  window.addEventListener('beforeunload', () => void fn());
  if (isDesktop()) void desktop().then((d) => d.onClose(fn));
}
