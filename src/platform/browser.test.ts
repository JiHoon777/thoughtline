// @vitest-environment happy-dom

import { afterEach, expect, it, vi } from 'vitest';
import { folderContract } from '../core/folder.contract';
import { BrowserFolder, POLL_MS } from './browser';

type Entry = { name: string; text: string; stamp: number };

// A folder handle in memory. Like the file systems of Windows and macOS it ignores case:
// a.canvas and A.canvas are the same file, which keeps the name it was made with.
class FakeDir {
  readonly name = '지도';
  lockedFile = '';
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
        if (e.name === this.lockedFile) throw new DOMException(`${e.name} is locked`, 'NoModificationAllowedError');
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
    async writeOutside(file, text) {
      dir.put(file, text);
      await vi.advanceTimersByTimeAsync(POLL_MS);
    },
  };
});

it('폴더를 살피는 중에 그만 보면 부르지 않는다', async () => {
  vi.useFakeTimers();
  const dir = new FakeDir(), fs = new BrowserFolder(dir as unknown as FileSystemDirectoryHandle), onChange = vi.fn();
  const stop = await fs.watch(onChange);
  dir.put('가.canvas', '바깥');
  vi.advanceTimersByTime(POLL_MS);
  stop();
  await vi.advanceTimersByTimeAsync(0);
  expect(onChange).not.toHaveBeenCalled();
});

it('대소문자만 바꾸다 실패하면 옛 이름으로 되돌린다', async () => {
  const dir = new FakeDir(), fs = new BrowserFolder(dir as unknown as FileSystemDirectoryHandle);
  await fs.write('map.canvas', '하나');
  dir.lockedFile = 'Map.canvas';
  await expect(fs.rename('map.canvas', 'Map.canvas')).rejects.toThrow('locked');
  expect(await fs.list()).toEqual(['map.canvas']);
  expect(await fs.read('map.canvas')).toBe('하나');
});
