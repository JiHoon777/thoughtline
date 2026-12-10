// @vitest-environment happy-dom

import { folderContract } from '../core/folder.contract';
import { MemoryFolder, STORAGE_KEY } from './memory';


folderContract('MemoryFolder', async () => {
  localStorage.clear();
  return {
    fs: new MemoryFolder(),
    async writeOutside(file, text) {
      const files = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      files[file] = text;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    },
  };
});
