// Keeps the layers in docs/architecture.md apart.

import { describe, expect, it } from 'vitest';

const FILES = import.meta.glob<string>('./**/*.{ts,svelte}', { query: '?raw', import: 'default', eager: true });

// What each layer may import, besides itself.
const MAY_USE: Record<string, string[]> = {
  core: [],
  i18n: [],
  platform: ['core'],
  session: ['core'],
  canvas: ['core'],
  app: ['core', 'session', 'canvas', 'i18n', 'svelte'],
  'main.ts': ['app', 'platform', 'svelte', 'pretendard'],
};
const ONLY_IN: Record<string, string[]> = { '@tauri-apps': ['platform'] };

const isTest = (path: string) => /\.test\.ts$|\.contract\.ts$/.test(path);
const sources = Object.entries(FILES).filter(([path]) => !isTest(path));
const layerOf = (path: string) => path.split('/')[1];
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(^|\s)\/\/.*$/gm, '');

// The layer or package each import of a file leads to.
function importsOf(path: string, text: string) {
  return [...code(text).matchAll(/^\s*(?:(?:import|export|\})[^'\n]*\sfrom|import)\s+'([^']+)'|\bimport\('([^']+)'\)/gm)].map(([, still, dynamic]) => {
    const to = still ?? dynamic;
    if (!to.startsWith('.')) return to.split('/')[0];
    const parts = path.split('/').slice(0, -1);
    for (const step of to.split('/')) {
      if (step === '..') parts.pop();
      else if (step !== '.') parts.push(step);
    }
    return parts[1];
  });
}

const using = (layers: string[], pattern: RegExp) =>
  sources.filter(([path, text]) => layers.includes(layerOf(path)) && pattern.test(code(text))).map(([path]) => path);

describe('층', () => {
  it('모든 파일이 아는 층에 있다', () => {
    expect([...new Set(sources.map(([path]) => layerOf(path)))].sort()).toEqual(Object.keys(MAY_USE).sort());
  });

  it.each(Object.keys(MAY_USE))('%s 는 정해진 층만 가져다 쓴다', (layer) => {
    const wrong = sources
      .filter(([path]) => layerOf(path) === layer)
      .flatMap(([path, text]) => importsOf(path, text).map((to) => [path, to]))
      .filter(([, to]) => to !== layer && !MAY_USE[layer].includes(to) && !ONLY_IN[to]?.includes(layer));
    expect(wrong).toEqual([]);
  });

  it('core, session, canvas 는 DOM 을 쓰지 않는다', () => {
    expect(using(['core', 'session', 'canvas'], /\b(document|window|localStorage|navigator|HTML\w*Element|requestAnimationFrame)\b[.(\s)]/)).toEqual([]);
  });

  it('core 는 Svelte 와 Tauri 를 모른다', () => {
    expect(using(['core'], /svelte|@tauri-apps|__TAURI/)).toEqual([]);
  });

  it('.svelte 파일과 룬은 app 안에만 있다', () => {
    expect(sources.map(([path]) => path).filter((path) => path.includes('.svelte') && layerOf(path) !== 'app')).toEqual([]);
    expect(using(Object.keys(MAY_USE).filter((l) => l !== 'app'), /\$(state|derived|effect|props|bindable)\b/)).toEqual([]);
  });
});
