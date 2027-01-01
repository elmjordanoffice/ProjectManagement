import type { AppRouterOutputs } from '@almodeer/server/router';
import { clauseLabel, deliveryWords, formatNumber, ownDay, releaseNotDoneText, releaseNameOf, sprintLeftText, type DayWords, type Locale, type Messages } from '@almodeer/i18n';
import { briefTitle } from '../../commitments/briefWords';
import type { Commitment } from '../../commitments/data';
import type { Due, Person } from '../../kit';
import { KNOWLEDGE_HOME } from '../../knowledge/place';
import { ALL_DRAFTS_HREF, ENTRY_PLACE, registerHref } from '../../registers/registerHref';
import { PAGE_HREF } from '../../shell/navOrder';
import { dueDay } from '../due';
import { faceOf } from '../faces';

type MattersRead = AppRouterOutputs['matters']['list'];
export type LaterRow = MattersRead['later'][number];
export type ComingUp = MattersRead['comingUp'][number];

export type Opens = { task: string } | { href: string };

/** A dated row: the day, what falls on it, whose it is. */
export interface DatedThing {
  id: string;
  when: Due;
  /** A record's own name; the app's words are `words`. */
  record: string | null;
  words: string | null;
  who: Person[];
  note: string | null;
  opens: Opens;
  /** Which of what comes up it is. */
  kind: ComingUp['kind'];
}

type Planned = Pick<Commitment, 'dueSource' | 'finish' | 'due' | 'delivered'>;

export function comingRow(row: ComingUp, { locale, m, say, me, today, planned }: { locale: Locale; m: Messages; say: DayWords; me: string; today: string; /** What the plan holds for a commitment. */ planned?: Planned }): DatedThing {
  const w = say.coming;
  const base = { when: { on: row.on }, record: null, words: null, who: [], note: null, kind: row.kind };
  switch (row.kind) {
    case 'commitment': {
      const when = dueDay({ due: row.on, otherDue: row.other, off: row.off });
      if (planned?.delivered) return { ...base, id: `task:${row.taskId}`, when, record: row.name, note: deliveryWords(locale, today, planned.delivered).line, opens: { task: row.taskId } };
      // A date the contract sets says so, and where the Schedule has it: nobody checks in on it.
      const contract = row.milestone && row.confidence === null && planned?.dueSource === 'deadline';
      if (contract) return { ...base, id: `task:${row.taskId}`, when, record: row.name, note: row.other ? w.both : planned.finish < planned.due ? say.fill(w.scheduled, { date: say.date(planned.finish) }) : w.contract, opens: { task: row.taskId } };
      return { ...base, id: `task:${row.taskId}`, when, record: row.name, who: row.owners.map((o) => faceOf(o, me)), note: row.confidence ? m.confidence[row.confidence] : w.noCheckIn, opens: { task: row.taskId } };
    }
    case 'decision':
      return { ...base, id: `decision:${row.decisionId}`, record: row.question, note: row.withSponsor ? w.withSponsor : w.decide, opens: { href: `/run/decisions/${row.decisionId}` } };
    case 'entry':
      return { ...base, id: `entry:${row.entryId}`, record: row.title, note: w.entry[row.entryKind], opens: { href: registerHref(ENTRY_PLACE[row.entryKind], row.entryId) } };
    case 'contract':
      return { ...base, id: `contract:${row.ruleId ?? row.factId ?? row.label}`, when: { on: row.on, ...(row.off ? { off: row.off } : {}) }, record: row.label, note: row.clause ? clauseLabel(locale, row.clause) : w.contract, opens: { href: `${PAGE_HREF.contract}?view=dates` } };
    case 'review':
      return { ...base, id: `review:${row.deliveryId}`, record: row.taskName, note: w.review, opens: { task: row.taskId } };
    case 'meeting':
      return { ...base, id: `brief:${row.briefId}`, words: briefTitle(locale, m, row), opens: { href: `/today/brief/${row.briefId}` } };
    case 'look_back':
      return { ...base, id: `look:${row.decisionId}`, record: row.question, note: w.lookBack, opens: { href: '/run/decisions?view=lookback' } };
    case 'status':
      return { ...base, id: 'status', words: say.status(m.reporting.status.words[row.status]), note: w.statusNote, opens: { href: PAGE_HREF.sponsorView } };
    case 'sprint':
      return { ...base, id: `sprint:${row.moment}:${row.number}`, words: say.fill(w.sprint[row.moment], { number: formatNumber(locale, row.number) }), ...(row.undone ? { note: sprintLeftText(locale, row.undone) } : null), opens: { href: PAGE_HREF.sprint } };
    case 'release':
      return { ...base, id: `release:${row.number}`, ...(row.name ? { record: row.name } : { words: releaseNameOf(locale, row) }), note: [w.release, ...(row.undone ? [releaseNotDoneText(locale, row.undone)] : [])].join(say.comma), opens: { href: `${PAGE_HREF.backlog}/releases/${row.number}` } };
  }
}

/** What comes, beside the date that has a tile of its own (`shown`). Null where that date is all that comes: a tile for it would only say it again. */
export function comingBeside<T extends { id: string }>(rows: readonly T[], shown: string | null): readonly T[] | null {
  const rest = rows.filter((row) => row.id !== shown);
  return rest.length || !rows.length ? rest : null;
}

/** The same as a card of its day. What waits for a decision has its colour; a second day the contract holds, or the working day before its day off, is said under the first. */
export function cardOf({ id, when, record, words, who, note, kind }: DatedThing, say: DayWords): { id: string; on: string; tone: 'risk' | 'time'; name: string; note: string } {
  const whose = who.flatMap((p) => (p.name ? [say.person(p.name)] : []));
  return {
    id,
    on: ownDay(when),
    tone: kind === 'decision' || kind === 'status' ? 'risk' : 'time',
    name: record ?? words ?? '',
    note: [...(when.or ? [say.orOn(when.or)] : when.off ? [say.soBy(when.off)] : []), [...whose, ...(note ? [note] : [])].join(say.comma)].filter(Boolean).join('. '),
  };
}

/** One kind of what can wait. */
export type SpareRow = Opens & {
  id: string;
  count: number;
  words: string;
  /** It is only offered, and can be put away. */
  offered?: true;
};

/** The rows of what can wait, with the rehearsal still in its place where it was put away on this visit, or put back and not read again since. */
export const withPutAway = (rows: readonly LaterRow[], away: boolean): readonly LaterRow[] =>
  away && !rows.some((row) => row.kind === 'rehearse') ? [...rows, { key: 'rehearse', kind: 'rehearse', count: 1 }] : rows;

/** Undated work: how many, of what, and the page that has them, or the milestone where a payment request is prepared. */
export function laterThing(row: LaterRow, { m, say }: { m: Messages; say: DayWords }): SpareRow {
  const hrefs: Partial<Record<LaterRow['kind'], string>> = {
    review: PAGE_HREF.plans,
    approve: PAGE_HREF.plans,
    dates: `${PAGE_HREF.contract}?view=dates`,
    documents: `${PAGE_HREF.documents}?view=outgoing`,
    drafts: ALL_DRAFTS_HREF,
    issues: `${PAGE_HREF.documents}/review?tab=issues`,
    questions: `${PAGE_HREF.documents}/review?tab=questions`,
    approach: '/settings/project',
    gaps: '/plan',
    lessons: KNOWLEDGE_HOME,
    rehearse: '/plan/rehearsal',
    stage: PAGE_HREF.stages,
  };
  const kind = row.kind as keyof DayWords['later'];
  return {
    id: row.key,
    count: row.count,
    words: say.laterOf(kind, row.count, { plan: row.plan && m.planKindsInSentence[row.plan], milestone: row.milestone?.name, stage: row.stage && m.stages[row.stage] }),
    ...(row.milestone ? { task: row.milestone.taskId } : { href: row.kind === 'secondOpinion' ? `${PAGE_HREF.plans}/${row.plan}?focus=second-opinion` : (hrefs[row.kind] ?? '/plan') }),
    ...(row.kind === 'rehearse' ? { offered: true as const } : {}),
  };
}
