// Looks at a finished page before it goes up: node check.mjs <folder with index.html>
// Prints what is wrong, leaves pictures of every part in <folder>/check, and exits with 1 when something is wrong.

import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const VIEWS = [
  { width: 1280, dark: false },
  { width: 720, dark: false },
  { width: 390, dark: true },
];

const dir = resolve(process.argv[2] ?? '.');
const out = join(dir, 'check');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const problems = new Set();

for (const { width, dark } of VIEWS) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: dark ? 'dark' : 'light' });
  await page.goto(pathToFileURL(join(dir, 'index.html')).href);
  await page.waitForLoadState('networkidle');

  const found = await page.evaluate(() => {
    const list = [];
    const wide = document.documentElement.scrollWidth - innerWidth;
    if (wide > 0) list.push(`the page is ${wide}px wider than a ${innerWidth}px screen`);
    for (const img of document.images) {
      const src = img.getAttribute('src');
      if (!img.naturalWidth) list.push(`${src} did not load`);
      if (!img.alt) list.push(`${src} has no alt`);
      else if (/^\[.*\]$/.test(img.alt)) list.push(`${src} still has the alt of the template`);
    }
    for (const el of document.querySelectorAll('.hl, .pin')) {
      const spot = el.getBoundingClientRect(), frame = el.closest('.shot')?.getBoundingClientRect();
      const x = spot.x + spot.width / 2, y = spot.y + spot.height / 2;
      if (!frame || x < frame.left || x > frame.right || y < frame.top || y > frame.bottom) list.push(`${el.outerHTML} is off its picture`);
    }
    for (const a of document.querySelectorAll('a[href^="#"]'))
      if (!document.getElementById(a.getAttribute('href').slice(1))) list.push(`${a.getAttribute('href')} goes nowhere`);
    for (const left of document.body.innerText.match(/\[[^\]\n]+\]/g) ?? []) list.push(`${left} is still the template's`);
    for (const meta of document.querySelectorAll('title, meta[name="claude:search"]'))
      if (/^\[/.test(meta.content ?? meta.textContent)) list.push(`<${meta.localName}> is still the template's`);
    return list;
  });
  for (const p of found) problems.add(p);

  const parts = page.locator('.band');
  for (let i = 0; i < (await parts.count()); i++) await parts.nth(i).screenshot({ path: join(out, `${width}-${i}.png`) });
  await page.close();
}
await browser.close();

for (const p of problems) console.log(`- ${p}`);
console.log(problems.size ? `${problems.size} to fix` : 'nothing to fix');
console.log(`pictures: ${out}`);
process.exitCode = problems.size ? 1 : 0;
