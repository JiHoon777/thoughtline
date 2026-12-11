// Where the screen looks at the map. Screen points are pixels from the stage's top left corner.

import { clamp, type Pt, type Rect } from '../core/geometry';

// The map is drawn z times its size, with its origin at (x, y) on the screen.
export interface Camera extends Pt {
  z: number;
}

// The size of the stage.
export interface View {
  w: number;
  h: number;
}

const MIN = 0.15, MAX = 2.5;

export const isPhone = (v: View) => v.w < 600;

export const toMap = (c: Camera, p: Pt): Pt => ({ x: (p.x - c.x) / c.z, y: (p.y - c.y) / c.z });
export const toScreen = (c: Camera, p: Pt): Pt => ({ x: p.x * c.z + c.x, y: p.y * c.z + c.y });

// Puts a map point at a screen point.
const pin = (map: Pt, at: Pt, z: number): Camera => ({ x: at.x - map.x * z, y: at.y - map.y * z, z });
const middle = (r: Rect): Pt => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

export const pan = (c: Camera, dx: number, dy: number): Camera => ({ ...c, x: c.x + dx, y: c.y + dy });

// Zooms while the map point under p stays there.
export const zoomAt = (c: Camera, p: Pt, z: number): Camera => pin(toMap(c, p), p, clamp(z, MIN, MAX));

// Two fingers that were at `from` when the camera was c are now at `to`.
export function pinch(c: Camera, from: [Pt, Pt], to: [Pt, Pt]): Camera {
  const gap = ([a, b]: [Pt, Pt]) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = ([a, b]: [Pt, Pt]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return pin(toMap(c, mid(from)), mid(to), clamp((c.z * gap(to)) / (gap(from) || 1), MIN, MAX));
}

// Shows the whole map. `readable` rather shows its top left part when the whole would be too small to read.
export function fit(map: Rect | null, v: View, readable: boolean): Camera {
  if (!map) return { x: v.w / 2, y: v.h / 2, z: 1 };
  const ph = isPhone(v), top = ph ? 16 : 28, bottom = 84, side = ph ? 16 : 40;
  const z = clamp(Math.min((v.w - side * 2) / map.w, (v.h - top - bottom) / map.h), 0.12, 1.05);
  if (readable && z < 0.6) return pin(map, { x: side, y: top }, ph ? 0.72 : 0.8);
  return pin(middle(map), { x: v.w / 2, y: top + (v.h - top - bottom) / 2 }, z);
}

// Fills the screen with one topic.
export const fitTopic = (r: Rect, v: View): Camera =>
  pin(middle(r), { x: v.w / 2, y: (v.h - 60) / 2 }, clamp(Math.min((v.w - 80) / r.w, (v.h - 150) / r.h), 0.6, 1.1));

// Moves just enough to show r clear of the toolbar and, when it is open, the side panel.
export function reveal(c: Camera, r: Rect, v: View, panel: boolean): Camera {
  const ph = isPhone(v), right = v.w - (panel && !ph ? 376 : 24), bottom = v.h - (panel && ph ? v.h * 0.6 : 90);
  const { x, y } = toScreen(c, r);
  let dx = Math.min(0, right - (x + r.w * c.z)), dy = Math.min(0, bottom - (y + r.h * c.z));
  if (x + dx < 24) dx = 24 - x;
  if (y + dy < 24) dy = 24 - y;
  return dx || dy ? pan(c, dx, dy) : c;
}

// Puts a card in the middle of what the side panel leaves free.
export function focus(c: Camera, r: Rect, v: View, panel: boolean): Camera {
  const ph = isPhone(v);
  return pin(middle(r), { x: (v.w - (panel && !ph ? 364 : 0)) / 2, y: (panel && ph ? v.h * 0.42 : v.h) / 2 }, c.z);
}

// Puts the card being replayed in the middle, large enough to read.
export const follow = (c: Camera, r: Rect, v: View): Camera =>
  pin(middle(r), { x: v.w / 2, y: (v.h - 90) / 2 }, clamp(c.z, 0.85, 1.2));

// The map point to put something new at.
export const viewCenter = (c: Camera, v: View, panel: boolean): Pt =>
  toMap(c, { x: (v.w - (panel && !isPhone(v) ? 364 : 0)) / 2, y: v.h * 0.45 });
