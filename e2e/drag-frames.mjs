// Measures how long a frame takes while one card of a 300-card map is dragged.
//
//   node e2e/drag-frames.mjs <name>=<built folder> [<name>=<built folder> ...] [--rounds 5]
//
// Every round opens each build once, in turn, in the installed Chrome.

import { chromium } from '@playwright/test';
import { preview } from 'vite';

const args = process.argv.slice(2);
const flag = args.indexOf('--rounds');
const rounds = flag < 0 ? 5 : Number(args.splice(flag, 2)[1]);
const builds = args.map((a) => a.split('='));

const TOPICS = 20, PER_TOPIC = 15, MOVES = 180;

function bigMap() {
  const nodes = [], edges = [];
  for (let s = 0; s < TOPICS; s++) {
    const gx = (s % 5) * 900, gy = Math.floor(s / 5) * 760;
    nodes.push({ id: `s${s}`, type: 'group', label: `Topic ${s}`, x: gx - 24, y: gy - 60, width: 748, height: 684, color: String((s % 6) + 1) });
    for (let i = 0; i < PER_TOPIC; i++) {
      const id = `t${s}-${i}`;
      nodes.push({ id, type: 'text', text: `Card ${s}-${i} with a thought of a usual length`, x: gx + (i % 3) * 240, y: gy + Math.floor(i / 3) * 120, width: 220, height: 92 });
      if (i) edges.push({ id: `e${s}-${i}`, fromNode: `t${s}-${i - 1}`, toNode: id });
    }
  }
  return JSON.stringify({ nodes, edges });
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const show = (a) => `${median(a).toFixed(2)} (${Math.min(...a).toFixed(2)}~${Math.max(...a).toFixed(2)})`;

async function traced(cdp, work) {
  const events = [];
  cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'toplevel'] } });
  await work();
  const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end');
  await done;
  cdp.removeAllListeners('Tracing.dataCollected');
  return events;
}

// Average time between drawn frames, and how long the page's main thread worked for each of them.
function frames(events) {
  const pid = events.find((e) => e.name === 'EventDispatch' && e.args?.data?.type === 'pointermove')?.pid;
  const moves = events.filter((e) => e.pid === pid && e.name === 'EventDispatch' && e.args.data.type === 'pointermove');
  const main = moves[0].tid, from = moves[0].ts, to = moves.at(-1).ts;
  const within = (e) => e.pid === pid && e.ts >= from && e.ts <= to;
  const drawn = events.filter((e) => e.name === 'DrawFrame' && within(e)).map((e) => e.ts).sort((a, b) => a - b);
  const busy = events.filter((e) => within(e) && e.tid === main && e.ph === 'X' && e.name.endsWith('RunTask')).reduce((s, e) => s + e.dur, 0);
  return { moves: moves.length, frame: (drawn.at(-1) - drawn[0]) / (drawn.length - 1) / 1000, work: busy / drawn.length / 1000 };
}

async function drag(browser, url, { wholeMap, slow }) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await page.addInitScript((map) => {
    localStorage.setItem('thoughtline.mode', 'memory');
    if (!localStorage.getItem('thoughtline.memory')) localStorage.setItem('thoughtline.memory', JSON.stringify({ 'big.canvas': map }));
  }, bigMap());
  await page.goto(url);
  const card = page.getByRole('main').getByText('Card 0-4 ', { exact: false }).first();
  await card.waitFor();
  if (wholeMap) await page.keyboard.press('Shift+Digit1');
  await page.waitForTimeout(1200);
  const placed = () => page.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem('thoughtline.memory'))['big.canvas']).nodes.find((n) => n.id === 't0-4').x);
  const before = await placed(), box = await card.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
  await page.mouse.move(x, y);
  await page.mouse.down();
  const events = await traced(cdp, async () => {
    for (let i = 1; i <= MOVES; i++) await page.mouse.move(x + i, y + 40 * Math.sin(i / 12));
  });
  await page.mouse.up();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(1500);
  const moved = (await placed()) - before;
  if (moved < 100) throw new Error(`the card moved only ${moved}`);
  const r = frames(events);
  await page.context().close();
  return r;
}

const servers = await Promise.all(builds.map(([, dir], i) => preview({ configFile: false, build: { outDir: dir }, preview: { port: 4180 + i, strictPort: true } })));
const browser = await chromium.launch({ channel: 'chrome' });
console.log(`Chrome ${browser.version()}, ${TOPICS * PER_TOPIC} cards, ${MOVES} moves, ${rounds} rounds, median (min~max)`);
for (const setup of [{ wholeMap: false, slow: 1 }, { wholeMap: true, slow: 1 }, { wholeMap: false, slow: 6 }, { wholeMap: true, slow: 6 }]) {
  const results = new Map(builds.map(([name]) => [name, []]));
  for (let i = 0; i < rounds; i++) for (const [b, [name]] of builds.entries()) results.get(name).push(await drag(browser, `http://localhost:${4180 + b}/`, setup));
  console.log(`\n${setup.wholeMap ? 'whole map on screen' : 'as opened'}${setup.slow > 1 ? `, CPU slowed ${setup.slow}x` : ''}`);
  for (const [name, rs] of results) console.log(`  ${name.padEnd(10)} frame ${show(rs.map((r) => r.frame))} ms, main thread ${show(rs.map((r) => r.work))} ms/frame, ${mean(rs.map((r) => r.moves)).toFixed(0)} moves handled`);
}
await browser.close();
await Promise.all(servers.map((s) => s.close()));
process.exit(0);
