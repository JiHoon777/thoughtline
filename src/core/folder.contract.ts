// What every FolderFS must do, as one set of tests each implementation runs (src/platform/*.test.ts).

import { describe, expect, it, vi } from 'vitest';
import type { FolderFS } from './folder';

export interface FolderUnderTest {
  fs: FolderFS;
  // Writes a file the way another program (an agent, another tab) would, past this FolderFS.
  outside(file: string, text: string): Promise<void>;
}

export function folderContract(name: string, open: () => Promise<FolderUnderTest>) {
  describe(`${name}: FolderFS 약속`, () => {
    it('빈 폴더에는 파일이 없고, 없는 파일을 읽으면 null 이다', async () => {
      const { fs } = await open();
      expect(await fs.list()).toEqual([]);
      expect(await fs.read('없음.canvas')).toBeNull();
    });

    it('쓴 파일을 목록과 읽기로 돌려준다', async () => {
      const { fs } = await open();
      await fs.write('가.canvas', '하나');
      await fs.write('AGENTS.md', '규칙');
      expect((await fs.list()).sort()).toEqual(['AGENTS.md', '가.canvas']);
      expect(await fs.read('가.canvas')).toBe('하나');
    });

    it('같은 이름에 다시 쓰면 글을 바꾼다', async () => {
      const { fs } = await open();
      await fs.write('가.canvas', '하나');
      await fs.write('가.canvas', '둘');
      expect(await fs.list()).toEqual(['가.canvas']);
      expect(await fs.read('가.canvas')).toBe('둘');
    });

    it('이름을 바꾸면 글이 새 이름으로 옮겨 가고 옛 이름은 사라진다', async () => {
      const { fs } = await open();
      await fs.write('가.canvas', '하나');
      await fs.rename('가.canvas', '나.canvas');
      expect(await fs.list()).toEqual(['나.canvas']);
      expect(await fs.read('나.canvas')).toBe('하나');
      expect(await fs.read('가.canvas')).toBeNull();
    });

    it('대소문자만 바꿔도 새 이름 하나만 남는다', async () => {
      const { fs } = await open();
      await fs.write('map.canvas', '하나');
      await fs.rename('map.canvas', 'Map.canvas');
      expect(await fs.list()).toEqual(['Map.canvas']);
      expect(await fs.read('Map.canvas')).toBe('하나');
    });

    it('없는 파일의 이름을 바꾸면 실패하고 아무것도 만들지 않는다', async () => {
      const { fs } = await open();
      await expect(fs.rename('없음.canvas', '새.canvas')).rejects.toThrow();
      expect(await fs.list()).toEqual([]);
    });

    it('바깥에서 쓴 파일 이름으로 watch 를 부르고, 그만 보면 더는 부르지 않는다', async () => {
      const { fs, outside } = await open();
      await fs.write('가.canvas', '하나');
      const seen: string[] = [];
      const stop = await fs.watch((files) => seen.push(...files));
      await outside('나.canvas', '바깥');
      await vi.waitFor(() => expect(seen).toContain('나.canvas'));
      expect(seen).not.toContain('가.canvas');
      expect(await fs.read('나.canvas')).toBe('바깥');
      stop();
      await outside('다.canvas', '그 뒤');
      expect(seen).not.toContain('다.canvas');
    });
  });
}
