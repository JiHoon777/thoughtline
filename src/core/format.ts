// Reading and writing maps as JSON Canvas (https://jsoncanvas.org).
//
//   topic   -> group node (label, color)
//   thought -> text node; first paragraph is the card, the rest is the memo
//   link    -> edge between two text nodes
//   order   -> the order of text nodes in the nodes array (used by replay)
//
// Two extra fields make the file easy for agents to write:
//   author  -> who wrote a thought when it was not the person (kept)
//   group   -> topic id for a thought written without coordinates (used once, then dropped)
// Thoughts and topics may come without x/y; they are placed here and the
// positions are written back on the next save.

import {
  W, bounds, emptyDoc, freeSpot, ordered, placed, secRect, sides, th, uid,
  type Doc, type Link, type Rect, type Section, type Thought,
} from './model';

// code is one of 'json' | 'notCanvas' | 'arrays'; the UI turns it into words.
export class FormatError extends Error {
  constructor(readonly code: 'json' | 'notCanvas' | 'arrays', readonly detail = '') {
    super(detail ? `${code}: ${detail}` : code);
  }
}

// Colour index <-> JSON Canvas preset ("1" red, "2" orange, "3" yellow, "4" green, "5" cyan, "6" purple).
const TO_PRESET = ['3', '5', '4', '1', '6']; // yellow, blue, green, red, purple; grey has no colour
const FROM_PRESET: Record<string, number> = { '1': 3, '2': 0, '3': 0, '4': 2, '5': 1, '6': 4 };

export function colorIndex(color: unknown): number {
  if (typeof color !== 'string') return 5;
  if (color in FROM_PRESET) return FROM_PRESET[color];
  const m = /^#?([0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return 5;
  const v = parseInt(m[1], 16), r = (v >> 16) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.12) return 5;
  let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue = (hue * 60 + 360) % 360;
  return hue < 20 || hue >= 330 ? 3 : hue < 70 ? 0 : hue < 170 ? 2 : hue < 260 ? 1 : 4;
}

export function splitText(src: string) {
  const s = src.replace(/\r\n?/g, '\n');
  const m = /\n[ \t]*\n/.exec(s);
  return m ? { text: s.slice(0, m.index).trim(), note: s.slice(m.index + m[0].length).trim() } : { text: s.trim(), note: '' };
}

export function joinText(t: Thought) {
  const text = t.text.split('\n').filter((l) => l.trim()).join('\n');
  const note = t.note.trim();
  return note ? `${text}\n\n${note}` : text;
}

const SEC_KEYS = ['id', 'type', 'label', 'x', 'y', 'width', 'height', 'color'];
const T_KEYS = ['id', 'type', 'text', 'x', 'y', 'width', 'height', 'author', 'group'];
const E_KEYS = ['id', 'fromNode', 'toNode', 'fromSide', 'toSide'];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
function rest(o: Obj, keys: string[]) {
  const r: Obj = {};
  for (const k of Object.keys(o)) if (!keys.includes(k)) r[k] = o[k];
  return Object.keys(r).length ? r : undefined;
}

export interface Parsed {
  doc: Doc;
  changed: boolean; // the app filled something in (positions, ids) and should save
}

// newId makes ids for nodes and edges that came without one (or with a taken one).
export function parseCanvas(src: string, newId: () => string = uid): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(src.replace(/^﻿/, '') || '{}');
  } catch (e) {
    throw new FormatError('json', (e as Error).message);
  }
  if (!isObj(raw)) throw new FormatError('notCanvas');
  const nodes = raw.nodes ?? [], edges = raw.edges ?? [];
  if (!Array.isArray(nodes) || !Array.isArray(edges)) throw new FormatError('arrays');

  const doc = emptyDoc();
  const rects = new Map<string, Rect>(), hints = new Map<string, string>(), ids = new Set<string>();
  let changed = false;

  for (const n of nodes) {
    if (!isObj(n)) continue;
    let id = str(n.id);
    if (n.type !== 'group' && n.type !== 'text') {
      doc.extraNodes.push(n);
      if (id) ids.add(id);
      continue;
    }
    if (!id || ids.has(id)) {
      id = 'n' + newId();
      changed = true;
    }
    ids.add(id);
    const x = num(n.x), y = num(n.y), w = num(n.width), h = num(n.height);
    if (n.type === 'group') {
      const s: Section = {
        id, title: str(n.label), c: colorIndex(n.color), x, y,
        w: w > 0 ? w : undefined, h: h > 0 ? h : undefined,
        rawColor: typeof n.color === 'string' ? n.color : undefined, extra: rest(n, SEC_KEYS),
      };
      doc.sections.push(s);
      if (placed(s) && w > 0 && h > 0) rects.set(id, { x, y, w, h });
    } else {
      const { text, note } = splitText(str(n.text));
      doc.thoughts.push({
        id, sid: '', text, note, x, y, by: str(n.author).trim() || null,
        n: doc.thoughts.length + 1, h: h > 0 ? h : undefined, extra: rest(n, T_KEYS),
      });
      if (typeof n.group === 'string') hints.set(id, n.group);
    }
  }

  // A thought belongs to its hinted topic, or else to the smallest topic box around it.
  const secIds = new Set(doc.sections.map((s) => s.id));
  for (const t of doc.thoughts) {
    const hint = hints.get(t.id);
    if (hint !== undefined) changed = true;
    if (hint && secIds.has(hint)) {
      t.sid = hint;
      continue;
    }
    if (!placed(t)) continue;
    const cx = t.x + W / 2, cy = t.y + (t.h ?? 40) / 2;
    let area = Infinity;
    for (const [sid, r] of rects)
      if (cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h && r.w * r.h < area) {
        t.sid = sid;
        area = r.w * r.h;
      }
  }

  const tids = new Set(doc.thoughts.map((t) => t.id)), pairs = new Set<string>(), eids = new Set<string>();
  for (const e of edges) {
    if (!isObj(e)) continue;
    const from = str(e.fromNode), to = str(e.toNode);
    let id = str(e.id);
    if (!id || eids.has(id)) {
      id = 'e' + newId();
      changed = true;
    }
    eids.add(id);
    if (tids.has(from) && tids.has(to) && from !== to && !pairs.has(from + '>' + to)) {
      pairs.add(from + '>' + to);
      doc.links.push({ id, from, to, extra: rest(e, E_KEYS) });
    } else doc.extraEdges.push({ ...e, id });
  }

  if (placeMissing(doc)) changed = true;
  doc.seq = doc.thoughts.length;
  return { doc, changed };
}

// Gives a position to every thought and topic that came without one, in thinking order.
function placeMissing(m: Doc) {
  let count = 0;
  const outside = () => {
    const b = bounds(m);
    return b ? { x: b.x1 + 80, y: b.y0 } : { x: 0, y: 0 };
  };
  const byId = new Map(m.thoughts.map((t) => [t.id, t]));
  for (const t of m.thoughts) {
    if (placed(t)) continue;
    const parents = m.links.filter((l) => l.to === t.id).map((l) => byId.get(l.from)).filter((o): o is Thought => !!o && placed(o));
    const s = t.sid ? m.sections.find((q) => q.id === t.sid) : undefined;
    const mates = s ? m.thoughts.filter((o) => o.sid === s.id && placed(o)) : [];
    const parent = parents.find((o) => s && o.sid === s.id) ?? parents[0];
    let x: number, y: number;
    if (parent && (!s || parent.sid === s.id)) {
      // Next to the thought it follows.
      x = parent.x + W + 70;
      y = parent.y;
      if (!s) t.sid = parent.sid;
    } else if (s && mates.length) {
      // Under the topic's other thoughts.
      x = Math.min(...mates.map((o) => o.x));
      y = Math.max(...mates.map((o) => o.y + th(o))) + 28;
    } else if (s && placed(s)) {
      x = s.x + 24;
      y = s.y + 60;
    } else if (parent) {
      // First thought of a new topic: start it beside the topic it grew from.
      const ps = m.sections.find((q) => q.id === parent.sid);
      const r = ps ? secRect(m, ps) : { x: parent.x - 24, y: parent.y - 60, w: W + 48, h: 0 };
      x = r.x + r.w + 84;
      y = parent.y;
    } else {
      const f = outside();
      x = f.x + 24;
      y = f.y + 60;
    }
    const p = freeSpot(m, x, y);
    t.x = p.x;
    t.y = p.y;
    count++;
    if (s && !placed(s)) {
      s.x = t.x - 24;
      s.y = t.y - 60;
    }
  }
  for (const s of m.sections)
    if (!placed(s)) {
      const f = outside();
      s.x = f.x;
      s.y = f.y;
      count++;
    }
  return count;
}

const R = Math.round;

export function serializeCanvas(m: Doc): string {
  const nodes: unknown[] = [], ids = new Set<string>();
  for (const s of m.sections) {
    const r = secRect(m, s);
    const color = s.rawColor && colorIndex(s.rawColor) === s.c ? s.rawColor : TO_PRESET[s.c];
    ids.add(s.id);
    nodes.push({ ...s.extra, id: s.id, type: 'group', label: s.title, x: R(r.x), y: R(r.y), width: R(r.w), height: R(r.h), ...(color ? { color } : {}) });
  }
  for (const t of ordered(m)) {
    ids.add(t.id);
    nodes.push({ ...t.extra, id: t.id, type: 'text', text: joinText(t), x: R(t.x), y: R(t.y), width: W, height: R(th(t)), ...(t.by ? { author: t.by } : {}) });
  }
  for (const n of m.extraNodes) {
    nodes.push(n);
    if (isObj(n) && typeof n.id === 'string') ids.add(n.id);
  }
  const byId = new Map(m.thoughts.map((t) => [t.id, t]));
  const edges: unknown[] = [];
  for (const l of m.links) {
    const a = byId.get(l.from), b = byId.get(l.to);
    if (!a || !b) continue;
    const [fromSide, toSide] = sides(a, b);
    edges.push({ ...l.extra, id: l.id, fromNode: l.from, fromSide, toNode: l.to, toSide });
  }
  for (const e of m.extraEdges) if (isObj(e) && ids.has(str(e.fromNode)) && ids.has(str(e.toNode))) edges.push(e);
  return JSON.stringify({ nodes, edges }, null, '\t') + '\n';
}

// Three-way merge used when the file changes on disk while the map is open.
// Whatever the person changed since the last save wins; everything else comes from disk.
export function merge(base: Doc, ours: Doc, theirs: Doc): { doc: Doc; keptLocal: boolean } {
  const out: Doc = JSON.parse(JSON.stringify(theirs));
  let kept = false;
  function apply<T extends { id: string }>(b: T[], o: T[], list: T[], sig: (x: T) => string) {
    const bm = new Map(b.map((x) => [x.id, x])), om = new Map(o.map((x) => [x.id, x]));
    for (const [id, x] of om) {
      const bx = bm.get(id);
      if (bx && sig(bx) === sig(x)) continue;
      kept = true;
      const i = list.findIndex((y) => y.id === id);
      const copy = JSON.parse(JSON.stringify(x)) as T;
      if (i >= 0) list[i] = copy;
      else list.push(copy);
    }
    for (const id of bm.keys())
      if (!om.has(id)) {
        const i = list.findIndex((y) => y.id === id);
        if (i >= 0) {
          list.splice(i, 1);
          kept = true;
        }
      }
  }
  apply<Section>(base.sections, ours.sections, out.sections, (s) => JSON.stringify([s.title, s.c, s.x, s.y]));
  apply<Thought>(base.thoughts, ours.thoughts, out.thoughts, (t) => JSON.stringify([t.sid, t.text, t.note, t.x, t.y, t.by]));
  apply<Link>(base.links, ours.links, out.links, (l) => l.from + '>' + l.to);
  const sids = new Set(out.sections.map((s) => s.id)), tids = new Set(out.thoughts.map((t) => t.id));
  for (const t of out.thoughts) if (t.sid && !sids.has(t.sid)) t.sid = '';
  out.links = out.links.filter((l) => tids.has(l.from) && tids.has(l.to));
  out.thoughts.forEach((t, i) => (t.n = i + 1));
  out.seq = out.thoughts.length;
  return { doc: out, keptLocal: kept };
}
