/** Where words of a clause have something said about them. `end` is the place after the last letter. */
export interface Marked {
  id: string;
  start: number;
  end: number;
  /** It waits for an answer, so its line is of ink. */
  asks?: boolean;
}

export interface Hit {
  start: number;
  end: number;
  /** The one that the reader is at. */
  on?: boolean;
}

/** Letters that are set alike. */
export interface Run {
  text: string;
  hit?: Hit;
}

/** A stretch of a clause: words that have one mark, or none. */
export interface Stretch {
  mark?: Marked;
  /** Where it starts in the clause. */
  start: number;
  runs: Run[];
}

/** Cuts a clause where its marks and the words that were looked for start and end. What waits for an answer goes before a fact on the same words, and no letter has two marks. */
export function stretches(text: string, marks: readonly Marked[], hits: readonly Hit[] = []): Stretch[] {
  const owner: (Marked | undefined)[] = Array.from({ length: text.length });
  for (const mark of [...marks].sort((a, b) => Number(b.asks ?? false) - Number(a.asks ?? false) || a.start - b.start || b.end - a.end)) {
    for (let i = Math.max(0, mark.start); i < Math.min(text.length, mark.end); i += 1) owner[i] ??= mark;
  }
  const hitAt = (i: number) => hits.find((h) => h.start <= i && i < h.end);
  const found: Stretch[] = [];
  for (let i = 0; i < text.length; ) {
    const [mark, hit] = [owner[i], hitAt(i)];
    let to = i + 1;
    while (to < text.length && owner[to] === mark && hitAt(to) === hit) to += 1;
    const run: Run = { text: text.slice(i, to), ...(hit ? { hit } : {}) };
    const last = found.at(-1);
    if (last && last.mark === mark) last.runs.push(run);
    else found.push({ ...(mark ? { mark } : {}), start: i, runs: [run] });
    i = to;
  }
  return found;
}

/** Letters as they are compared: without case, and an Arabic alef, ya or ta marbuta whichever way it was typed. One letter for one, so places stay the same. */
const alike = (text: string): string =>
  Array.from({ length: text.length }, (_, i) => {
    const c = text[i]!;
    const low = c.toLowerCase();
    return low.length !== 1 ? c : 'أإآٱ'.includes(low) ? 'ا' : low === 'ى' ? 'ي' : low === 'ة' ? 'ه' : low === '\u00a0' ? ' ' : low === '’' ? "'" : low === '“' || low === '”' ? '"' : low;
  }).join('');

/** Every place where the words stand in a text. */
export function placesOf(text: string, words: string): Hit[] {
  const sought = alike(words.trim());
  if (!sought) return [];
  const among = alike(text);
  const found: Hit[] = [];
  for (let at = among.indexOf(sought); at >= 0; at = among.indexOf(sought, at + sought.length)) found.push({ start: at, end: at + sought.length });
  return found;
}
