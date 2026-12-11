import { describe, expect, it } from 'vitest';
import {
  addAt, addBeside, addInTopic, addLinked, addNext, addTopic, addTopicAt, link, moveTo, moveToTopic, moveTopic,
  removeThought, removeTopic, setColor, setNote, setText, setTitle, unlink,
} from './commands';
import { emptyDoc, type Doc } from './model';
import { DocStore, type From } from './store';

const mk = { heights: new Map<string, number>() };
const map = (): Doc => ({
  ...emptyDoc(),
  sections: [{ id: 'S', title: '주제', c: 0, x: 0, y: 0 }, { id: 'E', title: '빈 주제', c: 1, x: 900, y: 0 }],
  thoughts: ['a', 'b'].map((id, i) => ({ id, sid: 'S', text: id, note: '', x: i * 300, y: 0, by: null, n: i + 1 })),
  links: [{ id: 'ab', from: 'a', to: 'b' }],
  seq: 2,
});
function opened() {
  const store = new DocStore();
  store.open(map());
  return store;
}

const COMMANDS: [string, (d: Doc) => Doc][] = [
  ['오른쪽에 생각 더하기', (d) => addNext(d, 'a', mk)!.doc],
  ['아래에 생각 더하기', (d) => addBeside(d, 'b', mk)!.doc],
  ['주제 안에 생각 더하기', (d) => addInTopic(d, 'S', mk)!.doc],
  ['빈 곳에 생각 더하기', (d) => addAt(d, 'S', { x: 0, y: 0 }, mk).doc],
  ['선을 빈 곳에 놓기', (d) => addLinked(d, 'a', { x: 0, y: 500 }, mk)!.doc],
  ['주제 더하기', (d) => addTopic(d, '새 주제', { x: 0, y: 0 }, mk).doc],
  ['누른 자리에 주제 더하기', (d) => addTopicAt(d, { x: 0, y: 900 }, mk).doc],
  ['글 바꾸기', (d) => setText(d, 'a', '새 글')],
  ['메모 바꾸기', (d) => setNote(d, 'a', '새 메모')],
  ['주제 이름 바꾸기', (d) => setTitle(d, 'S', '새 이름')],
  ['색 바꾸기', (d) => setColor(d, 'S', 3)],
  ['카드 옮기기', (d) => moveTo(d, 'a', { x: 5, y: 5 })],
  ['다른 주제로 옮기기', (d) => moveToTopic(d, 'a', 'E')],
  ['주제 옮기기', (d) => moveTopic(d, 'S', 5, 5)],
  ['잇기', (d) => link(d, 'b', 'a')],
  ['생각 지우기', (d) => removeThought(d, 'a')],
  ['주제 지우기', (d) => removeTopic(d, 'S')],
  ['선 끊기', (d) => unlink(d, 'ab')],
];

describe('되돌리기', () => {
  it.each(COMMANDS)('%s: 명령 하나가 한 단계다', (_, command) => {
    const store = opened(), before = store.doc, after = command(before);
    store.apply(after);
    expect(store.doc).toBe(after);
    store.undo();
    expect(store.doc).toBe(before);
    expect(store.canUndo).toBe(false);
    store.redo();
    expect(store.doc).toBe(after);
    expect(store.canRedo).toBe(false);
  });

  it('바뀐 것이 없는 명령은 단계를 남기지 않는다', () => {
    const store = opened();
    store.apply(setText(store.doc, 'a', 'a'));
    expect(store.canUndo).toBe(false);
  });

  it('같은 step 으로 잇달아 한 변경은 한 단계다', () => {
    const store = opened(), before = store.doc, step = {};
    for (const note of ['ㅁ', '메', '메모']) store.apply(setNote(store.doc, 'a', note), 'person', step);
    store.undo();
    expect(store.doc).toBe(before);
    store.redo();
    expect(store.doc.thoughts[0].note).toBe('메모');
  });

  it('step 이 다르거나 사이에 다른 변경이 있으면 따로 센다', () => {
    const store = opened(), step = {};
    store.apply(setNote(store.doc, 'a', '하나'), 'person', step);
    store.apply(setText(store.doc, 'b', '바깥'), 'outside');
    store.apply(setNote(store.doc, 'a', '하나 둘'), 'person', step);
    store.undo();
    expect(store.doc.thoughts[0].note).toBe('하나');
    store.undo();
    expect(store.doc.thoughts[1].text).toBe('b');
  });

  it('되돌린 뒤 같은 step 으로 또 고쳐도 되돌린 것과 섞이지 않는다', () => {
    const store = opened(), step = {};
    store.apply(setNote(store.doc, 'a', '하나'), 'person', step);
    store.undo();
    const undone = store.doc;
    store.apply(setNote(store.doc, 'a', '둘'), 'person', step);
    store.undo();
    expect(store.doc).toBe(undone);
  });

  it('바깥에서 온 변경도 한 단계로 되돌린다', () => {
    const store = opened(), before = store.doc;
    store.apply(addInTopic(before, 'S', mk)!.doc, 'outside');
    store.undo();
    expect(store.doc).toBe(before);
  });

  it('새로 고치면 다시 하기가 사라진다', () => {
    const store = opened();
    store.apply(setText(store.doc, 'a', '하나'));
    store.undo();
    store.apply(setText(store.doc, 'a', '둘'));
    expect(store.canRedo).toBe(false);
  });

  it('다른 지도를 열면 앞 지도로 되돌아가지 않는다', () => {
    const store = opened();
    store.apply(setText(store.doc, 'a', '하나'));
    store.undo();
    store.open(emptyDoc());
    expect([store.canUndo, store.canRedo]).toEqual([false, false]);
  });

  it('백 단계까지 되돌린다', () => {
    const store = opened();
    for (let i = 0; i < 130; i++) store.apply(setText(store.doc, 'a', `글 ${i}`));
    let steps = 0;
    while (store.canUndo) {
      store.undo();
      steps++;
    }
    expect(steps).toBe(100);
    expect(store.doc.thoughts[0].text).toBe('글 29');
  });
});

describe('구독', () => {
  it('누가 바꿨는지 알린다. 되돌리기는 사람이 한 것이다', () => {
    const store = new DocStore(), seen: From[] = [];
    const stop = store.subscribe((from) => seen.push(from));
    store.open(map());
    store.apply(setText(store.doc, 'a', '하나'));
    store.apply(setText(store.doc, 'a', '둘'), 'outside');
    store.undo();
    store.redo();
    expect(seen).toEqual(['open', 'person', 'outside', 'person', 'person']);
    stop();
    store.undo();
    expect(seen).toHaveLength(5);
  });
});
