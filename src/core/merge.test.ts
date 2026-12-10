// The map on disk changed while it was open: base is the last save, ours the screen, theirs the disk.

import { describe, expect, it } from 'vitest';
import { merge } from './format';
import { emptyDoc, type Doc, type Thought } from './model';

const thought = (id: string, text = id, sid = ''): Thought => ({ id, sid, text, note: '', x: 0, y: 0, by: null, n: 0 });
function doc(ts: Thought[], links: [string, string][] = [], sections: string[] = []): Doc {
  const d = emptyDoc();
  d.sections = sections.map((id) => ({ id, title: id, c: 0, x: 0, y: 0 }));
  d.thoughts = ts.map((t, i) => ({ ...t, n: i + 1 }));
  d.links = links.map(([from, to]) => ({ id: `${from}>${to}`, from, to }));
  d.seq = ts.length;
  return d;
}
const texts = (d: Doc) => d.thoughts.map((t) => [t.id, t.text]);

describe('바깥 변경 병합', () => {
  const base = doc([thought('a'), thought('b')], [['a', 'b']]);

  it('디스크만 바뀌면 디스크 것을 그대로 쓴다', () => {
    const r = merge(base, base, doc([thought('a', '디스크'), thought('b')], [['a', 'b']]));
    expect(texts(r.doc)).toEqual([['a', '디스크'], ['b', 'b']]);
    expect(r.keptLocal).toBe(false);
  });

  it('사람만 고쳤으면 사람이 고친 것을 남긴다', () => {
    const r = merge(base, doc([thought('a', '사람'), thought('b')], [['a', 'b']]), base);
    expect(texts(r.doc)).toEqual([['a', '사람'], ['b', 'b']]);
    expect(r.keptLocal).toBe(true);
  });

  it('둘 다 같은 카드를 고치면 사람이 고친 것이 이기고, 다른 카드의 디스크 변경은 들어온다', () => {
    const r = merge(base, doc([thought('a', '사람'), thought('b')], [['a', 'b']]), doc([thought('a', '디스크'), thought('b', '디스크 b')], [['a', 'b']]));
    expect(texts(r.doc)).toEqual([['a', '사람'], ['b', '디스크 b']]);
    expect(r.keptLocal).toBe(true);
  });

  it('사람이 고친 카드를 디스크에서 지웠으면 사람이 고친 카드를 되살린다', () => {
    const r = merge(base, doc([thought('a', '사람'), thought('b')], [['a', 'b']]), doc([thought('b')]));
    expect(texts(r.doc)).toEqual([['b', 'b'], ['a', '사람']]);
    expect(r.keptLocal).toBe(true);
  });

  it('사람이 지운 카드를 디스크에서 고쳤으면 지운 채로 두고, 그 카드에 걸린 선도 없앤다', () => {
    const r = merge(base, doc([thought('b')]), doc([thought('a', '디스크'), thought('b')], [['a', 'b']]));
    expect(texts(r.doc)).toEqual([['b', 'b']]);
    expect(r.doc.links).toEqual([]);
    expect(r.keptLocal).toBe(true);
  });

  it('양쪽에서 더한 카드는 모두 남고, 생각한 순서를 새로 매긴다', () => {
    const r = merge(base, doc([thought('a'), thought('b'), thought('ours')], [['a', 'b'], ['b', 'ours']]), doc([thought('a'), thought('b'), thought('theirs')], [['a', 'b']]));
    expect(texts(r.doc)).toEqual([['a', 'a'], ['b', 'b'], ['theirs', 'theirs'], ['ours', 'ours']]);
    expect(r.doc.thoughts.map((t) => t.n)).toEqual([1, 2, 3, 4]);
    expect(r.doc.seq).toBe(4);
    expect(r.doc.links.map((l) => l.id)).toEqual(['a>b', 'b>ours']);
  });

  it('디스크에서 지운 주제에 사람이 고친 생각은 주제 밖으로 나온다', () => {
    const b = doc([thought('a', 'a', 's')], [], ['s']);
    const r = merge(b, doc([thought('a', '사람', 's')], [], ['s']), doc([thought('a', 'a', 's')]));
    expect(r.doc.sections).toEqual([]);
    expect(r.doc.thoughts[0]).toMatchObject({ text: '사람', sid: '' });
  });

  it('병합 결과는 들어온 문서와 따로 있어, 고쳐도 셋 중 어느 것도 바뀌지 않는다', () => {
    const ours = doc([thought('a', '사람'), thought('b')]), theirs = doc([thought('a'), thought('b', '디스크')]);
    const before = JSON.stringify([base, ours, theirs]);
    const r = merge(base, ours, theirs);
    r.doc.thoughts[0].text = '바꿈';
    expect(JSON.stringify([base, ours, theirs])).toBe(before);
  });
});
