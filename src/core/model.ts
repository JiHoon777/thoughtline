// The map model and the geometry the editor and the file format share.

export const W = 220; // card width

type Extra = Record<string, unknown>;

export interface Section {
  id: string;
  title: string;
  c: number; // colour index 0..5
  x: number; // used while the topic is empty
  y: number;
  w?: number;
  h?: number;
  rawColor?: string; // the colour as the file had it, kept while c is unchanged
  extra?: Extra; // fields this app does not use, written back as they were
}

export interface Thought {
  id: string;
  sid: string; // topic id, '' for a thought outside every topic
  text: string; // the short thought shown on the card
  note: string; // longer memo shown in the side panel
  x: number;
  y: number;
  by: string | null; // author when it is not the person (an agent or another person)
  n: number; // thinking order
  h?: number;
  extra?: Extra;
}

export interface Link {
  id: string;
  from: string;
  to: string;
  extra?: Extra;
}

export interface Doc {
  sections: Section[];
  thoughts: Thought[];
  links: Link[];
  seq: number;
  // Nodes and edges this app does not draw (files, web links, edges to them).
  // They are kept as they were and written back untouched.
  extraNodes: unknown[];
  extraEdges: unknown[];
}

export interface Pt {
  x: number;
  y: number;
}

export interface Rect extends Pt {
  w: number;
  h: number;
}

export const emptyDoc = (): Doc => ({ sections: [], thoughts: [], links: [], seq: 0, extraNodes: [], extraEdges: [] });

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Measured card heights; estimates fill in until a card has been drawn.
export const H = new Map<string, number>();
export const est = (t: Thought) =>
  26 + Math.max(1, Math.ceil([...t.text].length / 12.5)) * 22.5 + (t.by || t.note ? 25 : 0);
export const th = (t: Thought) => H.get(t.id) ?? t.h ?? est(t);
export const tw = (title: string) => 64 + ([...title].length || 5) * 17;

export const ordered = (m: Doc) => [...m.thoughts].sort((a, b) => a.n - b.n);
export const placed = (p: Pt) => Number.isFinite(p.x) && Number.isFinite(p.y);

// A topic's box grows around its thoughts.
export function secRect(m: Doc, s: Section, keep?: (t: Thought) => boolean): Rect {
  const ts = m.thoughts.filter((t) => t.sid === s.id && placed(t) && (!keep || keep(t)));
  if (!ts.length) return { x: s.x, y: s.y, w: Math.max(260, s.w ?? 0, tw(s.title)), h: Math.max(140, s.h ?? 0) };
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const t of ts) {
    x0 = Math.min(x0, t.x);
    y0 = Math.min(y0, t.y);
    x1 = Math.max(x1, t.x + W);
    y1 = Math.max(y1, t.y + th(t));
  }
  return { x: x0 - 24, y: y0 - 60, w: Math.max(x1 - x0 + 48, tw(s.title)), h: y1 - y0 + 84 };
}

export function bounds(m: Doc) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, any = false;
  const add = (r: Rect) => {
    any = true;
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w);
    y1 = Math.max(y1, r.y + r.h);
  };
  for (const s of m.sections) if (placed(s) || m.thoughts.some((t) => t.sid === s.id && placed(t))) add(secRect(m, s));
  for (const t of m.thoughts) if (!t.sid && placed(t)) add({ x: t.x, y: t.y, w: W, h: th(t) });
  return any ? { x0, y0, x1, y1 } : null;
}

export const inside = (p: Pt, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

export function secAt(m: Doc, p: Pt, skip?: string) {
  for (let i = m.sections.length - 1; i >= 0; i--) {
    const s = m.sections[i];
    if (s.id !== skip && inside(p, secRect(m, s))) return s;
  }
  return null;
}

// Where an arrow leaves one card and enters the next.
export function anchors(a: Thought, b: Thought): [number, number, number, number, 'h' | 'v'] {
  const ah = th(a), bh = th(b), dx = b.x - a.x;
  if (dx >= W + 20) return [a.x + W, a.y + ah / 2, b.x, b.y + bh / 2, 'h'];
  if (dx <= -(W + 20)) return [a.x, a.y + ah / 2, b.x + W, b.y + bh / 2, 'h'];
  return b.y > a.y ? [a.x + W / 2, a.y + ah, b.x + W / 2, b.y, 'v'] : [a.x + W / 2, a.y, b.x + W / 2, b.y + bh, 'v'];
}

// The same choice in JSON Canvas terms.
export function sides(a: Thought, b: Thought): [string, string] {
  const dx = b.x - a.x;
  if (dx >= W + 20) return ['right', 'left'];
  if (dx <= -(W + 20)) return ['left', 'right'];
  return b.y > a.y ? ['bottom', 'top'] : ['top', 'bottom'];
}

export function pathD(x1: number, y1: number, x2: number, y2: number, o: 'h' | 'v') {
  const d = Math.max(30, Math.hypot(x2 - x1, y2 - y1) * 0.4);
  if (o === 'h') {
    const s = Math.sign(x2 - x1) || 1;
    return `M${x1} ${y1}C${x1 + s * d} ${y1} ${x2 - s * d} ${y2} ${x2} ${y2}`;
  }
  const s = Math.sign(y2 - y1) || 1;
  return `M${x1} ${y1}C${x1} ${y1 + s * d} ${x2} ${y2 - s * d} ${x2} ${y2}`;
}

// The first spot at or below (x, y) that no card covers.
export function freeSpot(m: Doc, x: number, y: number) {
  for (let g = 0; g < 60; g++) {
    const o = m.thoughts.find((o) => placed(o) && o.x < x + W && x < o.x + W && o.y < y + 60 && y < o.y + th(o) + 18);
    if (!o) break;
    y = o.y + th(o) + 28;
  }
  return { x: Math.round(x), y: Math.round(y) };
}

export function leastColor(m: Doc) {
  const used = m.sections.map((s) => s.c);
  return [0, 1, 2, 3, 4, 5].sort((a, b) => used.filter((u) => u === a).length - used.filter((u) => u === b).length)[0];
}
