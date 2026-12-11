// The map model.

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
  h?: number; // the height in the file
  extra?: Extra;
}

export interface Link {
  id: string;
  from: string;
  to: string;
  extra?: Extra;
}

// Never changed once made: a command makes a new one that shares what stayed the same.
export interface Doc {
  readonly sections: readonly Readonly<Section>[];
  readonly thoughts: readonly Readonly<Thought>[];
  readonly links: readonly Readonly<Link>[];
  readonly seq: number;
  // Nodes and edges this app does not draw (files, web links, edges to them).
  // They are kept as they were and written back untouched.
  readonly extraNodes: readonly Readonly<Extra>[];
  readonly extraEdges: readonly Readonly<Extra>[];
}

type Writable<T> = { -readonly [K in keyof T]: T[K] };

// A map still being put together.
export type Draft = { -readonly [K in keyof Doc]: Doc[K] extends readonly (infer T)[] ? Writable<T>[] : Doc[K] };

export const emptyDoc = (): Draft => ({ sections: [], thoughts: [], links: [], seq: 0, extraNodes: [], extraEdges: [] });

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const ordered = (m: Doc) => [...m.thoughts].sort((a, b) => a.n - b.n);
export const thoughtOf = (m: Doc, id: string) => m.thoughts.find((t) => t.id === id);
export const sectionOf = (m: Doc, id: string) => m.sections.find((s) => s.id === id);
