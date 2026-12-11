// Tells what the fingers or the mouse do on the stage: tap, drag or pinch. It knows nothing of the DOM.

import type { Pt } from '../core/geometry';

// What was under the pointer when it went down.
export type Target =
  | { k: 'blank' }
  | { k: 'text' } // the text being edited
  | { k: 'card' | 'topic' | 'link'; id: string }
  | { k: 'handle'; id: string; mode: 'next' | 'beside' };

export interface Handlers {
  // Returns whether this may become a tap or a drag.
  press(target: Target): boolean;
  tap(target: Target, p: Pt, double: boolean): void;
  drag(target: Target, from: Pt, to: Pt): void;
  drop(target: Target, from: Pt, to: Pt): void;
  // The press ended as neither: the system took the pointer away, a second finger came down, or the browser never said it ended.
  abort(): void;
  pinch(from: [Pt, Pt], to: [Pt, Pt], starting: boolean): void;
}

const DRAG_PX = 4;
const DOUBLE = { ms: 400, px: 24 };

const far = (a: Pt, b: Pt, px: number) => Math.hypot(a.x - b.x, a.y - b.y) >= px;

export class Gestures {
  private fingers = new Map<number, Pt>();
  private held: { target: Target; from: Pt; dragging: boolean } | null = null;
  private pinching: [Pt, Pt] | null = null;
  private lastTap: { at: number; p: Pt } | null = null;

  constructor(private on: Handlers) {}

  down(finger: number, p: Pt, target: Target) {
    this.fingers.set(finger, p);
    if (this.held) this.on.abort();
    this.held = null;
    if (this.fingers.size === 2) {
      this.pinching = this.two();
      this.on.pinch(this.pinching, this.pinching, true);
    } else if (this.fingers.size === 1 && this.on.press(target)) this.held = { target, from: p, dragging: false };
  }

  move(finger: number, p: Pt) {
    if (!this.fingers.has(finger)) return;
    this.fingers.set(finger, p);
    if (this.pinching && this.fingers.size >= 2) this.on.pinch(this.pinching, this.two(), false);
    const h = this.held;
    if (!h) return;
    h.dragging ||= far(h.from, p, DRAG_PX);
    if (h.dragging) this.on.drag(h.target, h.from, p);
  }

  up(finger: number, p: Pt, now: number) {
    const h = this.release(finger);
    if (!h) return;
    if (h.dragging) this.on.drop(h.target, h.from, p);
    else this.on.tap(h.target, p, h.target.k !== 'handle' && this.isDouble(p, now));
  }

  cancel(finger: number) {
    if (this.release(finger)) this.on.abort();
  }

  private release(finger: number) {
    if (!this.fingers.delete(finger)) return null;
    if (this.fingers.size < 2) this.pinching = null;
    const h = this.held;
    this.held = null;
    return h;
  }

  private two() {
    const [a, b] = this.fingers.values();
    return [a, b] as [Pt, Pt];
  }

  private isDouble(p: Pt, now: number) {
    const l = this.lastTap, double = !!l && now - l.at < DOUBLE.ms && !far(l.p, p, DOUBLE.px);
    this.lastTap = double ? null : { at: now, p };
    return double;
  }
}
