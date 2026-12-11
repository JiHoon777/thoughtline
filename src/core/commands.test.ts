import { describe, expect, it } from 'vitest';
import {
  addAt, addBeside, addInTopic, addLinked, addNext, addTopic, addTopicAt, link, moveTo, moveToTopic, moveTopic,
  removeThought, removeTopic, setColor, setNote, setText, setTitle, unlink, type Made, type Maker,
} from './commands';
import { W, emptyDoc, sectionOf, thoughtOf, type Doc } from './model';

const HEIGHT = 60;

function maker(ids?: string[]): Maker {
  let i = 0;
  return { heights: new Map(['a', 'b', 'c', 'x'].map((id) => [id, HEIGHT])), newId: () => ids?.[i++] ?? `new${++i}` };
}

function frozen<T>(v: T): T {
  if (v && typeof v === 'object') Object.values(Object.freeze(v)).forEach(frozen);
  return v;
}

// Topic S holds a -> b, and c on its own below a. Topic E is empty. x is in no topic.
const start = (): Doc =>
  frozen({
    ...emptyDoc(),
    sections: [
      { id: 'S', title: '주제', c: 0, x: 0, y: 0 },
      { id: 'E', title: '빈 주제', c: 1, x: 2000, y: 0, w: 300, h: 200 },
    ],
    thoughts: [
      { id: 'a', sid: 'S', text: 'A', note: '', x: 100, y: 100, by: null, n: 1 },
      { id: 'b', sid: 'S', text: 'B', note: '', x: 390, y: 100, by: 'Claude', n: 2 },
      { id: 'c', sid: 'S', text: 'C', note: '', x: 100, y: 300, by: null, n: 3 },
      { id: 'x', sid: '', text: 'X', note: '', x: 100, y: 900, by: null, n: 4 },
    ],
    links: [{ id: 'ab', from: 'a', to: 'b' }],
    seq: 4,
  });

const links = (d: Doc) => d.links.map((l) => `${l.from}>${l.to}`);
const made = (m: Made | null) => {
  const t = thoughtOf(m!.doc, m!.id)!;
  return { x: t.x, y: t.y, sid: t.sid };
};

describe('생각 더하기', () => {
  it('오른쪽에: 이어지는 생각을 카드 하나 건너에 놓고, 앞 생각에서 잇는다', () => {
    const r = addNext(start(), 'b', maker())!;
    expect(made(r)).toEqual({ x: 390 + W + 70, y: 100, sid: 'S' });
    expect(links(r.doc)).toEqual(['a>b', `b>${r.id}`]);
    expect(thoughtOf(r.doc, r.id)).toMatchObject({ text: '', note: '', by: null, n: 5 });
    expect(r.doc.seq).toBe(5);
  });

  it('오른쪽에: 그 자리에 카드가 있으면 그 아래 빈자리에 놓는다', () => {
    expect(made(addNext(start(), 'a', maker()))).toEqual({ x: 390, y: 100 + HEIGHT + 28, sid: 'S' });
  });

  it('아래에: 나란한 생각을 잰 카드 높이만큼 아래에 놓고, 같은 앞 생각에서 잇는다', () => {
    const r = addBeside(start(), 'b', maker())!;
    expect(made(r)).toEqual({ x: 390, y: 100 + HEIGHT + 28, sid: 'S' });
    expect(links(r.doc)).toEqual(['a>b', `a>${r.id}`]);
  });

  it('아래에: 앞 생각이 없는 카드면 잇지 않는다', () => {
    expect(links(addBeside(start(), 'a', maker())!.doc)).toEqual(['a>b']);
  });

  it('주제 안에: 그 주제의 생각 가운데 맨 아래, 맨 왼쪽에 맞춰 놓는다', () => {
    const r = addInTopic(start(), 'S', maker());
    expect(made(r)).toEqual({ x: 100, y: 300 + HEIGHT + 28, sid: 'S' });
    expect(links(r!.doc)).toEqual(['a>b']);
  });

  it('주제 안에: 빈 주제면 상자 안 왼쪽 위에 놓는다', () => {
    expect(made(addInTopic(start(), 'E', maker()))).toEqual({ x: 2024, y: 60, sid: 'E' });
  });

  it('빈 곳에: 누른 점이 카드 위쪽 가운데에 오게 놓는다', () => {
    expect(made(addAt(start(), 'E', { x: 2150.4, y: 90 }, maker()))).toEqual({ x: Math.round(2150.4 - W / 2), y: 68, sid: 'E' });
  });

  it('선을 빈 곳에 놓으면 그 자리의 주제에 생각을 만들어 잇는다', () => {
    const inE = addLinked(start(), 'a', { x: 2100, y: 100 }, maker())!;
    expect(made(inE)).toEqual({ x: 2090, y: 76, sid: 'E' });
    expect(links(inE.doc)).toEqual(['a>b', `a>${inE.id}`]);
    expect(made(addLinked(start(), 'a', { x: 5000, y: 5000 }, maker())).sid).toBe('S');
  });

  it('없는 카드나 주제에는 더하지 않는다', () => {
    for (const add of [addNext, addBeside, addInTopic]) expect(add(start(), '없음', maker())).toBeNull();
    expect(addLinked(start(), '없음', { x: 0, y: 0 }, maker())).toBeNull();
  });

  it('새 id 가 지도에 이미 있으면 다른 id 를 만든다. 앱이 모르는 노드의 id 도 본다', () => {
    const doc = frozen({ ...start(), thoughts: start().thoughts.map((t) => (t.id === 'c' ? { ...t, id: 't1' } : t)), extraNodes: [{ id: 't2', type: 'file' }] });
    expect(addNext(doc, 'b', maker(['1', '2', '3', '4']))!.id).toBe('t3');
  });
});

describe('주제 더하기', () => {
  it('화면 가운데에 놓고, 가장 적게 쓴 색을 준다', () => {
    const r = addTopic(start(), '새 주제', { x: 5000, y: 5000 }, maker());
    expect(sectionOf(r.doc, r.id)).toMatchObject({ title: '새 주제', x: 4870, y: 4930, c: 2 });
  });

  it('다른 주제와 겹치면 그 오른쪽으로 비킨다', () => {
    const r = addTopic(start(), '', { x: 2100, y: 50 }, maker());
    expect(sectionOf(r.doc, r.id)).toMatchObject({ x: 2000 + 300 + 48, y: -20 });
  });

  it('빈 곳을 두 번 누르면 누른 자리에 이름 없는 주제를 만든다', () => {
    const r = addTopicAt(start(), { x: 700, y: 700 }, maker());
    expect(sectionOf(r.doc, r.id)).toMatchObject({ title: '', x: 670, y: 670 });
  });
});

describe('고치기', () => {
  it('글, 메모, 주제 이름, 주제 색을 바꾼다', () => {
    expect(thoughtOf(setText(start(), 'a', '새 글'), 'a')!.text).toBe('새 글');
    expect(thoughtOf(setNote(start(), 'a', '새 메모'), 'a')!.note).toBe('새 메모');
    expect(sectionOf(setTitle(start(), 'S', '새 이름'), 'S')!.title).toBe('새 이름');
    expect(sectionOf(setColor(start(), 'S', 4), 'S')!.c).toBe(4);
  });

  it('카드를 옮긴다. 좌표는 정수로 맞춘다', () => {
    expect(thoughtOf(moveTo(start(), 'a', { x: 10.6, y: -3.2 }), 'a')).toMatchObject({ x: 11, y: -3 });
  });

  it('카드를 다른 주제로 옮긴다', () => {
    expect(thoughtOf(moveToTopic(start(), 'a', 'E'), 'a')!.sid).toBe('E');
  });

  it('주제를 옮기면 그 안의 생각만 같이 옮겨 간다', () => {
    const d = moveTopic(start(), 'S', 10.4, -20);
    expect(sectionOf(d, 'S')).toMatchObject({ x: 10, y: -20 });
    expect(d.thoughts.map((t) => [t.x, t.y])).toEqual([[110, 80], [400, 80], [110, 280], [100, 900]]);
  });

  it('두 카드를 잇는다. 이미 이었거나 자기 자신이면 그대로 둔다', () => {
    const d = start();
    expect(links(link(d, 'b', 'c'))).toEqual(['a>b', 'b>c']);
    expect(link(d, 'a', 'b')).toBe(d);
    expect(link(d, 'a', 'a')).toBe(d);
  });

  it('바뀌지 않은 카드와 주제는 같은 객체를 그대로 쓴다', () => {
    const d = start(), moved = moveTo(d, 'a', { x: 0, y: 0 });
    expect(moved.thoughts[1]).toBe(d.thoughts[1]);
    expect(moved.sections).toBe(d.sections);
  });

  it('바꿀 것이 없으면 받은 문서를 그대로 돌려준다', () => {
    const d = start();
    for (const same of [
      setText(d, 'a', 'A'), setNote(d, 'a', ''), setTitle(d, 'S', '주제'), setColor(d, 'S', 0), moveTo(d, 'a', { x: 100, y: 100 }),
      moveToTopic(d, 'a', 'S'), moveTopic(d, 'S', 0, 0), removeThought(d, '없음'), removeTopic(d, '없음'), unlink(d, '없음'), setText(d, '없음', '글'),
    ])
      expect(same).toBe(d);
  });
});

describe('지우기', () => {
  it('생각을 지우면 거기 걸린 선도 없앤다', () => {
    const d = removeThought(start(), 'b');
    expect(d.thoughts.map((t) => t.id)).toEqual(['a', 'c', 'x']);
    expect(d.links).toEqual([]);
  });

  it('주제를 지우면 그 안의 생각과 선도 없앤다', () => {
    const d = removeTopic(start(), 'S');
    expect(d.sections.map((s) => s.id)).toEqual(['E']);
    expect(d.thoughts.map((t) => t.id)).toEqual(['x']);
    expect(d.links).toEqual([]);
  });

  it('빈 주제도 지운다', () => {
    expect(removeTopic(start(), 'E').sections.map((s) => s.id)).toEqual(['S']);
  });

  it('선을 끊어도 카드는 남는다', () => {
    const d = unlink(start(), 'ab');
    expect(d.links).toEqual([]);
    expect(d.thoughts).toHaveLength(4);
  });
});
