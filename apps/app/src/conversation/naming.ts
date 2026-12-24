/**
 * The records a message names with "#", while it is being written (docs/conversation.md section 5.3). The field holds a
 * record's title as words, so that the writer reads what they wrote; what is sent holds a mark in its place and which record
 * it stands for, never the title.
 */
import { RECORD_MARK, type NamedRecord } from '@almodeer/domain';

/** A record put into the words: what stands after the "#", and which it is. */
export interface Named {
  title: string;
  ref: NamedRecord;
}

const WORD = /[\p{L}\p{N}_]/u;

/** What is being typed after a "#" that starts a word, up to the caret, while it could still be a title. */
export function recordQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('#');
  if (at < 0 || (at > 0 && WORD.test(before[at - 1]!))) return null;
  const query = before.slice(at + 1);
  if (query.trim() === '' || /[\n#]/.test(query) || query.length > 80 || query.split(' ').length > 6) return null;
  return { start: at, query };
}

/** Where each named record still stands in the words, in order. One whose title was changed since is words like any other. */
function places(text: string, named: readonly Named[]): { start: number; end: number; ref: NamedRecord }[] {
  const longest = named.filter((n) => n.title !== '').sort((a, b) => b.title.length - a.title.length);
  const found: { start: number; end: number; ref: NamedRecord }[] = [];
  const used = new Map<string, number>();
  for (let at = text.indexOf('#'); at >= 0; at = text.indexOf('#', at + 1)) {
    const same = longest.find((n) => text.startsWith(n.title, at + 1) && !WORD.test(text[at + 1 + n.title.length] ?? ''));
    if (!same) continue;
    // Two records may be called the same: each "#" takes the next of them, in the order they were put in.
    const alike = named.filter((n) => n.title === same.title);
    const nth = used.get(same.title) ?? 0;
    used.set(same.title, nth + 1);
    found.push({ start: at, end: at + 1 + same.title.length, ref: alike[Math.min(nth, alike.length - 1)]!.ref });
    at += same.title.length;
  }
  return found;
}

/** The words as they are sent, each named record as its mark, and the records in the order of their marks. */
export function toSend(text: string, named: readonly Named[]): { words: string; records: NamedRecord[] } {
  const typed = text.replaceAll(RECORD_MARK, '');
  let words = '';
  let from = 0;
  const records: NamedRecord[] = [];
  for (const p of places(typed, named)) {
    words += typed.slice(from, p.start) + RECORD_MARK;
    records.push(p.ref);
    from = p.end;
  }
  return { words: (words + typed.slice(from)).trim(), records };
}

/** A message's words back in the field, to be changed. A record its writer can no longer open keeps its place under the words given for it. */
export function toField(words: string, titles: readonly { title: string; ref: NamedRecord }[]): { text: string; named: Named[] } {
  const named: Named[] = [];
  const text = words.split(RECORD_MARK).reduce((out, part, i) => {
    if (i === 0) return part;
    const one = titles[i - 1];
    if (!one) return out + part;
    named.push(one);
    return `${out}#${one.title}${part}`;
  }, '');
  return { text, named };
}
