import { expect, test, type Locator, type Page } from '@playwright/test';
import ko from '../src/i18n/ko';
import en from '../src/i18n/en';
import { sample } from '../src/core/sample';
import { STORAGE_KEY } from '../src/platform/memory';

const TOUR = sample('ko');

type Node = { id: string; type: string; text?: string; label?: string; x: number; y: number; width: number };
type Canvas = { nodes: Node[]; edges: { fromNode: string; toNode: string }[] };
type Pt = { x: number; y: number };

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const mapTitle = (page: Page) => page.getByRole('textbox', { name: ko['title.aria'] });
const card = (page: Page, text: string) => page.getByRole('article', { name: text, exact: true });
const topic = (page: Page, title: string) => page.getByRole('group', { name: title, exact: true });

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

const deselect = (page: Page) => page.keyboard.press('Escape');

async function stopWritingAndDeselect(page: Page) {
  await page.keyboard.press('Escape');
  await deselect(page);
}

const savedText = (page: Page, map: string): Promise<string> =>
  page.evaluate(([key, file]) => JSON.parse(localStorage.getItem(key) ?? '{}')[file], [STORAGE_KEY, `${map}.canvas`]);

async function saved(page: Page, map: string): Promise<Canvas> {
  return JSON.parse(await savedText(page, map));
}

function shape(c: Canvas) {
  const text = new Map(c.nodes.map((n) => [n.id, n.text]));
  return {
    topics: c.nodes.filter((n) => n.type === 'group').map((n) => n.label),
    thoughts: c.nodes.filter((n) => n.type === 'text').map((n) => n.text),
    links: c.edges.map((e) => `${text.get(e.fromNode)} → ${text.get(e.toNode)}`).sort(),
  };
}

const nodeOf = (c: Canvas, text: string) => c.nodes.find((n) => n.text === text)!;

async function tourWith(page: Page, thought: string) {
  const canvas = await saved(page, TOUR.name);
  canvas.nodes.push({ id: 'outside', type: 'text', text: thought, x: 900, y: 380, width: 220 });
  return JSON.stringify(canvas);
}

function putFile([key, file, text]: string[]) {
  const files = JSON.parse(localStorage.getItem(key) ?? '{}');
  files[file] = text;
  localStorage.setItem(key, JSON.stringify(files));
}

// A tab gets no storage event for its own writes, so the app has not noticed this change yet.
const writeUnnoticed = (page: Page, map: string, text: string) => page.evaluate(putFile, [STORAGE_KEY, `${map}.canvas`, text]);

// Plays an agent writing the map file: another tab of the same browser changes the storage,
// and the app's tab gets a real storage event.
async function writeOutside(page: Page, map: string, text: string) {
  const other = await page.context().newPage();
  await other.route('**/outside', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
  await other.goto('/outside');
  await other.evaluate(putFile, [STORAGE_KEY, `${map}.canvas`, text]);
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
  for (const s of TOUR.doc.sections) await expect(topic(page, s.title)).toBeVisible();
  for (const t of TOUR.doc.thoughts) await expect(card(page, t.text)).toBeVisible();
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
  await page.keyboard.press('Tab');
  await page.keyboard.type('스레드');
  await page.keyboard.press('Enter');
  await page.keyboard.type('코루틴');
  await stopWritingAndDeselect(page);

  await expect(topic(page, '운영체제')).toBeVisible();
  for (const t of ['프로세스', '스레드', '코루틴']) await expect(card(page, t)).toBeVisible();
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
  await page.keyboard.press('Enter');
  await page.keyboard.type('디스크');
  await stopWritingAndDeselect(page);
  await expect.poll(async () => shape(await saved(page, map))).toEqual({ topics: ['기억 장치'], thoughts: ['캐시', '디스크'], links: [] });

  const disk = card(page, '디스크'), cache = card(page, '캐시'), DX = -120, DY = 140;
  const placed = await saved(page, map), at0 = nodeOf(placed, '디스크');
  const box0 = (await disk.boundingBox())!;
  const zoom = (box0.y - (await cache.boundingBox())!.y) / (at0.y - nodeOf(placed, '캐시').y);
  await disk.hover();
  const from = await center(disk);
  await drag(page, from, { x: from.x + DX, y: from.y + DY });

  const box1 = (await disk.boundingBox())!;
  expect(box1.x - box0.x).toBeCloseTo(DX, -1);
  expect(box1.y - box0.y).toBeCloseTo(DY, -1);
  await expect.poll(async () => nodeOf(await saved(page, map), '디스크').y).not.toBe(at0.y);
  const at1 = nodeOf(await saved(page, map), '디스크');
  expect((at1.x - at0.x) * zoom).toBeCloseTo(DX, -1);
  expect((at1.y - at0.y) * zoom).toBeCloseTo(DY, -1);

  await deselect(page);
  await cache.hover();
  await drag(page, await center(button(page, ko['card.next'])), await center(disk));
  await expect.poll(async () => shape(await saved(page, map))).toEqual({ topics: ['기억 장치'], thoughts: ['캐시', '디스크'], links: ['캐시 → 디스크'] });
});

test('Ctrl+Z 로 되돌리고 Ctrl+Shift+Z 로 다시 한다', async ({ page }) => {
  await openApp(page);
  const text = TOUR.doc.thoughts.at(-1)!.text, before = shape(await saved(page, TOUR.name));

  await card(page, text).click();
  await page.keyboard.press('Delete');
  await expect(card(page, text)).toHaveCount(0);
  await expect.poll(async () => shape(await saved(page, TOUR.name)).thoughts).not.toContain(text);
  const deleted = shape(await saved(page, TOUR.name));

  await page.keyboard.press('Control+z');
  await expect(card(page, text)).toBeVisible();
  await expect.poll(async () => shape(await saved(page, TOUR.name))).toEqual(before);

  await page.keyboard.press('Control+Shift+Z');
  await expect(card(page, text)).toHaveCount(0);
  await expect.poll(async () => shape(await saved(page, TOUR.name))).toEqual(deleted);
});

test('빈 새 카드를 적다가 되돌리기 단추를 누르면 그 카드만 없어진다', async ({ page }) => {
  await openApp(page);
  const [kept, deleted] = TOUR.doc.thoughts.slice(-2).map((t) => t.text);
  await card(page, deleted).click();
  await page.keyboard.press('Delete');
  await expect(card(page, deleted)).toHaveCount(0);

  await card(page, kept).click();
  await page.keyboard.press('Tab');
  await expect(card(page, ko['thought.empty'])).toBeVisible();
  await button(page, ko['undo']).click({ delay: 100 });
  await expect(card(page, ko['thought.empty'])).toHaveCount(0);
  await expect(card(page, deleted)).toHaveCount(0);
});

test('화면을 끄는 중에 누른 Tab 은 초점을 옮기지 않아서, 이어 친 글이 옆 패널의 단추를 누르지 않는다', async ({ page }) => {
  await openApp(page);
  const text = TOUR.doc.thoughts.at(-1)!.text;
  await card(page, text).click();
  await expect(button(page, ko['panel.delete'])).toBeVisible();

  const stage = (await page.locator('#stage').boundingBox())!;
  const blank = { x: stage.x + 30, y: stage.y + stage.height / 2 };
  await page.mouse.move(blank.x, blank.y);
  await page.mouse.down();
  await page.mouse.move(blank.x + 20, blank.y, { steps: 5 });
  await page.keyboard.press('Tab');
  await expect(button(page, ko['panel.delete'])).not.toBeFocused();
  await page.keyboard.press('Space');
  await page.mouse.up();
  await expect(card(page, text)).toBeVisible();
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
  const text = '바깥에서 에이전트가 적은 생각';
  await writeOutside(page, TOUR.name, await tourWith(page, text));

  await expect(card(page, text)).toBeVisible();
  await expect(page.getByRole('status')).toHaveText(ko['toast.added'].replace('{n}', '1'));

  await page.keyboard.press('Control+z');
  await expect(card(page, text)).toHaveCount(0);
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

test('아직 알아채지 못한 바깥 변경도 저장할 때 지우지 않는다', async ({ page }) => {
  await openApp(page);
  const mine = TOUR.doc.thoughts.at(-1)!.text, theirs = '바깥에서 에이전트가 적은 생각';
  await card(page, mine).click();
  await writeUnnoticed(page, TOUR.name, await tourWith(page, theirs));
  await page.keyboard.press('Delete');

  await expect.poll(async () => shape(await saved(page, TOUR.name)).thoughts).not.toContain(mine);
  expect(shape(await saved(page, TOUR.name)).thoughts).toContain(theirs);
  await expect(card(page, theirs)).toBeVisible();
  await expect(card(page, mine)).toHaveCount(0);
});

test('카드를 잇달아 적는 동안 바깥에서 바뀌면 저장할 때 합치고, 다 적으면 보인다', async ({ page }) => {
  await openApp(page);
  const theirs = '바깥에서 에이전트가 적은 생각', before = shape(await saved(page, TOUR.name)).thoughts;
  await card(page, TOUR.doc.thoughts.at(-1)!.text).click();
  await page.keyboard.press('Tab');
  await page.keyboard.type('내가 적은 생각');
  await page.keyboard.press('Tab');
  await writeUnnoticed(page, TOUR.name, await tourWith(page, theirs));

  await expect.poll(async () => shape(await saved(page, TOUR.name)).thoughts).toContain('내가 적은 생각');
  expect(shape(await saved(page, TOUR.name)).thoughts).toContain(theirs);
  await expect(card(page, theirs)).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(card(page, theirs)).toBeVisible();
  const all = [...before, '내가 적은 생각', theirs].sort();
  await expect.poll(async () => shape(await saved(page, TOUR.name)).thoughts.sort()).toEqual(all);
});

test('아직 알아채지 못한 사이 깨진 파일은 덮어쓰지 않고 지도를 잠근다', async ({ page }) => {
  await openApp(page);
  const broken = '{"nodes": [';
  await card(page, TOUR.doc.thoughts.at(-1)!.text).click();
  await writeUnnoticed(page, TOUR.name, broken);
  await page.keyboard.press('Delete');

  await expect(page.getByRole('alert')).toContainText(ko['err.title']);
  expect(await savedText(page, TOUR.name)).toBe(broken);
});

test('아직 알아채지 못한 사이 파일이 비면 빈 지도로 덮어쓰지 않는다', async ({ page }) => {
  await openApp(page);
  const before = shape(await saved(page, TOUR.name)).thoughts;
  await card(page, TOUR.doc.thoughts.at(-1)!.text).click();
  await writeUnnoticed(page, TOUR.name, '');
  await page.keyboard.press('Delete');

  await expect.poll(() => savedText(page, TOUR.name)).not.toBe('');
  expect(shape(await saved(page, TOUR.name)).thoughts).toHaveLength(before.length - 1);
});

test('카드를 적는 동안 파일이 깨져 있어도 끝까지 적을 수 있다', async ({ page }) => {
  await openApp(page);
  const good = await savedText(page, TOUR.name);
  await card(page, TOUR.doc.thoughts.at(-1)!.text).click();
  await page.keyboard.press('Tab');
  await page.keyboard.type('첫째');
  await page.keyboard.press('Tab');
  await writeUnnoticed(page, TOUR.name, '{"nodes": [');
  await page.keyboard.type('파일이 깨진 동안 적은 긴 생각', { delay: 100 });
  await writeUnnoticed(page, TOUR.name, good);
  await page.keyboard.press('Escape');

  await expect.poll(async () => shape(await saved(page, TOUR.name)).thoughts).toEqual(expect.arrayContaining(['첫째', '파일이 깨진 동안 적은 긴 생각']));
});

test('다른 지도를 여는 동안 앞 지도에 한 변경도 저장한다', async ({ page }) => {
  await openApp(page);
  const mine = TOUR.doc.thoughts.at(-1)!.text;
  await writeUnnoticed(page, '여는 데 오래 걸리는 지도', '{"nodes": [');
  await card(page, mine).click();
  await button(page, ko['menu.open']).click();
  await button(page, '여는 데 오래 걸리는 지도').click();
  await page.keyboard.press('Delete');

  await expect(page.getByRole('alert')).toContainText(ko['err.title']);
  expect((await saved(page, TOUR.name)).nodes.filter((n) => n.text?.startsWith(mine))).toEqual([]);
});

test('폴더에서 이름을 바꾸는 중에 감시가 돌아도 지도를 놓치지 않는다', async ({ page }) => {
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true });
      const out = await (await dir.getFileHandle('map.canvas', { create: true })).createWritable();
      await out.write('{"nodes":[],"edges":[]}');
      await out.close();
      return dir;
    };
    const remove = FileSystemDirectoryHandle.prototype.removeEntry;
    FileSystemDirectoryHandle.prototype.removeEntry = async function (name) {
      await remove.call(this, name);
      await new Promise((r) => setTimeout(r, 2000));
    };
  });
  await page.goto('/');
  await button(page, ko['gate.pick']).click();
  await expect(mapTitle(page)).toHaveValue('map');

  await mapTitle(page).fill('Map');
  await mapTitle(page).press('Enter');
  const files = () => page.evaluate(async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps'), names: string[] = [];
    for await (const name of dir.keys()) if (name.endsWith('.canvas')) names.push(name);
    return names;
  });
  await expect.poll(files, { timeout: 10_000 }).toContain('Map.canvas');
  expect(await files()).toEqual(['Map.canvas']);
  await expect(mapTitle(page)).toHaveValue('Map');
});
