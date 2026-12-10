import { expect, test, type Locator, type Page } from '@playwright/test';
import ko from '../src/i18n/ko';
import en from '../src/i18n/en';
import { sample } from '../src/core/sample';

// Browser storage stands in for the map folder: one localStorage value, { "<map>.canvas": "<file text>" }.
const FOLDER = 'thoughtline.memory';
const TOUR = sample('ko');

type Node = { id: string; type: string; text?: string; label?: string; x: number; y: number; width: number };
type Canvas = { nodes: Node[]; edges: { fromNode: string; toNode: string }[] };
type Pt = { x: number; y: number };

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const mapTitle = (page: Page) => page.getByRole('textbox', { name: ko['title.aria'] });
// A card or a topic title. The play button, the side panel (even closed) and the zoomed-out
// labels can hold the same words, so only what is visible on the map counts.
const onMap = (page: Page, text: string) => page.getByRole('main').getByText(text, { exact: true }).filter({ visible: true });

async function openApp(page: Page) {
  await page.goto('/');
  await button(page, ko['gate.memory']).click();
  await expect(mapTitle(page)).toHaveValue(TOUR.name);
}

async function newMap(page: Page) {
  await button(page, ko['menu.open']).click();
  await button(page, ko['menu.new']).click();
  await expect(mapTitle(page)).toHaveValue(ko['map.untitled']);
  return ko['map.untitled'];
}

async function saved(page: Page, map: string): Promise<Canvas> {
  const text = await page.evaluate(([key, file]) => JSON.parse(localStorage.getItem(key) ?? '{}')[file], [FOLDER, `${map}.canvas`]);
  return JSON.parse(text);
}

// A map file in words: topic names, thoughts in thinking order, links as "from → to".
function shape(c: Canvas) {
  const text = new Map(c.nodes.map((n) => [n.id, n.text]));
  return {
    topics: c.nodes.filter((n) => n.type === 'group').map((n) => n.label),
    thoughts: c.nodes.filter((n) => n.type === 'text').map((n) => n.text),
    links: c.edges.map((e) => `${text.get(e.fromNode)} → ${text.get(e.toNode)}`).sort(),
  };
}

const nodeOf = (c: Canvas, text: string) => c.nodes.find((n) => n.text === text)!;

// Plays an agent writing the map file: another tab of the same browser changes the storage,
// and the app's tab gets a real storage event.
async function writeOutside(page: Page, map: string, text: string) {
  const other = await page.context().newPage();
  await other.route('**/outside', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
  await other.goto('/outside');
  await other.evaluate(([key, file, text]) => {
    const files = JSON.parse(localStorage.getItem(key) ?? '{}');
    files[file] = text;
    localStorage.setItem(key, JSON.stringify(files));
  }, [FOLDER, `${map}.canvas`, text]);
  await other.close();
}

async function center(l: Locator): Promise<Pt> {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

async function drag(page: Page, from: Pt, to: Pt) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
}

test('처음 열면 예시 지도가 보인다', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: ko['gate.title'] })).toBeVisible();
  await button(page, ko['gate.memory']).click();

  await expect(mapTitle(page)).toHaveValue(TOUR.name);
  for (const s of TOUR.doc.sections) await expect(onMap(page, s.title)).toBeVisible();
  for (const t of TOUR.doc.thoughts) await expect(onMap(page, t.text)).toBeVisible();
});

test('새 지도를 만들고 이름을 바꾸면 지도 목록에 새 이름만 있다', async ({ page }) => {
  await openApp(page);
  const old = await newMap(page);
  await button(page, ko['menu.open']).click();
  await expect(button(page, old)).toBeVisible();
  await page.keyboard.press('Escape');

  await mapTitle(page).fill('운영체제 공부');
  await mapTitle(page).press('Enter');
  await expect(mapTitle(page)).toHaveValue('운영체제 공부');
  await button(page, ko['menu.open']).click();
  await expect(button(page, '운영체제 공부')).toBeVisible();
  await expect(button(page, TOUR.name)).toBeVisible();
  await expect(button(page, old)).toHaveCount(0);
});

test('주제를 만들고 Tab 과 Enter 로 생각을 잇는다', async ({ page }) => {
  await openApp(page);
  const map = await newMap(page);
  await page.getByRole('textbox', { name: ko['empty.aria'] }).fill('운영체제');
  await button(page, ko['empty.go']).click();
  await page.keyboard.type('프로세스');
  await page.keyboard.press('Tab'); // the next thought, to the right
  await page.keyboard.type('스레드');
  await page.keyboard.press('Enter'); // a sibling below, following the same thought
  await page.keyboard.type('코루틴');
  await page.keyboard.press('Escape'); // done writing
  await page.keyboard.press('Escape'); // nothing selected, so no side panel listing the same words

  await expect(onMap(page, '운영체제')).toBeVisible();
  for (const t of ['프로세스', '스레드', '코루틴']) await expect(onMap(page, t)).toBeVisible();
  await expect.poll(async () => shape(await saved(page, map))).toEqual({
    topics: ['운영체제'],
    thoughts: ['프로세스', '스레드', '코루틴'],
    links: ['프로세스 → 스레드', '프로세스 → 코루틴'],
  });
});

test('카드를 끌어 옮기고, 다른 카드에 잇는다', async ({ page }) => {
  await openApp(page);
  const map = await newMap(page);
  await page.getByRole('textbox', { name: ko['empty.aria'] }).fill('기억 장치');
  await button(page, ko['empty.go']).click();
  await page.keyboard.type('캐시');
  await page.keyboard.press('Enter'); // the first thought follows nothing, so no link
  await page.keyboard.type('디스크');
  await page.keyboard.press('Escape'); // done writing
  await page.keyboard.press('Escape'); // nothing selected, so no side panel
  await expect.poll(async () => shape(await saved(page, map))).toEqual({ topics: ['기억 장치'], thoughts: ['캐시', '디스크'], links: [] });

  const disk = onMap(page, '디스크'), DX = -120, DY = 140;
  await disk.hover();
  const box0 = (await disk.boundingBox())!, at0 = nodeOf(await saved(page, map), '디스크');
  const zoom = (await disk.locator('..').boundingBox())!.width / at0.width;
  const from = await center(disk);
  await drag(page, from, { x: from.x + DX, y: from.y + DY });

  const box1 = (await disk.boundingBox())!;
  expect(box1.x - box0.x).toBeCloseTo(DX, -1);
  expect(box1.y - box0.y).toBeCloseTo(DY, -1);
  await expect.poll(async () => nodeOf(await saved(page, map), '디스크').y).not.toBe(at0.y);
  const at1 = nodeOf(await saved(page, map), '디스크');
  expect((at1.x - at0.x) * zoom).toBeCloseTo(DX, -1);
  expect((at1.y - at0.y) * zoom).toBeCloseTo(DY, -1);

  const cache = onMap(page, '캐시');
  await cache.hover();
  const handle = cache.locator('..').getByRole('button', { name: ko['card.next'], exact: true });
  await drag(page, await center(handle), await center(disk));
  await expect.poll(async () => shape(await saved(page, map))).toEqual({ topics: ['기억 장치'], thoughts: ['캐시', '디스크'], links: ['캐시 → 디스크'] });
});

test('Ctrl+Z 로 되돌리고 Ctrl+Shift+Z 로 다시 한다', async ({ page }) => {
  await openApp(page);
  const text = TOUR.doc.thoughts.at(-1)!.text, before = shape(await saved(page, TOUR.name));

  await onMap(page, text).click();
  await page.keyboard.press('Delete');
  await expect(onMap(page, text)).toHaveCount(0);
  await expect.poll(async () => shape(await saved(page, TOUR.name)).thoughts).not.toContain(text);
  const deleted = shape(await saved(page, TOUR.name));

  await page.keyboard.press('Control+z');
  await expect(onMap(page, text)).toBeVisible();
  await expect.poll(async () => shape(await saved(page, TOUR.name))).toEqual(before);

  await page.keyboard.press('Control+Shift+Z');
  await expect(onMap(page, text)).toHaveCount(0);
  await expect.poll(async () => shape(await saved(page, TOUR.name))).toEqual(deleted);
});

test('언어를 바꾸면 화면 글자가 영어로 바뀐다', async ({ page }) => {
  await openApp(page);
  await expect(button(page, ko['play'])).toBeVisible();
  await button(page, ko['menu.open']).click();
  await page.getByRole('group').getByRole('button', { name: 'English', exact: true }).click();

  await expect(button(page, en['play'])).toBeVisible();
  await expect(button(page, ko['play'])).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: en['title.aria'] })).toHaveValue(TOUR.name);
  await expect(page.getByRole('toolbar', { name: en['tools.aria'] })).toBeVisible();
  await expect(page.getByText(en['menu.lang'], { exact: true })).toBeVisible();
});

test('바깥에서 지도가 바뀌면 새 카드가 보이고, Ctrl+Z 로 사라진다', async ({ page }) => {
  await openApp(page);
  const text = '바깥에서 에이전트가 적은 생각', canvas = await saved(page, TOUR.name);
  canvas.nodes.push({ id: 'outside', type: 'text', text, x: 900, y: 380, width: 220 });
  await writeOutside(page, TOUR.name, JSON.stringify(canvas));

  await expect(onMap(page, text)).toBeVisible();
  await expect(page.getByRole('status')).toHaveText(ko['toast.added'].replace('{n}', '1'));

  await page.keyboard.press('Control+z');
  await expect(onMap(page, text)).toHaveCount(0);
  await expect.poll(async () => shape(await saved(page, TOUR.name)).thoughts).not.toContain(text);
});

test('지도 파일이 깨지면 지도가 잠긴다', async ({ page }) => {
  await openApp(page);
  const tools = page.getByRole('toolbar', { name: ko['tools.aria'] });
  await expect(tools).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await writeOutside(page, TOUR.name, '{"nodes": [');

  await expect(page.getByRole('alert')).toContainText(ko['err.title']);
  await expect(page.getByRole('alert')).toContainText(TOUR.name);
  await expect(tools).toBeHidden();
});
