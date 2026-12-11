import { describe, expect, it } from 'vitest';
import { Gestures, type Target } from './gestures';

const CARD: Target = { k: 'card', id: 'a' }, BLANK: Target = { k: 'blank' };
const P = (x: number, y = 0) => ({ x, y });

function stage(press: (t: Target) => boolean = () => true) {
  const seen: unknown[] = [];
  const name = (t: Target) => ('id' in t ? t.id : t.k);
  const g = new Gestures({
    press,
    tap: (t, p, double) => seen.push([double ? 'double' : 'tap', name(t), p.x]),
    drag: (t, from, to) => seen.push(['drag', name(t), from.x, to.x]),
    drop: (t, from, to) => seen.push(['drop', name(t), from.x, to.x]),
    abort: () => seen.push(['abort']),
    pinch: (_, to, starting) => seen.push([starting ? 'pinch start' : 'pinch', to[0].x, to[1].x]),
  });
  const tap = (x: number, now: number) => {
    g.down(1, P(x), BLANK);
    g.up(1, P(x), now);
  };
  return { g, seen, tap };
}

describe('손짓', () => {
  it('눌렀다 떼면 누르기다. 4px 안에서 흔들려도 그렇다', () => {
    const { g, seen } = stage();
    g.down(1, P(100), CARD);
    g.move(1, P(103));
    g.up(1, P(103), 0);
    expect(seen).toEqual([['tap', 'a', 103]]);
  });

  it('4px 넘게 움직이면 끌기고, 처음 자리로 돌아와도 끌기다', () => {
    const { g, seen } = stage();
    g.down(1, P(100), CARD);
    g.move(1, P(104));
    g.move(1, P(100));
    g.up(1, P(101), 0);
    expect(seen).toEqual([['drag', 'a', 100, 104], ['drag', 'a', 100, 100], ['drop', 'a', 100, 101]]);
  });

  it('누른 것을 받지 않으면 아무 일도 없다', () => {
    const { g, seen } = stage(() => false);
    g.down(1, P(100), CARD);
    g.move(1, P(200));
    g.up(1, P(200), 0);
    expect(seen).toEqual([]);
  });

  it('같은 자리를 빠르게 두 번 누르면 두 번 누르기고, 세 번째는 새로 센다', () => {
    const { seen, tap } = stage();
    tap(100, 1000);
    tap(110, 1300);
    tap(110, 1500);
    expect(seen.map((s) => (s as string[])[0])).toEqual(['tap', 'double', 'tap']);
  });

  it('늦거나 멀면 두 번 누르기가 아니다', () => {
    const { seen, tap } = stage();
    tap(100, 1000);
    tap(100, 1400);
    tap(130, 1500);
    expect(seen.map((s) => (s as string[])[0])).toEqual(['tap', 'tap', 'tap']);
  });

  it('손잡이를 누른 것은 두 번 누르기로 세지 않는다', () => {
    const { g, seen, tap } = stage();
    for (const now of [1000, 1100]) {
      g.down(1, P(100), { k: 'handle', id: 'a', mode: 'next' });
      g.up(1, P(100), now);
    }
    tap(100, 1200);
    expect(seen.map((s) => (s as string[])[0])).toEqual(['tap', 'tap', 'tap']);
  });

  it('떼었다는 소식이 오지 않았으면, 다음에 누를 때 앞의 것을 그만둔다', () => {
    const { g, seen } = stage();
    g.down(1, P(100), CARD);
    g.move(1, P(120));
    g.down(1, P(300), BLANK);
    g.up(1, P(300), 0);
    expect(seen).toEqual([['drag', 'a', 100, 120], ['abort'], ['tap', 'blank', 300]]);
  });

  it('끌다가 둘째 손가락이 닿으면 끌기를 그만두고 두 손가락 확대가 된다', () => {
    const { g, seen } = stage();
    g.down(1, P(100), CARD);
    g.move(1, P(120));
    g.down(2, P(300), BLANK);
    g.move(2, P(400));
    g.up(2, P(400), 0);
    g.move(1, P(150));
    g.up(1, P(150), 0);
    expect(seen).toEqual([['drag', 'a', 100, 120], ['abort'], ['pinch start', 120, 300], ['pinch', 120, 400]]);
  });

  it('시스템이 포인터를 가져가면 그만둔다', () => {
    const { g, seen } = stage();
    g.down(1, P(100), CARD);
    g.move(1, P(120));
    g.cancel(1);
    g.move(1, P(150));
    expect(seen).toEqual([['drag', 'a', 100, 120], ['abort']]);
  });

  it('캔버스에서 누르지 않은 포인터는 보지 않는다', () => {
    const { g, seen } = stage();
    g.move(1, P(120));
    g.up(1, P(120), 0);
    g.cancel(1);
    expect(seen).toEqual([]);
  });
});
