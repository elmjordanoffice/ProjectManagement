/**
 * The answers Plan's home opens with, worked out from what the person already reads (docs/redesign.md section 3;
 * docs/spaces-and-registers.md sections 3.2, 4 and 12): the milestones of the track and its title, and Plan's sentence;
 * and where a commitment stands among those planned to have started. Kept apart from the screens so each rule can be
 * checked on its own.
 */
import type { WorkPartKind } from '@almodeer/charts';
import { placeOf, type Finish, type Place } from '@almodeer/domain';
import { ar, dueDayText, en, expectedText, finishSentence, formatDate, formatNumber, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { Commitment, PartyData } from '../commitments/data';
import { owedTo, type OwedTask } from '../commitments/owed';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { datesOf, expectedTrack } from '../plan/finishDates';
import { isolate, joinList } from '../plan/format';
import type { TrackMilestone } from '../visuals';

const long = (locale: Locale, iso: string) => formatDate(locale, `${iso}T00:00:00Z`, 'long');

/** Where a commitment sits on the work bar: one of its parts, or among those that start later. */
export type WorkPlace = WorkPartKind | 'later';

/** The bar's part for each place the one rule gives (`placeOf`, packages/domain/src/trouble.ts). */
const PART: Record<Place, WorkPlace> = { done: 'done', late: 'late', at_risk: 'atRisk', on_track: 'onTrack', later: 'later' };

/** The rule the work bar counts by, and its parts open by. `dated`: for the sponsor, by the dated reasons alone. */
export const workPlace = (c: Pick<Commitment, 'kept' | 'overdue' | 'percentComplete' | 'reasons' | 'start'>, today: string, dated = false): WorkPlace => PART[placeOf(c, today, dated)];

/**
 * The Schedule's milestones as the team's track draws them, the same as the sponsor's (`milestoneDates`,
 * docs/architecture.md section 3.19): a done one on the day it was done, an open one on the day it is
 * expected with what that rests on, its due date, and the second date while the contract gives two.
 */
export function trackMilestones(plan: Pick<PlanSnapshot, 'today' | 'keyDate'> & { tasks: readonly PlanTask[] }, finish: Finish | null): TrackMilestone[] {
  return expectedTrack(plan.tasks.filter((t) => t.milestone).map((t) => ({ id: t.id, name: t.name, key: t.id === plan.keyDate?.taskId, ...datesOf(t, plan, finish) })));
}

/**
 * The track's title: when the project finishes, each date with what it rests on and its distance from the
 * contract date, or for a finished one the day it finished (`finishSentence`). When no milestone carries the
 * contract's date, or its finish is not at hand, the next milestone and when it is expected.
 */
export function trackTitle(m: Messages, locale: Locale, finish: Finish | null, milestones: readonly TrackMilestone[]): string {
  const s = m.todayScreen;
  if (milestones.length === 0) return s.trackEmpty;
  if (finish?.key) return finishSentence(locale, finish);
  const next = milestones.filter((x): x is TrackMilestone & { date: string } => !x.done && !x.delivered && x.date !== null).sort((a, b) => a.date.localeCompare(b.date))[0];
  const expected = next ? expectedText(locale, { restToPlan: next.restToPlan ?? null, atPace: next.atPace ?? null }) : null;
  if (next && expected) return interpolate(s.trackNext, { name: next.name, expected });
  return pluralise(locale, m.visuals.milestones.summary, milestones.length, { done: formatNumber(locale, milestones.filter((x) => x.done).length) });
}

const CLAUSE = [en, ar].map((msgs) => new RegExp(`^${msgs.plans.labels.clause.replace('{ref}', '(.+)')}$`));

/** The clause number in a deadline's source, "Clause 4.4" giving "4.4", for the contract line's label; null for any other source. */
export function clauseOf(source: string | null | undefined): string | null {
  if (!source) return null;
  for (const pattern of CLAUSE) {
    const match = pattern.exec(source.trim());
    if (match) return match[1]!;
  }
  return null;
}

/** Plan's sentence for a client's or vendor's representative, who reads no Schedule: how many of the commitments between their side and ours are still open. */
export function guestPlanSentence(m: Messages, locale: Locale, party: Pick<PartyData, 'commitments' | 'partyName' | 'teamName' | 'today'>): string | null {
  const s = m.spaceHomes;
  const between = party.commitments;
  if (!party.partyName || !party.teamName || between.length === 0) return null;
  const sides = joinList(locale, [isolate(locale, party.partyName), isolate(locale, party.teamName)]);
  const open = between.filter((c) => !c.kept);
  if (open.length === 0) return interpolate(s.planGuestDone, { sides });
  const count = pluralise(locale, open.length === 1 ? s.planGuestOne : s.planGuest, between.length, { open: formatNumber(locale, open.length), sides });
  const dated = open.filter((c): c is typeof c & { due: string } => !!c.due).sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
  const date = (c: (typeof dated)[number]) => dueDayText(locale, c.due, c.otherDue);
  // First what they owe that has passed its date: neither their work that waits for ours, nor anything of ours, is said to be late.
  const passed = dated.filter((c) => c.relation === 'owes' && c.overdue);
  const first = passed[0];
  const late = first
    ? pluralise(locale, s.planGuestPassed, passed.length, { name: first.name, when: interpolate(first.agreed ? s.planGuestWasAgreed : s.planGuestWasDue, { date: date(first) }) })
    : null;
  // Then the open one due soonest from today on; one whose date has passed, or with no date yet, is never the next.
  const next = dated.find((c) => c.due >= party.today && !c.delivered);
  return [count, late, next ? interpolate(next.agreed ? s.planGuestNextAgreed : s.planGuestNext, { name: next.name, date: date(next) }) : null].filter((x) => x !== null).join(' ');
}

/** Plan's sentence for an observer, or someone without a project role: the contract's date and the team. */
export function teamPlanSentence(m: Messages, locale: Locale, finishesOn: string | null, people: number, parties: number): string {
  const s = m.spaceHomes;
  const words = { parties: pluralise(locale, s.parties, parties) };
  return finishesOn ? pluralise(locale, s.planTeam, people, { ...words, finish: long(locale, finishesOn) }) : pluralise(locale, s.planTeamNoDate, people, words);
}

/**
 * Plan's sentence for those who read the Schedule (docs/spaces-and-registers.md section 3.2): how
 * many of the plan's tasks owed to the client are still open, and how many of those no one owns yet, then the day the contract sets for the key
 * date. When it is expected, or that it is done, is the timeline's to say under it. Null when there is
 * neither a client nor a key date to speak of.
 */
export function ownedPlanSentence(
  m: Messages,
  locale: Locale,
  input: {
    client: { id: string; name: string } | null;
    tasks: readonly OwedTask[];
    finish: Pick<Finish, 'key' | 'contract' | 'finished'> | null;
  },
): string | null {
  const s = m.spaceHomes;
  const { client, finish } = input;
  const parts: string[] = [];
  if (client) {
    const name = isolate(locale, client.name);
    const { all, open, unowned } = owedTo(input.tasks, client.id);
    if (all.length === 0) parts.push(interpolate(s.planNothingOwed, { client: name }));
    else if (open.length === 0) parts.push(interpolate(s.planOwedDone, { client: name }));
    else if (unowned.length === all.length) parts.push(pluralise(locale, s.planOwedNoOwner, all.length, { client: name }));
    else {
      parts.push(pluralise(locale, open.length === 1 ? s.planOwedOne : s.planOwed, all.length, { open: formatNumber(locale, open.length), client: name }));
      if (unowned.length > 0) parts.push(pluralise(locale, unowned.length === open.length ? s.planNoneOwned : s.planSomeUnowned, unowned.length));
    }
  }
  if (finish?.key && finish.contract && !finish.finished) parts.push(interpolate(s.planKeyDue, { key: isolate(locale, finish.key.name), due: long(locale, finish.contract.date) }));
  return parts.length > 0 ? parts.join(' ') : null;
}
