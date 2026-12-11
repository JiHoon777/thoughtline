// Opens Thoughtline in Chrome with maps made for the occasion, and takes pictures with the spots to point at.
// A scene imports it; SKILL.md shows one.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { build, preview } from 'vite';
import en from '../../../../src/i18n/en.ts';
import ko from '../../../../src/i18n/ko.ts';
import { STORAGE_KEY } from '../../../../src/platform/memory.ts';

const ROOT = resolve(import.meta.dirname, '../../../..');
const SETTLED_MS = 700; // the camera glides and new cards light up
const PAD = 4;
const WIDE = 620; // the narrowest a computer's picture is shown, as .wide in template.html

const DEVICES = {
  computer: { viewport: { width: 1180, height: 680 }, deviceScaleFactor: 1.5 },
  phone: { viewport: { width: 390, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const LANGS = { ko: { locale: 'ko-KR', words: ko }, en: { locale: 'en-US', words: en } };

const figures = []; // of every call, so that a before and an after end up in one figures.html

// Pictures go in <dir>/img, and what to paste for each of them in <dir>/figures.html.
// root: the source to take pictures of, when it is not this checkout.
export async function shoot(dir, scene, { root = ROOT } = {}) {
  const app = await start(dir, root);
  try {
    await scene(app);
  } finally {
    await app.close();
  }
}

async function start(dir, root) {
  // Built to a folder of its own: dist/ and a dev server may hold another version.
  const site = mkdtempSync(join(tmpdir(), 'thoughtline-'));
  await build({ root, logLevel: 'error', build: { outDir: site, emptyOutDir: true } });
  const server = await preview({ root, logLevel: 'error', build: { outDir: site }, preview: { port: 4180, strictPort: false } });
  const browser = await chromium.launch({ channel: 'chrome' });
  const url = server.resolvedUrls.local[0];
  mkdirSync(join(dir, 'img'), { recursive: true });

  // maps: { 'map name': JSON Canvas object or text }. The app opens the first by name, or its own sample when there are none.
  async function open(device, maps = {}, { lang = 'ko', dark = false } = {}) {
    const { locale, words } = LANGS[lang];
    const context = await browser.newContext({ ...DEVICES[device], locale, colorScheme: dark ? 'dark' : 'light' });
    const page = await context.newPage();
    const files = Object.fromEntries(Object.entries(maps).map(([name, map]) => [`${name}.canvas`, typeof map === 'string' ? map : JSON.stringify(map)]));
    await page.addInitScript(([key, text]) => localStorage.getItem(key) ?? localStorage.setItem(key, text), [STORAGE_KEY, JSON.stringify(files)]);
    await page.goto(url);
    // Not click(): the mouse would stay there and light up a card under it.
    await page.getByRole('button', { name: words['gate.memory'], exact: true }).dispatchEvent('click');
    await settle(page);
    return page;
  }

  async function settle(page) {
    await page.evaluate(() => document.fonts.ready.then(() => {}));
    await page.waitForTimeout(SETTLED_MS);
  }

  // mark, soft, pin: { 'what it is': locator or { x, y, width, height } }. A pin's name is its number, such as '1-1'.
  async function shot(page, name, { mark = {}, soft = {}, pin = {}, clip } = {}) {
    await settle(page);
    const view = clip ?? { x: 0, y: 0, ...page.viewportSize() };
    const percent = (value, whole) => `${((value / whole) * 100).toFixed(2)}%`;

    async function spot(what, target) {
      const box = typeof target.boundingBox === 'function' ? await target.boundingBox() : target;
      if (!box) throw new Error(`${name}: "${what}" is not on the screen`);
      const left = Math.max(box.x - PAD, view.x), right = Math.min(box.x + box.width + PAD, view.x + view.width);
      const top = Math.max(box.y - PAD, view.y), bottom = Math.min(box.y + box.height + PAD, view.y + view.height);
      if (left >= right || top >= bottom) throw new Error(`${name}: "${what}" is outside the picture`);
      return { left: left - view.x, top: top - view.y, width: right - left, height: bottom - top };
    }

    const lines = [];
    for (const [kind, spots] of [['hl', mark], ['hl soft', soft]])
      for (const [what, target] of Object.entries(spots)) {
        const { left, top, width, height } = await spot(what, target);
        lines.push(`  <i class="${kind}" style="left:${percent(left, view.width)};top:${percent(top, view.height)};width:${percent(width, view.width)};height:${percent(height, view.height)}"></i><!-- ${what} -->`);
      }
    for (const [no, target] of Object.entries(pin)) {
      const { left, top, width } = await spot(no, target);
      lines.push(`  <a class="pin" href="#item-${no}" style="left:${percent(left + width, view.width)};top:${percent(top, view.height)}">${no}</a>`);
    }

    await page.screenshot({ path: join(dir, 'img', `${name}.png`), clip });
    const scale = await page.evaluate(() => devicePixelRatio);
    const wide = view.width > WIDE;
    figures.push([
      `${wide ? '<div class="scroll"><figure class="shot wide">' : '<figure class="shot">'}<img src="img/${name}.png" width="${Math.round(view.width * scale)}" height="${Math.round(view.height * scale)}" alt="[그림에 보이는 것]">`,
      ...lines,
      wide ? '</figure></div>' : '</figure>',
    ].join('\n'));
    writeFileSync(join(dir, 'figures.html'), `${figures.join('\n\n')}\n`);
  }

  // The map as it is saved now.
  async function saved(page, map) {
    const files = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
    return JSON.parse(JSON.parse(files)[`${map}.canvas`]);
  }

  async function close() {
    await browser.close();
    await server.close();
    rmSync(site, { recursive: true, force: true });
  }

  return { open, settle, shot, saved, close };
}
