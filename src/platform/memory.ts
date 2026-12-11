// Browsers without folder access (Firefox, Safari): a stand-in folder kept in localStorage.
// Other tabs of the same browser see changes through the storage event.

import type { FolderFS } from '../core/folder';

export const STORAGE_KEY = 'thoughtline.memory';

function parse(stored: string | null): Record<string, string> {
  try {
    return JSON.parse(stored || '{}');
  } catch {
    return {};
  }
}

export class MemoryFolder implements FolderFS {
  readonly kind = 'memory';
  readonly label = '';
  private subs = new Set<(files: string[]) => void>();

  // Read afresh every time: a copy kept here would miss what another tab just wrote, and saving it would wipe that out.
  private load() {
    return parse(localStorage.getItem(STORAGE_KEY));
  }
  private save(files: Record<string, string>) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
  }
  async list() {
    return Object.keys(this.load());
  }
  async read(file: string) {
    return this.load()[file] ?? null;
  }
  async write(file: string, text: string) {
    this.save({ ...this.load(), [file]: text });
  }
  async rename(from: string, to: string) {
    const { [from]: text, ...rest } = this.load();
    if (text === undefined) throw new Error(`${from} is not in the folder`);
    this.save({ ...rest, [to]: text });
  }
  async watch(onChange: (files: string[]) => void) {
    this.subs.add(onChange);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const old = parse(e.oldValue), now = parse(e.newValue);
      const changed = [...new Set([...Object.keys(old), ...Object.keys(now)])].filter((f) => old[f] !== now[f]);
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
    this.save({ ...this.load(), [file]: text });
    for (const cb of this.subs) cb([file]);
  }
}
