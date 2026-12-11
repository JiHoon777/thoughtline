import { describe, expect, it } from 'vitest';
import { FormatError, parseCanvas, serializeCanvas } from './format';
import { emptyDoc, type Doc } from './model';
import { sample } from './sample';

const counter = () => {
  let i = 0;
  return () => `id${++i}`;
};
const file = (o: unknown) => JSON.stringify(o);
const parse = (src: string) => parseCanvas(src, counter());
const nodesOf = (text: string) => JSON.parse(text).nodes as Record<string, unknown>[];
const edgesOf = (text: string) => JSON.parse(text).edges as Record<string, unknown>[];

const withoutDerivedGeometry = (d: Doc) => ({
  sections: d.sections.map(({ id, title, c, rawColor, extra }) => ({ id, title, c, rawColor, extra })),
  thoughts: d.thoughts.map(({ id, sid, text, note, x, y, by, n, extra }) => ({ id, sid, text, note, x, y, by, n, extra })),
  links: d.links,
  extraNodes: d.extraNodes,
  extraEdges: d.extraEdges,
});

const formatError = (src: string) => {
  try {
    parse(src);
  } catch (e) {
    return e;
  }
  return null;
};

const OBSIDIAN = file({
  nodes: [
    { id: 'g1', type: 'group', label: '읽을거리', x: -40, y: -80, width: 600, height: 400, color: '#22c55e', styleAttributes: {} },
    { id: 't1', type: 'text', text: '첫 생각\n\n메모 첫 줄\n\n둘째 문단', x: 0, y: 0, width: 220, height: 80, color: '2' },
    { id: 't2', type: 'text', text: '둘째 생각', x: 300, y: 0, width: 220, height: 60, author: 'Claude' },
    { id: 'f1', type: 'file', file: 'notes/a.md', x: 0, y: 400, width: 400, height: 300 },
    { id: 'w1', type: 'link', url: 'https://jsoncanvas.org', x: 600, y: 400, width: 400, height: 300 },
  ],
  edges: [
    { id: 'e1', fromNode: 't1', fromSide: 'right', toNode: 't2', toSide: 'left', label: '이어서', color: '4' },
    { id: 'e2', fromNode: 't2', toNode: 'f1' },
    { id: 'e3', fromNode: 'f1', toNode: 'w1', toEnd: 'arrow' },
  ],
});
const AGENT = file({
  nodes: [
    { id: 'topic', type: 'group', label: '에이전트 주제' },
    { id: 'a1', type: 'text', text: '에이전트 생각', group: 'topic', author: 'Codex' },
    { id: 'a2', type: 'text', text: '이어지는 생각', group: 'topic', author: 'Codex' },
  ],
  edges: [{ id: 'x1', fromNode: 'a1', toNode: 'a2' }],
});

describe('읽고 쓰고 다시 읽기', () => {
  const cases: [string, string][] = [
    ['예시 지도 (한국어)', serializeCanvas(sample('ko').doc)],
    ['예시 지도 (영어)', serializeCanvas(sample('en').doc)],
    ['Obsidian 이 만든 파일', OBSIDIAN],
    ['좌표 없이 에이전트가 쓴 파일', AGENT],
  ];
  it.each(cases)('%s: 같은 문서와 같은 모르는 노드·엣지·필드가 나온다', (_, src) => {
    const first = parse(src).doc, saved = serializeCanvas(first);
    const second = parse(saved).doc;
    expect(withoutDerivedGeometry(second)).toEqual(withoutDerivedGeometry(first));
    expect(serializeCanvas(second)).toBe(saved);
  });

  it('예시 지도는 고칠 것이 없어 저장을 부르지 않는다', () => {
    expect(parse(serializeCanvas(sample('ko').doc)).changed).toBe(false);
  });

  it('Obsidian 파일의 파일·링크 노드, 그 엣지, 모르는 필드를 그대로 다시 쓴다', () => {
    const saved = serializeCanvas(parse(OBSIDIAN).doc);
    const nodes = nodesOf(saved), edges = edgesOf(saved);
    expect(nodes.find((n) => n.id === 'g1')).toMatchObject({ color: '#22c55e', styleAttributes: {} });
    expect(nodes.find((n) => n.id === 't1')).toMatchObject({ text: '첫 생각\n\n메모 첫 줄\n\n둘째 문단', color: '2' });
    expect(nodes.find((n) => n.id === 't2')).toMatchObject({ author: 'Claude' });
    expect(nodes.filter((n) => n.type === 'file' || n.type === 'link')).toEqual([
      { id: 'f1', type: 'file', file: 'notes/a.md', x: 0, y: 400, width: 400, height: 300 },
      { id: 'w1', type: 'link', url: 'https://jsoncanvas.org', x: 600, y: 400, width: 400, height: 300 },
    ]);
    expect(edges.find((e) => e.id === 'e1')).toMatchObject({ label: '이어서', color: '4', fromSide: 'right', toSide: 'left' });
    expect(edges.filter((e) => e.id === 'e2' || e.id === 'e3')).toEqual([
      { id: 'e2', fromNode: 't2', toNode: 'f1' },
      { id: 'e3', fromNode: 'f1', toNode: 'w1', toEnd: 'arrow' },
    ]);
  });

  it('에이전트가 쓴 파일은 좌표를 채워 저장하고, group 힌트는 쓰고 버린다', () => {
    const r = parse(AGENT), nodes = nodesOf(serializeCanvas(r.doc));
    expect(r.changed).toBe(true);
    expect(r.doc.thoughts.map((t) => t.sid)).toEqual(['topic', 'topic']);
    for (const n of nodes) {
      expect(Number.isFinite(n.x) && Number.isFinite(n.y)).toBe(true);
      expect(n).not.toHaveProperty('group');
    }
    expect(nodes.filter((n) => n.type === 'text').map((n) => n.author)).toEqual(['Codex', 'Codex']);
  });
});

describe('parseCanvas 의 경계 경우', () => {
  it('깨진 JSON 은 json 오류', () => {
    expect(formatError('{"nodes": [')).toMatchObject({ code: 'json' });
    expect(formatError('{"nodes": [')).toBeInstanceOf(FormatError);
  });

  it('빈 파일은 빈 지도이고 저장을 부르지 않는다', () => {
    expect(parse('')).toEqual({ doc: emptyDoc(), changed: false });
    expect(parse('﻿')).toEqual({ doc: emptyDoc(), changed: false });
  });

  it.each(['[]', 'null', '"글"', '3'])('객체가 아닌 JSON(%s)은 notCanvas 오류', (src) => {
    expect(formatError(src)).toMatchObject({ code: 'notCanvas' });
  });

  it.each([file({ nodes: {} }), file({ nodes: [], edges: 'x' })])('nodes 나 edges 가 배열이 아니면 arrays 오류', (src) => {
    expect(formatError(src)).toMatchObject({ code: 'arrays' });
  });

  it('id 가 없는 노드와 엣지는 새 id 를 받고 저장을 부른다', () => {
    const r = parse(file({ nodes: [{ type: 'text', text: '생각', x: 0, y: 0 }, { id: 'b', type: 'text', text: '다음', x: 300, y: 0 }], edges: [{ fromNode: 'b', toNode: 'b' }] }));
    expect(r.changed).toBe(true);
    expect(r.doc.thoughts[0].id).toBe('nid1');
    expect(r.doc.extraEdges).toEqual([{ fromNode: 'b', toNode: 'b', id: 'eid2' }]);
  });

  it('id 가 겹치면 뒤의 노드가 새 id 를 받고, 엣지는 먼저 나온 노드에 이어진다', () => {
    const r = parse(file({
      nodes: [
        { id: 'f', type: 'file', file: 'a.md', x: 0, y: 300, width: 100, height: 100 },
        { id: 'a', type: 'text', text: '먼저', x: 0, y: 0 },
        { id: 'a', type: 'text', text: '나중', x: 300, y: 0 },
        { id: 'f', type: 'text', text: '파일과 겹침', x: 600, y: 0 },
      ],
      edges: [{ id: 'e1', fromNode: 'a', toNode: 'f' }],
    }));
    expect(r.changed).toBe(true);
    expect(r.doc.thoughts.map((t) => [t.id, t.text])).toEqual([['a', '먼저'], ['nid1', '나중'], ['nid2', '파일과 겹침']]);
    expect(r.doc.links).toEqual([]);
    expect(r.doc.extraEdges).toEqual([{ id: 'e1', fromNode: 'a', toNode: 'f' }]);
  });

  it('앱이 쓰지 않는 노드는 id 가 겹쳐도 그대로 둔다', () => {
    const r = parse(file({
      nodes: [{ id: 'a', type: 'text', text: '생각', x: 0, y: 0 }, { id: 'a', type: 'file', file: 'a.md', x: 300, y: 0, width: 100, height: 100 }],
    }));
    expect(r.doc.thoughts.map((t) => t.id)).toEqual(['a']);
    expect(r.doc.extraNodes).toEqual([{ id: 'a', type: 'file', file: 'a.md', x: 300, y: 0, width: 100, height: 100 }]);
  });

  it('좌표가 없거나 하나만 있는 생각은 놓이고 저장을 부른다', () => {
    const r = parse(file({ nodes: [{ id: 'a', type: 'text', text: '좌표 없음' }, { id: 'b', type: 'text', text: 'x 만', x: 40 }] }));
    expect(r.changed).toBe(true);
    for (const t of r.doc.thoughts) expect(Number.isFinite(t.x) && Number.isFinite(t.y)).toBe(true);
  });

  it('있는 주제를 가리키는 group 힌트는 그 주제에 넣는다', () => {
    const r = parse(file({
      nodes: [
        { id: 'g', type: 'group', label: '주제', x: 0, y: 0, width: 300, height: 200 },
        { id: 'a', type: 'text', text: '멀리 있어도', x: 2000, y: 2000, group: 'g' },
      ],
    }));
    expect(r.changed).toBe(true);
    expect(r.doc.thoughts[0].sid).toBe('g');
  });

  it('없는 주제를 가리키는 group 힌트는 버리고 좌표로 주제를 정한다', () => {
    const r = parse(file({
      nodes: [
        { id: 'g', type: 'group', label: '주제', x: 0, y: 0, width: 300, height: 200 },
        { id: 'a', type: 'text', text: '상자 안', x: 20, y: 60, height: 50, group: 'nope' },
        { id: 'b', type: 'text', text: '상자 밖', x: 900, y: 900, height: 50, group: 'nope' },
      ],
    }));
    expect(r.changed).toBe(true);
    expect(r.doc.thoughts.map((t) => t.sid)).toEqual(['g', '']);
    expect(nodesOf(serializeCanvas(r.doc)).some((n) => 'group' in n)).toBe(false);
  });

  it('자기 자신으로 가는 엣지는 선으로 그리지 않고 파일에는 남긴다', () => {
    const r = parse(file({ nodes: [{ id: 'a', type: 'text', text: '생각', x: 0, y: 0 }], edges: [{ id: 'self', fromNode: 'a', toNode: 'a' }] }));
    expect(r.doc.links).toEqual([]);
    expect(edgesOf(serializeCanvas(r.doc))).toEqual([{ id: 'self', fromNode: 'a', toNode: 'a' }]);
  });
});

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
