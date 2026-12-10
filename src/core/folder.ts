// The one thing the app needs from the outside world: a folder of text files.
//
// Each platform implements it in src/platform:
//   desktop.ts  the desktop app (Tauri), a real folder on disk
//   browser.ts  Chrome and Edge, a real folder through the File System Access API
//   memory.ts   other browsers, a stand-in folder kept in the browser's storage
//
// Everything above this interface (the vault, the file format, the editor) is the same everywhere.

export interface FolderFS {
  readonly kind: 'desktop' | 'browser' | 'memory';
  // What to show the person: a full path on desktop, the folder name in a browser, '' for browser storage.
  readonly label: string;
  // Names of the files directly inside the folder.
  list(): Promise<string[]>;
  // The file's text, or null when it is not there.
  read(file: string): Promise<string | null>;
  // Creates or replaces the file.
  write(file: string, text: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  // Calls back with the names of files that were added, changed or removed, by anyone.
  watch(onChange: (files: string[]) => void): Promise<() => void>;
  // Shows the folder in the system file manager, where the platform can.
  reveal?(): Promise<void>;
}
