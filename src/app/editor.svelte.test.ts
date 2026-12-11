// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Target } from '../canvas/gestures';
import { setText } from '../core/commands';
import { emptyDoc, thoughtOf, type Doc } from '../core/model';
import { DocStore } from '../core/store';
import { Editor } from './editor.svelte';

const card = (id: string): Target => ({ k: 'card', id });
const BLANK: Target = { k: 'blank' };
const FAR_AWAY = { x: 2000, y: 2000 };

function map(): Doc {
  const thought = (id: string, sid: string, x: number, y: number, n: number) => ({ id, sid, text: id, note: '', x, y, by: null, n, h: 60 });
  return {
    ...emptyDoc(),
    sections: [{ id: 'S', title: '주제', c: 0, x: 0, y: 0 }, { id: 'T', title: '다른 주제', c: 1, x: 0, y: 0 }],
    thoughts: [thought('a', 'S', 100, 100, 1), thought('b', 'S', 100, 300, 2), thought('c', 'T', 900, 100, 3)],
    seq: 3,
  };
}

function open(doc = map()) {
  const store = new DocStore(), say = vi.fn(), idle = vi.fn(), editor = new Editor(store, say, idle);
  store.open(doc);
  editor.locked = false;
  editor.width = 1280;
  editor.height = 800;
  let now = 0;
  const g = editor.gestures;
  const press = (target: Target, p = { x: 0, y: 0 }) => g.down(1, p, target);
  const release = (p = { x: 0, y: 0 }) => g.up(1, p, (now += 1000));
  const tap = (target: Target, p?: { x: number; y: number }) => (press(target, p), release(p));
  const drag = (target: Target, from: { x: number; y: number }, to: { x: number; y: number }) => {
    press(target, from);
    for (const k of [0.25, 0.5, 0.75, 1]) g.move(1, { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
    release(to);
  };
  const at = (id: string) => {
    const { x, y } = thoughtOf(store.doc, id)!;
    return { x, y };
  };
  const texts = () => store.doc.thoughts.map((t) => t.text);
  const write = (text: string) => (editor.typed(text), editor.finish());
  return { store, editor, g, say, idle, press, tap, drag, at, texts, write };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('끌기', () => {
  it('카드를 한 번 끌어 옮긴 것은 되돌리기 한 단계다', () => {
    const { store, drag, at } = open();
    drag(card('a'), { x: 110, y: 110 }, { x: 160, y: 130 });
    expect(at('a')).toEqual({ x: 150, y: 120 });
    store.undo();
    expect(at('a')).toEqual({ x: 100, y: 100 });
    expect(store.canUndo).toBe(false);
  });

  it('끄는 동안에는 화면에서만 움직이고, 놓아야 문서에 들어간다', () => {
    const { editor, g, press, at, store } = open();
    press(card('a'), { x: 110, y: 110 });
    g.move(1, { x: 160, y: 130 });
    expect(thoughtOf(editor.shown, 'a')).toMatchObject({ x: 150, y: 120 });
    expect(at('a')).toEqual({ x: 100, y: 100 });
    expect(store.canUndo).toBe(false);
    expect(editor.busy).toBe(true);
  });

  it('확대한 화면에서도 손이 간 만큼 움직인다', () => {
    const { editor, drag, at } = open();
    editor.cam = { x: 30, y: 10, z: 2 };
    drag(card('a'), { x: 240, y: 220 }, { x: 340, y: 260 });
    expect(at('a')).toEqual({ x: 150, y: 120 });
  });

  it('주제를 끌면 그 안의 생각이 함께 움직이고, 되돌리기 한 단계다', () => {
    const { store, drag, at } = open();
    drag({ k: 'topic', id: 'S' }, { x: 90, y: 50 }, { x: 140, y: 80 });
    expect([at('a'), at('b'), at('c')]).toEqual([{ x: 150, y: 130 }, { x: 150, y: 330 }, { x: 900, y: 100 }]);
    store.undo();
    expect([at('a'), at('b')]).toEqual([{ x: 100, y: 100 }, { x: 100, y: 300 }]);
    expect(store.canUndo).toBe(false);
  });

  it('다른 주제 위에 놓으면 그 주제로 옮기고, 자리까지 되돌리기 한 단계다', () => {
    const { store, drag, at, say } = open();
    drag(card('a'), { x: 110, y: 110 }, { x: 960, y: 130 });
    expect(thoughtOf(store.doc, 'a')!.sid).toBe('T');
    expect(say).toHaveBeenCalledWith('toast.moved', { name: '다른 주제' });
    store.undo();
    expect(thoughtOf(store.doc, 'a')!.sid).toBe('S');
    expect(at('a')).toEqual({ x: 100, y: 100 });
  });

  it('끌다가 둘째 손가락이 닿거나 시스템이 포인터를 가져가면 간 데까지 옮긴다', () => {
    for (const stop of ['finger', 'system']) {
      const { store, editor, g, press, at } = open();
      press(card('a'), { x: 110, y: 110 });
      g.move(1, { x: 160, y: 130 });
      if (stop === 'finger') g.down(2, { x: 300, y: 300 }, BLANK);
      else g.cancel(1);
      expect(at('a')).toEqual({ x: 150, y: 120 });
      expect(editor.busy).toBe(false);
      store.undo();
      expect(store.canUndo).toBe(false);
    }
  });

  it('빈 곳을 끌면 화면만 움직이고 고른 것은 그대로다', () => {
    const { editor, g, press, tap, store } = open();
    tap(card('a'));
    const before = editor.cam;
    press(BLANK, { x: 500, y: 500 });
    g.move(1, { x: 530, y: 480 });
    expect(editor.cam).toEqual({ ...before, x: before.x + 30, y: before.y - 20 });
    expect(editor.panelThought?.id).toBe('a');
    expect(store.canUndo).toBe(false);
  });

  it('누르고 있는 사이에 새 생각을 적기 시작하면, 그대로 끌어 놓아도 적던 것이 남는다', () => {
    for (const held of [BLANK, card('a')]) {
      const { editor, g, press, tap, texts, write, at } = open();
      tap(card('a'));
      press(held, { x: 110, y: 110 });
      editor.addToSelected();
      g.move(1, { x: 400, y: 400 });
      g.up(1, { x: 400, y: 400 }, 9000);
      write('적던 글');
      expect(texts()).toEqual(['a', 'b', 'c', '적던 글']);
      expect(at('a')).toEqual({ x: 100, y: 100 });
    }
  });

  it('선을 끄는 동안에는 옆 패널이 그대로 있다', () => {
    const { editor, g, press, tap } = open();
    tap(card('a'));
    press({ k: 'handle', id: 'a', mode: 'next' }, { x: 320, y: 130 });
    g.move(1, { x: 500, y: 600 });
    expect(editor.pulledLink).not.toBeNull();
    expect(editor.panelThought?.id).toBe('a');
  });

  it('놓았다는 소식이 오지 않아도 다음에 누르면 풀리고, 그다음 끌기는 제자리에서 시작한다', () => {
    const { editor, g, press, drag, at } = open();
    press(card('a'), { x: 110, y: 110 });
    g.move(1, { x: 160, y: 130 });
    press(BLANK, FAR_AWAY);
    expect(editor.busy).toBe(false);
    g.up(1, FAR_AWAY, 9000);
    expect(at('a')).toEqual({ x: 150, y: 120 });
    drag(card('a'), { x: 160, y: 130 }, { x: 170, y: 160 });
    expect(at('a')).toEqual({ x: 160, y: 150 });
  });

  it('제자리에 도로 놓으면 되돌릴 것이 생기지 않는다', () => {
    const { store, editor, g, press } = open();
    press(card('a'), { x: 110, y: 110 });
    g.move(1, { x: 160, y: 130 });
    g.move(1, { x: 110, y: 110 });
    g.up(1, { x: 110, y: 110 }, 0);
    expect(store.canUndo).toBe(false);
    expect(editor.busy).toBe(false);
  });

  it('손잡이를 다른 카드로 끌면 잇고, 빈 곳으로 끌면 이어진 새 생각을 적는다', () => {
    const { editor, store, drag, write } = open();
    const handle: Target = { k: 'handle', id: 'a', mode: 'next' };
    drag(handle, { x: 320, y: 130 }, { x: 1000, y: 130 });
    expect(store.doc.links).toMatchObject([{ from: 'a', to: 'c' }]);

    editor.cam = { x: 0, y: 0, z: 1 };
    drag(handle, { x: 320, y: 130 }, { x: 500, y: 600 });
    write('새 생각');
    const made = store.doc.thoughts.at(-1)!;
    expect(made.text).toBe('새 생각');
    expect(store.doc.links).toMatchObject([{ from: 'a', to: 'c' }, { from: 'a', to: made.id }]);
    store.undo();
    store.undo();
    expect(store.doc).toEqual(map());
  });

  it('손잡이를 제 카드에 도로 놓으면 아무 일도 없다', () => {
    const { store, editor, drag } = open();
    drag({ k: 'handle', id: 'a', mode: 'next' }, { x: 320, y: 130 }, { x: 200, y: 130 });
    expect(store.doc).toEqual(map());
    expect(editor.editing).toBeNull();
  });
});

describe('적기', () => {
  it('새 생각을 만들어 적은 것은 되돌리기 한 단계다', () => {
    const { store, editor, texts, write } = open();
    editor.next('a', 'next');
    write('새 생각');
    expect(texts()).toEqual(['a', 'b', 'c', '새 생각']);
    store.undo();
    expect(store.doc).toEqual(map());
    expect(store.canUndo).toBe(false);
  });

  it('적기 전의 새 생각은 문서에 없고, 빈 채로 끝내면 없던 일이 된다', () => {
    const { store, editor, write } = open();
    editor.next('a', 'next');
    expect(editor.shown.thoughts).toHaveLength(4);
    expect(store.doc.thoughts).toHaveLength(3);
    write('  \n ');
    expect(store.doc).toEqual(map());
    expect(store.canUndo).toBe(false);
    expect(editor.sel).toBeNull();
  });

  it('적던 새 생각을 되돌리면 그 생각만 없어진다. 빈 채였어도 앞서 한 일은 그대로다', () => {
    const { editor, store, texts } = open();
    store.apply(setText(store.doc, 'a', '앞서 고친 글'));
    for (const text of ['', '적던 글']) {
      editor.next('a', 'next');
      editor.typed(text);
      editor.undo();
      expect(editor.editing).toBeNull();
      expect(texts()).toEqual(['앞서 고친 글', 'b', 'c']);
    }
  });

  it('적던 채로 생각을 더하면, 적던 것을 끝내고 거기에 잇는다', () => {
    const { editor, store } = open(emptyDoc());
    editor.newTopic();
    editor.typed('운영체제');
    editor.newThought();
    editor.typed('프로세스');
    editor.newThought();
    editor.typed('스레드');
    editor.finish();
    expect(store.doc.sections.map((s) => s.title)).toEqual(['운영체제']);
    const [a, b] = store.doc.thoughts;
    expect([a.text, b.text]).toEqual(['프로세스', '스레드']);
    expect(store.doc.links).toMatchObject([{ from: a.id, to: b.id }]);
  });

  it('줄마다 앞뒤 빈칸과 빈 줄을 뺀다. 주제 이름은 한 줄로 만든다', () => {
    const { editor, store, texts, write } = open();
    editor.edit('thought', 'a');
    write('  첫 줄 \n\n 둘째 줄 ');
    expect(texts()[0]).toBe('첫 줄\n둘째 줄');
    editor.edit('topic', 'S');
    write(' 운영체제 \n 공부 ');
    expect(store.doc.sections[0].title).toBe('운영체제 공부');
  });

  it('있던 생각을 비우면 지우고, 되돌리면 돌아온다', () => {
    const { store, editor, texts, write } = open();
    editor.edit('thought', 'a');
    write('');
    expect(texts()).toEqual(['b', 'c']);
    store.undo();
    expect(texts()).toEqual(['a', 'b', 'c']);
  });

  it('있던 주제의 이름을 비우면 이름을 그대로 둔다', () => {
    const { store, editor, write } = open();
    editor.edit('topic', 'S');
    write(' ');
    expect(store.doc.sections[0].title).toBe('주제');
  });

  it('고치지 않고 끝내면 되돌릴 것이 생기지 않는다', () => {
    const { store, editor } = open();
    editor.edit('thought', 'a');
    editor.finish();
    expect(store.canUndo).toBe(false);
  });

  it('끝내며 이어 적으면 생각마다 한 단계다', () => {
    const { store, editor, texts } = open();
    editor.next('a', 'next');
    editor.typed('하나');
    editor.finishThen('next');
    editor.typed('둘');
    editor.finishThen('beside');
    editor.finish();
    expect(texts()).toEqual(['a', 'b', 'c', '하나', '둘']);
    store.undo();
    expect(texts()).toEqual(['a', 'b', 'c', '하나']);
    store.undo();
    expect(store.canUndo).toBe(false);
  });

  it('빈 지도에서 시작하면 주제와 첫 생각이 한 단계다. 첫 생각이 비면 주제만 남는다', () => {
    const { store, editor, texts, write } = open(emptyDoc());
    editor.start('운영체제');
    write('프로세스');
    expect(store.doc.sections.map((s) => s.title)).toEqual(['운영체제']);
    expect(texts()).toEqual(['프로세스']);
    store.undo();
    expect(store.doc).toEqual(emptyDoc());

    editor.start('네트워크');
    write('');
    expect(store.doc.sections.map((s) => s.title)).toEqual(['네트워크']);
    expect(texts()).toEqual([]);
  });

  it('화면의 다른 곳을 누르면 끝난다', () => {
    const { editor, texts, tap } = open();
    editor.edit('thought', 'a');
    editor.typed('고침');
    tap(BLANK, FAR_AWAY);
    expect(editor.editing).toBeNull();
    expect(texts()[0]).toBe('고침');
  });

  it('옆 패널에서 한 번에 적은 것은 한 단계고, 나갔다 와서 적은 것은 새 단계다', () => {
    const { store, editor, texts } = open();
    const first = {}, second = {};
    for (const text of ['a1', 'a12']) editor.writeDetail('a', 'text', text, first);
    for (const text of ['a123', 'a1234']) editor.writeDetail('a', 'text', text, second);
    store.undo();
    expect(texts()[0]).toBe('a12');
    store.undo();
    expect(texts()[0]).toBe('a');
    expect(store.canUndo).toBe(false);
  });
});

describe('누르기', () => {
  it('카드를 누르면 고르고, 고른 카드를 누르면 적는다', () => {
    const { editor, tap } = open();
    tap(card('a'));
    expect(editor.sel).toEqual({ kind: 'thought', id: 'a' });
    expect(editor.editing).toBeNull();
    tap(card('a'));
    expect(editor.editing).toMatchObject({ kind: 'thought', id: 'a' });
  });

  it('빈 곳을 누르면 고른 것을 놓는다', () => {
    const { editor, tap } = open();
    tap(card('a'));
    tap(BLANK, FAR_AWAY);
    expect(editor.sel).toBeNull();
  });

  it('빈 곳을 두 번 누르면 새 주제를, 주제 안을 두 번 누르면 새 생각을 적는다', () => {
    const { editor, g, store, write } = open();
    const twice = (p: { x: number; y: number }, now: number) => {
      for (const after of [0, 100]) {
        g.down(1, p, BLANK);
        g.up(1, p, now + after);
      }
    };
    twice({ x: 600, y: 600 }, 1000);
    expect(editor.editing).toMatchObject({ kind: 'topic' });
    write('새 주제');
    editor.cam = { x: 0, y: 0, z: 1 };
    twice({ x: 110, y: 250 }, 5000);
    write('새 생각');
    expect(store.doc.sections.at(-1)!.title).toBe('새 주제');
    expect(store.doc.thoughts.at(-1)).toMatchObject({ text: '새 생각', sid: 'S' });
  });

  it('멀리서 볼 때 주제를 누르면 그 주제로 다가간다', () => {
    const { editor, tap } = open();
    editor.cam = { x: 0, y: 0, z: 0.3 };
    tap(BLANK, { x: 110 * 0.3, y: 250 * 0.3 });
    expect(editor.cam.z).toBeGreaterThanOrEqual(0.6);
  });
});

describe('잠금과 다른 지도', () => {
  it('잠그면 적던 것을 끝내고, 그 뒤로는 고칠 수 없다', () => {
    const { store, editor, drag, texts } = open();
    editor.edit('thought', 'a');
    editor.typed('고침');
    editor.lock();
    expect(texts()[0]).toBe('고침');
    const doc = store.doc;
    editor.next('a', 'next');
    editor.edit('thought', 'a');
    editor.newTopic();
    editor.undo();
    drag(card('a'), { x: 110, y: 110 }, { x: 160, y: 130 });
    expect(store.doc).toBe(doc);
    expect(editor.editing).toBeNull();
  });

  it('다른 지도를 열면 적거나 끌던 것이 새 지도에 끼어들지 않는다', () => {
    const { store, editor, g, press } = open();
    press(card('a'), { x: 110, y: 110 });
    g.move(1, { x: 160, y: 130 });
    store.open(emptyDoc());
    g.up(1, { x: 160, y: 130 }, 0);
    expect(store.doc).toEqual(emptyDoc());
    expect(editor.busy).toBe(false);

    store.open(map());
    editor.next('a', 'next');
    editor.typed('적던 것');
    store.open(emptyDoc());
    editor.finish();
    expect(store.doc).toEqual(emptyDoc());
  });

  it('고른 것이 바깥에서 지워지면 놓는다', () => {
    const { store, editor, tap } = open();
    tap(card('a'));
    store.apply(setText(store.doc, 'b', '고침'), 'outside');
    expect(editor.sel?.id).toBe('a');
    store.apply({ ...store.doc, thoughts: store.doc.thoughts.slice(1) }, 'outside');
    expect(editor.sel).toBeNull();
  });
});

describe('재생', () => {
  it('생각한 순서대로 하나씩 보이고 끝에서 멈춘다', () => {
    const { editor } = open();
    editor.startReplay();
    const seen = () => ['a', 'b', 'c'].filter(editor.isShown).join('');
    expect([seen(), editor.nowId]).toEqual(['a', 'a']);
    vi.advanceTimersByTime(1700);
    expect([seen(), editor.nowId]).toEqual(['ab', 'b']);
    expect([editor.isReached('S'), editor.isReached('T')]).toEqual([true, false]);
    vi.advanceTimersByTime(1700 * 3);
    expect([seen(), editor.replay?.playing]).toEqual(['abc', false]);
  });

  it('넘기면 멈추고, 끝에서 다시 누르면 처음부터다', () => {
    const { editor } = open();
    editor.startReplay();
    editor.replayBy(1);
    expect(editor.replay).toMatchObject({ i: 1, playing: false });
    editor.replayBy(5);
    editor.toggleReplay();
    expect(editor.replay).toMatchObject({ i: 0, playing: true });
  });

  it('재생하는 동안에는 바쁘고 고칠 수 없다. 끝내면 미룬 일을 한다', () => {
    const { store, editor, idle, drag } = open();
    editor.startReplay();
    expect([editor.busy, editor.readOnly]).toEqual([true, true]);
    drag(card('a'), { x: 110, y: 110 }, { x: 160, y: 130 });
    expect(store.canUndo).toBe(false);
    idle.mockClear();
    editor.endReplay();
    expect(editor.busy).toBe(false);
    expect(idle).toHaveBeenCalled();
  });

  it('생각이 없으면 재생하지 않고 알린다', () => {
    const { editor, say } = open(emptyDoc());
    editor.startReplay();
    expect(editor.replay).toBeNull();
    expect(say).toHaveBeenCalledWith('toast.noReplay');
  });

  it('첫 생각을 적던 채로 재생하면 그 생각부터 재생한다', () => {
    const { editor } = open(emptyDoc());
    editor.start('운영체제');
    editor.typed('프로세스');
    editor.startReplay();
    expect(editor.replay?.order).toHaveLength(1);
  });
});
