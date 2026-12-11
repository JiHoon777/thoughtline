import type { Doc, Draft, Link, Section, Thought } from './model';

// Three-way merge used when the file changes on disk while the map is open.
// Whatever the person changed since the last save wins; everything else comes from disk.
export function merge(base: Doc, ours: Doc, theirs: Doc): { doc: Doc; keptLocal: boolean } {
  const out: Draft = JSON.parse(JSON.stringify(theirs));
  let kept = false;
  function apply<T extends { id: string }>(b: readonly T[], o: readonly T[], list: T[], sig: (x: T) => string) {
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
