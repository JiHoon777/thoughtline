// Where things are on a map: topic boxes, arrows and free spots.

import { W, type Doc, type Section, type Thought } from './model';

export interface Pt {
  x: number;
  y: number;
}

export interface Rect extends Pt {
  w: number;
  h: number;
}

// Card heights as drawn on a screen, by thought id. Estimates fill in for cards that have not been drawn.
export type Heights = ReadonlyMap<string, number>;
export const NO_HEIGHTS: Heights = new Map();

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const est = (t: Thought) =>
  26 + Math.max(1, Math.ceil([...t.text].length / 12.5)) * 22.5 + (t.by || t.note ? 25 : 0);
export const th = (t: Thought, hs: Heights) => hs.get(t.id) ?? t.h ?? est(t);
const tw = (title: string) => 64 + ([...title].length || 5) * 17;

export const placed = (p: Pt) => Number.isFinite(p.x) && Number.isFinite(p.y);

export const cardRect = (t: Thought, hs: Heights): Rect => ({ x: t.x, y: t.y, w: W, h: th(t, hs) });

// A topic's box grows around its thoughts.
export function secRect(m: Doc, s: Section, hs: Heights, keep?: (t: Thought) => boolean): Rect {
  const ts = m.thoughts.filter((t) => t.sid === s.id && placed(t) && (!keep || keep(t)));
  if (!ts.length) return { x: s.x, y: s.y, w: Math.max(260, s.w ?? 0, tw(s.title)), h: Math.max(140, s.h ?? 0) };
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const t of ts) {
    x0 = Math.min(x0, t.x);
    y0 = Math.min(y0, t.y);
    x1 = Math.max(x1, t.x + W);
    y1 = Math.max(y1, t.y + th(t, hs));
  }
  return { x: x0 - 24, y: y0 - 60, w: Math.max(x1 - x0 + 48, tw(s.title)), h: y1 - y0 + 84 };
}

export function bounds(m: Doc, hs: Heights): Rect | null {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, any = false;
  const add = (r: Rect) => {
    any = true;
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w);
    y1 = Math.max(y1, r.y + r.h);
  };
  for (const s of m.sections) if (placed(s) || m.thoughts.some((t) => t.sid === s.id && placed(t))) add(secRect(m, s, hs));
  for (const t of m.thoughts) if (!t.sid && placed(t)) add(cardRect(t, hs));
  return any ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

const inside = (p: Pt, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

// The topic or card drawn on top at a point.
export function secAt(m: Doc, p: Pt, hs: Heights, skip?: string) {
  return [...m.sections].reverse().find((s) => s.id !== skip && inside(p, secRect(m, s, hs)));
}
export function cardAt(m: Doc, p: Pt, hs: Heights) {
  return [...m.thoughts].reverse().find((t) => inside(p, cardRect(t, hs)));
}

// Where an arrow leaves one card and enters the next.
export function anchors(a: Thought, b: Thought, hs: Heights): [number, number, number, number, 'h' | 'v'] {
  const ah = th(a, hs), bh = th(b, hs), dx = b.x - a.x;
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
export function freeSpot(m: Doc, x: number, y: number, hs: Heights): Pt {
  for (let g = 0; g < 60; g++) {
    const o = m.thoughts.find((o) => placed(o) && o.x < x + W && x < o.x + W && o.y < y + 60 && y < o.y + th(o, hs) + 18);
    if (!o) break;
    y = o.y + th(o, hs) + 28;
  }
  return { x: Math.round(x), y: Math.round(y) };
}
