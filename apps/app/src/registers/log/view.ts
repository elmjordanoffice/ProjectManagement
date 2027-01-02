/**
 * How Risks reads its records: which entries each view shows, the stone and the date of each, what it is tied to
 * and what comes next. The rules of an entry itself (what it lacks, when it needs attention) are packages/domain's.
 */
import type { StoneState } from '@almodeer/charts';
import { calendarDaysBetween, entryLacks, entryNeedsAttention, RAID_KINDS, type RaidKind } from '@almodeer/domain';
import type { DateIsFor, headlines } from '@almodeer/i18n';
import type { OpenQuestion } from '../../matters/questions';
import type { Entry, Link } from '../data';

export const SHOWS = ['all', 'risks', 'issues', 'relied'] as const;
export type Show = (typeof SHOWS)[number];
const KINDS: Record<Show, readonly RaidKind[]> = { all: RAID_KINDS, risks: ['risk'], issues: ['issue'], relied: ['assumption', 'dependency'] };

/** Everything the page reads, in the reader's own rows: the questions are the managers' alone. */
export interface Log {
  today: string;
  entries: readonly Entry[];
  drafts: readonly Entry[];
  links: readonly Link[];
  questions: readonly OpenQuestion[];
}

const isShow = (id: unknown): id is Show => (SHOWS as readonly unknown[]).includes(id);

/** What the address shows. The older addresses of the RAID log and its three logs open the same entries. */
export function showFrom(params: { show?: string; view?: string; filter?: string }): Show {
  if (isShow(params.show)) return params.show;
  if (params.filter === 'issues') return 'issues';
  if (params.filter === 'assumptions' || params.filter === 'dependencies') return 'relied';
  return params.view === 'risks' ? 'risks' : 'all';
}

export const isOf = (show: Show, e: Pick<Entry, 'kind'>): boolean => (KINDS[show] as readonly string[]).includes(e.kind);

/** The state an entry stands in: nothing counts before it is confirmed, and red is only ever a date that has passed. */
export function stoneOf(e: Entry): StoneState {
  if (e.state === 'draft') return 'forecast';
  if (!e.open) return 'done';
  return e.pastItsDate ? 'late' : entryNeedsAttention(e) ? 'risk' : 'open';
}

/** Who it is short of, if anyone: the one who answers for it, or for an assumption the one who can check it. */
export const lacksWho = (e: Entry): 'owner' | 'verifier' | null => (e.open ? (entryLacks(e).find((l) => l === 'owner' || l === 'verifier') ?? null) as 'owner' | 'verifier' | null : null);

/** The tasks an entry touches: what a risk threatens, what rests on an assumption, what waits for a dependency. */
export const tasksOf = (e: Pick<Entry, 'id'>, links: readonly Link[]): { id: string; name: string }[] => {
  const ends = links.flatMap((l) => (l.from.id === e.id ? [l.to] : l.to.id === e.id ? [l.from] : []));
  const tasks = ends.flatMap((end) => (end.type === 'plan_task' && end.id ? [{ id: end.id, name: end.label ?? '' }] : []));
  return tasks.filter((t, i) => tasks.findIndex((x) => x.id === t.id) === i);
};

export const questionsOf = (e: Pick<Entry, 'id'>, log: Pick<Log, 'questions'>): OpenQuestion[] => log.questions.filter((q) => q.entries.some((x) => x.id === e.id));

/** What an open question is called: its own words, or what was found in the contract where nobody has put it in words. */
export const questionName = (q: Pick<OpenQuestion, 'question' | 'findings'>): string => q.question?.text ?? q.findings[0]?.title ?? '';

/** What an entry was raised from, without what already stands beside it as a question to open. */
export function sourcesOf(e: Pick<Entry, 'id' | 'refs'>, log: Pick<Log, 'questions'>): Entry['refs'] {
  const said = new Set(questionsOf(e, log).flatMap((q) => (q.question ? [] : q.findings.slice(0, 1).map((f) => f.id))));
  return e.refs.filter((r) => !(r.kind === 'finding' && said.has(r.id)));
}

const fieldsOf = (e: Entry) => e.fields as Record<string, unknown>;
export const weWait = (e: Entry): boolean => e.kind === 'dependency' && fieldsOf(e).direction !== 'they_wait';

/** The other entries it is tied to: by a link between the two, by a question both rest on, or by the same task. */
export function tiedEntries(e: Entry, log: Log): Entry[] {
  const linked = new Set(log.links.flatMap((l) => (l.from.id === e.id ? [l.to.id] : l.to.id === e.id ? [l.from.id] : [])));
  const asked = new Set(questionsOf(e, log).flatMap((q) => q.entries.map((x) => x.id)));
  const tasks = new Set(tasksOf(e, log.links).map((t) => t.id));
  return log.entries.filter((x) => x.id !== e.id && (linked.has(x.id) || asked.has(x.id) || tasksOf(x, log.links).some((t) => tasks.has(t.id))));
}

/** Which of two entries came of the other, said from the page of the first: a risk that happened became an issue. */
export function cameOf(e: Pick<Entry, 'id'>, other: Pick<Entry, 'id'>, links: readonly Link[]): 'became' | 'came' | null {
  const became = (from: string, to: string) => links.some((l) => l.relation === 'became' && l.from.id === from && l.to.id === to);
  return became(e.id, other.id) ? 'became' : became(other.id, e.id) ? 'came' : null;
}

export interface EntryDate {
  on: string | null;
  for: DateIsFor;
  /** The dependency whose date it is, where a risk or an issue waits for something to come. */
  by: Entry | null;
}

/** The date an entry bites on: what a risk or an issue waits for, before the day it is looked at again. */
export function dateOf(e: Entry, log: Log): EntryDate {
  if (e.kind === 'assumption') return { on: e.dueOn, for: 'check', by: null };
  if (e.kind === 'dependency') return { on: e.dueOn, for: weWait(e) ? 'need' : 'give', by: null };
  if (e.open) {
    const [first] = tiedEntries(e, log)
      .filter((x) => x.open && x.dueOn && weWait(x))
      .sort((a, b) => a.dueOn!.localeCompare(b.dueOn!));
    if (first) return { on: first.dueOn, for: 'act', by: first };
  }
  return { on: e.dueOn, for: 'review', by: null };
}

export const GROUPS = ['confirm', 'answer', 'past', 'month', 'later', 'none', 'closed'] as const;
export type GroupId = (typeof GROUPS)[number];
const MONTH = 31;

export interface Dated {
  entry: Entry;
  date: EntryDate;
}

/** A draft that came of what a person said of another entry: a risk that happened, an assumption proved wrong. */
const cameOfAnswer = (e: Entry): boolean => e.state === 'draft' && e.origin === 'entry';

/** The entries of a view by when each bites, the nearest first; what waits to be confirmed or answered stands before them all, and first of that what came of a person's own answer. */
export function groupsOf(show: Show, log: Log): { id: GroupId; entries: Dated[] }[] {
  const groupOf = ({ entry: e, date }: Dated): GroupId => {
    if (e.state === 'draft') return 'confirm';
    if (!e.open) return 'closed';
    // The work that rests on it is done, so its own day no longer counts: somebody has to say whether it held.
    if (e.asksIfHeld) return 'answer';
    if (!date.on) return 'none';
    if (date.on < log.today) return 'past';
    return calendarDaysBetween(log.today, date.on) <= MONTH ? 'month' : 'later';
  };
  const order = (e: Entry) => RAID_KINDS.indexOf(e.kind as RaidKind);
  const all = [...log.drafts, ...log.entries]
    .filter((e) => isOf(show, e))
    .map((entry): Dated => ({ entry, date: dateOf(entry, log) }))
    .sort((a, b) => Number(cameOfAnswer(b.entry)) - Number(cameOfAnswer(a.entry)) || (a.date.on ?? '9999').localeCompare(b.date.on ?? '9999') || order(a.entry) - order(b.entry) || (a.entry.number ?? 0) - (b.entry.number ?? 0));
  return GROUPS.map((id) => ({ id, entries: all.filter((x) => groupOf(x) === id) })).filter((g) => g.entries.length > 0);
}

export const openCounts = (show: Show, log: Pick<Log, 'entries' | 'drafts'>): { all: number; attention: number; drafts: number } => {
  const open = log.entries.filter((e) => e.open && isOf(show, e));
  return { all: open.length, attention: open.filter(entryNeedsAttention).length, drafts: log.drafts.filter((e) => isOf(show, e)).length };
};

/** How far ahead a date is worth a large word. */
const SOON = 42;
type RiskForm = keyof typeof headlines.risks;
const FORMS: Record<DateIsFor, { ahead: RiskForm; today: RiskForm; over: RiskForm }> = {
  act: { ahead: 'left', today: 'today', over: 'over' },
  review: { ahead: 'reviewLeft', today: 'reviewToday', over: 'reviewOver' },
  check: { ahead: 'checkLeft', today: 'checkToday', over: 'checkOver' },
  need: { ahead: 'needLeft', today: 'needToday', over: 'needOver' },
  give: { ahead: 'giveLeft', today: 'giveToday', over: 'giveOver' },
};

/** The large thing over an open entry: the days left to its date, or gone past it. Null where nothing is near, and then its own title is the large thing. */
export function aheadOf(e: Entry, date: EntryDate, today: string): { form: RiskForm; n: number } | null {
  if (!e.open || e.state === 'draft') return null;
  if (e.asksIfHeld) return { form: 'held', n: 0 };
  if (!date.on) return null;
  const n = calendarDaysBetween(today, date.on);
  if (n > SOON) return null;
  return n === 0 ? { form: FORMS[date.for].today, n } : n > 0 ? { form: FORMS[date.for].ahead, n } : { form: FORMS[date.for].over, n: -n };
}

/** The one open first: what was asked for, else what bites first beside the list; on a phone the list itself. */
export function openFirst(asked: string | undefined, groups: readonly { entries: readonly Dated[] }[], beside: boolean): string | null {
  if (asked) return asked;
  return beside ? (groups[0]?.entries[0]?.entry.id ?? null) : null;
}

/** What a person can say of an entry that is open: a risk that is still likely keeps its status, and its review moves on. */
export const ANSWERS = {
  risk: ['still', 'happened', 'closed'],
  issue: ['resolved'],
  assumption: ['confirmed', 'proved_wrong'],
  dependency: ['met', 'dropped'],
} as const satisfies Record<RaidKind, readonly string[]>;
export type AnswerSaid = (typeof ANSWERS)[RaidKind][number];

/** The day "still likely" moves a review to: the next report's, else the one it has while that is still to come. Null: it has to be asked for. */
export const reviewAfter = (e: Pick<Entry, 'reviewOn'>, nextReport: string | null, today: string): string | null => nextReport ?? (e.reviewOn && e.reviewOn > today ? e.reviewOn : null);

/** The field that holds the date an entry bites on, and the date itself. */
export const DATE_FIELD = { risk: null, issue: null, assumption: 'confirmBy', dependency: 'neededBy' } as const satisfies Record<RaidKind, string | null>;
/** An entry's own date, whatever it is tied to. */
export function ownDate(e: Entry): string | null {
  const field = DATE_FIELD[e.kind as RaidKind];
  const held = field ? fieldsOf(e)[field] : e.reviewOn;
  return typeof held === 'string' ? held : null;
}

/** A written field of an entry, where something is written in it. */
export function told(e: Entry, field: string): string | null {
  const held = fieldsOf(e)[field];
  return typeof held === 'string' && held.trim() ? held : null;
}
