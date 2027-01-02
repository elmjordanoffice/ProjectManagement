/**
 * The sentences Plan's page says of what is owed (docs/spaces-and-registers.md sections 3.2, 4 and 12), worked out from what
 * the person already reads, and where a commitment stands among those planned to have started. Kept apart from the screens so
 * each rule can be checked on its own.
 */
import type { WorkPartKind } from '@almodeer/charts';
import { placeOf, type Place } from '@almodeer/domain';
import { dayOffInFull, dueDayText, formatDate, formatNumber, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { Commitment, PartyData } from '../commitments/data';
import { owedTo, type OwedTask } from '../commitments/owed';
import { isolate, joinList } from '../plan/format';

const long = (locale: Locale, iso: string) => formatDate(locale, `${iso}T00:00:00Z`, 'long');

/** Where a commitment sits on the work bar: one of its parts, or among those that start later. */
export type WorkPlace = WorkPartKind | 'later';

/** The bar's part for each place the one rule gives (`placeOf`, packages/domain/src/trouble.ts). */
const PART: Record<Place, WorkPlace> = { done: 'done', late: 'late', at_risk: 'atRisk', on_track: 'onTrack', later: 'later' };

/** The rule the work bar counts by, and its parts open by. `dated`: for the sponsor, by the dated reasons alone. */
export const workPlace = (c: Pick<Commitment, 'kept' | 'overdue' | 'percentComplete' | 'reasons' | 'start'>, today: string, dated = false): WorkPlace => PART[placeOf(c, today, dated)];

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
  const date = (c: (typeof dated)[number]) => (c.off && !c.otherDue ? dayOffInFull(locale, c.off) : dueDayText(locale, c.due, c.otherDue));
  const was = (c: (typeof dated)[number]) => ({ name: c.name, when: interpolate(c.agreed ? s.planGuestWasAgreed : s.planGuestWasDue, { date: date(c) }) });
  // First what they owe that has passed its date: neither their work that waits for ours, nor anything of ours, is said to be late.
  const passed = dated.filter((c) => c.relation === 'owes' && c.overdue);
  const late = passed[0] ? pluralise(locale, s.planGuestPassed, passed.length, was(passed[0])) : null;
  // What they owe whose date has passed because ours comes first, as their Today has it.
  const held = dated.filter((c) => c.relation === 'owes' && !c.overdue && !c.delivered && c.needs > 0 && (c.otherDue ?? c.due) < party.today);
  const waits = held[0] ? pluralise(locale, s.planGuestHeld, held.length, { ...was(held[0]), team: isolate(locale, party.teamName) }) : null;
  // Then the open one due soonest from today on; one whose date has passed, or with no date yet, is never the next.
  const next = dated.find((c) => (c.otherDue ?? c.due) >= party.today && !c.delivered);
  return [count, late, waits, next ? interpolate(next.agreed ? s.planGuestNextAgreed : s.planGuestNext, { name: next.name, date: date(next) }) : null].filter((x) => x !== null).join(' ');
}

/** Plan's sentence for an observer, or someone without a project role: the contract's date and the team. */
export function teamPlanSentence(m: Messages, locale: Locale, finishesOn: string | null, people: number, parties: number): string {
  const s = m.spaceHomes;
  const words = { parties: pluralise(locale, s.parties, parties) };
  return finishesOn ? pluralise(locale, s.planTeam, people, { ...words, finish: long(locale, finishesOn) }) : pluralise(locale, s.planTeamNoDate, people, words);
}

/**
 * What is owed to the client, for those who read the Schedule (docs/spaces-and-registers.md section 3.2): how many of the
 * plan's tasks owed to them are still open, and how many of those no one owns yet. Null where the project has no client.
 */
export function ownedPlanSentence(m: Messages, locale: Locale, { client, tasks }: { client: { id: string; name: string } | null; tasks: readonly OwedTask[] }): string | null {
  if (!client) return null;
  const s = m.spaceHomes;
  const name = isolate(locale, client.name);
  const { all, open, unowned } = owedTo(tasks, client.id);
  if (all.length === 0) return interpolate(s.planNothingOwed, { client: name });
  if (open.length === 0) return interpolate(s.planOwedDone, { client: name });
  if (unowned.length === all.length) return pluralise(locale, s.planOwedNoOwner, all.length, { client: name });
  const still = pluralise(locale, open.length === 1 ? s.planOwedOne : s.planOwed, all.length, { open: formatNumber(locale, open.length), client: name });
  return unowned.length ? `${still} ${pluralise(locale, unowned.length === open.length ? s.planNoneOwned : s.planSomeUnowned, unowned.length)}` : still;
}
