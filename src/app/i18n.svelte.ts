import { getLang, onLangChange, t as translate, type Key } from '../i18n';

let lang = $state(getLang());
onLangChange(() => (lang = getLang()));

export const currentLang = () => lang;

type Slots = Record<string, string | number>;

export type Say = (key: Key, slots?: Slots) => void;

export function t(key: Key, slots?: Slots) {
  return translate(key, slots, lang);
}
