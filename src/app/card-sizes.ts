// How tall the cards on the screen are.

import type { Attachment } from 'svelte/attachments';

export class CardSizes {
  private cards = new Map<Element, string>();
  private heights = new Map<string, number>();
  private observer: ResizeObserver | undefined;

  constructor(private report: (heights: ReadonlyMap<string, number>) => void) {}

  track(id: string): Attachment<HTMLElement> {
    return (el) => {
      this.observer ??= new ResizeObserver((entries) => this.update(entries.map((e) => e.target)));
      this.cards.set(el, id);
      this.observer.observe(el);
      return () => {
        this.observer!.unobserve(el);
        this.cards.delete(el);
        this.heights.delete(id);
      };
    };
  }

  // Measures every card now, instead of when the browser next draws.
  read() {
    this.update([...this.cards.keys()]);
  }

  private update(els: Element[]) {
    let changed = false;
    for (const el of els) {
      const id = this.cards.get(el), h = (el as HTMLElement).offsetHeight;
      if (id === undefined || !h || this.heights.get(id) === h) continue;
      this.heights.set(id, h);
      changed = true;
    }
    if (changed) this.report(new Map(this.heights));
  }
}
