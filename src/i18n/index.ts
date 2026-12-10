// Tiny i18n: t(key, slots) for code, data-i18n* attributes for static markup.
// To add a language, copy en.ts, translate it and list it in LANGS.

import ko, { type Key } from './ko';
import en from './en';

export type { Key };
export type Lang = 'ko' | 'en';
export const LANGS: { id: Lang; name: string }[] = [
  { id: 'ko', name: '한국어' },
  { id: 'en', name: 'English' },
];
const DICTS: Record<Lang, Record<Key, string>> = { ko, en };
const KEY = 'thoughtline.lang';

function detect(): Lang {
  const saved = localStorage.getItem(KEY);
  if (saved && saved in DICTS) return saved as Lang;
  return (navigator.languages?.[0] ?? navigator.language ?? '').toLowerCase().startsWith('ko') ? 'ko' : 'en';
}

let lang: Lang = detect();
const subs = new Set<() => void>();

export const getLang = () => lang;

export function setLang(next: Lang) {
  if (next === lang) return;
  lang = next;
  localStorage.setItem(KEY, next);
  applyDom();
  for (const fn of subs) fn();
}

export const onLangChange = (fn: () => void) => void subs.add(fn);

export function t(key: Key, slots?: Record<string, string | number>) {
  const s = DICTS[lang][key] ?? ko[key] ?? key;
  return slots ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in slots ? String(slots[k]) : m)) : s;
}

// data-i18n -> text, data-i18n-title -> title, data-i18n-aria -> aria-label, data-i18n-ph -> placeholder.
export function applyDom(root: ParentNode = document) {
  document.documentElement.lang = lang;
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n]')) el.textContent = t(el.dataset.i18n as Key);
  for (const [sel, attr, prop] of [
    ['[data-i18n-title]', 'title', 'i18nTitle'],
    ['[data-i18n-aria]', 'aria-label', 'i18nAria'],
    ['[data-i18n-ph]', 'placeholder', 'i18nPh'],
  ] as const)
    for (const el of root.querySelectorAll<HTMLElement>(sel)) el.setAttribute(attr, t(el.dataset[prop] as Key));
}
