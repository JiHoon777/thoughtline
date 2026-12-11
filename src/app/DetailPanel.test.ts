// @vitest-environment happy-dom
import { flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import { emptyDoc } from '../core/model';
import { DocStore } from '../core/store';
import DetailPanel from './DetailPanel.svelte';
import { Editor } from './editor.svelte';

it('같은 두 생각을 잇는 선이 둘이어도 앞뒤 생각에는 한 번씩 보인다', () => {
  const thought = (id: string, n: number) => ({ id, sid: 'S', text: id, note: '', x: n * 300, y: 0, by: null, n });
  const store = new DocStore(), editor = new Editor(store, vi.fn(), vi.fn());
  store.open({
    ...emptyDoc(),
    sections: [{ id: 'S', title: '주제', c: 0, x: 0, y: 0 }],
    thoughts: [thought('a', 1), thought('b', 2), thought('c', 3)],
    links: [{ id: 'mine', from: 'a', to: 'b' }, { id: 'theirs', from: 'a', to: 'b' }, { id: 'l', from: 'b', to: 'c' }],
    seq: 3,
  });
  const chips = (id: string) => {
    const panel = mount(DetailPanel, { target: document.body, props: { editor, thought: store.doc.thoughts.find((t) => t.id === id)! } });
    flushSync();
    const shown = [...document.querySelectorAll('.dli:not(.add)')].map((el) => el.textContent);
    void unmount(panel);
    return shown;
  };
  expect([chips('a'), chips('b'), chips('c')]).toEqual([['b'], ['a', 'c'], ['b']]);
});
