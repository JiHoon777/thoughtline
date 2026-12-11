// App shell: opens the map folder, loads and saves the current map, and keeps it in step
// with changes other apps and agents make to the files. Runs the same in the browser and
// in the desktop app; only src/platform differs.

import 'pretendard/dist/web/variable/pretendardvariable.css';
import './ui/style.css';
import AGENTS_MD from './core/agents-template.md?raw';
import { H, emptyDoc, type Doc } from './core/model';
import { FormatError, merge, parseCanvas, serializeCanvas, type Parsed } from './core/format';
import { Vault, cleanName } from './core/vault';
import { sample } from './core/sample';
import type { FolderFS } from './core/folder';
import { browserStorage, canPickFolder, onAppClose, pickFolder, reopenFolder, restoreFolder, setWindowTitle } from './platform';
import { LANGS, applyDom, getLang, onLangChange, setLang, t, type Lang } from './i18n';
import * as ed from './ui/editor';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const clone = (d: Doc): Doc => JSON.parse(JSON.stringify(d));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const errText = (e: unknown) =>
  e instanceof FormatError ? t(`format.${e.code}`, { detail: e.detail }) : e instanceof Error ? e.message : String(e);
const LAST_KEY = 'thoughtline.last';
const DEFAULT_FOLDER = 'Thoughtline';
const CLAUDE_MD = '@AGENTS.md\n';
const CHECK = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';

let vault: Vault | null = null;
let names: string[] = [];
let cur = ''; // the open map
let base: Doc | null = null; // the map as it is on disk, for merging outside changes
let lastText = ''; // the file text last read or written
let broken = false; // the file could not be read: never save over it
let dirty = false;
let pending = false; // an outside change waits until the person finishes what they are doing
let saveT = 0;
let unwatch: (() => void) | null = null;

// ---- saving

function scheduleSave() {
  dirty = true;
  clearTimeout(saveT);
  saveT = window.setTimeout(flush, 300);
}

// Saving, reloading, opening and renaming take turns, so none of them sees what another is halfway through.
let turn: Promise<unknown> = Promise.resolve();
function inTurn(job: () => Promise<void>) {
  const p = turn.then(job);
  turn = p.catch(() => {});
  return p;
}

const flush = () => inTurn(save);

async function save() {
  clearTimeout(saveT);
  if (!dirty || broken || !cur || !vault) return;
  dirty = false;
  try {
    // Someone may have written the file without the watcher noticing yet: saving over it would wipe that out.
    const theirs = await readOutside();
    if (theirs && ed.isBusy()) {
      if (theirs.kind === 'bad') return scheduleSave(); // locking the map now would cut the typing short
      pending = true; // the file gets both sides now, the screen when the person is done
      const mine = clone(ed.getDoc());
      await vault.write(cur, serializeCanvas(merge(base!, mine, theirs.doc).doc));
      base = mine;
      return;
    }
    if (theirs) takeIn(theirs);
    if (broken) return;
    const d = clone(ed.getDoc()), text = serializeCanvas(d);
    if (text === lastText) return;
    await vault.write(cur, text);
    lastText = text;
    base = d;
  } catch (e) {
    dirty = true;
    ed.toast(t('toast.saveFailed', { error: errText(e) }));
  }
}

// ---- loading

type Found = { kind: 'bad'; text: string; error: string } | ({ kind: 'ok'; text: string } & Parsed);
type Read = { kind: 'gone' } | Found;

async function readMap(name: string, retry = true): Promise<Read> {
  const text = await vault!.read(name);
  if (text == null) return { kind: 'gone' };
  let r: Read;
  try {
    r = { kind: 'ok', text, ...parseCanvas(text) };
  } catch (e) {
    r = { kind: 'bad', text, error: errText(e) };
  }
  // A writer may be halfway through the file; look once more before calling it broken or empty.
  if (retry && (r.kind === 'bad' || !text.trim())) {
    await sleep(400);
    return readMap(name, false);
  }
  return r;
}

// What someone else wrote into the open map since it was last read or saved.
// An empty file is one its writer has not filled yet, not a map someone cleared.
async function readOutside(): Promise<Found | null> {
  const r = await readMap(cur);
  return r.kind === 'gone' || r.text === lastText || !r.text.trim() ? null : r;
}

const openMap = (name: string) => inTurn(() => open(name));

async function open(name: string) {
  await save();
  H.clear();
  const r = await readMap(name);
  if (r.kind === 'gone') {
    ed.toast(t('toast.notFound', { name }));
    return;
  }
  await save(); // the person may have gone on changing the old map while the new one was read
  cur = name;
  localStorage.setItem(LAST_KEY, name);
  pending = false;
  dirty = false;
  lastText = r.text;
  setTitle();
  if (r.kind === 'bad') {
    broken = true;
    base = null;
    ed.setDoc(emptyDoc(), { history: 'reset' });
    ed.setLocked(t('lock.read', { name, error: r.error }));
    return;
  }
  broken = false;
  base = clone(r.doc);
  ed.setLocked(null);
  ed.setDoc(r.doc, { fit: true, history: 'reset' });
  if (r.changed) scheduleSave();
}

// The open map changed on disk.
const reload = () =>
  inTurn(async () => {
    pending = false;
    if (!vault || !cur) return;
    const theirs = await readOutside();
    if (!theirs) return;
    if (ed.isBusy()) pending = true;
    else takeIn(theirs);
  });

// Merges what someone else wrote into the open map, keeping what the person changed since the last save.
function takeIn(r: Found) {
  lastText = r.text;
  if (r.kind === 'bad') {
    broken = true;
    ed.setLocked(t('lock.read', { name: cur, error: r.error }));
    return;
  }
  const wasBroken = broken, firstRead = !base; // firstRead: the map was already unreadable when it was opened
  broken = false;
  const ours = ed.getDoc(), before = new Set(ours.thoughts.map((x) => x.id));
  let next = r.doc, keptLocal = false;
  if (base) ({ doc: next, keptLocal } = merge(base, ours, r.doc));
  base = clone(r.doc);
  if (wasBroken) ed.setLocked(null);
  ed.setDoc(next, firstRead ? { history: 'reset', fit: true } : { history: 'push' });
  const added = next.thoughts.filter((x) => !before.has(x.id)).map((x) => x.id);
  if (!firstRead) {
    if (added.length) ed.flash(added);
    ed.toast(added.length ? t('toast.added', { n: added.length }) : t('toast.redrawn'));
  }
  if (keptLocal || r.changed) scheduleSave();
}

async function onDiskChange(changed: string[]) {
  if (!vault) return;
  let gone = '';
  await inTurn(async () => {
    names = await vault!.maps().catch(() => names);
    if (!cur || names.includes(cur)) return;
    // Deleted or renamed outside the app.
    gone = cur;
    cur = '';
    dirty = false;
  });
  if (!$('mMenu').hidden) renderMenu();
  if (gone) {
    if (names.length) await openMap(names[0]);
    else await newMap();
    ed.toast(t('toast.gone', { name: gone }));
    return;
  }
  if (changed.includes(cur)) await reload();
}

// ---- folder

async function useFolder(fs: FolderFS) {
  await flush();
  unwatch?.();
  unwatch = null;
  $('gate').hidden = true;
  vault = new Vault(fs);
  cur = '';
  try {
    if (fs.kind !== 'memory') {
      await vault.ensure('AGENTS.md', AGENTS_MD);
      await vault.ensure('CLAUDE.md', CLAUDE_MD);
    }
  } catch (e) {
    ed.toast(t('toast.agentsFailed', { error: errText(e) }));
  }
  names = await vault.maps();
  if (!names.length) {
    const tour = sample(getLang());
    await vault.write(tour.name, serializeCanvas(tour.doc));
    names = await vault.maps();
  }
  renderAiHint();
  const last = localStorage.getItem(LAST_KEY);
  await openMap(last && names.includes(last) ? last : names[0]);
  unwatch = await vault.watch((n) => void onDiskChange(n));
}

async function tryFolder(get: () => Promise<FolderFS | null>) {
  try {
    const fs = await get();
    if (fs) await useFolder(fs);
    return !!fs;
  } catch (e) {
    ed.toast(t('toast.pickFailed', { error: errText(e) }));
    return false;
  }
}

// Browser with folder access but no permission yet: ask with a button, since the prompt needs a click.
function showGate(saved: string | null) {
  ed.setDoc(emptyDoc(), { history: 'reset' });
  ed.setLocked('');
  $('gReopen').hidden = !saved;
  $('gReopen').textContent = saved ? t('gate.reopen', { name: saved }) : '';
  $('gPick').textContent = t(saved ? 'gate.pickOther' : 'gate.pick');
  $('gPick').className = saved ? 'btn' : 'btn pri';
  $('gate').hidden = false;
}

function renderAiHint() {
  const kind = vault?.fs.kind;
  $('eAi').textContent = t(kind === 'memory' ? (canPickFolder() ? 'empty.aiPick' : 'empty.aiNone') : 'empty.aiFolder');
}

async function newMap() {
  if (!vault) return;
  const stem = t('map.untitled');
  let name = stem;
  for (let i = 2; names.includes(name); i++) name = `${stem} ${i}`;
  await vault.write(name, serializeCanvas(emptyDoc()));
  names = await vault.maps();
  await openMap(name);
  ed.focusStart();
}

async function renameTo(raw: string) {
  const name = cleanName(raw);
  if (!vault || !cur || !name || name === cur) return setTitle();
  if (names.some((n) => n !== cur && n.toLowerCase() === name.toLowerCase())) {
    ed.toast(t('toast.exists', { name }));
    return setTitle();
  }
  const v = vault, old = cur;
  await inTurn(async () => {
    await save();
    try {
      await v.rename(old, name);
      cur = name;
      localStorage.setItem(LAST_KEY, name);
    } catch (e) {
      ed.toast(t('toast.renameFailed', { error: errText(e) }));
    }
  });
  names = await vault.maps().catch(() => names);
  setTitle();
}

function setTitle() {
  const input = $<HTMLInputElement>('mTitle');
  if (document.activeElement !== input) input.value = cur;
  setWindowTitle(cur ? t('window.title', { name: cur }) : t('app.name'));
}

function renderMenu() {
  $('mList').innerHTML = names
    .map((n) => `<button class="mi" type="button" data-n="${esc(n)}"><span class="ck">${n === cur ? CHECK : ''}</span><span class="mn">${esc(n)}</span></button>`)
    .join('');
  const fs = vault?.fs;
  $('mPath').textContent = fs ? fs.label || t('menu.browserStorage') : '';
  $('mPath').title = $('mPath').textContent!;
  $('mReveal').hidden = !fs?.reveal;
  $('mPick').hidden = !canPickFolder();
  $('mPickLabel').textContent = t(fs?.kind === 'memory' ? 'menu.pickFirst' : 'menu.pick');
  $('mLang').innerHTML = LANGS.map(
    (l) => `<button type="button" data-lang="${l.id}" aria-pressed="${l.id === getLang()}"${l.id === getLang() ? ' class="on"' : ''}>${esc(l.name)}</button>`,
  ).join('');
}

// ---- wiring

function wire() {
  const title = $<HTMLInputElement>('mTitle');
  title.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) title.blur();
    if (e.key === 'Escape') {
      title.value = cur;
      title.blur();
    }
  });
  title.addEventListener('blur', () => void renameTo(title.value));
  $('mBtn').onclick = async () => {
    const open = $('mMenu').hidden;
    ed.closePops();
    if (!open) return;
    try {
      if (vault) names = await vault.maps();
    } catch {}
    renderMenu();
    $('mMenu').hidden = false;
    $('mBtn').setAttribute('aria-expanded', 'true');
  };
  $('mList').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.mi');
    if (!b) return;
    ed.closePops();
    if (b.dataset.n !== cur) void openMap(b.dataset.n!);
  });
  $('mNew').onclick = () => {
    ed.closePops();
    void newMap();
  };
  $('mReveal').onclick = () => {
    ed.closePops();
    vault?.fs.reveal?.().catch((e) => ed.toast(t('toast.revealFailed', { error: errText(e) })));
  };
  $('mPick').onclick = () => {
    ed.closePops();
    void tryFolder(() => pickFolder(t('menu.pickTitle')));
  };
  $('mLang').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-lang]');
    if (b) setLang(b.dataset.lang as Lang);
  });
  $('gReopen').onclick = async () => {
    if (!(await tryFolder(reopenFolder))) ed.toast(t('gate.denied'));
  };
  $('gPick').onclick = () => void tryFolder(() => pickFolder(t('menu.pickTitle')));
  $('gMemory').onclick = () => void useFolder(browserStorage());
  onLangChange(() => {
    ed.relabel();
    renderMenu();
    renderAiHint();
    setTitle();
    if (!$('gate').hidden) showGate($('gReopen').hidden ? null : ($('gReopen').dataset.name ?? null));
  });
  onAppClose(flush);
}

async function boot() {
  applyDom();
  ed.initEditor({
    change: scheduleSave,
    idle: () => {
      if (pending && !ed.isBusy()) void reload();
    },
  });
  wire();
  try {
    const r = await restoreFolder(DEFAULT_FOLDER);
    if ('fs' in r) await useFolder(r.fs);
    else {
      $('gReopen').dataset.name = r.ask.saved ?? '';
      showGate(r.ask.saved);
    }
  } catch (e) {
    ed.setLocked(t('lock.folder', { error: errText(e) }));
  }
  if (import.meta.env.DEV) Object.assign(window, { thoughtline: { get vault() { return vault; }, parseCanvas, serializeCanvas } });
}

void boot();
