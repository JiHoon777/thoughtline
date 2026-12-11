// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addInTopic, addTopic, removeThought, setText } from '../core/commands';
import { parseCanvas, serializeCanvas } from '../core/format';
import { emptyDoc, type Doc } from '../core/model';
import { DocStore } from '../core/store';
import { MemoryFolder, STORAGE_KEY } from '../platform/memory';
import { Session, type SessionEvent, type Starter } from './session';

const BROKEN = '{"nodes": [';

function doc(...texts: string[]): Doc {
  const thoughts = texts.map((text, i) => ({ id: text, sid: 'S', text, note: '', x: i * 300, y: 0, by: null, n: i + 1, h: 60 }));
  return { ...emptyDoc(), sections: [{ id: 'S', title: '주제', c: 0, x: 0, y: 0 }], thoughts, seq: texts.length };
}
const file = (...texts: string[]) => serializeCanvas(doc(...texts));
const texts = (d: Doc) => d.thoughts.map((t) => t.text);

const STARTER: Starter = { files: { 'AGENTS.md': '규칙' }, map: () => ({ name: '둘러보기', doc: doc('안내') }), untitled: () => '새 지도' };

const files = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, string>;
const saved = (map: string) => texts(parseCanvas(files()[`${map}.canvas`]).doc);
const put = (text: Record<string, string>) => localStorage.setItem(STORAGE_KEY, JSON.stringify(text));

function outside(change: (f: Record<string, string>) => void) {
  const oldValue = localStorage.getItem(STORAGE_KEY), now = files();
  change(now);
  put(now);
  window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, oldValue, newValue: JSON.stringify(now) }));
}
const unnoticed = (map: string, text: string) => put({ ...files(), [`${map}.canvas`]: text });

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const settle = () => wait(2000);

async function start(maps: Record<string, string> = { 가: file('하나', '둘') }, last: string | null = null, fs = new MemoryFolder()) {
  put(Object.fromEntries(Object.entries(maps).map(([name, text]) => [`${name}.canvas`, text])));
  const store = new DocStore(), events: SessionEvent[] = [], screen = { busy: false, heights: new Map<string, number>() };
  const session = new Session(store, { isBusy: () => screen.busy, heights: () => screen.heights }, (e) => void (e.k !== 'state' && events.push(e)));
  const ready = session.useFolder(fs, STARTER, last);
  await settle();
  await ready;
  events.length = 0;
  const edit = (change: (d: Doc) => Doc) => store.apply(change(store.doc));
  const addMine = (text: string) => edit((d) => {
    const made = addInTopic(d, 'S', { heights: new Map() })!;
    return setText(made.doc, made.id, text);
  });
  return { session, store, events, screen, fs, edit, addMine };
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('폴더와 지도 열기', () => {
  it('빈 폴더에는 시작 지도를 만들어 연다', async () => {
    const { session, store } = await start({});
    expect(session.map).toBe('둘러보기');
    expect(texts(store.doc)).toEqual(['안내']);
    expect(saved('둘러보기')).toEqual(['안내']);
  });

  it('마지막에 연 지도를 연다. 그 지도가 없으면 첫 지도를 연다', async () => {
    const maps = { 가: file('하나'), 나: file('둘') };
    expect((await start(maps, '나')).session.map).toBe('나');
    expect((await start(maps, '없음')).session.map).toBe('가');
  });

  it('진짜 폴더에는 에이전트 규칙 파일을 두고, 사람이 고친 것은 그대로 둔다', async () => {
    const desktop = () => Object.assign(new MemoryFolder(), { kind: 'desktop' }) as unknown as MemoryFolder;
    await start({}, null, desktop());
    expect(files()['AGENTS.md']).toBe('규칙');
    const kept = desktop();
    put({ 'AGENTS.md': '내 규칙' });
    const session = new Session(new DocStore(), { isBusy: () => false, heights: () => new Map() }, () => {});
    await session.useFolder(kept, STARTER, null);
    expect(files()['AGENTS.md']).toBe('내 규칙');
  });

  it('다른 지도를 열면 앞 지도에 한 변경을 먼저 저장하고, 앞 지도로 되돌아가지 않는다', async () => {
    const { session, store, events, addMine } = await start({ 가: file('하나'), 나: file('둘') });
    addMine('셋');
    await session.openMap('나');
    expect(saved('가')).toEqual(['하나', '셋']);
    expect(texts(store.doc)).toEqual(['둘']);
    expect(store.canUndo).toBe(false);
    expect(events).toEqual([{ k: 'opened', created: false }]);
  });

  it('다른 지도를 여는 동안 앞 지도에 한 변경도 저장한다', async () => {
    const { session, addMine } = await start({ 가: file('하나'), 나: BROKEN });
    const opening = session.openMap('나');
    await wait(100);
    addMine('셋');
    await settle();
    await opening;
    expect(session.map).toBe('나');
    expect(saved('가')).toEqual(['하나', '셋']);
  });

  it('폴더에 없는 지도를 열라고 하면 지금 지도를 그대로 둔다', async () => {
    const { session, store, events } = await start();
    await session.openMap('없음');
    expect(events).toEqual([{ k: 'missing', name: '없음' }]);
    expect(session.map).toBe('가');
    expect(texts(store.doc)).toEqual(['하나', '둘']);
  });

  it('좌표 없이 적힌 지도를 열면 자리를 정해 저장한다', async () => {
    await start({ 가: JSON.stringify({ nodes: [{ id: 'a', type: 'text', text: '에이전트' }] }) });
    expect(JSON.parse(files()['가.canvas']).nodes[0]).toMatchObject({ text: '에이전트', x: 24, y: 60 });
  });

  it('새 지도를 만들어 연다. 이름이 있으면 번호를 붙인다', async () => {
    const { session, events } = await start({ '새 지도': file('하나'), '새 지도 2': file('둘') });
    await session.newMap();
    expect(session.map).toBe('새 지도 3');
    expect(session.names).toContain('새 지도 3');
    expect(events).toEqual([{ k: 'opened', created: true }]);
  });
});

describe('이름 바꾸기', () => {
  it('저장할 것을 저장하고 파일 이름을 바꾼다. 그 뒤의 변경은 새 이름에 저장한다', async () => {
    const { session, addMine } = await start();
    addMine('셋');
    await session.rename('나');
    expect(Object.keys(files())).toEqual(['나.canvas']);
    expect(session.names).toEqual(['나']);
    addMine('넷');
    await settle();
    expect(saved('나')).toEqual(['하나', '둘', '셋', '넷']);
  });

  it('다른 지도의 이름이면 바꾸지 않고 알린다. 대소문자만 달라도 그렇다', async () => {
    const { session, events } = await start({ 가: file('하나'), Map: file('둘') }, '가');
    await session.rename('map');
    expect(events).toEqual([{ k: 'taken', name: 'map' }]);
    expect(session.map).toBe('가');
  });

  it('바꾸지 못하면 알리고 옛 이름을 그대로 쓴다', async () => {
    const { session, events, fs } = await start();
    vi.spyOn(fs, 'rename').mockRejectedValue(new Error('잠김'));
    await session.rename('나');
    expect(events).toMatchObject([{ k: 'failed', what: 'rename' }]);
    expect(session.map).toBe('가');
  });
});

describe('저장 예약', () => {
  it('고치고 0.3초 뒤에 저장한다. 잇달아 고치면 마지막에서 0.3초 뒤다', async () => {
    const { fs, edit } = await start();
    const write = vi.spyOn(fs, 'write');
    edit((d) => setText(d, '하나', '하나 1'));
    await wait(200);
    edit((d) => setText(d, '하나', '하나 2'));
    await wait(299);
    expect(write).not.toHaveBeenCalled();
    await wait(1);
    expect(saved('가')).toEqual(['하나 2', '둘']);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('카드 높이는 화면에서 잰 값으로 저장한다', async () => {
    const { screen, edit } = await start();
    screen.heights = new Map([['하나', 123]]);
    edit((d) => setText(d, '둘', '둘 2'));
    await settle();
    expect(JSON.parse(files()['가.canvas']).nodes.find((n: { id: string }) => n.id === '하나').height).toBe(123);
  });

  it('바뀐 것이 없으면 쓰지 않는다', async () => {
    const { fs, edit, store } = await start();
    const write = vi.spyOn(fs, 'write');
    edit((d) => setText(d, '하나', '고침'));
    store.undo();
    await settle();
    expect(write).not.toHaveBeenCalled();
  });

  it('저장하지 못하면 알리고, 다음에 고칠 때 함께 저장한다', async () => {
    const { fs, events, addMine } = await start();
    vi.spyOn(fs, 'write').mockRejectedValueOnce(new Error('디스크가 꽉 참'));
    addMine('셋');
    await settle();
    expect(events).toMatchObject([{ k: 'failed', what: 'save' }]);
    addMine('넷');
    await settle();
    expect(saved('가')).toEqual(['하나', '둘', '셋', '넷']);
  });

  it('flush 는 기다리지 않고 바로 저장한다', async () => {
    const { session, addMine } = await start();
    addMine('셋');
    await session.flush();
    expect(saved('가')).toEqual(['하나', '둘', '셋']);
  });
});

describe('바깥 변경', () => {
  it('바깥에서 바뀐 지도를 다시 읽고, 새로 생긴 생각을 알린다', async () => {
    const { store, events } = await start();
    outside((f) => (f['가.canvas'] = file('하나', '둘', '에이전트')));
    await settle();
    expect(texts(store.doc)).toEqual(['하나', '둘', '에이전트']);
    expect(events).toEqual([{ k: 'outside', added: ['에이전트'] }]);
  });

  it('바깥 변경을 되돌리면 파일에서도 되돌려진다', async () => {
    const { store } = await start();
    outside((f) => (f['가.canvas'] = file('하나', '에이전트')));
    await settle();
    store.undo();
    await settle();
    expect(saved('가')).toEqual(['하나', '둘']);
  });

  it('아직 저장하지 않은 내 변경과 합친다', async () => {
    const { store, addMine } = await start();
    addMine('내 생각');
    outside((f) => (f['가.canvas'] = file('하나', '둘', '에이전트')));
    await settle();
    expect(texts(store.doc)).toEqual(['하나', '둘', '에이전트', '내 생각']);
    expect(saved('가')).toEqual(['하나', '둘', '에이전트', '내 생각']);
  });

  it('아직 알아채지 못한 바깥 변경도 저장할 때 지우지 않는다', async () => {
    const { store, edit } = await start();
    unnoticed('가', file('하나', '둘', '에이전트'));
    edit((d) => removeThought(d, '둘'));
    await settle();
    expect(texts(store.doc)).toEqual(['하나', '에이전트']);
    expect(saved('가')).toEqual(['하나', '에이전트']);
  });

  it('파일이 비면 쓰다 만 것으로 본다', async () => {
    const { store, events, addMine } = await start();
    outside((f) => (f['가.canvas'] = ''));
    await settle();
    expect(events).toEqual([]);
    expect(texts(store.doc)).toEqual(['하나', '둘']);
    addMine('셋');
    await settle();
    expect(saved('가')).toEqual(['하나', '둘', '셋']);
  });

  it('쓰다 만 파일은 조금 뒤에 다시 읽는다', async () => {
    const { session, store } = await start();
    outside((f) => (f['가.canvas'] = BROKEN));
    await wait(200);
    unnoticed('가', file('하나', '둘', '에이전트'));
    await settle();
    expect(session.broken).toBeNull();
    expect(texts(store.doc)).toEqual(['하나', '둘', '에이전트']);
  });

  it('내가 저장한 것은 바깥 변경이 아니다', async () => {
    const { session, events, addMine } = await start();
    addMine('셋');
    await settle();
    outside((f) => (f['다른 지도.canvas'] = file('넷')));
    outside(() => {});
    await settle();
    expect(events).toEqual([]);
    expect(session.names).toEqual(['가', '다른 지도']);
  });

  it('열린 지도가 폴더에서 사라지면 다른 지도를 열고 알린다', async () => {
    const { session, store, events } = await start({ 가: file('하나'), 나: file('둘') });
    outside((f) => delete f['가.canvas']);
    await settle();
    expect(session.map).toBe('나');
    expect(texts(store.doc)).toEqual(['둘']);
    expect(events).toEqual([{ k: 'opened', created: false }, { k: 'gone', name: '가' }]);
    expect(files()['가.canvas']).toBeUndefined();
  });

  it('마지막 지도까지 사라지면 새 지도를 만든다', async () => {
    const { session, events } = await start({ 가: file('하나') });
    outside((f) => delete f['가.canvas']);
    await settle();
    expect(session.map).toBe('새 지도');
    expect(events).toEqual([{ k: 'opened', created: true }, { k: 'gone', name: '가' }]);
  });

  it('폴더를 지켜볼 수 없으면 지도는 열고, 그렇다고 알린다', async () => {
    const { session, events } = await start();
    const error = new Error('막힘'), other = Object.assign(new MemoryFolder(), { watch: () => Promise.reject(error) });
    const opening = session.useFolder(other, STARTER, null);
    await settle();
    await opening;
    expect(session.map).toBe('가');
    expect(events).toEqual([{ k: 'opened', created: false }, { k: 'failed', what: 'watch', error }]);
  });

  it('다른 폴더를 열면 앞 폴더의 변경은 보지 않는다', async () => {
    const { session, events } = await start();
    const other = Object.assign(new MemoryFolder(), { watch: async () => () => {} });
    const opening = session.useFolder(other, STARTER, null);
    await settle();
    await opening;
    events.length = 0;
    outside((f) => (f['가.canvas'] = file('에이전트')));
    await settle();
    expect(events).toEqual([]);
  });
});

describe('바쁠 때 미루기', () => {
  it('적거나 끄는 동안에는 미뤄 두었다가, 다 하면 들여온다', async () => {
    const { session, store, screen, events } = await start();
    screen.busy = true;
    outside((f) => (f['가.canvas'] = file('하나', '둘', '에이전트')));
    await settle();
    expect(texts(store.doc)).toEqual(['하나', '둘']);
    session.idle();
    await settle();
    expect(events).toEqual([]);

    screen.busy = false;
    session.idle();
    await settle();
    expect(texts(store.doc)).toEqual(['하나', '둘', '에이전트']);
    expect(events).toEqual([{ k: 'outside', added: ['에이전트'] }]);
  });

  it('바쁜 동안 저장하면 파일에는 양쪽을 다 쓰고, 화면에는 다 한 뒤에 들여온다', async () => {
    const { session, store, screen, edit, addMine } = await start();
    screen.busy = true;
    unnoticed('가', file('하나', '둘', '에이전트'));
    edit((d) => removeThought(d, '둘'));
    addMine('내 생각');
    await settle();
    expect(saved('가')).toEqual(['하나', '에이전트', '내 생각']);
    expect(texts(store.doc)).toEqual(['하나', '내 생각']);

    screen.busy = false;
    session.idle();
    await settle();
    expect(texts(store.doc)).toEqual(['하나', '에이전트', '내 생각']);
    expect(saved('가')).toEqual(['하나', '에이전트', '내 생각']);
  });

  it('바쁜 동안 파일이 깨져 있으면 잠그지도 덮어쓰지도 않고, 나아지면 저장한다', async () => {
    const { session, screen, addMine } = await start();
    screen.busy = true;
    unnoticed('가', BROKEN);
    addMine('내 생각');
    await settle();
    expect(session.broken).toBeNull();
    expect(files()['가.canvas']).toBe(BROKEN);

    unnoticed('가', file('하나', '둘'));
    await settle();
    expect(saved('가')).toEqual(['하나', '둘', '내 생각']);
  });

  it('미룬 것이 없으면 다시 읽지 않는다', async () => {
    const { session, fs } = await start();
    const read = vi.spyOn(fs, 'read');
    session.idle();
    await settle();
    expect(read).not.toHaveBeenCalled();
  });
});

describe('깨진 파일 잠금', () => {
  it('깨진 지도를 열면 잠그고 덮어쓰지 않는다. 고쳐지면 연다', async () => {
    const { session, store, events, edit } = await start({ 가: BROKEN });
    expect(session.broken).toMatchObject({ error: { code: 'json' } });
    expect(store.doc).toEqual(emptyDoc());
    edit((d) => addTopic(d, '주제', { x: 0, y: 0 }, { heights: new Map() }).doc);
    await settle();
    expect(files()['가.canvas']).toBe(BROKEN);

    store.undo();
    outside((f) => (f['가.canvas'] = file('하나')));
    await settle();
    expect(session.broken).toBeNull();
    expect(texts(store.doc)).toEqual(['하나']);
    expect(store.canUndo).toBe(false);
    expect(events).toEqual([{ k: 'opened', created: false }]);
  });

  it('열린 지도가 깨지면 잠그고, 고쳐지면 저장하지 못한 내 변경과 합친다', async () => {
    const { session, store, addMine } = await start();
    unnoticed('가', BROKEN);
    addMine('셋');
    await settle();
    expect(session.broken).toMatchObject({ error: { code: 'json' } });
    expect(files()['가.canvas']).toBe(BROKEN);

    outside((f) => (f['가.canvas'] = file('하나', '둘', '에이전트')));
    await settle();
    expect(session.broken).toBeNull();
    expect(texts(store.doc)).toEqual(['하나', '둘', '에이전트', '셋']);
    expect(saved('가')).toEqual(['하나', '둘', '에이전트', '셋']);
  });
});
