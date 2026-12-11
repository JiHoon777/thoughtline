import { describe, expect, it } from 'vitest';
import { actionFor, type Action, type Press, type Situation } from './keymap';

const IDLE: Situation = { popup: false, inPanel: false, focus: 'other', editing: false, replay: false, locked: false, selected: null };

function press(name: string): Press {
  const parts = name.split('+'), key = parts.at(-1)!;
  return { key, code: /^\d$/.test(key) ? `Digit${key}` : key, shift: parts.includes('Shift'), mod: parts.includes('Ctrl') };
}
const keys = (situation: Partial<Situation>, names: string[]) => names.map((n) => actionFor(press(n), { ...IDLE, ...situation }));

describe('키', () => {
  it('카드를 골랐을 때', () => {
    expect(keys({ selected: 'thought' }, ['Tab', 'Enter', 'F2', 'Delete', 'Backspace', 'Escape'])).toEqual<Action[]>(['add', 'edit', 'edit', 'delete', 'delete', 'deselect']);
  });

  it('주제를 골랐을 때', () => {
    expect(keys({ selected: 'topic' }, ['Tab', 'Enter', 'Delete'])).toEqual<Action[]>(['add', 'edit', 'delete']);
  });

  it('선을 골랐을 때는 지우기와 풀기만 된다', () => {
    expect(keys({ selected: 'link' }, ['Tab', 'Enter', 'F2', 'Delete', 'Escape'])).toEqual([null, null, null, 'delete', 'deselect']);
  });

  it('고른 것이 없거나 지도가 잠겼으면 고치는 키가 듣지 않는다', () => {
    expect(keys({}, ['Tab', 'Enter', 'Delete', 'Escape'])).toEqual([null, null, null, null]);
    expect(keys({ selected: 'thought', locked: true }, ['Tab', 'Enter', 'Delete', 'Escape'])).toEqual([null, null, null, null]);
  });

  it('적는 중에는 Tab 은 다음 생각, Enter 는 나란한 생각, Esc 는 끝내기다. Shift+Enter 는 줄을 바꾼다', () => {
    expect(keys({ editing: true, selected: 'thought' }, ['Tab', 'Enter', 'Escape', 'Shift+Enter'])).toEqual(['finishThenNext', 'finishThenBeside', 'finish', null]);
    expect(keys({ editing: true, selected: 'thought' }, ['a', 'Delete', 'Ctrl+z', 'Shift+1'])).toEqual([null, null, null, null]);
  });

  it('재생 중에는 재생 키만 듣는다', () => {
    expect(keys({ replay: true }, ['ArrowRight', 'ArrowLeft', ' ', 'Escape'])).toEqual<Action[]>(['replayNext', 'replayPrev', 'replayPause', 'replayStop']);
    expect(keys({ replay: true, selected: 'thought' }, ['Tab', 'Delete', 'Ctrl+z'])).toEqual([null, null, null]);
  });

  it('어디서나 되돌리기, 다시 하기, 전체 보기를 한다. Caps Lock 이 켜져 있어도 된다', () => {
    expect(keys({}, ['Ctrl+z', 'Ctrl+Z', 'Ctrl+Shift+Z', 'Ctrl+y', 'Shift+1', 'z'])).toEqual(['undo', 'undo', 'redo', 'redo', 'fit', null]);
  });

  it('글칸에서는 글칸이 키를 쓴다', () => {
    expect(keys({ focus: 'field', selected: 'thought' }, ['Enter', 'Tab', 'Delete', 'Ctrl+z', 'Escape'])).toEqual([null, null, null, null, null]);
  });

  it('버튼에서는 누르기와 옮겨 가기를 버튼이 쓴다', () => {
    expect(keys({ focus: 'button', selected: 'thought' }, ['Enter', ' ', 'Tab', 'Delete'])).toEqual([null, null, null, 'delete']);
  });

  it('Esc 는 열린 창, 옆 패널, 적기 순서로 닫는다', () => {
    const all = { popup: true, inPanel: true, focus: 'field', editing: true, selected: 'thought' } as const;
    expect(keys(all, ['Escape'])).toEqual(['closePopup']);
    expect(keys({ ...all, popup: false }, ['Escape'])).toEqual(['leavePanel']);
    expect(keys({ ...all, popup: false, inPanel: false }, ['Escape'])).toEqual(['finish']);
  });
});
