/**
 * Lessons across the organisation (docs/knowledge-and-archive.md sections 13 and 14; decisions E74 to
 * E76): what a lesson cost or saved, typed by a manager and never drafted; its tags; who may learn from
 * it; the moments that draft one; and which lessons of other projects fit a project, with why, in
 * words code writes. Nothing here reads a database: the server gives it the records it may read.
 */
import { z } from 'zod';
import type { ApproachChoice } from './agile/approach';
import { fold } from './search';

/** Who may learn from a lesson: the whole organisation, or this project only. */
export const LESSON_SCOPES = ['organisation', 'project'] as const;
export type LessonScope = (typeof LESSON_SCOPES)[number];

/** What confirming a lesson offers first, because the owner's additions say lessons belong to the organisation. */
export const DEFAULT_LESSON_SCOPE: LessonScope = 'organisation';

/** A cost or a saving. */
export const COST_KINDS = ['cost', 'saving'] as const;
export type CostKind = (typeof COST_KINDS)[number];

export const LESSON_LIMITS = { how: 200, tag: 40, tags: 10, amountMinor: 100_000_000_000_000 } as const;

/**
 * What a lesson cost or saved: the kind, the amount in the project currency's smallest unit, the
 * currency, and a line of how it was worked out. Typed by a manager, never drafted (decision E74, as
 * the budget is never drafted, E31): no Deputy output schema has a field for it.
 */
export const CostOrSavingSchema = z.strictObject({
  kind: z.enum(COST_KINDS),
  amountMinor: z.number().int().positive().max(LESSON_LIMITS.amountMinor),
  currency: z.string().regex(/^[A-Z]{3}$/),
  how: z.string().trim().min(1).max(LESSON_LIMITS.how).nullable(),
});
export type CostOrSaving = z.infer<typeof CostOrSavingSchema>;

/** A tag as it is kept: folded to lower case, spaces collapsed, 1 to 40 characters. */
export function normaliseTag(tag: string): string {
  return fold(tag).replace(/\s+/g, ' ').trim();
}

/** Tags as a lesson or a Library item keeps them: folded, each once, in the order given, at most ten. */
export const TagsSchema = z
  .array(z.string())
  .transform((tags) => [...new Set(tags.map(normaliseTag).filter((t) => t !== ''))])
  .pipe(z.array(z.string().max(LESSON_LIMITS.tag)).max(LESSON_LIMITS.tags));

// ---------------------------------------------------------------------------------------------
// The moments that draft a lesson (section 13.3; decision E75)
// ---------------------------------------------------------------------------------------------

/**
 * The moments this step adds: a contract date missed, a slip decided, a change request signed. A
 * closed sprint's "What held us back" notes are offered, not drafted, so they are not here.
 */
export const LESSON_MOMENTS = ['contract_date', 'slip', 'change_request'] as const;
export type LessonMoment = (typeof LESSON_MOMENTS)[number];

/**
 * The key that keeps a moment from drafting twice: the moment and the record it comes from. A
 * contract date's key carries the date, so a milestone moved and missed again drafts again.
 */
export function momentKey(moment: LessonMoment, id: string, on?: string): string {
  return on ? `${moment}:${id}:${on}` : `${moment}:${id}`;
}

/**
 * A milestone owed to a party missed its contract date when the date has passed and it was not
 * delivered by then: never delivered, or delivered after the date. How long the client then took to accept
 * it is their own time, never our lateness (E164).
 */
export function missedContractDate(m: { dueOn: string | null; deliveredOn: string | null }, today: string): boolean {
  if (m.dueOn === null || m.dueOn >= today) return false;
  return m.deliveredOn === null || m.deliveredOn > m.dueOn;
}

// ---------------------------------------------------------------------------------------------
// When a lesson fits another project (section 14.1; decision E76)
// ---------------------------------------------------------------------------------------------

/** Words left out of a title before its pairs are taken, in both languages. "not" stays: it changes what a title says. */
const COMMON = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'with', 'from', 'into', 'as', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'it', 'its', 'this', 'that', 'these', 'those', 'we', 'our', 'us', 'they', 'their', 'them', 'he', 'she', 'his', 'her',
  'i', 'you', 'your', 'has', 'have', 'had', 'do', 'does', 'did', 'so', 'than', 'then', 'there', 'here', 'when', 'what', 'which', 'who',
  'because', 'about', 'after', 'before', 'over', 'under', 'up', 'out', 'too', 'very', 'can', 'will', 'would', 'should', 'could', 'may',
  'في', 'من', 'الي', 'علي', 'عن', 'مع', 'او', 'ثم', 'هذا', 'هذه', 'ذلك', 'تلك', 'التي', 'الذي', 'الذين', 'كان', 'كانت', 'قد', 'لقد', 'ان',
  'لان', 'كما', 'بعد', 'قبل', 'عند', 'حتي', 'هو', 'هي', 'هم', 'نحن', 'ما', 'لم', 'لن', 'كل', 'بين', 'لدي', 'به', 'بها', 'له', 'لها',
]);

/** A light stem: English plural and verb endings, and one Arabic prefix and suffix, each cut only while three letters remain. */
export function stem(word: string): string {
  if (/[ء-ي]/.test(word)) {
    let w = word;
    for (const p of ['وال', 'بال', 'كال', 'فال', 'لل', 'ال', 'و']) {
      if (w.startsWith(p) && w.length - p.length >= 3) {
        w = w.slice(p.length);
        break;
      }
    }
    for (const s of ['ات', 'ون', 'ين', 'ان', 'ها', 'يه', 'ه']) {
      if (w.endsWith(s) && w.length - s.length >= 3) {
        w = w.slice(0, -s.length);
        break;
      }
    }
    return w;
  }
  for (const s of ['ing', 'ed', 'es', 's']) {
    if (word.endsWith(s) && word.length - s.length >= 3 && !word.endsWith('ss')) return word.slice(0, -s.length);
  }
  return word;
}

/** A text's words as matching compares them: folded, split at what is not a letter or a digit, common words left out, stemmed. */
export function matchWords(text: string): string[] {
  return fold(text)
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w !== '' && !COMMON.has(w))
    .map(stem);
}

/** Each pair of neighbouring words of a title, as matching compares them. */
export function titlePairs(title: string): string[][] {
  const words = matchWords(title);
  const out: string[][] = [];
  for (let i = 0; i + 1 < words.length; i++) out.push([words[i]!, words[i + 1]!]);
  return out;
}

function holdsRun(haystack: readonly string[], run: readonly string[]): boolean {
  for (let i = 0; i + run.length <= haystack.length; i++) {
    if (run.every((w, j) => haystack[i + j] === w)) return true;
  }
  return false;
}

/** The approaches a lesson's tag can name, in either language, folded. */
const APPROACH_TAGS: Readonly<Record<Exclude<ApproachChoice, 'step_by_step'>, readonly string[]>> = {
  sprints: ['sprints', 'دورات قصيرة'],
  mixed: ['mixed', 'مختلط'],
  flow: ['continuous flow', 'تدفّق مستمر'],
};

/** The approach a tag names, if it names one. */
export function approachOfTag(tag: string): Exclude<ApproachChoice, 'step_by_step'> | null {
  const t = normaliseTag(tag);
  for (const [approach, words] of Object.entries(APPROACH_TAGS) as [Exclude<ApproachChoice, 'step_by_step'>, readonly string[]][]) {
    if (words.some((w) => normaliseTag(w) === t)) return approach;
  }
  return null;
}

/** A record of the project a lesson is matched against: a confirmed register entry, a confirmed deliverable or a Schedule task. */
export interface MatchRecord {
  kind: 'risk' | 'assumption' | 'issue' | 'dependency' | 'lesson' | 'benefit' | 'deliverable' | 'task';
  title: string;
}

/** The project a lesson is offered to, as its managers read it. */
export interface MatchProject {
  clients: readonly string[];
  approach: ApproachChoice;
  records: readonly MatchRecord[];
}

/** A lesson of the organisation, as `app.org_lessons` returns it. */
export interface MatchLesson {
  id: string;
  title: string;
  tags: readonly string[];
  clients: readonly string[];
  confirmedOn: string;
}

/** What matched, kept as keys and worded by the app in the reader's language. */
export type FitReason =
  | { kind: 'client'; client: string }
  | { kind: 'term'; term: string; record: MatchRecord }
  | { kind: 'approach'; approach: Exclude<ApproachChoice, 'step_by_step'> };

export interface LessonFit {
  lessonId: string;
  score: number;
  why: FitReason[];
}

/** The points of section 14.1: 2 for the same client, 1 per term found up to 3, 1 for the same approach; offered from 2. */
export const FIT_POINTS = { client: 2, term: 1, termsAtMost: 3, approach: 1, offeredFrom: 2 } as const;

/** A lesson's terms: each of its tags that names no approach, then each pair of neighbouring words of its title. */
function termsOf(lesson: Pick<MatchLesson, 'title' | 'tags'>): { term: string; run: string[] }[] {
  const terms: { term: string; run: string[] }[] = [];
  for (const tag of lesson.tags) {
    if (approachOfTag(tag)) continue;
    const run = matchWords(tag);
    if (run.length > 0) terms.push({ term: normaliseTag(tag), run });
  }
  for (const pair of titlePairs(lesson.title)) terms.push({ term: pair.join(' '), run: pair });
  return terms;
}

/** A record of the project a lesson is about: an open risk or dependency, with who has it. */
export interface TouchedRecord {
  entryId: string;
  kind: 'risk' | 'dependency';
  /** Its number as its register shows it: "R1". */
  label: string | null;
  title: string;
  owner: { personId: string; name: string } | null;
  dueOn: string | null;
  version: number;
}

/**
 * What a lesson is about in a project: the records whose titles hold one of its terms, those holding
 * the most first, else in the order given. A lesson's page opens each of them, and warns of the first
 * that nobody has.
 */
export function lessonTouches<R extends { title: string }>(lesson: Pick<MatchLesson, 'title' | 'tags'>, records: readonly R[]): R[] {
  const terms = termsOf(lesson);
  return records
    .map((record) => {
      const words = matchWords(record.title);
      return { record, held: new Set(terms.filter((t) => holdsRun(words, t.run)).map((t) => t.run.join(' '))).size };
    })
    .filter((x) => x.held > 0)
    .sort((a, b) => b.held - a.held)
    .map((x) => x.record);
}

/** The words of a project's records, worked out once for every lesson scored against them. */
const recordWords = new WeakMap<MatchProject['records'], { record: MatchRecord; words: string[] }[]>();
function wordsOf(records: MatchProject['records']): { record: MatchRecord; words: string[] }[] {
  const found = recordWords.get(records) ?? records.map((record) => ({ record, words: matchWords(record.title) }));
  recordWords.set(records, found);
  return found;
}

/** Scores one lesson for a project, with what matched. */
export function lessonFit(lesson: MatchLesson, project: MatchProject): LessonFit {
  const why: FitReason[] = [];
  let score = 0;
  const ours = new Map(project.clients.map((c) => [normaliseTag(c), c]));
  const client = lesson.clients.find((c) => ours.has(normaliseTag(c)));
  if (client !== undefined) {
    score += FIT_POINTS.client;
    why.push({ kind: 'client', client: ours.get(normaliseTag(client))! });
  }
  const records = wordsOf(project.records);
  const terms = termsOf(lesson);
  let termPoints = 0;
  const seen = new Set<string>();
  for (const t of terms) {
    const key = t.run.join(' ');
    if (termPoints >= FIT_POINTS.termsAtMost || seen.has(key)) continue;
    const found = records.find((r) => holdsRun(r.words, t.run));
    if (!found) continue;
    seen.add(key);
    termPoints += FIT_POINTS.term;
    why.push({ kind: 'term', term: t.term, record: found.record });
  }
  score += termPoints;
  const approach = lesson.tags.map(approachOfTag).find((a) => a !== null && a === project.approach);
  if (approach) {
    score += FIT_POINTS.approach;
    why.push({ kind: 'approach', approach });
  }
  return { lessonId: lesson.id, score, why };
}

/** The lessons offered to a project: those scoring 2 or more, highest first, then the newest. */
export function lessonOffers(lessons: readonly MatchLesson[], project: MatchProject): LessonFit[] {
  const confirmed = new Map(lessons.map((l) => [l.id, l.confirmedOn]));
  return lessons
    .map((l) => lessonFit(l, project))
    .filter((f) => f.score >= FIT_POINTS.offeredFrom)
    .sort((a, b) => b.score - a.score || confirmed.get(b.lessonId)!.localeCompare(confirmed.get(a.lessonId)!) || a.lessonId.localeCompare(b.lessonId));
}

/** The answers a project's managers give an offered lesson. */
export const OFFER_ANSWERS = ['useful', 'not_relevant', 'made_risk'] as const;
export type OfferAnswer = (typeof OFFER_ANSWERS)[number];
