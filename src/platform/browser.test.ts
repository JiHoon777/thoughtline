// @vitest-environment happy-dom

import { afterEach, vi } from 'vitest';
import { folderContract } from '../core/folder.contract';
import { BrowserFolder } from './browser';

type Entry = { name: string; text: string; stamp: number };

// A folder handle in memory. Like the file systems of Windows and macOS it ignores case:
// a.canvas and A.canvas are the same file, which keeps the name it was made with.
class FakeDir {
  readonly name = '지도';
  private entries = new Map<string, Entry>();
  private clock = 0;

  async *values() {
    for (const e of [...this.entries.values()]) yield this.handle(e);
  }
  async getFileHandle(name: string, o: { create?: boolean } = {}) {
    let e = this.entries.get(name.toLowerCase());
    if (!e) {
      if (!o.create) throw new DOMException(`${name} not found`, 'NotFoundError');
      e = { name, text: '', stamp: ++this.clock };
      this.entries.set(name.toLowerCase(), e);
    }
    return this.handle(e);
  }
  async removeEntry(name: string) {
    if (!this.entries.delete(name.toLowerCase())) throw new DOMException(`${name} not found`, 'NotFoundError');
  }
  // Another program saving a file into the folder.
  put(name: string, text: string) {
    const e = this.entries.get(name.toLowerCase());
    if (e) Object.assign(e, { text, stamp: ++this.clock });
    else this.entries.set(name.toLowerCase(), { name, text, stamp: ++this.clock });
  }
  private handle(e: Entry) {
    return {
      kind: 'file' as const,
      name: e.name,
      getFile: async () => new File([e.text], e.name, { lastModified: e.stamp }),
      createWritable: async () => {
        let next = '';
        return {
          write: async (text: string) => void (next = text),
          close: async () => void Object.assign(e, { text: next, stamp: ++this.clock }),
        };
      },
    };
  }
}

afterEach(() => vi.useRealTimers());

folderContract('BrowserFolder', async () => {
  vi.useFakeTimers();
  const dir = new FakeDir();
  return {
    fs: new BrowserFolder(dir as unknown as FileSystemDirectoryHandle),
    // The folder is polled every 1.5 s.
    async outside(file, text) {
      dir.put(file, text);
      await vi.advanceTimersByTimeAsync(1500);
    },
  };
});
