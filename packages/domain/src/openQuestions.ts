/**
 * One open question, however many records it touches (docs/ui/house-style.md section 8). "Is the hosting
 * company approved in writing?" can be a question of the reading, an issue the reading found, a
 * dependency, a risk and a sign of the rehearsal at once. `joinQuestions` puts those records under the
 * one question they are about, so it is asked, counted and answered once.
 *
 * A record joins on evidence, never on a guess, and joins one question at most. Two questions are never
 * joined with each other. Where the evidence fits two questions equally the record stays apart. Nothing
 * is hidden: what joined is listed under its question, and what did not is what it was before.
 */
import { matchWords } from './lessons';
import { foldText } from './textFold';

/** A quote a question or an issue rests on, with the passage it was taken from. */
export interface JoinQuote {
  passageId: string;
  clause: string | null;
  /** The passage's whole text, and where the quote sits in it. */
  text: string;
  start: number;
  end: number;
}

export interface JoinInput {
  /** The open questions of the latest reading, in their order. */
  questions: readonly { id: string; text: string; quotes: readonly JoinQuote[] }[];
  /** The open issues of the latest reading, in their order. */
  findings: readonly { id: string; title: string; quotes: readonly JoinQuote[] }[];
  /** The open dependencies, risks and issues of the registers. */
  entries: readonly {
    id: string;
    kind: 'dependency' | 'risk' | 'issue';
    title: string;
    /** The tasks it is linked to, each with where its dates come from ("Annex B, B.5"). */
    tasks: readonly { id: string; datedBy: readonly string[] }[];
    /** The other entries it is linked to. */
    entryIds: readonly string[];
    /** The question or issue of the reading it was raised from. */
    recordIds: readonly string[];
  }[];
  /** The rehearsal's signs: the entries each rests on, and the clauses it reads. */
  signs: readonly { id: string; entryIds: readonly string[]; sources: readonly string[] }[];
  /** The parties' names, which say nothing about what a record is about. */
  names: readonly string[];
}

export interface JoinedQuestion {
  /** `question:<id>`, or `finding:<id>` for an issue nobody has put as a question. It stays the same while the record does. */
  key: string;
  questionId: string | null;
  findingIds: string[];
  /** Its dependencies, risks and issues, in the order the registers give them. */
  entryIds: string[];
  signIds: string[];
  /** The tasks its dependencies hold. */
  taskIds: string[];
}

/** Words every contract and every record uses, which say nothing about what one of them is about. */
const GENERIC = new Set(
  ['client', 'customer', 'supplier', 'contractor', 'party', 'contract', 'agreement', 'clause', 'annex', 'project', 'date', 'late', 'not', 'no', 's', 'العميل', 'المورد', 'المقاول', 'الطرف', 'العقد', 'الاتفاقية', 'البند', 'الملحق', 'المشروع', 'تاريخ', 'موعد', 'هل', 'لا', 'غير', 'شركة'].flatMap(matchWords),
);

/** Two words are one when they are the same, or the shorter, of four letters or more, begins the longer: "approved" and "approval". */
const alike = (a: string, b: string): boolean => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

/** How many words two records share about the same thing, the parties' names and the words of every contract left out. */
export function sharedWords(a: string, b: string, names: readonly string[]): number {
  const left = new Set(names.filter((n) => matchWords(n).length > 1 || !GENERIC.has(matchWords(n)[0] ?? '')).flatMap((n) => matchWords(n).slice(0, 1)));
  const words = (text: string) => [...new Set(matchWords(text))].filter((w) => !GENERIC.has(w) && !left.has(w));
  const others = words(b);
  return words(a).filter((w) => others.some((o) => alike(w, o))).length;
}

/** The words that stand before a clause's number, in both languages, as `foldText` leaves them. */
const CLAUSE_WORD = '(?:clauses?|sections?|articles?|paragraphs?|بند|بندين|بنود|ماده|مادتين|مواد|فقره|فقرتين|فقرات)';
const REF = '[a-z]?\\.?\\d+(?:\\.\\d+)*';

/**
 * Whether a text names a clause: "clause 11.2", "clauses 4.3 and 11.2", «البند ١١٫٢», "Annex B, B.5". A bare
 * number is a clause only after a word that says so; a number with its annex's letter is one by itself.
 */
export function namesClause(text: string, clause: string): boolean {
  const folded = foldText(text).text;
  const ref = foldText(clause).text.trim();
  if (!ref) return false;
  const exact = ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (/^\p{L}/u.test(ref)) return new RegExp(`(?<![\\p{L}\\p{N}.])${exact}(?![\\p{L}\\p{N}]|\\.\\d)`, 'u').test(folded);
  return new RegExp(`${CLAUSE_WORD}\\s+(?:${REF}\\s*(?:,|،|;|and|or|&|و|او)\\s*)*${exact}(?!\\d|\\.\\d)`, 'u').test(folded);
}

/** A row of a clause's own list, by its label: the "M4" of "Annex B, M4". */
export const clauseRow = (source: string): string | null => source.split(/[,،]/).at(-1)!.trim().match(/^\p{L}+\d+$/u)?.[0] ?? null;

/** Whether a clause is the one that a date was entered with: by its number, or by the row of it that a sentence begins with ("Annex B, M4" in B.2). */
export function isClauseOf(source: string, { clause, text }: { clause: string; text: string }): boolean {
  if (namesClause(source, clause)) return true;
  const row = clauseRow(source);
  return row !== null && new RegExp(`(?:^|[.;؛\\n]\\s*)${foldText(row).text}(?![\\p{L}\\p{N}])`, 'u').test(foldText(text).text);
}

/** Where the sentence that a quote sits in begins and ends. A clause number's point ends no sentence. */
export function sentenceSpan(text: string, start: number, end: number): [number, number] {
  let from = 0;
  let to = text.length;
  for (const m of text.matchAll(/[.!?؟]["”»)]?\s+|\n+/g)) {
    const after = m.index + m[0].length;
    if (after <= start) from = after;
    else if (m.index >= end - 1) {
      to = after;
      break;
    }
  }
  return [from, to];
}

export const sentenceAround = (text: string, start: number, end: number): string => text.slice(...sentenceSpan(text, start, end)).trim();

const overlaps = (a: JoinQuote, b: JoinQuote): boolean => a.passageId === b.passageId && a.start < b.end && b.start < a.end;

/** A sentence one of them quotes names a clause the other quotes. */
const refersTo = (a: readonly JoinQuote[], b: readonly JoinQuote[]): boolean =>
  a.some((q) => {
    const sentence = sentenceAround(q.text, q.start, q.end);
    return b.some((o) => o.clause !== null && o.passageId !== q.passageId && namesClause(sentence, o.clause));
  });

/** The words two records have to share before a clause in common counts. */
const SAME_THING = 2;

/** The only one with the highest score above 0; null when there is none or two share it. */
function onlyBest<T>(of: readonly T[], score: (t: T) => number): T | null {
  const scored = of.map((t) => ({ t, n: score(t) })).filter((x) => x.n > 0);
  const top = Math.max(0, ...scored.map((x) => x.n));
  const best = scored.filter((x) => x.n === top);
  return best.length === 1 ? best[0]!.t : null;
}

export function joinQuestions(input: JoinInput): JoinedQuestion[] {
  interface Group extends JoinedQuestion {
    texts: string[];
    quotes: JoinQuote[];
  }
  const share = (a: string, texts: readonly string[]) => Math.max(0, ...texts.map((t) => sharedWords(a, t, input.names)));
  const groups: Group[] = input.questions.map((q) => ({ key: `question:${q.id}`, questionId: q.id, findingIds: [], entryIds: [], signIds: [], taskIds: [], texts: [q.text], quotes: [...q.quotes] }));
  const questions = [...groups];

  // An issue joins the question that quotes the same words, or, where one of them names the other's clause, the question about the same thing.
  for (const f of input.findings) {
    const own = questions.map((g) => ({ g, quotes: input.questions.find((q) => q.id === g.questionId)!.quotes, words: share(f.title, [g.texts[0]!]) }));
    const joined =
      onlyBest(own, ({ quotes, words }) => {
        const same = f.quotes.filter((q) => quotes.some((o) => overlaps(q, o))).length;
        return same > 0 ? same * 100 + words : 0;
      }) ??
      (own.some(({ quotes }) => f.quotes.some((q) => quotes.some((o) => overlaps(q, o))))
        ? null
        : onlyBest(own, ({ quotes, words }) => (words >= SAME_THING && (refersTo(quotes, f.quotes) || refersTo(f.quotes, quotes)) ? words : 0)));
    if (joined) {
      joined.g.findingIds.push(f.id);
      joined.g.texts.push(f.title);
      joined.g.quotes.push(...f.quotes);
    } else {
      groups.push({ key: `finding:${f.id}`, questionId: null, findingIds: [f.id], entryIds: [], signIds: [], taskIds: [], texts: [f.title], quotes: [...f.quotes] });
    }
  }

  const byGroup = new Map<string, Group>();
  const place = (id: string, g: Group, title: string) => {
    byGroup.set(id, g);
    g.texts.push(title);
  };
  // A dependency joins when it was raised from the question's records, or when the work that waits for it is dated by a clause the question stands on and they are about the same thing.
  const datedByGroup = (sources: readonly string[], g: Group) => g.quotes.some((q) => q.clause !== null && sources.some((s) => namesClause(s, q.clause!)));
  for (const e of input.entries) {
    if (e.kind !== 'dependency') continue;
    const raised = groups.find((g) => e.recordIds.some((id) => id === g.questionId || g.findingIds.includes(id)));
    const sources = e.tasks.flatMap((t) => t.datedBy);
    const g = raised ?? onlyBest(groups, (x) => { const n = share(e.title, x.texts); return n >= SAME_THING && datedByGroup(sources, x) ? n : 0; });
    if (!g) continue;
    place(e.id, g, e.title);
    for (const t of e.tasks) if (!g.taskIds.includes(t.id)) g.taskIds.push(t.id);
  }
  // A risk or an issue joins when it was raised from them, is linked to a joined entry, or threatens the same work over the same thing.
  for (const e of input.entries) {
    if (e.kind === 'dependency') continue;
    const raised = groups.find((g) => e.recordIds.some((id) => id === g.questionId || g.findingIds.includes(id)));
    const linked = [...new Set(e.entryIds.map((id) => byGroup.get(id)).filter((g): g is Group => g !== undefined))];
    const g = raised ?? (linked.length === 1 ? linked[0]! : onlyBest(groups, (x) => { const n = share(e.title, x.texts); return n >= SAME_THING && e.tasks.some((t) => x.taskIds.includes(t.id)) ? n : 0; }));
    if (g) place(e.id, g, e.title);
  }
  for (const e of input.entries) byGroup.get(e.id)?.entryIds.push(e.id);
  // A sign joins by the entry it rests on, or by reading two clauses that are both the question's.
  for (const s of input.signs) {
    const byEntry = [...new Set(s.entryIds.map((id) => byGroup.get(id)).filter((g): g is Group => g !== undefined))];
    const g = byEntry.length === 1 ? byEntry[0]! : byEntry.length > 1 || s.sources.length < 2 ? null : onlyBest(groups, (x) => (sourcesMeet(s.sources, x.quotes) ? 1 : 0));
    g?.signIds.push(s.id);
  }
  return groups.map(({ key, questionId, findingIds, entryIds, signIds, taskIds }) => ({ key, questionId, findingIds, entryIds, signIds, taskIds }));
}

/** At least one of a sign's two clauses is quoted by number, and the other by number or by what its quote begins with ("Annex B, M4"). */
function sourcesMeet(sources: readonly string[], quotes: readonly JoinQuote[]): boolean {
  const met = sources.map((s) => {
    const last = foldText(s).text.split(/[,،]\s*/).at(-1)!.trim();
    return quotes.some((q) => (q.clause !== null && namesClause(s, q.clause)) || (last !== '' && foldText(q.text.slice(q.start, q.end)).text.startsWith(`${last} `)));
  });
  return met.every(Boolean);
}
