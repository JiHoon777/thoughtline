import { describe, expect, it } from 'vitest';
import type { Rect } from '../core/geometry';
import { fit, fitTopic, focus, follow, pan, pinch, reveal, toMap, toScreen, viewCenter, zoomAt, type Camera } from './camera';

const DESK = { w: 1280, h: 800 }, PHONE = { w: 375, h: 700 };
const CAM: Camera = { x: 40, y: -30, z: 0.5 };
const onScreen = (c: Camera, r: Rect) => ({ ...toScreen(c, r), w: r.w * c.z, h: r.h * c.z });
const middle = (c: Camera, r: Rect) => toScreen(c, { x: r.x + r.w / 2, y: r.y + r.h / 2 });

describe('좌표 바꾸기', () => {
  it('화면 좌표와 지도 좌표를 오간다', () => {
    expect(toMap(CAM, { x: 140, y: 70 })).toEqual({ x: 200, y: 200 });
    expect(toScreen(CAM, { x: 200, y: 200 })).toEqual({ x: 140, y: 70 });
  });

  it('화면을 민 만큼 움직인다', () => {
    expect(pan(CAM, 10, -5)).toEqual({ x: 50, y: -35, z: 0.5 });
  });
});

describe('확대', () => {
  it('가리킨 점은 제자리에 있다', () => {
    const p = { x: 300, y: 200 }, before = toMap(CAM, p), c = zoomAt(CAM, p, 1.25);
    expect(c.z).toBe(1.25);
    expect(toMap(c, p)).toEqual(before);
  });

  it.each([[0.01, 0.15], [9, 2.5]])('%s 배를 달라고 하면 %s 배에서 멈춘다', (want, got) => {
    expect(zoomAt(CAM, { x: 0, y: 0 }, want).z).toBe(got);
  });

  it('두 손가락을 벌리면 그만큼 커지고, 손가락 사이의 점이 따라온다', () => {
    const from: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 100, y: 100 }, { x: 200, y: 100 }];
    const c = pinch(CAM, from, [{ x: 100, y: 150 }, { x: 300, y: 150 }]);
    expect(c.z).toBe(1);
    expect(toMap(c, { x: 200, y: 150 })).toEqual(toMap(CAM, { x: 150, y: 100 }));
  });

  it('두 손가락이 같은 점에서 시작해도 계산이 깨지지 않는다', () => {
    const c = pinch(CAM, [{ x: 100, y: 100 }, { x: 100, y: 100 }], [{ x: 100, y: 100 }, { x: 120, y: 100 }]);
    expect(Object.values(c).every(Number.isFinite)).toBe(true);
  });
});

describe('맞추기', () => {
  it('빈 지도는 원점을 화면 가운데에 둔다', () => {
    expect(fit(null, DESK, true)).toEqual({ x: 640, y: 400, z: 1 });
  });

  it('작은 지도는 가운데에 두고, 조금만 키운다', () => {
    const r = { x: 500, y: 500, w: 200, h: 100 }, c = fit(r, DESK, false);
    expect(c.z).toBe(1.05);
    expect(middle(c, r)).toEqual({ x: 640, y: 28 + (800 - 28 - 84) / 2 });
  });

  it('큰 지도도 화면 안에 다 들어온다', () => {
    const r = { x: -3000, y: 200, w: 6000, h: 1500 }, s = onScreen(fit(r, DESK, false), r);
    expect(s.x).toBeGreaterThanOrEqual(40 - 1e-6);
    expect(s.x + s.w).toBeLessThanOrEqual(1280 - 40 + 1e-6);
    expect(s.y).toBeGreaterThanOrEqual(28);
    expect(s.y + s.h).toBeLessThanOrEqual(800 - 84);
  });

  it.each([['데스크톱', DESK, 0.8, 40, 28], ['휴대폰', PHONE, 0.72, 16, 16]] as const)(
    '%s: 다 담으면 글이 안 읽힐 만큼 큰 지도는 왼쪽 위부터 읽을 크기로 보인다',
    (_, view, z, x, y) => {
      const r = { x: 1000, y: 2000, w: 6000, h: 4000 }, c = fit(r, view, true);
      expect(c.z).toBe(z);
      expect(toScreen(c, r).x).toBeCloseTo(x);
      expect(toScreen(c, r).y).toBeCloseTo(y);
    },
  );

  it('주제 하나를 화면 가운데에, 읽을 만한 크기로 맞춘다', () => {
    const small = { x: 0, y: 0, w: 260, h: 140 }, big = { x: 0, y: 0, w: 9000, h: 900 };
    expect(fitTopic(small, DESK).z).toBe(1.1);
    expect(middle(fitTopic(small, DESK), small)).toEqual({ x: 640, y: 370 });
    expect(fitTopic(big, DESK).z).toBe(0.6);
  });
});

describe('따라가기', () => {
  const at = (x: number, y: number) => ({ x, y, w: 220, h: 60 });
  const home: Camera = { x: 0, y: 0, z: 1 };

  it('이미 잘 보이는 카드면 움직이지 않는다', () => {
    expect(reveal(home, at(300, 300), DESK, false)).toBe(home);
  });

  it.each([
    ['오른쪽', at(1200, 300), { x: 1280 - 24 - 1420, y: 0 }],
    ['왼쪽', at(-100, 300), { x: 124, y: 0 }],
    ['위', at(300, -50), { x: 0, y: 74 }],
    ['아래 도구막대', at(300, 760), { x: 0, y: 800 - 90 - 820 }],
  ])('%s에 가린 카드는 보일 만큼만 움직인다', (_, r, moved) => {
    expect(reveal(home, r, DESK, false)).toEqual({ ...moved, z: 1 });
  });

  it('옆 패널이 열려 있으면 패널에 가리지 않게 한다. 휴대폰에서는 패널이 아래에 있다', () => {
    const desk = onScreen(reveal(home, at(1000, 300), DESK, true), at(1000, 300));
    expect(desk.x + desk.w).toBe(1280 - 376);
    const phone = onScreen(reveal(home, at(50, 400), PHONE, true), at(50, 400));
    expect(phone.y + phone.h).toBeCloseTo(700 * 0.4);
  });

  it('다른 생각으로 건너뛰면 패널이 비워 둔 자리 가운데에 둔다', () => {
    const r = at(900, 900);
    expect(middle(focus(CAM, r, DESK, false), r)).toEqual({ x: 640, y: 400 });
    expect(middle(focus(CAM, r, DESK, true), r)).toEqual({ x: (1280 - 364) / 2, y: 400 });
    expect(middle(focus(CAM, r, PHONE, true), r).y).toBeCloseTo((700 * 0.42) / 2);
    expect(focus(CAM, r, DESK, true).z).toBe(CAM.z);
  });

  it('재생하는 카드는 가운데에 읽을 만한 크기로 둔다', () => {
    const r = at(900, 900);
    expect(middle(follow(CAM, r, DESK), r)).toEqual({ x: 640, y: 355 });
    expect(follow(CAM, r, DESK).z).toBe(0.85);
    expect(follow({ ...CAM, z: 2 }, r, DESK).z).toBe(1.2);
    expect(follow({ ...CAM, z: 1 }, r, DESK).z).toBe(1);
  });

  it('새것을 놓을 자리는 패널이 비워 둔 화면 가운데의 조금 위다', () => {
    expect(viewCenter(home, DESK, false)).toEqual({ x: 640, y: 360 });
    expect(viewCenter(home, DESK, true)).toEqual({ x: 458, y: 360 });
    expect(viewCenter(home, PHONE, true).x).toBe(187.5);
  });
});
