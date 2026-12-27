/**
 * What Knowledge makes of the lessons and the Library: what a lesson that fits this project asks for first, how one compares
 * with the others, and which of what is kept answers a word, a tag or a filter. Nothing here draws.
 */
import { fold, foldTag, type ApproachChoice, type CostOrSaving, type KnowledgeKind } from '@almodeer/domain';
import type { LibraryField } from '@almodeer/i18n';
import type { LibraryItem, Offer, OrgLesson } from '../data';

export type Touch = Offer['touches'][number];
type Cost = CostOrSaving | null | undefined;

/** The one thing a lesson asks for on this project, before it is only useful. */
export type Step = { is: 'owner'; of: Touch } | { is: 'risk' } | { is: 'useful' };

/**
 * What it warns about is here and nobody owns it, the nearest first: it needs an owner. Nothing here covers it: it can be a
 * risk, unless it is something that worked. Otherwise the answer is all it asks for.
 */
export function stepOf(touches: readonly Touch[], cost: Cost): Step {
  const open = touches.filter((t) => !t.owner).sort((a, b) => (a.dueOn ?? '9').localeCompare(b.dueOn ?? '9'))[0];
  if (open) return { is: 'owner', of: open };
  return !touches.length && cost?.kind !== 'saving' ? { is: 'risk' } : { is: 'useful' };
}

/** Whether a title is only the lesson's own said again: that is what happened in another project, and no risk of this one. */
export const sameTitle = (a: string, b: string): boolean => {
  const bare = (words: string) => fold(words).replace(/[.\s]+$/, '');
  return bare(a) === bare(b);
};

/** Whether words say something that isn't said already: a lesson whose story is its title, or its advice, isn't told twice. */
export const saysMore = (words: string | null | undefined, ...already: (string | null | undefined)[]): words is string => !!words?.trim() && !already.some((said) => said && sameTitle(words, said));

/** What a risk says of what will be done about it, with a lesson's advice after it. Advice that stands there already isn't written twice. */
export const withAdvice = (response: string, advice: string): string => (response.includes(advice) ? response : [response.trimEnd(), advice].filter(Boolean).join('\n'));
/** The same without the advice, whatever was written there meanwhile. */
export const withoutAdvice = (response: string, advice: string): string => (response.includes(`\n${advice}`) ? response.replace(`\n${advice}`, '') : response.replace(advice, '').trimStart());

const weight = (cost: Cost) => (cost ? (cost.kind === 'cost' ? 2 : 1) : 0);

/** What cost the most first, then what saved the most, then those that kept no amount, which stay as they came. */
export function worstFirst<T>(of: readonly T[], costOf: (one: T) => Cost): T[] {
  return [...of].sort((a, b) => {
    const [x, y] = [costOf(a), costOf(b)];
    return weight(y) - weight(x) || (y?.amountMinor ?? 0) - (x?.amountMinor ?? 0);
  });
}

/** How long an amount is drawn against the largest one in its currency, from 0 to 1. */
export function lengthOf(cost: CostOrSaving, all: readonly Cost[]): number {
  const most = Math.max(...all.flatMap((c) => (c && c.currency === cost.currency ? [c.amountMinor] : [])), cost.amountMinor);
  return most > 0 ? cost.amountMinor / most : 0;
}

export type Thing = { is: 'lesson'; id: string; tags: readonly string[]; lesson: OrgLesson } | { is: KnowledgeKind; id: string; tags: readonly string[]; item: LibraryItem };
export type ThingKind = Thing['is'];
/** The kinds as the page offers them. */
export const KINDS: readonly ThingKind[] = ['lesson', 'guide', 'term', 'contact', 'client_question', 'template_file'];

export function thingsOf(lessons: readonly OrgLesson[], items: readonly LibraryItem[]): Thing[] {
  return [
    ...lessons.map((lesson): Thing => ({ is: 'lesson', id: lesson.id, tags: lesson.tags, lesson })),
    ...items.map((item): Thing => ({ is: item.kind, id: item.id, tags: item.tags, item })),
  ];
}

const wordsOf = (t: Thing): string => {
  if ('lesson' in t) {
    const { lesson: l } = t;
    return [l.title, l.whatHappened, l.learned, l.nextTime, l.costOrSaving?.how, l.projectName, l.projectCode, ...l.clients, ...l.tags].filter(Boolean).join(' ');
  }
  const said = Object.values(t.item.fields as Record<string, unknown>).filter((v): v is string => typeof v === 'string');
  return [t.item.title, t.item.body, ...said, ...t.item.tags].join(' ');
};

/** Those that hold every word that was typed, in any order, as search compares them, and carry the tag. */
export function found(of: readonly Thing[], words: string, tag: string | null): Thing[] {
  const looked = fold(words).split(' ').filter(Boolean);
  const same = tag ? foldTag(tag) : null;
  return of.filter((t) => {
    if (same !== null && !t.tags.some((x) => foldTag(x) === same)) return false;
    const text = fold(wordsOf(t));
    return looked.every((word) => text.includes(word));
  });
}

/** The tags in use, those on the most things first. A tag written two ways is one, in the words that came first. */
export function tagsOf(of: readonly Thing[], most = 12): string[] {
  const held = new Map<string, { tag: string; n: number }>();
  for (const tag of of.flatMap((t) => t.tags)) {
    const key = foldTag(tag);
    held.set(key, { tag: held.get(key)?.tag ?? tag, n: (held.get(key)?.n ?? 0) + 1 });
  }
  return [...held.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)).slice(0, most).map((t) => t.tag);
}

export type LessonStage = NonNullable<OrgLesson['stage']>;
/** Fewer lessons: by the project they are from, its client, the stage it was in, or how its work ran. */
export interface Narrowing {
  project: string | null;
  client: string | null;
  stage: LessonStage | null;
  approach: ApproachChoice | null;
}
export const WHOLE: Narrowing = { project: null, client: null, stage: null, approach: null };
export const isNarrowed = (to: Narrowing): boolean => Object.values(to).some((v) => v !== null);

export function narrowed(lessons: readonly OrgLesson[], to: Narrowing): OrgLesson[] {
  return lessons.filter((l) => (!to.project || l.projectId === to.project) && (!to.client || l.clients.includes(to.client)) && (!to.stage || l.stage === to.stage) && (!to.approach || l.approach === to.approach));
}

/** What the lessons differ by. A way that would leave them all in, or that only one choice has, isn't offered. */
export function waysToNarrow(lessons: readonly OrgLesson[]) {
  const several = <T,>(of: readonly T[]): T[] => (of.length > 1 ? [...of] : []);
  const projects = new Map(lessons.map((l) => [l.projectId, l.projectName]));
  return {
    projects: several([...projects].map(([id, name]) => ({ id, name, count: lessons.filter((l) => l.projectId === id).length })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))),
    clients: several([...new Set(lessons.flatMap((l) => l.clients))].sort((a, b) => a.localeCompare(b))),
    stages: several((['initiating', 'planning', 'executing', 'closing'] as const).filter((s) => lessons.some((l) => l.stage === s))),
    approaches: several([...new Set(lessons.flatMap((l) => (l.approach ? [l.approach] : [])))]),
  };
}

/** The newest first. An id begins with the moment its record was made. */
export const newest = (of: readonly Thing[]): Thing[] =>
  [...of].sort((a, b) => ('lesson' in a && 'lesson' in b ? b.lesson.recordedOn.localeCompare(a.lesson.recordedOn) : 0) || b.id.localeCompare(a.id));

/** What shares a tag with a lesson, those with the most of them first, and the tags they share. */
export function near(of: readonly Thing[], lesson: { id: string; tags: readonly string[] }): { things: Thing[]; tags: string[] } {
  const mine = new Set(lesson.tags.map(foldTag));
  const shared = (t: Thing) => t.tags.filter((x) => mine.has(foldTag(x))).length;
  const things = of.filter((t) => t.id !== lesson.id && shared(t)).sort((a, b) => shared(b) - shared(a));
  const theirs = new Set(things.flatMap((t) => t.tags.map(foldTag)));
  return { things, tags: lesson.tags.filter((x) => theirs.has(foldTag(x))) };
}

/** A new item, or one being changed, as it is typed. */
export interface Typed {
  title: string;
  body: string;
  english: string;
  arabic: string;
  organisation: string;
  roleTitle: string;
  email: string;
  phone: string;
  askAbout: string;
  client: string;
  tags: readonly string[];
  reviewOn: string;
}
export const EMPTY: Typed = { title: '', body: '', english: '', arabic: '', organisation: '', roleTitle: '', email: '', phone: '', askAbout: '', client: '', tags: [], reviewOn: '' };

/** What an item of each kind isn't kept without, and hasn't yet. */
export function lacks(kind: KnowledgeKind, of: Typed, file: boolean): LibraryField[] {
  const needs: Record<KnowledgeKind, [LibraryField, string | boolean][]> = {
    guide: [['title', of.title], ['body', of.body]],
    term: [['english', of.english], ['arabic', of.arabic], ['meaning', of.body]],
    contact: [['name', of.title], ['organisation', of.organisation], ['askAbout', of.askAbout]],
    client_question: [['question', of.title], ['client', of.client], ['answer', of.body]],
    template_file: [['file', file], ['title', of.title]],
  };
  return needs[kind].filter(([, has]) => (typeof has === 'string' ? !has.trim() : !has)).map(([field]) => field);
}

/** What is typed, as the server keeps it. `file`: a template file's own facts. */
export function fieldsOf(kind: KnowledgeKind, of: Typed, file: Record<string, unknown> | null): Record<string, unknown> {
  const or = (text: string) => text.trim() || null;
  if (kind === 'term') return { english: of.english.trim(), arabic: of.arabic.trim() };
  if (kind === 'contact') return { organisation: of.organisation.trim(), roleTitle: or(of.roleTitle), email: or(of.email), phone: or(of.phone), askAbout: of.askAbout.trim() };
  if (kind === 'client_question') return { client: of.client.trim() };
  return kind === 'template_file' ? (file ?? {}) : {};
}

/** A guide's text in its parts: a line that starts with # is a heading, one with - is in a list, and any other is a paragraph. */
export type Line = { as: 'heading' | 'item' | 'text'; text: string };
export function linesOf(body: string): Line[] {
  return body.split('\n').flatMap((raw): Line[] => {
    const text = raw.trim();
    if (!text) return [];
    if (text.startsWith('#')) return [{ as: 'heading', text: text.replace(/^#+\s*/, '') }];
    if (/^[-•]/.test(text)) return [{ as: 'item', text: text.replace(/^[-•]\s*/, '') }];
    return [{ as: 'text', text }];
  });
}
