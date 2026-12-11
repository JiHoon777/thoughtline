// The canvas as the person sees it: what is selected, being written or dragged, where the camera is,
// and the replay. The map itself is in the DocStore; what is still half made is only in `preview`.

import { flushSync } from 'svelte';
import {
  fit, fitTopic, focus, follow, pan, pinch, reveal, toMap, viewCenter, zoomAt, type Camera, type View,
} from '../canvas/camera';
import { Gestures, type Handlers, type Target } from '../canvas/gestures';
import {
  addAt, addBeside, addInTopic, addLinked, addNext, addTopic, addTopicAt, link, moveTo, moveToTopic, moveTopic,
  removeThought, removeTopic, setColor, setNote, setText, setTitle, unlink, type Made, type Maker,
} from '../core/commands';
import { NO_HEIGHTS, bounds, cardAt, cardRect, clamp, secAt, secRect, type Heights, type Pt, type Rect } from '../core/geometry';
import { emptyDoc, ordered, sectionOf, thoughtOf, type Doc } from '../core/model';
import type { DocStore } from '../core/store';
import { CardSizes } from './card-sizes';
import { t, type Say } from './i18n.svelte';

export interface Selected {
  kind: 'thought' | 'topic' | 'link';
  id: string;
}

interface Editing {
  kind: 'thought' | 'topic';
  id: string;
  docIfEmpty: Doc | null;
}

interface Replay {
  order: string[];
  rank: Map<string, number>;
  i: number;
  playing: boolean;
}

const GLIDE_MS = 640, ARRIVED_MS = 2600, REPLAY_STEP_MS = 1700;

export class Editor implements Handlers {
  private doc = $state.raw<Doc>(emptyDoc());
  canUndo = $state(false);
  canRedo = $state(false);

  // How the map will be when the person finishes what they are writing or dragging.
  private preview = $state.raw<Doc | null>(null);
  readonly shown = $derived(this.preview ?? this.doc);

  sel = $state.raw<Selected | null>(null);
  editing = $state.raw<Editing | null>(null);
  dragging = $state.raw<'view' | 'thing' | 'link' | null>(null);
  pulledLink = $state.raw<{ from: string; to: Pt } | null>(null);
  replay = $state.raw<Replay | null>(null);
  locked = $state(true);
  justArrived = $state.raw<ReadonlySet<string>>(new Set());

  cam = $state.raw<Camera>({ x: 0, y: 0, z: 1 });
  width = $state(0);
  height = $state(0);
  gliding = $state(false);
  heights = $state.raw<Heights>(NO_HEIGHTS);
  readonly sizes = new CardSizes((heights) => (this.heights = heights));
  readonly gestures = new Gestures(this);

  readonly readOnly = $derived(this.locked || !!this.replay);
  readonly far = $derived(this.cam.z < 0.5);
  readonly empty = $derived(!this.readOnly && !this.shown.sections.length && !this.shown.thoughts.length);
  // Svelte hands on a derived only when it became another object, so dragging a card does not redraw every other one.
  private readonly topics = $derived(this.shown.sections);
  private readonly colors = $derived(new Map(this.topics.map((s) => [s.id, s.c])));
  readonly nowId = $derived(this.replay?.order[this.replay.i]);
  readonly boxes = $derived(new Map(this.shown.sections.map((s) => [s.id, secRect(this.shown, s, this.heights, (th) => this.isShown(th.id))])));
  readonly panelThought = $derived(
    this.sel?.kind === 'thought' && !this.editing && !this.readOnly && this.dragging !== 'thing' ? thoughtOf(this.shown, this.sel.id) : undefined,
  );

  private typedText: string | null = null;
  private keepFitted = false;
  private grabbed: { at: Pt; cam: Camera } | null = null;
  private pinched: Camera | null = null;
  private glideTimer: ReturnType<typeof setTimeout> | undefined;
  private replayTimer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private store: DocStore,
    private say: Say,
    private idle: () => void,
  ) {
    store.subscribe((from) => {
      this.doc = store.doc;
      this.canUndo = store.canUndo;
      this.canRedo = store.canRedo;
      if (from === 'person') return;
      this.stopReplay();
      if (from === 'open') {
        this.editing = this.preview = this.sel = null;
        this.letGo();
        this.justArrived = new Set();
      } else if (this.sel && !this.has(this.sel)) this.sel = null;
    });
  }

  get busy() {
    return !!this.editing || !!this.dragging || !!this.replay;
  }

  private get view(): View {
    return { w: this.width, h: this.height };
  }
  private has({ kind, id }: { kind: Selected['kind']; id: string }) {
    return (kind === 'thought' ? this.doc.thoughts : kind === 'topic' ? this.doc.sections : this.doc.links).some((x) => x.id === id);
  }

  readonly colorOf = (sid: string) => this.colors.get(sid) ?? 5;

  readonly isShown = (id: string) => !this.replay || this.replay.rank.get(id)! <= this.replay.i;
  readonly isReached = (sid: string) => !this.replay || this.shown.thoughts.some((th) => th.sid === sid && this.isShown(th.id));

  private glide() {
    this.gliding = true;
    clearTimeout(this.glideTimer);
    this.glideTimer = setTimeout(() => (this.gliding = false), GLIDE_MS);
  }
  private look(cam: Camera) {
    this.keepFitted = false;
    this.cam = cam;
  }
  private glideTo(cam: Camera) {
    if (cam === this.cam) return;
    this.glide();
    this.look(cam);
  }

  private fit(readable: boolean) {
    this.look(fit(bounds(this.shown, this.heights), this.view, readable));
    this.keepFitted = true;
  }
  showAll() {
    this.glide();
    this.fit(false);
  }
  resized() {
    if (this.keepFitted) this.fit(true);
  }
  zoomBy(k: number) {
    this.look(zoomAt(this.cam, { x: this.width / 2, y: this.height / 2 }, this.cam.z * k));
  }
  wheel(p: Pt, dx: number, dy: number, zoom: boolean) {
    this.gliding = false;
    this.look(zoom ? zoomAt(this.cam, p, this.cam.z * Math.exp(-dy * 0.01)) : pan(this.cam, -dx, -dy));
  }

  private ensureVisible(r: Rect, panelOpens: boolean) {
    this.keepFitted = false;
    this.glideTo(reveal(this.cam, r, this.view, panelOpens || !!this.panelThought));
  }
  private ensureCardVisible(id: string) {
    const th = thoughtOf(this.shown, id);
    if (th) this.ensureVisible(cardRect(th, this.heights), true);
  }

  private drawAndMeasure() {
    flushSync();
    this.sizes.read();
  }

  private maker(): Maker {
    this.drawAndMeasure();
    return { heights: this.heights };
  }

  opened() {
    this.drawAndMeasure();
    this.fit(true);
  }

  lock() {
    this.finish();
    this.stopReplay();
    this.sel = null;
    this.locked = true;
  }

  flash(ids: string[]) {
    this.justArrived = new Set([...this.justArrived, ...ids]);
    this.drawAndMeasure();
    const last = ids.map((id) => thoughtOf(this.shown, id)).filter((th) => !!th).at(-1);
    if (last && !this.sel) this.ensureVisible(cardRect(last, this.heights), false);
    setTimeout(() => (this.justArrived = new Set([...this.justArrived].filter((id) => !ids.includes(id)))), ARRIVED_MS);
  }

  pick(id: string) {
    this.sel = { kind: 'thought', id };
    this.ensureCardVisible(id);
  }
  jump(id: string) {
    const th = thoughtOf(this.shown, id);
    if (!th) return;
    this.sel = { kind: 'thought', id };
    this.keepFitted = false;
    this.glideTo(focus(this.cam, cardRect(th, this.heights), this.view, !!this.panelThought));
  }
  deselect() {
    this.sel = null;
  }

  edit(kind: Editing['kind'], id: string) {
    if (this.readOnly || this.editing?.id === id) return;
    this.finish();
    this.write({ kind, id, docIfEmpty: null });
  }

  editSelected() {
    if (this.sel && this.sel.kind !== 'link') this.edit(this.sel.kind, this.sel.id);
  }

  private editNew(kind: Editing['kind'], made: Made | null, docIfEmpty = this.doc) {
    if (!made) return;
    this.preview = made.doc;
    this.write({ kind, id: made.id, docIfEmpty });
  }

  private write(editing: Editing) {
    const { kind, id } = editing;
    this.editing = editing;
    this.typedText = null;
    this.sel = { kind, id };
    flushSync(); // a phone opens its keyboard only for a focus that comes while it handles the tap
    if (kind === 'thought') this.ensureCardVisible(id);
    else this.ensureVisible(this.boxes.get(id)!, false);
  }

  typed(text: string) {
    this.typedText = text;
  }

  finish() {
    const ed = this.editing;
    if (!ed) return;
    const doc = this.shown;
    this.editing = this.preview = null;
    const next = ed.kind === 'thought' ? this.writtenThought(doc, ed) : this.writtenTopic(doc, ed);
    this.store.apply(next);
    if (this.sel?.id === ed.id && !this.has(ed)) this.sel = null;
    this.idle();
  }

  finishThen(mode: 'next' | 'beside') {
    const ed = this.editing;
    this.finish();
    if (!ed || !this.has(ed)) return;
    if (ed.kind === 'thought') this.next(ed.id, mode);
    else if (!this.doc.thoughts.some((th) => th.sid === ed.id)) this.addIn(ed.id);
  }

  private writtenThought(doc: Doc, { id, docIfEmpty }: Editing) {
    const raw = this.typedText ?? thoughtOf(doc, id)?.text ?? '';
    const text = raw.split('\n').map((line) => line.trim()).filter(Boolean).join('\n');
    return text ? setText(doc, id, text) : docIfEmpty ?? removeThought(doc, id);
  }

  private writtenTopic(doc: Doc, { id, docIfEmpty }: Editing) {
    const title = sectionOf(doc, id)?.title ?? '', text = (this.typedText ?? title).replace(/\s+/g, ' ').trim();
    return text ? setTitle(doc, id, text) : docIfEmpty ?? (title ? doc : setTitle(doc, id, t('topic.default')));
  }

  writeDetail(id: string, field: 'text' | 'note', value: string, undoGroup: object) {
    if (!this.readOnly) this.store.apply((field === 'text' ? setText : setNote)(this.doc, id, value), 'person', undoGroup);
  }

  next(id: string, mode: 'next' | 'beside') {
    this.finish();
    if (!this.readOnly) this.editNew('thought', (mode === 'next' ? addNext : addBeside)(this.doc, id, this.maker()));
  }

  addIn(sid: string) {
    this.finish();
    if (!this.readOnly) this.editNew('thought', addInTopic(this.doc, sid, this.maker()));
  }

  addToSelected() {
    if (this.sel?.kind === 'thought') this.next(this.sel.id, 'next');
    else if (this.sel?.kind === 'topic') this.addIn(this.sel.id);
  }

  newTopic() {
    this.finish();
    if (!this.readOnly) this.editNew('topic', addTopic(this.doc, '', this.center(), this.maker()));
  }

  start(title: string) {
    const topic = addTopic(this.doc, title, this.center(), this.maker());
    this.editNew('thought', addInTopic(topic.doc, topic.id, this.maker()), topic.doc);
  }

  newThought() {
    this.finish();
    if (this.readOnly) return;
    if (this.sel && this.sel.kind !== 'link' && this.has(this.sel)) return this.addToSelected();
    const p = this.center();
    const s = secAt(this.doc, p, this.heights) ?? [...this.doc.sections].sort((a, b) => this.distance(a.id, p) - this.distance(b.id, p))[0];
    if (s) return this.addIn(s.id);
    this.newTopic();
    this.say('toast.nameTopic');
  }

  private center() {
    return viewCenter(this.cam, this.view, !!this.panelThought);
  }
  private distance(sid: string, p: Pt) {
    const r = this.boxes.get(sid)!;
    return Math.hypot(r.x + r.w / 2 - p.x, r.y + r.h / 2 - p.y);
  }

  private createAt(p: Pt) {
    const s = secAt(this.doc, p, this.heights);
    if (s) this.editNew('thought', addAt(this.doc, s.id, p, this.maker()));
    else this.editNew('topic', addTopicAt(this.doc, p, this.maker()));
  }

  color(c: number) {
    if (this.sel?.kind === 'topic') this.store.apply(setColor(this.doc, this.sel.id, c));
  }

  remove() {
    const sel = this.sel;
    if (!sel || this.readOnly) return;
    this.sel = null;
    this.store.apply((sel.kind === 'thought' ? removeThought : sel.kind === 'topic' ? removeTopic : unlink)(this.doc, sel.id));
    this.say(sel.kind === 'link' ? 'toast.cut' : 'toast.deleted');
  }

  undo() {
    const before = this.editing?.docIfEmpty ? this.doc : null;
    this.finish();
    const onlyTookAwayAnEmptyCard = this.doc === before;
    if (onlyTookAwayAnEmptyCard || this.locked || !this.canUndo) return;
    this.sel = null;
    this.store.undo();
  }
  redo() {
    this.finish();
    if (this.locked || !this.canRedo) return;
    this.sel = null;
    this.store.redo();
  }

  startReplay() {
    this.finish();
    if (!this.doc.thoughts.length) return this.say('toast.noReplay');
    this.stopReplay();
    this.sel = null;
    const order = ordered(this.doc).map((th) => th.id);
    this.replay = { order, rank: new Map(order.map((id, i) => [id, i])), i: 0, playing: true };
    this.step(0, true);
    this.replayTimer = setInterval(() => {
      const r = this.replay;
      if (!r?.playing) return;
      if (r.i >= r.order.length - 1) this.replay = { ...r, playing: false };
      else this.step(r.i + 1, true);
    }, REPLAY_STEP_MS);
  }

  private step(i: number, playing: boolean) {
    const r = this.replay;
    if (!r) return;
    this.replay = { ...r, i: clamp(i, 0, r.order.length - 1), playing };
    const th = thoughtOf(this.doc, this.replay.order[this.replay.i]);
    if (th) this.glideTo(follow(this.cam, cardRect(th, this.heights), this.view));
  }
  replayBy(n: number) {
    if (this.replay) this.step(this.replay.i + n, false);
  }
  toggleReplay() {
    const r = this.replay;
    if (!r) return;
    if (!r.playing && r.i >= r.order.length - 1) this.step(0, true);
    else this.replay = { ...r, playing: !r.playing };
  }

  private stopReplay() {
    clearInterval(this.replayTimer);
    this.replay = null;
  }
  endReplay() {
    if (!this.replay) return;
    this.stopReplay();
    this.idle();
  }

  press(target: Target) {
    this.gliding = false;
    if (this.replay?.playing) this.replay = { ...this.replay, playing: false };
    if (target.k === 'text') return false;
    this.finish();
    if (target.k === 'blank' || this.readOnly) return true;
    if (target.k === 'link') {
      this.sel = { kind: 'link', id: target.id };
      return false;
    }
    return this.has({ kind: target.k === 'topic' ? 'topic' : 'thought', id: target.id });
  }

  tap(target: Target, p: Pt, double: boolean) {
    if (target.k === 'card' && this.locked) this.pick(target.id);
    else if (target.k === 'blank' || this.readOnly) this.tapBlank(toMap(this.cam, p), double);
    else if (target.k === 'handle') this.next(target.id, target.mode);
    else if (target.k === 'card') {
      if (double || this.sel?.id === target.id) this.edit('thought', target.id);
      else this.pick(target.id);
    } else if (target.k === 'topic') {
      if (double || this.sel?.id === target.id) this.edit('topic', target.id);
      else this.sel = { kind: 'topic', id: target.id };
    }
    if (!this.editing) this.idle();
  }

  private tapBlank(p: Pt, double: boolean) {
    if (double && !this.readOnly) return this.createAt(p);
    const s = this.far && !this.replay ? secAt(this.doc, p, this.heights) : undefined;
    if (s) this.glideTo(fitTopic(secRect(this.doc, s, this.heights), this.view));
    else this.sel = null;
  }

  drag(target: Target, from: Pt, to: Pt) {
    if (this.editing) return;
    this.grabbed ??= { at: toMap(this.cam, from), cam: this.cam };
    if (target.k === 'blank' || this.readOnly) {
      this.dragging = 'view';
      return this.look(pan(this.grabbed.cam, to.x - from.x, to.y - from.y));
    }
    this.dragging = target.k === 'handle' ? 'link' : 'thing';
    const at = toMap(this.cam, to), dx = at.x - this.grabbed.at.x, dy = at.y - this.grabbed.at.y;
    if (target.k === 'card') {
      const th = thoughtOf(this.doc, target.id);
      if (!th) return;
      this.preview = moveTo(this.doc, th.id, { x: th.x + dx, y: th.y + dy });
      this.selectDragged('thought', th.id);
    } else if (target.k === 'topic') {
      this.preview = moveTopic(this.doc, target.id, dx, dy);
      this.selectDragged('topic', target.id);
    } else if (target.k === 'handle') this.pulledLink = { from: target.id, to: at };
  }

  private selectDragged(kind: Selected['kind'], id: string) {
    if (this.sel?.id !== id) this.sel = { kind, id };
  }

  drop(target: Target, _from: Pt, to: Pt) {
    const editable = !!this.dragging && !this.readOnly, at = toMap(this.cam, to), moved = this.letGo();
    if (editable && target.k === 'card') this.dropCard(moved, target.id, at);
    else if (editable && target.k === 'topic') this.store.apply(moved);
    else if (editable && target.k === 'handle') this.dropArrow(target.id, at);
    if (!this.editing) this.idle();
  }

  private dropCard(moved: Doc, id: string, at: Pt) {
    const over = secAt(moved, at, this.heights, thoughtOf(moved, id)?.sid);
    this.store.apply(over ? moveToTopic(moved, id, over.id) : moved);
    if (over) this.say('toast.moved', { name: over.title });
  }

  private dropArrow(from: string, at: Pt) {
    const over = cardAt(this.doc, at, this.heights);
    if (over) this.store.apply(link(this.doc, from, over.id));
    else this.editNew('thought', addLinked(this.doc, from, at, this.maker()));
  }

  abort() {
    this.store.apply(this.letGo());
    this.idle();
  }

  private letGo() {
    const moved = this.dragging === 'thing' ? this.preview : null;
    if (moved) this.preview = null;
    this.pulledLink = this.grabbed = this.dragging = null;
    return moved ?? this.doc;
  }

  pinch(from: [Pt, Pt], to: [Pt, Pt], starting: boolean) {
    if (starting || !this.pinched) this.pinched = this.cam;
    this.look(pinch(this.pinched, from, to));
  }
}
