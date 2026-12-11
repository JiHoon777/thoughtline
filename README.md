# Thoughtline

**English** · [한국어](README.ko.md)

A local-first canvas for chaining thoughts by topic. Every map is a plain [JSON Canvas](https://jsoncanvas.org) file in a folder you choose, so you, Obsidian and AI agents such as Claude Code, Codex and Antigravity can all work on the same maps.

- **Topics and thought chains.** Topics are coloured areas; thoughts are cards linked one after another. <kbd>Tab</kbd> adds the next thought, <kbd>Enter</kbd> a sibling below.
- **The order you thought in is kept.** Replay walks through a map card by card.
- **Files, not a database.** One `.canvas` file per map. The file name is the title. Obsidian opens the same files.
- **Made to think with agents.** The app writes an `AGENTS.md` into the folder. Open an agent session in that folder and talk: the agent adds to an existing map or starts a new one, and the app redraws it live, with the agent's cards dashed and signed. <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes changes made outside the app too.
- **Desktop and browser.** The desktop app (Windows, macOS, Linux) and the web app run the same code. In Chrome and Edge the web app opens a real folder; other browsers keep maps in browser storage.

## Download

Installers are on the [Releases](https://github.com/JiHoon777/thoughtline/releases) page.

| System | File |
| --- | --- |
| Windows | `Thoughtline_<version>_x64-setup.exe` (or the `.msi`) |
| macOS, Apple silicon and Intel | `Thoughtline_<version>_universal.dmg` |
| Linux | `.AppImage`, `.deb` or `.rpm` |

The app is not code-signed yet, so the first launch shows a warning:

- **Windows:** SmartScreen says "Windows protected your PC". Click **More info**, then **Run anyway**.
- **macOS:** Gatekeeper will not open the app. Open **System Settings → Privacy & Security** and click **Open Anyway**. If macOS says the app is damaged, run `xattr -cr /Applications/Thoughtline.app` once.

## Thinking with an AI agent

1. Open Thoughtline. It uses `Documents/Thoughtline` unless you pick another folder from the map menu.
2. Start an agent in that folder:
   ```sh
   cd ~/Documents/Thoughtline
   claude        # or: codex
   ```
   In Antigravity, open the folder as the workspace.
3. Talk as usual. The agent reads `AGENTS.md` (Claude Code reads it through `CLAUDE.md`), records the thoughts worth keeping, and links them to what is already there. New cards glow in the app as they arrive.

Several agents can work in the same folder at once. Each one re-reads a file right before writing it, prefixes its ids with its name, and leaves the person's own thoughts alone unless asked. If the app has unsaved changes when a file changes on disk, it merges the two, and your changes win where both touched the same card.

The rules the agents follow are in [`src/core/agents-template.md`](src/core/agents-template.md). The app copies them into the folder once. Edit the folder's copy to change how your agents write; the app never overwrites it.

## File format

Maps are JSON Canvas 1.0 with two optional fields.

| Thoughtline | JSON Canvas |
| --- | --- |
| Topic | `group` node: `label`, `color` |
| Thought | `text` node. The first paragraph is the card; text after a blank line is the memo |
| Link | edge between two text nodes |
| Thinking order | order of text nodes in `nodes` |
| Who wrote it | `author` on a text node (optional) |
| Topic hint | `group` on a text node with no coordinates (optional, used once) |

Agents may leave out `x`, `y`, `width` and `height`. The app places such cards next to the thought they follow, or inside their topic, and writes the coordinates back. Nodes and fields the app does not use, such as file and link nodes, are kept as they are. A file that is not valid JSON is never overwritten: the map shows what is wrong and reopens once the file is fixed.

## Develop

You need Node 22.12+ and pnpm. The desktop app also needs Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```sh
pnpm install
pnpm dev          # web app at http://localhost:1420
pnpm tauri dev    # desktop app
pnpm build        # web build in dist/
pnpm test         # unit tests
pnpm test:e2e     # browser tests, in the Google Chrome you have installed
pnpm tauri build  # desktop installers
```

```
src/
  core/      model, what a person can do to a map, undo, JSON Canvas reading and writing, merging, AGENTS.md template
  session/   opens maps, saves, follows outside changes
  canvas/    camera, pointer gestures and keys
  platform/  folder access: desktop.ts (Tauri), browser.ts (File System Access API), memory.ts (browser storage)
  app/       the screen (Svelte 5) and styles
  i18n/      Korean and English
  main.ts    puts the app on the page
e2e/         browser tests
src-tauri/   desktop shell
```

Everything above `src/platform` talks to the `FolderFS` interface in `src/core/folder.ts`, so the same code runs in the browser and the desktop app. Tauri code is loaded only inside the desktop app.

To add a language, copy `src/i18n/en.ts`, translate it and add it to `LANGS` in `src/i18n/index.ts`.

## License

[MIT](LICENSE)
