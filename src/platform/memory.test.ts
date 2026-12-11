// @vitest-environment happy-dom

import { expect, it, vi } from 'vitest';
import { folderContract } from '../core/folder.contract';
import { MemoryFolder, STORAGE_KEY } from './memory';

function writeInOtherTab(file: string, text: string) {
  const oldValue = localStorage.getItem(STORAGE_KEY);
  const newValue = JSON.stringify({ ...JSON.parse(oldValue || '{}'), [file]: text });
  localStorage.setItem(STORAGE_KEY, newValue);
  window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, oldValue, newValue }));
}

folderContract('MemoryFolder', async () => {
  localStorage.clear();
  return {
    fs: new MemoryFolder(),
    async writeOutside(file, text) {
      writeInOtherTab(file, text);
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

it('다른 탭이 이 탭의 변경을 되돌려도 알린다', async () => {
  localStorage.clear();
  const here = new MemoryFolder(), onChange = vi.fn();
  await here.write('가.canvas', '처음');
  await here.watch(onChange);
  await here.write('가.canvas', '고침');
  writeInOtherTab('가.canvas', '처음');
  expect(onChange).toHaveBeenCalledWith(['가.canvas']);
});
