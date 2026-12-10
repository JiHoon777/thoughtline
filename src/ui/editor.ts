// The canvas editor: draws one map and handles everything the person does on it.
// It owns the Doc while a map is open; main.ts loads and saves it.

import {
  W, H, anchors, bounds, clamp, emptyDoc, freeSpot, leastColor, ordered, pathD, secAt, secRect, th, uid,
  type Doc, type Pt, type Rect, type Section, type Thought,
} from '../core/model';
import { t as tr, type Key } from '../i18n';

type Kind = 't' | 's' | 'l';
interface Sel { kind: Kind; id: string }
interface Drag {
  k: 'qa' | 'link' | 'card' | 'sec' | 'pan';
  sx: number;
  sy: number;
  moved: boolean;
  p0: Pt;
  from?: string;
  mode?: 'next' | 'side';
  id?: string;
  ox?: number;
  oy?: number;
  orig?: { o: Pt; x: number; y: number }[];
  cx?: number;
  cy?: number;
  tap?: string | null;
  cur?: Pt;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const I = (d: string) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  note: '<path d="M5 7h14M5 12h14M5 17h9"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  cut: '<path d="M4 12h5M15 12h5M10 8l4 8"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14"/>',
  again: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4.5h4.5"/>',
};

let stage: HTMLElement, world: HTMLElement, secLayer: HTMLElement, cardLayer: HTMLElement, labLayer: HTMLElement, eg: SVGGElement;
let doc: Doc = emptyDoc();
let cam = { x: 0, y: 0, z: 1 };
let sel: Sel | null = null;
let editing: { kind: 't' | 's'; id: string; isNew: boolean } | null = null;
let undo: string[] = [], redo: string[] = [];
let replay: { order: string[]; rank: Map<string, number>; i: number; playing: boolean } | null = null;
let drag: Drag | null = null;
let pinch: { d0: number; z0: number; wx: number; wy: number } | null = null;
let autoFit = false, rIv = 0, gT = 0, tT = 0, locked: string | null = null;
const fresh = new Set<string>();
const cardEls = new Map<string, HTMLDivElement>(), secEls = new Map<string, HTMLDivElement>(), labEls = new Map<string, HTMLDivElement>();
const pts = new Map<number, Pt>();
let hooks = { change() {}, idle() {} };

const getT = (id: string) => doc.thoughts.find((t) => t.id === id);
const getS = (id: string) => doc.sections.find((s) => s.id === id);
const vis = (t: Thought) => !replay || replay.rank.get(t.id)! <= replay.i;
const rect = (s: Section, all = false) => secRect(doc, s, all || !replay ? undefined : vis);
const panelOn = () => !$('panel').hidden;
const isLocked = () => locked !== null; // '' locks without an error card (the folder prompt is up)
const ro = () => isLocked() || !!replay;

function changed() {
  hooks.change();
}
function snap() {
  undo.push(JSON.stringify(doc));
  if (undo.length > 100) undo.shift();
  redo = [];
}
function restore(from: string[], to: string[]) {
  commitEdit();
  if (!from.length || isLocked()) return;
  to.push(JSON.stringify(doc));
  doc = JSON.parse(from.pop()!);
  sel = null;
  changed();
  render();
}
const doUndo = () => restore(undo, redo), doRedo = () => restore(redo, undo);

// ---- camera

function applyCam() {
  world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
  world.style.setProperty('--z', String(cam.z));
  const far = cam.z < 0.5, g = 22 * cam.z * (far ? 2 : 1);
  stage.classList.toggle('far', far);
  stage.style.backgroundSize = `${g}px ${g}px`;
  stage.style.backgroundPosition = `${cam.x}px ${cam.y}px`;
  $('zl').textContent = Math.round(cam.z * 100) + '%';
  placeCtx();
}
function glide() {
  stage.classList.add('glide');
  clearTimeout(gT);
  gT = window.setTimeout(() => stage.classList.remove('glide'), 640);
}
function toWorld(cx: number, cy: number): Pt {
  const r = stage.getBoundingClientRect();
  return { x: (cx - r.left - cam.x) / cam.z, y: (cy - r.top - cam.y) / cam.z };
}
function zoomAt(px: number, py: number, z: number) {
  autoFit = false;
  z = clamp(z, 0.15, 2.5);
  const wx = (px - cam.x) / cam.z, wy = (py - cam.y) / cam.z;
  cam = { z, x: px - wx * z, y: py - wy * z };
  applyCam();
}
function fit(readable: boolean) {
  const sw = stage.clientWidth, sh = stage.clientHeight, b = bounds(doc);
  autoFit = true;
  if (!b) {
    cam = { x: sw / 2, y: sh / 2, z: 1 };
    applyCam();
    return;
  }
  const ph = sw < 600, top = ph ? 16 : 28, bot = 84, side = ph ? 16 : 40, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
  let z = clamp(Math.min((sw - side * 2) / bw, (sh - top - bot) / bh), 0.12, 1.05);
  if (readable && z < 0.6) {
    z = ph ? 0.72 : 0.8;
    cam = { z, x: side - b.x0 * z, y: top - b.y0 * z };
  } else cam = { z, x: (sw - bw * z) / 2 - b.x0 * z, y: top + (sh - top - bot - bh * z) / 2 - b.y0 * z };
  applyCam();
}
function zoomToSec(s: Section) {
  autoFit = false;
  const r = rect(s, true), sw = stage.clientWidth, sh = stage.clientHeight, z = clamp(Math.min((sw - 80) / r.w, (sh - 150) / r.h), 0.6, 1.1);
  glide();
  cam = { z, x: sw / 2 - (r.x + r.w / 2) * z, y: (sh - 60) / 2 - (r.y + r.h / 2) * z };
  applyCam();
}
function ensureRect(r: Rect, card = false) {
  autoFit = false;
  const sw = stage.clientWidth, sh = stage.clientHeight, ph = sw < 600, pan = panelOn() || card;
  const pr = pan && !ph ? 376 : 24, pb = pan && ph ? sh * 0.6 : 90;
  const x = r.x * cam.z + cam.x, y = r.y * cam.z + cam.y, w = r.w * cam.z, h = r.h * cam.z;
  let dx = 0, dy = 0;
  if (x + w > sw - pr) dx = sw - pr - (x + w);
  if (x + dx < 24) dx = 24 - x;
  if (y + h > sh - pb) dy = sh - pb - (y + h);
  if (y + dy < 24) dy = 24 - y;
  if (dx || dy) {
    glide();
    cam.x += dx;
    cam.y += dy;
    applyCam();
  }
}
const ensureVisible = (t: Thought) => ensureRect({ x: t.x, y: t.y, w: W, h: th(t) }, true);
function focusOn(t: Thought) {
  autoFit = false;
  const sw = stage.clientWidth, sh = stage.clientHeight, ph = sw < 600;
  const aw = sw - (panelOn() && !ph ? 364 : 0), ah = ph && panelOn() ? sh * 0.42 : sh;
  glide();
  cam.x = aw / 2 - (t.x + W / 2) * cam.z;
  cam.y = ah / 2 - (t.y + th(t) / 2) * cam.z;
  applyCam();
}
function pick(id: string) {
  sel = { kind: 't', id };
  render();
  const t = getT(id);
  if (t) ensureVisible(t);
}

// ---- drawing

export function render() {
  const off = ro();
  stage.classList.toggle('ro', off);
  stage.classList.toggle('playing', !!replay);
  renderCards();
  renderSecs();
  renderLabs();
  renderEdges();
  renderPanel();
  renderCtx();
  renderPlayer();
  $('empty').hidden = off || doc.sections.length > 0 || doc.thoughts.length > 0;
  $('err').hidden = !locked;
  $('errMsg').textContent = locked ?? '';
  $('tools').hidden = off;
  $('kbw').hidden = !!replay;
  $('zoom').hidden = !!replay;
  $<HTMLButtonElement>('bPlay').disabled = isLocked();
  $<HTMLButtonElement>('bUndo').disabled = !undo.length || isLocked();
  $<HTMLButtonElement>('bRedo').disabled = !redo.length || isLocked();
}

function renderCards() {
  const seen = new Set<string>(), now = replay && replay.order[replay.i], sc = new Map(doc.sections.map((s) => [s.id, s.c]));
  for (const t of doc.thoughts) {
    let el = cardEls.get(t.id);
    if (!el) {
      el = document.createElement('div');
      el.dataset.id = t.id;
      el.innerHTML = `<div class="tx" data-ph="${esc(tr('card.ph'))}"></div><div class="meta"><span class="who"></span><span class="nt">${I(IC.note)}${esc(tr('card.memo'))}</span></div><span class="no"></span><button class="qa r" type="button" tabindex="-1" title="${esc(tr('card.nextTip'))}" aria-label="${esc(tr('card.next'))}">${I(IC.plus)}</button><button class="qa b" type="button" tabindex="-1" title="${esc(tr('card.sideTip'))}" aria-label="${esc(tr('card.side'))}">${I(IC.plus)}</button>`;
      cardLayer.appendChild(el);
      cardEls.set(t.id, el);
    }
    seen.add(t.id);
    const ed = editing && editing.id === t.id;
    el.style.transform = `translate(${t.x}px,${t.y}px)`;
    el.className =
      `card s${sc.get(t.sid) ?? 5}` + (sel && sel.id === t.id ? ' sel' : '') + (t.by ? ' by' : '') + (vis(t) ? '' : ' gone') +
      (now === t.id ? ' now' : '') + (ed ? ' ed' : '') + (fresh.has(t.id) ? ' fresh' : '');
    const tx = el.children[0] as HTMLElement, mt = el.children[1] as HTMLElement;
    if (!ed && tx.textContent !== t.text) tx.textContent = t.text;
    const who = mt.children[0] as HTMLElement, nt = mt.children[1] as HTMLElement;
    who.textContent = t.by ? tr('card.by', { name: t.by }) : '';
    who.hidden = !t.by;
    nt.hidden = !t.note;
    mt.hidden = !t.by && !t.note;
    el.children[2].textContent = replay ? String(replay.rank.get(t.id)! + 1) : '';
  }
  for (const [id, el] of cardEls)
    if (!seen.has(id)) {
      el.remove();
      cardEls.delete(id);
    }
  for (const t of doc.thoughts) {
    const h = cardEls.get(t.id)!.offsetHeight;
    if (h) {
      H.set(t.id, h);
      t.h = h;
    }
  }
}

function renderSecs() {
  const seen = new Set<string>();
  for (const s of doc.sections) {
    let el = secEls.get(s.id);
    if (!el) {
      el = document.createElement('div');
      el.dataset.id = s.id;
      el.innerHTML = `<div class="st" data-ph="${esc(tr('topic.ph'))}"></div>`;
      secLayer.appendChild(el);
      secEls.set(s.id, el);
    }
    seen.add(s.id);
    const r = rect(s), on = !replay || doc.thoughts.some((t) => t.sid === s.id && vis(t));
    el.style.transform = `translate(${r.x}px,${r.y}px)`;
    el.style.width = r.w + 'px';
    el.style.height = r.h + 'px';
    el.className = `sec s${s.c}` + (sel && sel.id === s.id ? ' sel' : '') + (on ? '' : ' gone');
    const st = el.firstChild as HTMLElement;
    if (!(editing && editing.id === s.id) && st.textContent !== s.title) st.textContent = s.title;
  }
  for (const [id, el] of secEls)
    if (!seen.has(id)) {
      el.remove();
      secEls.delete(id);
    }
}

function renderLabs() {
  const seen = new Set<string>();
  for (const s of doc.sections) {
    let el = labEls.get(s.id);
    if (!el) {
      el = document.createElement('div');
      el.innerHTML = '<span></span>';
      labLayer.appendChild(el);
      labEls.set(s.id, el);
    }
    seen.add(s.id);
    const r = rect(s), on = !replay || doc.thoughts.some((t) => t.sid === s.id && vis(t));
    el.className = `lab s${s.c}` + (on ? '' : ' gone');
    el.style.transform = `translate(${r.x}px,${r.y}px)`;
    el.style.width = r.w + 'px';
    el.style.height = r.h + 'px';
    el.firstChild!.textContent = s.title || tr('topic.default');
  }
  for (const [id, el] of labEls)
    if (!seen.has(id)) {
      el.remove();
      labEls.delete(id);
    }
}

function renderEdges() {
  let h = '';
  const now = replay && replay.order[replay.i];
  for (const l of doc.links) {
    const a = getT(l.from), b = getT(l.to);
    if (!a || !b || !vis(a) || !vis(b)) continue;
    const [x1, y1, x2, y2, o] = anchors(a, b), d = pathD(x1, y1, x2, y2, o), s = sel && sel.id === l.id, n = now === l.to;
    h += `<path class="hit" data-l="${esc(l.id)}" d="${d}"/><path class="e${s ? ' sel' : ''}${n ? ' now' : ''}" d="${d}" pathLength="1" marker-end="url(#${s || n ? 'ar2' : 'ar'})"/>`;
  }
  if (drag && drag.k === 'link' && drag.cur) {
    const a = getT(drag.from!);
    if (a) h += `<path class="e tmp" d="${pathD(a.x + W, a.y + th(a) / 2, drag.cur.x, drag.cur.y, 'h')}" marker-end="url(#ar2)"/>`;
  }
  eg.innerHTML = h;
}

const li = (ts: Thought[]) =>
  ts.map((o) => `<button class="dli" type="button" data-id="${esc(o.id)}"><i class="s${getS(o.sid)?.c ?? 5}"></i><span>${esc(o.text || tr('thought.empty'))}</span></button>`).join('');

function renderPanel() {
  const t = sel && sel.kind === 't' && !editing && !replay && !isLocked() && !(drag && drag.moved) ? getT(sel.id) : undefined;
  $('panel').hidden = !t;
  stage.classList.toggle('has-panel', !!t);
  if (!t) return;
  const s = getS(t.sid), ord = ordered(doc);
  $('pSec').hidden = !s;
  if (s) {
    $('pSec').className = 'psec s' + s.c;
    $('pSec').lastChild!.textContent = s.title || tr('topic.default');
  }
  $('pNo').textContent = tr('panel.count', { total: doc.thoughts.length, n: ord.indexOf(t) + 1 });
  $('pBy').textContent = t.by ? tr('panel.by', { name: t.by }) : '';
  $('pBy').hidden = !t.by;
  const pt = $<HTMLTextAreaElement>('pText'), pn = $<HTMLTextAreaElement>('pNote');
  if (document.activeElement !== pt) pt.value = t.text;
  if (document.activeElement !== pn) pn.value = t.note;
  for (const a of [pt, pn]) {
    a.style.height = 'auto';
    a.style.height = a.scrollHeight + 2 + 'px';
  }
  const prev = doc.links.filter((l) => l.to === t.id).map((l) => getT(l.from)).filter((o): o is Thought => !!o);
  const nx = doc.links.filter((l) => l.from === t.id).map((l) => getT(l.to)).filter((o): o is Thought => !!o);
  $('pPrev').innerHTML = prev.length ? li(prev) : `<div class="none">${esc(tr('panel.first'))}</div>`;
  $('pNext').innerHTML = li(nx) + `<button class="dli add" type="button" data-add="1">${I(IC.plus)}${esc(tr('panel.addNext'))}</button>`;
}

let ctxSig = '';
function renderCtx() {
  const el = $('ctx');
  const k = !ro() && !editing && sel && (sel.kind === 's' || sel.kind === 'l') && !(drag && drag.moved) ? sel : null;
  el.hidden = !k;
  if (!k) {
    ctxSig = '';
    return;
  }
  const s = k.kind === 's' ? getS(k.id) : undefined;
  if (k.kind === 's' && !s) {
    el.hidden = true;
    return;
  }
  const sig = k.kind + k.id + (s ? s.c : '');
  if (sig !== ctxSig) {
    ctxSig = sig;
    el.innerHTML = s
      ? [0, 1, 2, 3, 4, 5].map((i) => { const n = esc(tr(`color.${i}` as Key)); return `<button class="sw s${i}${s.c === i ? ' on' : ''}" type="button" data-c="${i}" aria-label="${n}" title="${n}"></button>`; }).join('') +
        `<span class="dv"></span><button class="tb" type="button" data-a="add">${I(IC.plus)}<span>${esc(tr('ctx.thought'))}</span></button><button class="tb ic" type="button" data-a="del" aria-label="${esc(tr('ctx.deleteTopic'))}" title="${esc(tr('ctx.deleteTopic'))}">${I(IC.trash)}</button>`
      : `<button class="tb" type="button" data-a="del">${I(IC.cut)}<span>${esc(tr('ctx.cut'))}</span></button>`;
  }
  placeCtx();
}
function placeCtx() {
  const el = $('ctx');
  if (el.hidden || !sel) return;
  let x: number, y: number;
  if (sel.kind === 's') {
    const s = getS(sel.id);
    if (!s) return;
    const r = rect(s);
    x = r.x * cam.z + cam.x;
    y = r.y * cam.z + cam.y - el.offsetHeight - 10;
  } else {
    const id = sel.id, l = doc.links.find((l) => l.id === id), a = l && getT(l.from), b = l && getT(l.to);
    if (!a || !b) return;
    const [x1, y1, x2, y2] = anchors(a, b);
    x = ((x1 + x2) / 2) * cam.z + cam.x - el.offsetWidth / 2;
    y = ((y1 + y2) / 2) * cam.z + cam.y - el.offsetHeight - 14;
  }
  el.style.left = clamp(x, 8, stage.clientWidth - el.offsetWidth - 8) + 'px';
  el.style.top = clamp(y, 8, stage.clientHeight - el.offsetHeight - 8) + 'px';
}

function renderPlayer() {
  $('player').hidden = !replay;
  if (!replay) return;
  const n = replay.order.length, i = replay.i, t = getT(replay.order[i]), s = t && getS(t.sid), end = i >= n - 1 && !replay.playing;
  $('rN').textContent = `${i + 1} / ${n}`;
  $('rT').textContent = t ? t.text : '';
  $('rSec').hidden = !s;
  $('rSec').className = 'psec s' + (s ? s.c : 5);
  $('rSec').lastChild!.textContent = s ? s.title : '';
  $('pgFill').style.width = ((i + 1) / n) * 100 + '%';
  $('rPlay').innerHTML = I(replay.playing ? IC.pause : end ? IC.again : IC.play);
  $('rPlay').setAttribute('aria-label', tr(replay.playing ? 'player.pause' : end ? 'player.again' : 'player.play'));
  $<HTMLButtonElement>('rPrev').disabled = i <= 0;
  $<HTMLButtonElement>('rNext').disabled = i >= n - 1;
}

// ---- editing

function addT(sid: string, x: number, y: number) {
  const t: Thought = { id: 't' + uid(), sid, text: '', note: '', x: Math.round(x), y: Math.round(y), by: null, n: ++doc.seq };
  doc.thoughts.push(t);
  return t;
}
function next(id: string, mode: 'next' | 'side') {
  commitEdit();
  const a = getT(id);
  if (!a || ro()) return;
  snap();
  let from: Thought | undefined = a, x = a.x + W + 70, y = a.y;
  if (mode === 'side') {
    const inc = doc.links.find((l) => l.to === id);
    from = inc ? getT(inc.from) : undefined;
    x = a.x;
    y = a.y + th(a) + 28;
  }
  const p = freeSpot(doc, x, y), t = addT(a.sid, p.x, p.y);
  if (from) doc.links.push({ id: 'l' + uid(), from: from.id, to: t.id });
  startEdit('t', t.id, true);
}
function addInSec(s: Section) {
  commitEdit();
  if (ro()) return;
  const ts = doc.thoughts.filter((t) => t.sid === s.id);
  snap();
  let x = s.x + 24, y = s.y + 60;
  if (ts.length) {
    x = Math.min(...ts.map((t) => t.x));
    y = Math.max(...ts.map((t) => t.y + th(t))) + 28;
  }
  const p = freeSpot(doc, x, y), t = addT(s.id, p.x, p.y);
  startEdit('t', t.id, true);
}
function viewCenter() {
  const r = stage.getBoundingClientRect(), ph = r.width < 600;
  return toWorld(r.left + (r.width - (panelOn() && !ph ? 364 : 0)) / 2, r.top + r.height * 0.45);
}
function newTopic(title: string) {
  commitEdit();
  snap();
  const p = viewCenter();
  let x = Math.round(p.x - 130), y = Math.round(p.y - 70);
  for (let g = 0; g < 30; g++) {
    const o = doc.sections.find((s) => {
      const r = rect(s, true);
      return x < r.x + r.w + 24 && r.x < x + 284 && y < r.y + r.h + 24 && r.y < y + 164;
    });
    if (!o) break;
    const r = rect(o, true);
    x = r.x + r.w + 48;
  }
  const s: Section = { id: 's' + uid(), title, c: leastColor(doc), x, y };
  doc.sections.push(s);
  return s;
}
function createAt(p: Pt) {
  const s = secAt(doc, p);
  snap();
  if (s) {
    const t = addT(s.id, p.x - W / 2, p.y - 22);
    startEdit('t', t.id, true);
    return;
  }
  const ns: Section = { id: 's' + uid(), title: '', c: leastColor(doc), x: Math.round(p.x - 30), y: Math.round(p.y - 30) };
  doc.sections.push(ns);
  startEdit('s', ns.id, true);
}
function edElem(): HTMLElement | null {
  if (!editing) return null;
  return editing.kind === 't' ? cardEls.get(editing.id)?.querySelector('.tx') ?? null : secEls.get(editing.id)?.querySelector('.st') ?? null;
}
function startEdit(kind: 't' | 's', id: string, isNew = false) {
  if (ro() || (editing && editing.id === id)) return;
  commitEdit();
  editing = { kind, id, isNew };
  sel = { kind, id };
  render();
  const el = edElem();
  if (!el) return;
  try {
    el.contentEditable = 'plaintext-only';
  } catch {}
  if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
  el.focus();
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(false);
  const s = getSelection()!;
  s.removeAllRanges();
  s.addRange(r);
  if (kind === 't') {
    const t = getT(id);
    if (t) ensureVisible(t);
  } else {
    const sc = getS(id);
    if (sc) ensureRect(rect(sc, true));
  }
}
function commitEdit() {
  if (!editing) return;
  const ed = editing, el = edElem();
  editing = null;
  const raw = el ? el.innerText : '';
  if (el) el.contentEditable = 'false';
  let dirty = ed.isNew;
  if (ed.kind === 't') {
    const t = getT(ed.id), txt = raw.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
    if (t) {
      if (!txt) {
        if (!ed.isNew) snap();
        doc.thoughts = doc.thoughts.filter((x) => x !== t);
        doc.links = doc.links.filter((l) => l.from !== t.id && l.to !== t.id);
        if (sel && sel.id === t.id) sel = null;
        dirty = true;
      } else if (txt !== t.text) {
        if (!ed.isNew) snap();
        t.text = txt;
        dirty = true;
      }
    }
  } else {
    const s = getS(ed.id), txt = raw.replace(/\s+/g, ' ').trim();
    if (s) {
      if (!txt && ed.isNew && !doc.thoughts.some((t) => t.sid === s.id)) {
        doc.sections = doc.sections.filter((x) => x !== s);
        sel = null;
      } else if (txt && txt !== s.title) {
        if (!ed.isNew) snap();
        s.title = txt;
        dirty = true;
      } else if (!s.title) {
        s.title = tr('topic.default');
        dirty = true;
      }
    }
  }
  if (dirty) changed();
  render();
  hooks.idle();
}
function del(k: Sel | null) {
  if (!k || ro()) return;
  snap();
  if (k.kind === 't') {
    doc.thoughts = doc.thoughts.filter((t) => t.id !== k.id);
    doc.links = doc.links.filter((l) => l.from !== k.id && l.to !== k.id);
  } else if (k.kind === 's') {
    const ids = new Set(doc.thoughts.filter((t) => t.sid === k.id).map((t) => t.id));
    doc.thoughts = doc.thoughts.filter((t) => !ids.has(t.id));
    doc.links = doc.links.filter((l) => !ids.has(l.from) && !ids.has(l.to));
    doc.sections = doc.sections.filter((s) => s.id !== k.id);
  } else doc.links = doc.links.filter((l) => l.id !== k.id);
  sel = null;
  changed();
  render();
  toast(tr(k.kind === 'l' ? 'toast.cut' : 'toast.deleted'));
}

export function toast(s: string) {
  const t = $('toast');
  t.textContent = s;
  t.classList.add('on');
  clearTimeout(tT);
  tT = window.setTimeout(() => t.classList.remove('on'), 3200);
}

// ---- replay

function startReplay() {
  if (!doc.thoughts.length) {
    toast(tr('toast.noReplay'));
    return;
  }
  commitEdit();
  closePops();
  stopReplay(true);
  sel = null;
  const order = ordered(doc).map((t) => t.id);
  replay = { order, rank: new Map(order.map((id, i) => [id, i])), i: 0, playing: true };
  setStep(0);
  rIv = window.setInterval(() => {
    if (!replay || !replay.playing) return;
    if (replay.i >= replay.order.length - 1) {
      replay.playing = false;
      renderPlayer();
      return;
    }
    setStep(replay.i + 1);
  }, 1700);
}
function setStep(i: number) {
  if (!replay) return;
  replay.i = clamp(i, 0, replay.order.length - 1);
  render();
  const t = getT(replay.order[replay.i]);
  if (t) follow(t);
}
function follow(t: Thought) {
  autoFit = false;
  const sw = stage.clientWidth, sh = stage.clientHeight, z = clamp(Math.max(cam.z, 0.85), 0.85, 1.2);
  glide();
  cam = { z, x: sw / 2 - (t.x + W / 2) * z, y: (sh - 90) / 2 - (t.y + th(t) / 2) * z };
  applyCam();
}
function stopReplay(quiet = false) {
  if (!replay) return;
  clearInterval(rIv);
  replay = null;
  if (!quiet) {
    render();
    hooks.idle();
  }
}

export function closePops() {
  $('mMenu').hidden = $('keys').hidden = true;
  $('mBtn').setAttribute('aria-expanded', 'false');
  $('bKeys').setAttribute('aria-expanded', 'false');
}

// ---- pointer and keys

const tap = { t: 0, x: 0, y: 0 };
function isDouble(e: PointerEvent) {
  const n = performance.now(), d = n - tap.t < 400 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 24;
  Object.assign(tap, d ? { t: 0 } : { t: n, x: e.clientX, y: e.clientY });
  return d;
}
function startPinch() {
  const [a, b] = [...pts.values()], r = stage.getBoundingClientRect();
  pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: cam.z, wx: ((a.x + b.x) / 2 - r.left - cam.x) / cam.z, wy: ((a.y + b.y) / 2 - r.top - cam.y) / cam.z };
  drag = null;
}

function onDown(e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const target = e.target as Element;
  if (target.closest('.float,#kbw')) return;
  closePops();
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pts.size === 2) {
    startPinch();
    return;
  }
  stage.classList.remove('glide');
  if (replay && replay.playing) {
    replay.playing = false;
    renderPlayer();
  }
  const edEl = edElem();
  if (edEl && edEl.contains(target)) return;
  if (editing) commitEdit();
  const off = ro(), p = toWorld(e.clientX, e.clientY), base = { sx: e.clientX, sy: e.clientY, moved: false, p0: p };
  const qa = target.closest('.qa'), card = target.closest<HTMLElement>('.card'), st = target.closest('.st'), hit = target.closest<SVGElement>('.hit');
  if (!off && qa && card) drag = { ...base, k: 'qa', from: card.dataset.id, mode: qa.classList.contains('r') ? 'next' : 'side' };
  else if (!off && card) {
    const t = getT(card.dataset.id!);
    if (!t) return;
    drag = { ...base, k: 'card', id: t.id, ox: t.x, oy: t.y, from: t.sid };
  } else if (!off && st) {
    const s = getS((st.parentNode as HTMLElement).dataset.id!);
    if (!s) return;
    drag = { ...base, k: 'sec', id: s.id, orig: [s, ...doc.thoughts.filter((t) => t.sid === s.id)].map((o) => ({ o, x: o.x, y: o.y })) };
  } else if (!off && hit) {
    sel = { kind: 'l', id: hit.dataset.l! };
    render();
    return;
  } else drag = { ...base, k: 'pan', cx: cam.x, cy: cam.y, tap: card && !replay ? card.dataset.id! : null };
}

function onMove(e: PointerEvent) {
  if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pts.size >= 2) {
    const [a, b] = [...pts.values()], r = stage.getBoundingClientRect();
    const z = clamp((pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d0, 0.15, 2.5);
    autoFit = false;
    cam = { z, x: (a.x + b.x) / 2 - r.left - pinch.wx * z, y: (a.y + b.y) / 2 - r.top - pinch.wy * z };
    applyCam();
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
  if (!drag.moved) {
    if (Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    if (drag.k === 'card' || drag.k === 'sec') snap();
    if (drag.k === 'qa') drag.k = 'link';
  }
  const p = toWorld(e.clientX, e.clientY);
  if (drag.k === 'pan') {
    autoFit = false;
    cam.x = drag.cx! + dx;
    cam.y = drag.cy! + dy;
    applyCam();
    stage.classList.add('panning');
  } else if (drag.k === 'card') {
    const t = getT(drag.id!);
    if (!t) return;
    t.x = Math.round(drag.ox! + p.x - drag.p0.x);
    t.y = Math.round(drag.oy! + p.y - drag.p0.y);
    sel = { kind: 't', id: t.id };
    render();
  } else if (drag.k === 'sec') {
    for (const o of drag.orig!) {
      o.o.x = Math.round(o.x + p.x - drag.p0.x);
      o.o.y = Math.round(o.y + p.y - drag.p0.y);
    }
    sel = { kind: 's', id: drag.id! };
    render();
  } else if (drag.k === 'link') {
    drag.cur = p;
    renderEdges();
  }
}

function onUp(e: PointerEvent, cancel: boolean) {
  pts.delete(e.pointerId);
  stage.classList.remove('panning');
  if (pinch) {
    if (pts.size < 2) pinch = null;
    drag = null;
    return;
  }
  if (!drag) return;
  const d = drag;
  drag = null;
  if (cancel) {
    render();
    hooks.idle();
    return;
  }
  const p = toWorld(e.clientX, e.clientY);
  if (d.k === 'pan') {
    if (!d.moved) {
      const s = stage.classList.contains('far') ? secAt(doc, p) : null;
      if (d.tap) pick(d.tap);
      else if (isDouble(e) && !ro()) createAt(p);
      else if (s && !replay) zoomToSec(s);
      else if (sel) {
        sel = null;
        render();
      }
    }
  } else if (d.k === 'qa') next(d.from!, d.mode!);
  else if (d.k === 'card') {
    if (d.moved) {
      const t = getT(d.id!), s = secAt(doc, p, d.from);
      if (t && s && s.id !== t.sid) {
        t.sid = s.id;
        toast(tr('toast.moved', { name: s.title }));
      }
      changed();
      render();
    } else if (isDouble(e) || (sel && sel.id === d.id)) startEdit('t', d.id!);
    else pick(d.id!);
  } else if (d.k === 'sec') {
    if (d.moved) {
      changed();
      render();
    } else if (isDouble(e) || (sel && sel.id === d.id)) startEdit('s', d.id!);
    else {
      sel = { kind: 's', id: d.id! };
      render();
    }
  } else if (d.k === 'link') {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.card');
    if (el && el.dataset.id !== d.from) {
      if (!doc.links.some((l) => l.from === d.from && l.to === el.dataset.id)) {
        snap();
        doc.links.push({ id: 'l' + uid(), from: d.from!, to: el.dataset.id! });
        changed();
      }
      render();
    } else if (!el) {
      const a = getT(d.from!);
      if (a) {
        snap();
        const s = secAt(doc, p), t = addT(s ? s.id : a.sid, p.x - 10, p.y - 24);
        doc.links.push({ id: 'l' + uid(), from: a.id, to: t.id });
        startEdit('t', t.id, true);
      }
    } else render();
  }
  if (!editing) hooks.idle();
}

function onWheel(e: WheelEvent) {
  if ((e.target as Element).closest('.float,#kbw')) return;
  e.preventDefault();
  stage.classList.remove('glide');
  const r = stage.getBoundingClientRect();
  if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - r.left, e.clientY - r.top, cam.z * Math.exp(-e.deltaY * 0.01));
  else {
    autoFit = false;
    const k = e.deltaMode === 1 ? 24 : 1;
    cam.x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k;
    if (!e.shiftKey) cam.y -= e.deltaY * k;
    applyCam();
  }
}

function onKey(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  const target = e.target as HTMLElement;
  if (e.key === 'Escape' && (!$('mMenu').hidden || !$('keys').hidden)) {
    closePops();
    return;
  }
  if (e.key === 'Escape' && target.closest?.('#panel')) {
    target.blur();
    sel = null;
    render();
    return;
  }
  if (editing) {
    const ed = editing;
    if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
      e.preventDefault();
      const tab = e.key === 'Tab';
      commitEdit();
      if (ed.kind === 't') {
        if (getT(ed.id)) next(ed.id, tab ? 'next' : 'side');
      } else {
        const s = getS(ed.id);
        if (s && !doc.thoughts.some((t) => t.sid === s.id)) addInSec(s);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      commitEdit();
    }
    return;
  }
  if (target.closest?.('input,textarea,select')) return;
  if (target.closest?.('button') && (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) return;
  if (replay) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      replay.playing = false;
      setStep(replay.i + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      replay.playing = false;
      setStep(replay.i - 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      $('rPlay').click();
    } else if (e.key === 'Escape') stopReplay();
    return;
  }
  if (e.shiftKey && e.code === 'Digit1') {
    e.preventDefault();
    glide();
    fit(false);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) doRedo();
    else doUndo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    doRedo();
    return;
  }
  if (!sel || isLocked()) return;
  if (e.key === 'Tab' && sel.kind !== 'l') {
    e.preventDefault();
    if (sel.kind === 't') next(sel.id, 'next');
    else {
      const s = getS(sel.id);
      if (s) addInSec(s);
    }
  } else if ((e.key === 'Enter' || e.key === 'F2') && sel.kind !== 'l') {
    e.preventDefault();
    startEdit(sel.kind, sel.id);
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    del(sel);
  } else if (e.key === 'Escape') {
    sel = null;
    render();
  }
}

// ---- public API

export function initEditor(h: { change(): void; idle(): void }) {
  hooks = h;
  stage = $('stage');
  world = $('world');
  secLayer = $('secs');
  cardLayer = $('cards');
  labLayer = $('labs');
  eg = document.getElementById('eg') as unknown as SVGGElement;

  stage.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', (e) => onUp(e, false));
  window.addEventListener('pointercancel', (e) => onUp(e, true));
  stage.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('keydown', onKey);
  document.addEventListener('input', (e) => {
    if (editing && e.target === edElem()) render();
  });
  document.addEventListener('focusout', (e) => {
    const ed = editing;
    if (ed && e.target === edElem())
      setTimeout(() => {
        if (editing === ed && document.activeElement !== edElem()) commitEdit();
      }, 0);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element).closest('#mMenu,#mBtn,#keys,#bKeys')) closePops();
  });

  $('bPlay').onclick = () => (replay ? stopReplay() : startReplay());
  $('bUndo').onclick = doUndo;
  $('bRedo').onclick = doRedo;
  $('rStop').onclick = () => stopReplay();
  $('rPrev').onclick = () => {
    if (!replay) return;
    replay.playing = false;
    setStep(replay.i - 1);
  };
  $('rNext').onclick = () => {
    if (!replay) return;
    replay.playing = false;
    setStep(replay.i + 1);
  };
  $('rPlay').onclick = () => {
    if (!replay) return;
    if (replay.playing) replay.playing = false;
    else {
      replay.playing = true;
      if (replay.i >= replay.order.length - 1) {
        setStep(0);
        return;
      }
    }
    renderPlayer();
  };
  const mid = () => [stage.clientWidth / 2, stage.clientHeight / 2] as const;
  $('zIn').onclick = () => zoomAt(...mid(), cam.z * 1.25);
  $('zOut').onclick = () => zoomAt(...mid(), cam.z / 1.25);
  $('zFit').onclick = () => {
    glide();
    fit(false);
  };
  $('tTopic').onclick = () => {
    if (ro()) return;
    const s = newTopic('');
    startEdit('s', s.id, true);
  };
  $('tThought').onclick = () => {
    if (ro()) return;
    if (sel && sel.kind === 't' && getT(sel.id)) {
      next(sel.id, 'next');
      return;
    }
    let s = sel && sel.kind === 's' ? getS(sel.id) ?? null : null;
    const p = viewCenter();
    if (!s) {
      const dist = (x: Section) => {
        const r = rect(x, true);
        return Math.hypot(r.x + r.w / 2 - p.x, r.y + r.h / 2 - p.y);
      };
      s = secAt(doc, p) ?? [...doc.sections].sort((a, b) => dist(a) - dist(b))[0] ?? null;
    }
    if (s) addInSec(s);
    else {
      const ns = newTopic('');
      startEdit('s', ns.id, true);
      toast(tr('toast.nameTopic'));
    }
  };
  $('ctx').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b || !sel) return;
    if (b.dataset.c != null) {
      const s = getS(sel.id);
      if (s && s.c !== +b.dataset.c) {
        snap();
        s.c = +b.dataset.c;
        changed();
        render();
      }
    } else if (b.dataset.a === 'add') {
      const s = getS(sel.id);
      if (s) addInSec(s);
    } else if (b.dataset.a === 'del') del(sel);
  });
  $('pClose').onclick = () => {
    sel = null;
    render();
  };
  $('pDel').onclick = () => del(sel);
  const jump = (e: Event) => {
    const b = (e.target as Element).closest<HTMLElement>('.dli');
    if (!b || !sel) return;
    if (b.dataset.add) {
      next(sel.id, 'next');
      return;
    }
    const t = getT(b.dataset.id!);
    if (t) {
      sel = { kind: 't', id: t.id };
      render();
      focusOn(t);
    }
  };
  $('pPrev').addEventListener('click', jump);
  $('pNext').addEventListener('click', jump);
  let pSnap = false;
  for (const [id, f] of [['pText', 'text'], ['pNote', 'note']] as const) {
    $(id).addEventListener('focus', () => (pSnap = false));
    $(id).addEventListener('blur', () => hooks.idle());
    $(id).addEventListener('input', (e) => {
      const t = sel && getT(sel.id);
      if (!t || ro()) return;
      if (!pSnap) {
        snap();
        pSnap = true;
      }
      t[f] = (e.target as HTMLTextAreaElement).value;
      changed();
      render();
    });
  }
  $('eForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $<HTMLInputElement>('eIn'), v = inp.value.trim();
    if (!v) {
      inp.focus();
      return;
    }
    inp.value = '';
    const s = newTopic(v), t = addT(s.id, s.x + 24, s.y + 60);
    startEdit('t', t.id, true);
  });
  $('bKeys').onclick = () => {
    const open = $('keys').hidden;
    closePops();
    if (open) {
      $('keys').hidden = false;
      $('bKeys').setAttribute('aria-expanded', 'true');
    }
  };
  let rz = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = window.setTimeout(() => {
      if (autoFit) fit(true);
      placeCtx();
    }, 150);
  });
  document.fonts?.ready.then(() => render());
}

// Shows a map. 'reset' starts a fresh history (another map); 'push' keeps it and lets Ctrl+Z undo this change.
export function setDoc(d: Doc, o: { fit?: boolean; history?: 'reset' | 'push' } = {}) {
  if (o.history === 'push') snap();
  if (o.history === 'reset') {
    undo = [];
    redo = [];
    sel = null;
    fresh.clear();
  }
  stopReplay(true);
  doc = d;
  if (sel) {
    const id = sel.id;
    if (!(sel.kind === 't' ? getT(id) : sel.kind === 's' ? getS(id) : doc.links.some((l) => l.id === id))) sel = null;
  }
  render();
  if (o.fit) {
    fit(true);
    render();
  }
}

export const getDoc = () => doc;

// True while a change is half made (typing in a card, dragging, replaying), when the file should not be swapped underneath.
export const isBusy = () => !!editing || !!(drag && drag.moved) || !!replay;

export function setLocked(msg: string | null) {
  locked = msg;
  if (msg !== null) {
    commitEdit();
    stopReplay(true);
    sel = null;
  }
  render();
}

// Briefly highlights thoughts that arrived from outside and brings the last one into view.
export function flash(ids: string[]) {
  for (const id of ids) fresh.add(id);
  render();
  const last = ids.map(getT).filter((t): t is Thought => !!t).pop();
  if (last && !sel) ensureRect({ x: last.x, y: last.y, w: W, h: th(last) });
  setTimeout(() => {
    for (const id of ids) fresh.delete(id);
    render();
  }, 2600);
}

export const focusStart = () => $('eIn').focus();

// After a language change: rebuild cards and topics so their labels are redrawn.
export function relabel() {
  commitEdit();
  for (const m of [cardEls, secEls, labEls]) {
    for (const el of m.values()) el.remove();
    m.clear();
  }
  ctxSig = '';
  render();
}
