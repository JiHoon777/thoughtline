// Holds the open map and what can be undone. Every change to the map goes through apply.

import { emptyDoc, type Doc } from './model';

// Who changed the map: the person, someone outside the app, or nobody (another map was opened).
export type From = 'person' | 'outside' | 'open';

const STEPS = 100;

export class DocStore {
  private now = emptyDoc();
  private past: Doc[] = [];
  private future: Doc[] = [];
  private step: object | undefined;
  private subs = new Set<(from: From) => void>();

  get doc() {
    return this.now;
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }

  subscribe(fn: (from: From) => void) {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  }

  // Shows another map: nothing done before can be undone.
  open(doc: Doc) {
    this.past = [];
    this.future = [];
    this.set(doc, 'open');
  }

  // One change is one step to undo. Changes in a row that pass the same step are undone together.
  apply(doc: Doc, from: Exclude<From, 'open'> = 'person', step?: object) {
    if (doc === this.now) return;
    if (!step || step !== this.step) this.past = [...this.past, this.now].slice(-STEPS);
    this.future = [];
    this.set(doc, from, step);
  }

  undo() {
    this.travel(this.past, this.future);
  }
  redo() {
    this.travel(this.future, this.past);
  }

  private travel(from: Doc[], to: Doc[]) {
    const doc = from.pop();
    if (!doc) return;
    to.push(this.now);
    this.set(doc, 'person');
  }

  private set(doc: Doc, from: From, step?: object) {
    this.now = doc;
    this.step = step;
    for (const fn of this.subs) fn(from);
  }
}
