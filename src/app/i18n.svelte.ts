// The words on the screen, redrawn when the language changes.

import { getLang, onLangChange, t as translate, type Key } from '../i18n';

let lang = $state(getLang());
onLangChange(() => (lang = getLang()));

export const currentLang = () => lang;

type Slots = Record<string, string | number>;

// Says something in a toast.
export type Say = (key: Key, slots?: Slots) => void;

export function t(key: Key, slots?: Slots) {
  void lang; // whatever draws this word draws it again in another language
  return translate(key, slots);
}
