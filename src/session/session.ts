// Keeps the open map and its file in step: opens maps, saves what the person changes,
// and takes in what other apps and agents write.

import type { FolderFS } from '../core/folder';
import type { Heights } from '../core/geometry';
import { parseCanvas, serializeCanvas, type Parsed } from '../core/format';
import { merge } from '../core/merge';
import { emptyDoc, type Doc } from '../core/model';
import type { DocStore } from '../core/store';
import { Vault, cleanName } from '../core/vault';

// What the session asks of the screen.
export interface Screen {
  // A change is half made (typing in a card, dragging, replaying), so the map must not be swapped underneath.
  isBusy(): boolean;
  heights(): Heights;
}

// What a folder that is new to the app starts with.
export interface Starter {
  files: Record<string, string>;
  map(): { name: string; doc: Doc };
  untitled(): string;
}

export type SessionEvent =
  | { k: 'state' } // the folder, its maps, the open one or whether it can be read changed
  | { k: 'opened'; created: boolean } // another map is on the screen
  | { k: 'outside'; added: string[] } // someone changed the open map; the ids of the thoughts they added
  | { k: 'gone'; name: string } // the open map is no longer in the folder
  | { k: 'missing'; name: string } // the map to open is not in the folder
  | { k: 'taken'; name: string } // another map has the new name
  | { k: 'failed'; what: 'save' | 'rename' | 'files' | 'watch'; error: unknown };

type Found = { k: 'bad'; text: string; error: unknown } | ({ k: 'ok'; text: string } & Parsed);

const SAVE_AFTER_MS = 300, LOOK_AGAIN_AFTER_MS = 400;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Session {
  names: string[] = []; // the maps in the folder
  map = ''; // the open one
  broken: { error: unknown } | null = null; // the open map's file could not be read: never save over it

  private vault: Vault | null = null;
  private starter: Starter | null = null;
  private base: Doc | null = null; // the map as it is on disk, for merging outside changes
  private lastText = ''; // the file text last read or written
  private dirty = false;
  private pending = false; // an outside change waits until the person finishes what they are doing
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private unwatch: (() => void) | null = null;

  constructor(
    private store: DocStore,
    private screen: Screen,
    private emit: (e: SessionEvent) => void,
  ) {
    store.subscribe((from) => {
      if (from === 'person') this.scheduleSave();
    });
  }

  get folder(): FolderFS | null {
    return this.vault?.fs ?? null;
  }

  async useFolder(fs: FolderFS, starter: Starter, last: string | null) {
    await this.flush();
    this.unwatch?.();
    this.unwatch = null;
    const vault = (this.vault = new Vault(fs));
    this.starter = starter;
    this.map = '';
    try {
      if (fs.kind !== 'memory') for (const [file, text] of Object.entries(starter.files)) await vault.ensure(file, text);
    } catch (error) {
      this.emit({ k: 'failed', what: 'files', error });
    }
    this.names = await vault.maps();
    if (!this.names.length) {
      const { name, doc } = starter.map();
      await vault.write(name, serializeCanvas(doc));
      this.names = await vault.maps();
    }
    this.emit({ k: 'state' });
    await this.openMap(last && this.names.includes(last) ? last : this.names[0]);
    try {
      this.unwatch = await vault.watch((names) => void this.onDiskChange(names));
    } catch (error) {
      this.emit({ k: 'failed', what: 'watch', error });
    }
  }

  openMap(name: string, created = false) {
    return this.inTurn(() => this.open(name, created));
  }

  async newMap() {
    if (!this.vault || !this.starter) return;
    const stem = this.starter.untitled();
    let name = stem;
    for (let i = 2; this.names.includes(name); i++) name = `${stem} ${i}`;
    await this.vault.write(name, serializeCanvas(emptyDoc()));
    this.names = await this.vault.maps();
    await this.openMap(name, true);
  }

  async rename(raw: string) {
    const name = cleanName(raw), vault = this.vault, old = this.map;
    if (!vault || !old || !name || name === old) return;
    if (this.names.some((n) => n !== old && n.toLowerCase() === name.toLowerCase())) return this.emit({ k: 'taken', name });
    await this.inTurn(async () => {
      await this.save();
      try {
        await vault.rename(old, name);
        this.map = name;
      } catch (error) {
        this.emit({ k: 'failed', what: 'rename', error });
      }
    });
    await this.listMaps();
  }

  async listMaps() {
    if (this.vault) this.names = await this.vault.maps().catch(() => this.names);
    this.emit({ k: 'state' });
  }

  readonly flush = () => this.inTurn(() => this.save());

  // The person finished what they were doing.
  idle() {
    if (this.pending && !this.screen.isBusy()) void this.reload();
  }

  // Saving, reloading, opening and renaming take turns, so none of them sees what another is halfway through.
  private turn: Promise<unknown> = Promise.resolve();
  private inTurn(job: () => Promise<void>) {
    const p = this.turn.then(job);
    this.turn = p.catch(() => {});
    return p;
  }

  private scheduleSave() {
    this.dirty = true;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(this.flush, SAVE_AFTER_MS);
  }

  private async save() {
    clearTimeout(this.saveTimer);
    if (!this.dirty || this.broken || !this.map || !this.vault) return;
    this.dirty = false;
    try {
      // Someone may have written the file without the watcher noticing yet: saving over it would wipe that out.
      const theirs = await this.readOutside();
      if (theirs && this.screen.isBusy()) return await this.saveMergedBehindTheScreen(theirs);
      if (theirs) this.takeIn(theirs);
      if (this.broken) return;
      const doc = this.store.doc, text = serializeCanvas(doc, this.screen.heights());
      if (text === this.lastText) return;
      await this.vault.write(this.map, text);
      this.lastText = text;
      this.base = doc;
    } catch (error) {
      this.dirty = true;
      this.emit({ k: 'failed', what: 'save', error });
    }
  }

  // The file gets both sides now, the screen when the person is done: until then `base` is what they had when it was written.
  private async saveMergedBehindTheScreen(theirs: Found) {
    if (theirs.k === 'bad') return this.scheduleSave(); // locking the map now would cut the typing short
    this.pending = true;
    const mine = this.store.doc;
    await this.vault!.write(this.map, serializeCanvas(merge(this.base!, mine, theirs.doc).doc, this.screen.heights()));
    this.base = mine;
  }

  private async readMap(name: string, again = true): Promise<Found | null> {
    const text = await this.vault!.read(name);
    if (text === null) return null;
    let r: Found;
    try {
      r = { k: 'ok', text, ...parseCanvas(text) };
    } catch (error) {
      r = { k: 'bad', text, error };
    }
    // A writer may be halfway through the file; look once more before calling it broken or empty.
    if (again && (r.k === 'bad' || !text.trim())) {
      await sleep(LOOK_AGAIN_AFTER_MS);
      return this.readMap(name, false);
    }
    return r;
  }

  // What someone else wrote into the open map since it was last read or saved.
  // An empty file is one its writer has not filled yet, not a map someone cleared.
  private async readOutside() {
    const r = await this.readMap(this.map);
    return !r || r.text === this.lastText || !r.text.trim() ? null : r;
  }

  private async open(name: string, created: boolean) {
    await this.save();
    const r = await this.readMap(name);
    if (!r) return this.emit({ k: 'missing', name });
    await this.save(); // the person may have gone on changing the old map while the new one was read
    this.map = name;
    this.pending = false;
    this.dirty = false;
    this.lastText = r.text;
    this.broken = r.k === 'bad' ? { error: r.error } : null;
    this.base = r.k === 'bad' ? null : r.doc;
    this.store.open(this.base ?? emptyDoc());
    this.emit({ k: 'state' });
    if (r.k === 'bad') return;
    this.emit({ k: 'opened', created });
    if (r.changed) this.scheduleSave();
  }

  private reload() {
    return this.inTurn(async () => {
      this.pending = false;
      if (!this.vault || !this.map) return;
      const theirs = await this.readOutside();
      if (!theirs) return;
      if (this.screen.isBusy()) this.pending = true;
      else this.takeIn(theirs);
    });
  }

  // Merges what someone else wrote into the open map, keeping what the person changed since the last save.
  private takeIn(r: Found) {
    this.lastText = r.text;
    const wasBroken = this.broken;
    this.broken = r.k === 'bad' ? { error: r.error } : null;
    if (wasBroken || this.broken) this.emit({ k: 'state' });
    if (r.k === 'bad') return;

    const firstRead = !this.base; // the map was already unreadable when it was opened
    const before = new Set(this.store.doc.thoughts.map((t) => t.id));
    const { doc, keptLocal } = this.base ? merge(this.base, this.store.doc, r.doc) : { doc: r.doc, keptLocal: false };
    this.base = r.doc;
    if (firstRead) {
      this.store.open(doc);
      this.emit({ k: 'opened', created: false });
    } else {
      this.store.apply(doc, 'outside');
      this.emit({ k: 'outside', added: doc.thoughts.map((t) => t.id).filter((id) => !before.has(id)) });
    }
    if (keptLocal || r.changed) this.scheduleSave();
  }

  private async onDiskChange(changed: string[]) {
    const vault = this.vault;
    if (!vault) return;
    let gone = '';
    await this.inTurn(async () => {
      this.names = await vault.maps().catch(() => this.names);
      if (!this.map || this.names.includes(this.map)) return;
      // Deleted or renamed outside the app.
      gone = this.map;
      this.map = '';
      this.dirty = false;
    });
    this.emit({ k: 'state' });
    if (gone) {
      if (this.names.length) await this.openMap(this.names[0]);
      else await this.newMap();
      this.emit({ k: 'gone', name: gone });
    } else if (changed.includes(this.map)) await this.reload();
  }
}
