import type { AppRouterOutputs } from '@almodeer/server/router';
import { clauseLabel, type DayWords, type Locale, type Messages } from '@almodeer/i18n';
import { briefTitle } from '../../commitments/briefWords';
import type { Due, Person } from '../../kit';
import { ALL_DRAFTS_HREF, ENTRY_PLACE, registerHref } from '../../registers/registerHref';
import { PAGE_HREF } from '../../shell/navOrder';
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
}

export function comingRow(row: ComingUp, { locale, m, say, me }: { locale: Locale; m: Messages; say: DayWords; me: string }): DatedThing {
  const w = say.coming;
  const base = { when: { on: row.on }, record: null, words: null, who: [], note: null };
  switch (row.kind) {
    case 'commitment':
      return { ...base, id: `task:${row.taskId}`, when: { on: row.on, ...(row.other ? { or: row.other } : {}) }, record: row.name, who: row.owners.map((o) => faceOf(o, me)), note: row.confidence ? m.confidence[row.confidence] : w.noCheckIn, opens: { task: row.taskId } };
    case 'decision':
      return { ...base, id: `decision:${row.decisionId}`, record: row.question, note: row.withSponsor ? w.withSponsor : w.decide, opens: { href: `/run/decisions/${row.decisionId}` } };
    case 'entry':
      return { ...base, id: `entry:${row.entryId}`, record: row.title, note: w.entry[row.entryKind], opens: { href: registerHref(ENTRY_PLACE[row.entryKind], row.entryId) } };
    case 'contract':
      return { ...base, id: `contract:${row.ruleId ?? row.factId ?? row.label}`, record: row.label, note: row.clause ? clauseLabel(locale, row.clause) : w.contract, opens: { href: `${PAGE_HREF.contract}?view=dates` } };
    case 'review':
      return { ...base, id: `review:${row.deliveryId}`, record: row.taskName, note: w.review, opens: { task: row.taskId } };
    case 'meeting':
      return { ...base, id: `brief:${row.briefId}`, words: briefTitle(locale, m, row), opens: { href: `/today/brief/${row.briefId}` } };
    case 'look_back':
      return { ...base, id: `look:${row.decisionId}`, record: row.question, note: w.lookBack, opens: { href: '/run/decisions?view=lookback' } };
    case 'status':
      return { ...base, id: 'status', words: say.status(m.reporting.status.words[row.status]), note: w.statusNote, opens: { href: PAGE_HREF.sponsorView } };
  }
}

/** Undated work: how many, of what, and the page that has them. */
export function laterThing(row: LaterRow, { m, say }: { m: Messages; say: DayWords }): { id: string; count: number; words: string; href: string } {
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
    lessons: `${PAGE_HREF.decisions}?view=from-others`,
    rehearse: '/plan/rehearsal',
  };
  const kind = row.kind as keyof DayWords['later'];
  return {
    id: row.key,
    count: row.count,
    words: say.laterOf(kind, row.count, row.plan ? m.planKindsInSentence[row.plan] : undefined),
    href: row.kind === 'secondOpinion' ? `${PAGE_HREF.plans}/${row.plan}?focus=second-opinion` : (hrefs[row.kind] ?? '/plan'),
  };
}
