// Tiny i18n: t(key, slots).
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
  for (const fn of subs) fn();
}

export const onLangChange = (fn: () => void) => void subs.add(fn);

export function t(key: Key, slots?: Record<string, string | number>) {
  const s = DICTS[lang][key] ?? ko[key] ?? key;
  return slots ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in slots ? String(slots[k]) : m)) : s;
}
