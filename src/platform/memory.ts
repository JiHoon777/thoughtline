// Browsers without folder access (Firefox, Safari): a stand-in folder kept in localStorage.
// Other tabs of the same browser see changes through the storage event.

import type { FolderFS } from '../core/folder';

export const STORAGE_KEY = 'thoughtline.memory';

export class MemoryFolder implements FolderFS {
  readonly kind = 'memory';
  readonly label = '';
  private files: Record<string, string> = {};
  private subs = new Set<(files: string[]) => void>();

  constructor() {
    this.load();
  }
  private load() {
    try {
      this.files = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
      this.files = {};
    }
  }
  private save(changed: string[]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.files));
    return changed;
  }
  async list() {
    return Object.keys(this.files);
  }
  async read(file: string) {
    return this.files[file] ?? null;
  }
  async write(file: string, text: string) {
    this.files[file] = text;
    this.save([file]);
  }
  async rename(from: string, to: string) {
    if (!(from in this.files)) throw new Error(`${from} is not in the folder`);
    const text = this.files[from];
    delete this.files[from];
    this.files[to] = text;
    this.save([from, to]);
  }
  async watch(onChange: (files: string[]) => void) {
    this.subs.add(onChange);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const old = this.files;
      this.load();
      const changed = [...new Set([...Object.keys(old), ...Object.keys(this.files)])].filter((f) => old[f] !== this.files[f]);
      if (changed.length) onChange(changed);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      this.subs.delete(onChange);
      window.removeEventListener('storage', onStorage);
    };
  }
  // Plays the part of an agent writing a file from outside; used by tests and from the console.
  external(file: string, text: string) {
    this.files[file] = text;
    this.save([file]);
    for (const cb of this.subs) cb([file]);
  }
}
