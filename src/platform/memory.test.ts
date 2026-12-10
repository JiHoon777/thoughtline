// @vitest-environment happy-dom

import { folderContract } from '../core/folder.contract';
import { MemoryFolder } from './memory';

const KEY = 'thoughtline.memory';

folderContract('MemoryFolder', async () => {
  localStorage.clear();
  return {
    fs: new MemoryFolder(),
    // Another tab of the same browser: it changes storage, and this tab hears a storage event.
    async outside(file, text) {
      const files = JSON.parse(localStorage.getItem(KEY) || '{}');
      files[file] = text;
      localStorage.setItem(KEY, JSON.stringify(files));
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    },
  };
});
