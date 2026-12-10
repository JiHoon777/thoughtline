// Where a thought written without coordinates lands (the agent's way of writing a map).

import { describe, expect, it } from 'vitest';
import { parseCanvas, serializeCanvas } from './format';

const counter = () => {
  let i = 0;
  return () => `id${++i}`;
};
const read = (nodes: unknown[], edges: unknown[] = []) => parseCanvas(JSON.stringify({ nodes, edges }), counter()).doc;
const card = (id: string, x?: number, y?: number, more: Record<string, unknown> = {}) => ({ id, type: 'text', text: id, x, y, height: 60, ...more });
const loose = (id: string, more: Record<string, unknown> = {}) => ({ id, type: 'text', text: id, ...more });
const at = (doc: ReturnType<typeof read>, id: string) => {
  const t = doc.thoughts.find((t) => t.id === id)!;
  return { x: t.x, y: t.y, sid: t.sid };
};

describe('좌표 없는 생각 놓기', () => {
  it('이어진 앞 생각이 있으면 그 오른쪽에 놓는다', () => {
    const doc = read([card('p', 100, 100), loose('c')], [{ id: 'e', fromNode: 'p', toNode: 'c' }]);
    expect(at(doc, 'c')).toEqual({ x: 390, y: 100, sid: '' });
  });

  it('앞 생각과 같은 주제면 주제 안에서도 앞 생각 오른쪽에 놓는다', () => {
    const doc = read(
      [{ id: 'g', type: 'group', label: '주제', x: 76, y: 40, width: 268, height: 144 }, card('p', 100, 100), card('m', 100, 300), loose('c', { group: 'g' })],
      [{ id: 'e', fromNode: 'p', toNode: 'c' }],
    );
    expect(at(doc, 'c')).toEqual({ x: 390, y: 100, sid: 'g' });
  });

  it('주제에 다른 생각이 있으면 그 아래에 놓는다', () => {
    const doc = read([
      { id: 'g', type: 'group', label: '주제', x: -24, y: -60, width: 268, height: 244 },
      card('m1', 0, 0),
      card('m2', 0, 100),
      loose('c', { group: 'g' }),
    ]);
    expect(at(doc, 'c')).toEqual({ x: 0, y: 188, sid: 'g' });
  });

  it('빈 주제면 주제 상자 안 왼쪽 위에 놓는다', () => {
    const doc = read([{ id: 'g', type: 'group', label: '주제', x: 500, y: 500, width: 300, height: 200 }, loose('c', { group: 'g' })]);
    expect(at(doc, 'c')).toEqual({ x: 524, y: 560, sid: 'g' });
  });

  it('다른 주제에서 자라난 새 주제의 첫 생각은 그 주제 상자 오른쪽에 놓고, 새 주제를 그 둘레에 둔다', () => {
    const doc = read(
      [{ id: 'A', type: 'group', label: 'A', x: -24, y: -60, width: 268, height: 144 }, card('p', 0, 0), { id: 'B', type: 'group', label: 'B' }, loose('c', { group: 'B' })],
      [{ id: 'e', fromNode: 'p', toNode: 'c' }],
    );
    expect(at(doc, 'c')).toEqual({ x: 328, y: 0, sid: 'B' });
    const b = doc.sections.find((s) => s.id === 'B')!;
    expect({ x: b.x, y: b.y }).toEqual({ x: 304, y: -60 });
  });

  it('이을 곳이 없으면 빈 지도에서는 원점 가까이에 놓는다', () => {
    expect(at(read([loose('c')]), 'c')).toEqual({ x: 24, y: 60, sid: '' });
  });

  it('이을 곳이 없으면 지금 있는 것들의 오른쪽 바깥에 놓는다', () => {
    expect(at(read([card('a', 0, 0), loose('c')]), 'c')).toEqual({ x: 324, y: 60, sid: '' });
  });

  it('좌표 없는 빈 주제는 지금 있는 것들의 오른쪽 바깥에 둔다', () => {
    const doc = read([card('a', 0, 0), { id: 'g', type: 'group', label: '빈 주제' }]);
    const g = doc.sections[0];
    expect({ x: g.x, y: g.y }).toEqual({ x: 300, y: 0 });
  });

  it('같은 자리를 노리는 생각이 여럿이어도 놓인 카드끼리 겹치지 않는다', () => {
    const kids = ['c1', 'c2', 'c3', 'c4'];
    const doc = read(
      [card('p', 0, 0), card('q', 290, 40), ...kids.map((k) => loose(k, { text: '조금 긴 생각이라 카드가 두 줄로 늘어나요' }))],
      kids.map((k) => ({ id: 'e' + k, fromNode: 'p', toNode: k })),
    );
    const boxes = (JSON.parse(serializeCanvas(doc)).nodes as { x: number; y: number; width: number; height: number }[]).filter((n) => n.width);
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1)) {
        const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
        expect(overlap, `${JSON.stringify(a)} 와 ${JSON.stringify(b)}`).toBe(false);
      }
  });
});
