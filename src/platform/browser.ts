// Browser: a real folder on the person's computer through the File System Access API
// (Chrome, Edge and other Chromium browsers). The folder handle is kept in IndexedDB so
// the same folder opens next time; the browser asks the person once per visit to allow it.

import type { FolderFS } from '../core/folder';

const DB = 'thoughtline', STORE = 'handles', KEY = 'folder';
export const POLL_MS = 1500;

function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const r = run(req.result.transaction(STORE, mode).objectStore(STORE));
      r.onsuccess = () => resolve(r.result as T);
      r.onerror = () => reject(r.error);
    };
  });
}

const notFound = (e: unknown) => e instanceof DOMException && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError');

export class BrowserFolder implements FolderFS {
  readonly kind = 'browser';
  constructor(private dir: FileSystemDirectoryHandle) {}
  get label() {
    return this.dir.name;
  }
  async list() {
    const out: string[] = [];
    for await (const h of this.dir.values()) if (h.kind === 'file') out.push(h.name);
    return out;
  }
  private async file(name: string, create = false) {
    try {
      return await this.dir.getFileHandle(name, { create });
    } catch (e) {
      if (notFound(e)) return null;
      throw e;
    }
  }
  async read(name: string) {
    const h = await this.file(name);
    return h ? (await h.getFile()).text() : null;
  }
  async write(name: string, text: string) {
    const h = (await this.file(name, true))!;
    const w = await h.createWritable(); // written to a side file and swapped in on close
    await w.write(text);
    await w.close();
  }
  private async move(from: string, to: string) {
    const text = await this.read(from);
    if (text === null) throw new Error(`${from} is not in the folder`);
    await this.write(to, text);
    await this.dir.removeEntry(from);
  }
  async rename(from: string, to: string) {
    // A change of case only is the same file on Windows and macOS: go through a temporary name.
    if (from.toLowerCase() === to.toLowerCase()) {
      const tmp = `.${to}.${Date.now().toString(36)}`;
      await this.move(from, tmp);
      try {
        await this.move(tmp, to);
      } catch (e) {
        // Put it back: the app does not list the temporary name, so the map would look lost.
        await this.dir.removeEntry(to).catch(() => {});
        await this.move(tmp, from);
        throw e;
      }
    } else await this.move(from, to);
  }
  // Browsers cannot watch a folder everywhere yet, so compare modification stamps every 1.5 s.
  async watch(onChange: (files: string[]) => void) {
    let prev = await this.stamps(), busy = false, stopped = false;
    const iv = window.setInterval(async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const now = await this.stamps();
        const changed = [...new Set([...now.keys(), ...prev.keys()])].filter((n) => now.get(n) !== prev.get(n));
        prev = now;
        if (changed.length && !stopped) onChange(changed);
      } catch {}
      busy = false;
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(iv);
    };
  }
  private async stamps() {
    const m = new Map<string, string>();
    for await (const h of this.dir.values())
      if (h.kind === 'file') {
        const f = await (h as FileSystemFileHandle).getFile();
        m.set(h.name, `${f.lastModified}:${f.size}`);
      }
    return m;
  }
}

export const supported = () => typeof window.showDirectoryPicker === 'function' && 'indexedDB' in window;

async function saved() {
  try {
    return (await idb<FileSystemDirectoryHandle | undefined>('readonly', (s) => s.get(KEY))) ?? null;
  } catch {
    return null;
  }
}

// The folder used last time, when the browser still allows it; otherwise its name, to ask again.
export async function restore(): Promise<{ fs: FolderFS } | { ask: string } | null> {
  const h = await saved();
  if (!h) return null;
  try {
    if ((await h.queryPermission({ mode: 'readwrite' })) === 'granted') return { fs: new BrowserFolder(h) };
  } catch {}
  return { ask: h.name };
}

// Needs a click: browsers only show the permission prompt in response to one.
export async function reopen(): Promise<FolderFS | null> {
  const h = await saved();
  if (!h || (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') return null;
  return new BrowserFolder(h);
}

export async function pick(): Promise<FolderFS | null> {
  let h: FileSystemDirectoryHandle;
  try {
    h = await window.showDirectoryPicker!({ id: 'thoughtline', mode: 'readwrite' });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return null;
    throw e;
  }
  await idb('readwrite', (s) => s.put(h, KEY));
  return new BrowserFolder(h);
}
