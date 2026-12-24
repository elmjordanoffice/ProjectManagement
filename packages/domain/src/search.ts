/**
 * How the command palette compares what was typed with names and text (UX-17), on the server and in
 * the app alike, so a result found in one place is found in the other.
 *
 * Case is ignored, and so are the differences Arabic readers do not type: short vowels and other
 * marks, the tatweel, the forms of alef with hamza or madda, alef maqsura and ta marbuta. Someone who
 * types "اداره" finds "إدارة", as they would expect from any search box.
 */

import type { RegisterKind } from './registers';

const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

/** What a page puts into its lines and nobody sees: a name copied from one and looked for is still that name. */
const UNSEEN = /[\u200E\u200F\u2060\u2066-\u2069]/g;

/** Text reduced to what a search compares. */
export function fold(text: string): string {
  return text
    .normalize('NFKC')
    .replace(MARKS, '')
    .replace(UNSEEN, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLocaleLowerCase('en')
    .replace(/\s+/g, ' ')
    .trim();
}

/** An apostrophe inside a word, in any of its forms: "can't" and "hospital's" stay one word. */
const APOSTROPHES = /['\u2018\u2019\u02BC\u0060\u00B4]/g;

/**
 * The words of a text as two texts are compared for a run they share, such as a check-in note's words
 * in an issue drafted from it (docs/spaces-and-registers.md section 6.4): folded as `fold` folds them
 * and as the database's app.fold does (marks, the forms of alef, alef maqsura, ta marbuta and hamza
 * on waw and ya), with any combining mark left dropped, Arabic-Indic digits read as Western ones and
 * apostrophes dropped, then split at everything that is not a letter or a digit, hyphens and slashes
 * included. Both texts go through it, so a word reads the same on each side.
 */
export function comparedWords(text: string): string[] {
  return fold(text)
    .replace(/\p{M}/gu, '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(APOSTROPHES, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** Whether a text holds a run of `run` or more words of the note, compared as `comparedWords` reads them. */
export function sharesWordRun(text: string, note: string, run: number): boolean {
  const noteWords = comparedWords(note);
  if (noteWords.length < run) return false;
  const runs = new Set<string>();
  for (let i = 0; i + run <= noteWords.length; i++) runs.add(noteWords.slice(i, i + run).join(' '));
  const words = comparedWords(text);
  for (let i = 0; i + run <= words.length; i++) if (runs.has(words.slice(i, i + run).join(' '))) return true;
  return false;
}

/** Whether any of the texts contains what was typed, folded. Nothing typed matches everything. */
export function textMatches(query: string, ...texts: (string | null | undefined)[]): boolean {
  const q = fold(query);
  if (!q) return true;
  return texts.some((s) => !!s && fold(s).includes(q));
}

/**
 * A row number typed on its own ("12", or "#12" as the plan's Row column reads), or null. Digits in
 * either script count: "١٢" is row 12.
 */
export function rowNumberIn(query: string): number | null {
  const western = query.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  const match = /^#?(\d{1,5})$/.exec(western);
  if (!match) return null;
  const row = Number(match[1]);
  return row >= 1 ? row : null;
}

/** For ordering results: 0 when a text starts with what was typed, 1 when it only contains it. */
export function matchRank(query: string, text: string): 0 | 1 {
  return fold(text).startsWith(fold(query)) ? 0 : 1;
}

const LETTER = /[\u0621-\u064A]/;
const [ARABIC_STARTS, ARABIC_ENDS] = [
  ['وال', 'بال', 'كال', 'فال', 'لل', 'ال', 'و'],
  ['ات', 'ون', 'ين', 'ان', 'ها', 'يه', 'ه'],
];
/** Words a search leaves out. */
const COMMON = new Set(['about', 'and', 'are', 'did', 'does', 'for', 'from', 'has', 'have', 'how', 'that', 'the', 'this', 'was', 'were', 'what', 'when', 'where', 'which', 'who', 'why', 'will', 'with', 'التي', 'الذي', 'الي', 'علي', 'كيف', 'لماذا', 'ماذا', 'متي', 'من', 'هذا', 'هذه', 'هل']);

/**
 * What a folded word is looked for by, so that its other forms are found: "hosting" by "host", «الاستضافه» by «استضاف».
 * Arabic is cut as the database cuts it (`app.arabic_light`); English by the endings its stemmer cuts most.
 */
export function stemOf(word: string): string {
  if (LETTER.test(word)) {
    const start = ARABIC_STARTS.find((a) => word.startsWith(a) && word.length - a.length >= 3) ?? '';
    const rest = word.slice(start.length);
    const end = ARABIC_ENDS.find((a) => rest.endsWith(a) && rest.length - a.length >= 3) ?? '';
    return rest.slice(0, rest.length - end.length);
  }
  const syllables = (part: string) => part.match(/[aeiouy]+[^aeiouy]+/g)?.length ?? 0;
  let stem = word.replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
  const verb = /^(.*(?:[^e]))(?:ed|ing)$/.exec(stem)?.[1];
  if (verb && verb.length >= 3 && /[aeiouy]/.test(verb)) stem = verb.replace(/([^aeioulsz])\1$/, '$1');
  const noun = /^(.*)(?:al|(?<=[st])ion|e|y)$/.exec(stem)?.[1];
  if (noun && syllables(noun) > 1) stem = noun;
  return stem.length >= 3 ? stem : word;
}

/** What each word typed, of at least so many letters, is looked for by, without the small words of a question. */
const stemsOf = (query: string, least = 2): string[] =>
  fold(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= least && !COMMON.has(word))
    .map(stemOf);

/**
 * Where a text holds what was typed: the words as they were typed, and the other forms of each of them, which is what a
 * search finds a text by. In the text's order, none over another.
 */
export function heldIn(text: string, query: string): { start: number; end: number }[] {
  const typed = query.trim();
  if (!typed) return [];
  const spans = Array.from(text.matchAll(new RegExp(typed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu')), (at) => ({ start: at.index, end: at.index + at[0].length }));
  // A word of two letters is in too many others to be marked in them.
  const stems = stemsOf(typed, 3);
  for (const at of text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
    const word = fold(at[0]);
    const compared = LETTER.test(word) ? stemOf(word) : word;
    if (stems.some((stem) => compared.startsWith(stem))) spans.push({ start: at.index, end: at.index + at[0].length });
  }
  const held: { start: number; end: number }[] = [];
  for (const span of spans.sort((a, b) => a.start - b.start || b.end - a.end)) {
    const last = held.at(-1);
    if (last && span.start < last.end) last.end = Math.max(last.end, span.end);
    else held.push({ ...span });
  }
  return held;
}

/**
 * A snippet of a text around the first word of the query it holds (project memory's results,
 * docs/living-plans.md section 11): up to `radius` characters each side, cut at a space, with an
 * ellipsis where it was cut. Words are compared folded, as the search compares them, and another
 * form of a word counts. With no word found, the text's opening.
 */
export function snippetAround(text: string, query: string, radius = 80): string {
  const plain = text.replace(/\s+/g, ' ').trim();
  if (plain.length <= radius * 2) return plain;
  // The folded text, with where each folded character came from in the plain text.
  let folded = '';
  const from: number[] = [];
  for (let i = 0; i < plain.length; i++) {
    const f = fold(plain[i]!);
    for (const ch of f) {
      folded += ch;
      from.push(i);
    }
    if (f === '' && plain[i] === ' ') {
      folded += ' ';
      from.push(i);
    }
  }
  const hits = stemsOf(query).map((w) => folded.indexOf(w)).filter((i) => i >= 0);
  const at = hits.length > 0 ? from[Math.min(...hits)]! : 0;
  let start = Math.max(0, at - radius);
  let end = Math.min(plain.length, at + radius);
  if (start > 0) start = plain.indexOf(' ', start) + 1 || start;
  if (end < plain.length) end = plain.lastIndexOf(' ', end) > start ? plain.lastIndexOf(' ', end) : end;
  return `${start > 0 ? '…' : ''}${plain.slice(start, end).trim()}${end < plain.length ? '…' : ''}`;
}

/** Words a record holds, with the field they were written in; null for its description and its note. */
export interface WrittenWords {
  field: string | null;
  text: string;
}

/** The fields of each register's entries that hold words someone wrote, in the order its sheet shows them. The others hold ratings, dates, ids and directions. */
const WRITTEN_FIELDS: Record<RegisterKind, readonly string[]> = {
  risk: ['cause', 'effect', 'response', 'earlySign'],
  assumption: ['restsOn'],
  issue: ['impact', 'action'],
  dependency: ['needed'],
  lesson: ['whatHappened', 'learned', 'nextTime'],
  benefit: ['measure', 'startingValue', 'target'],
};

/** What a register entry says beside its title, in its own words: never a key, a date or an id it keeps with them. */
export function entryWords(entry: { kind: RegisterKind; description: string | null; note: string | null; fields: Record<string, unknown> }): WrittenWords[] {
  const all = [
    { field: null, text: entry.description },
    { field: null, text: entry.note },
    ...WRITTEN_FIELDS[entry.kind].map((field) => ({ field, text: entry.fields[field] })),
  ];
  return all.flatMap(({ field, text }) => (typeof text === 'string' && text.trim() ? [{ field, text: text.trim() }] : []));
}

/** Two words side by side: what a sentence or a phrase has, and a key, a hash, an id, a currency or a date does not. */
const TWO_WORDS = /\p{L}{2,}[\p{P}]?\s+\p{L}{2,}/u;

/** The sentences and phrases in what a document holds, in its order, leaving out the keys and terms it keeps beside them. */
export function phrasesOf(content: unknown): string[] {
  if (typeof content === 'string') return TWO_WORDS.test(content) && !/[{}]/.test(content) ? [content.trim()] : [];
  if (Array.isArray(content)) return content.flatMap(phrasesOf);
  return content && typeof content === 'object' ? Object.values(content).flatMap(phrasesOf) : [];
}

/** The words of a record that hold most of what was typed, cut around it, or null when none of them does. */
export function snippetOf(words: readonly WrittenWords[], query: string): WrittenWords | null {
  const stems = stemsOf(query);
  let best: WrittenWords | null = null;
  let most = 0;
  for (const w of words) {
    const text = fold(w.text);
    const held = stems.filter((s) => text.includes(s)).length;
    if (held > most) [best, most] = [w, held];
  }
  return best && { field: best.field, text: snippetAround(best.text, query) };
}
