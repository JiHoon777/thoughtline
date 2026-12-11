// @vitest-environment happy-dom

import { expect, it } from 'vitest';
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

it('다른 탭이 방금 쓴 파일을 지우지 않는다', async () => {
  localStorage.clear();
  const here = new MemoryFolder(), otherTab = new MemoryFolder();
  await otherTab.write('나.canvas', '다른 탭');
  await here.write('가.canvas', '이 탭');
  await otherTab.rename('나.canvas', '다.canvas');
  expect(await here.read('다.canvas')).toBe('다른 탭');
  expect(await otherTab.read('가.canvas')).toBe('이 탭');
});
