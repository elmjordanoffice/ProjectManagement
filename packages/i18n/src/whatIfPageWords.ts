/**
 * What What if… says (docs/ui/pages/workbench.md section 7). It builds on the Schedule's words, so a day, a share and a
 * late date read the same on both pages, and go-live has the name the bar gives it. A sentence comes in pieces: the parts
 * that can be pressed stand apart from the words around them.
 */
import { interpolate, pluralise, type Locale, type Plural } from './format';
import { whatIfPageAr } from './messages/whatIfPageAr';
import { whatIfPageEn } from './messages/whatIfPageEn';
import { isolateName, joinList } from './names';
import { scheduleWords } from './scheduleWords';
import { slipLateness } from './slipWords';

export type TryKind = Exclude<keyof typeof whatIfPageEn.says, 'gone'>;

/** A part of a sentence: words, or the name of what is pressed there. */
export type SentenceBit = { words: string } | { part: string };

/** A sentence in its pieces, one after another, each with the spaces that belong to it. */
export function sentenceBits(template: string): SentenceBit[] {
  return template
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((bit) => (bit.startsWith('{') ? { part: bit.slice(1, -1) } : { words: bit }));
}

export function whatIfPageWords(locale: Locale, today: string) {
  const w: typeof whatIfPageEn = locale === 'ar' ? whatIfPageAr : whatIfPageEn;
  const s = scheduleWords(locale, today);
  const count = (message: Plural, n: number, params?: Record<string, string | number>) => pluralise(locale, message, n, params);
  const named = (parts: Record<string, string>) => Object.fromEntries(Object.entries(parts).map(([part, words]) => [part, isolateName(locale, words)]));
  /** The end date's name: go-live's, as the bar has it, where a milestone ends the project, or the plan's end. */
  const keyName = (key: string | null) => (key === null ? w.list.end : s.goLiveName);
  /** A change as the question the end date answers: the first of several, or one after it. */
  const asks = (kind: TryKind, nth: number) => `${nth ? w.asks.next : w.asks.first} ${w.asks[kind]}`;
  const plain = (kind: TryKind, parts: Record<string, string>) => interpolate(w.says[kind], named(parts));
  return {
    ...w,
    schedule: s,
    comma: s.comma,
    day: s.day,
    long: s.long,
    percent: s.percent,
    count,
    keyName,
    fill: (text: string, params: Record<string, string | number>) => interpolate(text, params),
    /** A record's name inside a sentence. */
    named: (text: string, name: string, params: Record<string, string | number> = {}) => interpolate(text, { ...params, name: isolateName(locale, name) }),
    keyed: (text: string, key: string | null, params: Record<string, string | number> = {}) => interpolate(text, { ...params, key: keyName(key) }),
    names: (list: readonly string[]) => joinList(locale, list.map((name) => isolateName(locale, name))),
    name1: (name: string) => isolateName(locale, name),
    span: (from: string, to: string) => (from === to ? s.day(from) : interpolate(w.drawing.span, { from: s.day(from), to: s.day(to) })),
    wasSpan: (from: string, to: string) => (from === to ? interpolate(w.answer.was, { date: s.day(from) }) : interpolate(w.drawing.was, { from: s.day(from), to: s.day(to) })),
    /** What a change does to the end date, in days of the calendar. */
    gain: (days: number, key: string | null) => (days === 0 ? interpolate(w.list.same, { key: keyName(key) }) : interpolate(days < 0 ? w.list.sooner : w.list.later, { days: count(w.days, Math.abs(days)) })),
    /** How a date stands to the contract's, or to the two it holds. */
    stands: (days: number, or?: number) => slipLateness(locale, days, or),
    /** A change in one line: the name it is kept under, until a person gives it another. */
    plain,
    asks,
  };
}

export type WhatIfPageWords = ReturnType<typeof whatIfPageWords>;
