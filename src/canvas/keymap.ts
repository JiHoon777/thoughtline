// Turns a key press into what to do.

export interface Press {
  key: string;
  code: string;
  shift: boolean;
  mod: boolean; // Ctrl, or Cmd on a Mac
}

export interface Situation {
  popup: boolean; // a menu or the help is open
  inPanel: boolean; // the keyboard is in the side panel
  focus: 'field' | 'button' | 'other';
  editing: boolean; // writing on a card or a topic
  replay: boolean;
  locked: boolean;
  selected: 'thought' | 'topic' | 'link' | null;
}

export type Action =
  | 'closePopup' | 'leavePanel'
  | 'finish' | 'finishThenNext' | 'finishThenBeside'
  | 'replayNext' | 'replayPrev' | 'replayPause' | 'replayStop'
  | 'fit' | 'undo' | 'redo'
  | 'add' | 'edit' | 'delete' | 'deselect';

const EDITING: Record<string, Action> = { Enter: 'finishThenBeside', Tab: 'finishThenNext', Escape: 'finish' };
const REPLAY: Record<string, Action> = { ArrowRight: 'replayNext', ArrowLeft: 'replayPrev', ' ': 'replayPause', Escape: 'replayStop' };
const SELECTED: Record<string, Action> = { Tab: 'add', Enter: 'edit', F2: 'edit', Delete: 'delete', Backspace: 'delete', Escape: 'deselect' };

export function actionFor(p: Press, s: Situation): Action | null {
  const of = (map: Record<string, Action>) => (Object.hasOwn(map, p.key) ? map[p.key] : null);
  if (p.key === 'Escape' && s.popup) return 'closePopup';
  if (p.key === 'Escape' && s.inPanel) return 'leavePanel';
  if (s.editing) return p.key === 'Enter' && p.shift ? null : of(EDITING);
  if (s.focus === 'field') return null;
  if (s.focus === 'button' && ['Enter', ' ', 'Tab'].includes(p.key)) return null;
  if (s.replay) return of(REPLAY);
  if (p.shift && p.code === 'Digit1') return 'fit';
  if (p.mod && p.key.toLowerCase() === 'z') return p.shift ? 'redo' : 'undo';
  if (p.mod && p.key.toLowerCase() === 'y') return 'redo';
  if (!s.selected || s.locked) return null;
  const action = of(SELECTED);
  return s.selected === 'link' && (action === 'add' || action === 'edit') ? null : action;
}
