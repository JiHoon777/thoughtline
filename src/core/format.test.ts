import { describe, expect, it } from 'vitest';
import { parseCanvas } from './format';

const counter = () => {
  let i = 0;
  return () => `id${++i}`;
};
const file = (o: unknown) => JSON.stringify(o);

describe('id 생성기', () => {
  it('새 id 를 주입한 생성기로 만들어, 같은 파일은 실행마다 같은 문서가 된다', () => {
    const src = file({
      nodes: [
        { type: 'text', text: 'id 없는 생각', x: 0, y: 0 },
        { id: 'a', type: 'text', text: '생각 a', x: 300, y: 0 },
        { id: 'a', type: 'text', text: '겹친 id', x: 600, y: 0 },
      ],
      edges: [{ fromNode: 'a', toNode: 'a' }],
    });
    const first = parseCanvas(src, counter()), second = parseCanvas(src, counter());
    expect(first).toEqual(second);
    expect(first.doc.thoughts.map((t) => t.id)).toEqual(['nid1', 'a', 'nid2']);
    expect(first.doc.extraEdges).toEqual([{ fromNode: 'a', toNode: 'a', id: 'eid3' }]);
  });
});
