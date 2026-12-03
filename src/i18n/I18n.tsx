'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Bi, Lang } from '@/domain/types';
import { parseDay } from '@/domain/dates';
import { DICTS, type Dict } from './dict';

export interface I18n {
  lang: Lang;
  dir: 'ltr' | 'rtl';
  t: Dict;
  /** Picks the right half of a bilingual string; plain strings pass through. */
  pick: (s: Bi | string) => string;
  num: (n: number) => string;
  /** Swaps digits in a ready-made string, such as a dock slot "10:00". */
  digits: (s: string) => string;
  /** A calendar day, such as "Thu 3 Dec". */
  day: (day: string) => string;
  /** An arrival day and dock slot, such as "Thu 3 Dec, 08:00". */
  when: (day: string, slot: string) => string;
  /** A timestamp, such as "3 Dec, 10:32". */
  time: (iso: string) => string;
}

export function makeI18n(lang: Lang): I18n {
  // Arabic uses Arabic-Indic digits like sirdab.co; the calendar stays Gregorian.
  const locale = lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB';
  const nf = new Intl.NumberFormat(locale);
  const df = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const tf = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return {
    lang,
    dir: lang === 'ar' ? 'rtl' : 'ltr',
    t: DICTS[lang],
    pick: (s) => (typeof s === 'string' ? s : s[lang]),
    num: (n) => nf.format(n),
    digits: (str) =>
      lang === 'ar' ? str.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)] ?? d) : str,
    day: (d) => df.format(parseDay(d)),
    time: (iso) => tf.format(new Date(iso)),
    when: (d, slot) =>
      `${df.format(parseDay(d))}${lang === 'ar' ? '، ' : ', '}${lang === 'ar' ? slot.replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)] ?? x) : slot}`,
  };
}

const Ctx = createContext<I18n>(makeI18n('en'));

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo(() => makeI18n(lang), [lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
