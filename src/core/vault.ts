// A vault is a folder of maps: one map per .canvas file, the file name is the map's title.
// It works on any FolderFS, so the desktop app and the browser share it.

import type { FolderFS } from './folder';

const EXT = '.canvas';
const mapName = (file: string) => (file.endsWith(EXT) && !file.startsWith('.') ? file.slice(0, -EXT.length) : null);
const isName = (n: string | null): n is string => !!n;

export class Vault {
  constructor(readonly fs: FolderFS) {}

  async maps() {
    return (await this.fs.list()).map(mapName).filter(isName).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }
  read(name: string) {
    return this.fs.read(name + EXT);
  }
  write(name: string, text: string) {
    return this.fs.write(name + EXT, text);
  }
  rename(from: string, to: string) {
    return this.fs.rename(from + EXT, to + EXT);
  }
  // Writes a file such as AGENTS.md only when it is not there yet, so the person's edits stay.
  async ensure(file: string, text: string) {
    if ((await this.fs.read(file)) !== null) return false;
    await this.fs.write(file, text);
    return true;
  }
  // Calls back with the names of maps that changed on disk.
  watch(onChange: (names: string[]) => void) {
    return this.fs.watch((files) => onChange(files.map(mapName).filter(isName)));
  }
}

// Characters a file name cannot hold on Windows, macOS or Linux.
export function cleanName(raw: string) {
  return raw
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.canvas$/i, '')
    .replace(/^\.+/, '')
    .slice(0, 120);
}
