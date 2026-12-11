// Everything a person can do to a map. A command takes a Doc and returns a new one;
// when there is nothing to change it returns the Doc it was given.

import { freeSpot, secAt, secRect, th, type Heights, type Pt } from './geometry';
import { W, sectionOf, thoughtOf, uid, type Doc, type Section, type Thought } from './model';

// What a command needs to make something new.
export interface Maker {
  heights: Heights;
  newId?: () => string;
}

export interface Made {
  doc: Doc;
  id: string; // what was made
}

function freshId(m: Doc, prefix: string, newId: () => string = uid) {
  const others = [...m.extraNodes, ...m.extraEdges] as { id?: unknown }[];
  const taken = new Set<unknown>([...m.sections, ...m.thoughts, ...m.links, ...others].map((x) => x.id));
  let id = prefix + newId();
  while (taken.has(id)) id = prefix + newId();
  return id;
}

function add(m: Doc, sid: string, at: Pt, mk: Maker): Made {
  const id = freshId(m, 't', mk.newId), seq = m.seq + 1;
  const t: Thought = { id, sid, text: '', note: '', x: Math.round(at.x), y: Math.round(at.y), by: null, n: seq };
  return { doc: { ...m, seq, thoughts: [...m.thoughts, t] }, id };
}

// ---- adding

// To the right, following from the thought.
export function addNext(m: Doc, id: string, mk: Maker): Made | null {
  const a = thoughtOf(m, id);
  if (!a) return null;
  const made = add(m, a.sid, freeSpot(m, a.x + W + 70, a.y, mk.heights), mk);
  return { ...made, doc: link(made.doc, id, made.id, mk.newId) };
}

// Below, following from the same thought.
export function addBeside(m: Doc, id: string, mk: Maker): Made | null {
  const a = thoughtOf(m, id);
  if (!a) return null;
  const made = add(m, a.sid, freeSpot(m, a.x, a.y + th(a, mk.heights) + 28, mk.heights), mk);
  const parent = m.links.find((l) => l.to === id)?.from;
  return parent === undefined ? made : { ...made, doc: link(made.doc, parent, made.id, mk.newId) };
}

// Under the topic's other thoughts.
export function addInTopic(m: Doc, sid: string, mk: Maker): Made | null {
  const s = sectionOf(m, sid);
  if (!s) return null;
  const mates = m.thoughts.filter((t) => t.sid === sid);
  const x = mates.length ? Math.min(...mates.map((t) => t.x)) : s.x + 24;
  const y = mates.length ? Math.max(...mates.map((t) => t.y + th(t, mk.heights))) + 28 : s.y + 60;
  return add(m, sid, freeSpot(m, x, y, mk.heights), mk);
}

// At a point inside a topic.
export const addAt = (m: Doc, sid: string, p: Pt, mk: Maker): Made => add(m, sid, { x: p.x - W / 2, y: p.y - 22 }, mk);

// Where an arrow pulled out of a thought was let go.
export function addLinked(m: Doc, from: string, p: Pt, mk: Maker): Made | null {
  const a = thoughtOf(m, from);
  if (!a) return null;
  const made = add(m, secAt(m, p, mk.heights)?.id ?? a.sid, { x: p.x - 10, y: p.y - 24 }, mk);
  return { ...made, doc: link(made.doc, from, made.id, mk.newId) };
}

function topicAt(m: Doc, title: string, p: Pt, mk: Maker): Made {
  const used = (c: number) => m.sections.filter((s) => s.c === c).length;
  const s: Section = { id: freshId(m, 's', mk.newId), title, c: [0, 1, 2, 3, 4, 5].sort((a, b) => used(a) - used(b))[0], x: Math.round(p.x), y: Math.round(p.y) };
  return { doc: { ...m, sections: [...m.sections, s] }, id: s.id };
}

// Around a point, or to the right of the topics already there.
export function addTopic(m: Doc, title: string, center: Pt, mk: Maker): Made {
  let x = Math.round(center.x - 130);
  const y = Math.round(center.y - 70);
  for (let g = 0; g < 30; g++) {
    const r = m.sections.map((s) => secRect(m, s, mk.heights)).find((r) => x < r.x + r.w + 24 && r.x < x + 284 && y < r.y + r.h + 24 && r.y < y + 164);
    if (!r) break;
    x = r.x + r.w + 48;
  }
  return topicAt(m, title, { x, y }, mk);
}

// With its corner at a point.
export const addTopicAt = (m: Doc, p: Pt, mk: Maker): Made => topicAt(m, '', { x: p.x - 30, y: p.y - 30 }, mk);

// ---- changing

function setThought(m: Doc, id: string, patch: Partial<Thought>): Doc {
  const t = thoughtOf(m, id);
  if (!t || !differs(t, patch)) return m;
  return { ...m, thoughts: m.thoughts.map((o) => (o === t ? { ...t, ...patch } : o)) };
}

function setSection(m: Doc, id: string, patch: Partial<Section>): Doc {
  const s = sectionOf(m, id);
  if (!s || !differs(s, patch)) return m;
  return { ...m, sections: m.sections.map((o) => (o === s ? { ...s, ...patch } : o)) };
}

const differs = <T extends object>(x: T, patch: Partial<T>) => (Object.keys(patch) as (keyof T)[]).some((k) => x[k] !== patch[k]);

export const setText = (m: Doc, id: string, text: string) => setThought(m, id, { text });
export const setNote = (m: Doc, id: string, note: string) => setThought(m, id, { note });
export const setTitle = (m: Doc, sid: string, title: string) => setSection(m, sid, { title });
export const setColor = (m: Doc, sid: string, c: number) => setSection(m, sid, { c });

export const moveTo = (m: Doc, id: string, p: Pt) => setThought(m, id, { x: Math.round(p.x), y: Math.round(p.y) });
export const moveToTopic = (m: Doc, id: string, sid: string) => setThought(m, id, { sid });

// A topic takes its thoughts along.
export function moveTopic(m: Doc, sid: string, dx: number, dy: number): Doc {
  if (!dx && !dy) return m;
  const move = <T extends Pt>(o: T): T => ({ ...o, x: Math.round(o.x + dx), y: Math.round(o.y + dy) });
  return {
    ...m,
    sections: m.sections.map((s) => (s.id === sid ? move(s) : s)),
    thoughts: m.thoughts.map((t) => (t.sid === sid ? move(t) : t)),
  };
}

export function link(m: Doc, from: string, to: string, newId?: () => string): Doc {
  if (from === to || m.links.some((l) => l.from === from && l.to === to)) return m;
  return { ...m, links: [...m.links, { id: freshId(m, 'l', newId), from, to }] };
}

// ---- deleting

function removeThoughts(m: Doc, gone: (t: Thought) => boolean): Doc {
  const ids = new Set(m.thoughts.filter(gone).map((t) => t.id));
  if (!ids.size) return m;
  return { ...m, thoughts: m.thoughts.filter((t) => !ids.has(t.id)), links: m.links.filter((l) => !ids.has(l.from) && !ids.has(l.to)) };
}

export const removeThought = (m: Doc, id: string) => removeThoughts(m, (t) => t.id === id);

// With the thoughts in it.
export function removeTopic(m: Doc, sid: string): Doc {
  if (!sectionOf(m, sid)) return m;
  const left = removeThoughts(m, (t) => t.sid === sid);
  return { ...left, sections: left.sections.filter((s) => s.id !== sid) };
}

export function unlink(m: Doc, id: string): Doc {
  return m.links.some((l) => l.id === id) ? { ...m, links: m.links.filter((l) => l.id !== id) } : m;
}
