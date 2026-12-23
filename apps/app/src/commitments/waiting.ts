/**
 * The reader's own work and those who wait on it. Who waits on the reader, for What matters now, Today's people card and Run's sentence alike
 * (docs/spaces-and-registers.md section 5). A commitment of the reader's that is itself held up is left
 * out: whoever comes after it waits for the work that holds it up, and the people who own that work are
 * the ones to act, so none of them is said to wait on the reader.
 */
import { othersWaitOn, type Commitment } from '@almodeer/domain';
import { dueDayText, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { countOf, quotedName } from '../plan/format';
import type { CommitmentsData } from './data';

/** Each person once, with the commitments of the reader's they wait on; `among` keeps to those, as Today and Run keep to what is late or at risk. */
export function waitingOnMe(data: Pick<CommitmentsData, 'mine' | 'commitments'>, among?: ReadonlySet<string>): { personId: string; taskIds: string[] }[] {
  const heldUp = new Set(data.commitments.filter((c) => c.heldUp).map((c) => c.taskId));
  return (data.mine?.waitingOnMe ?? []).flatMap((w) => {
    const taskIds = w.taskIds.filter((id) => !heldUp.has(id) && (!among || among.has(id)));
    return taskIds.length > 0 ? [{ personId: w.personId, taskIds }] : [];
  });
}

/**
 * The reader's own work under "Later commitments", in two groups that ask different things of them: what
 * earlier work holds up, which asks nothing of them yet, and what is not due for four weeks or more. The
 * help over the second says that it holds nobody up only when nobody waits on any of it.
 */
export function laterGroups(later: readonly Commitment[], me: string): { held: Commitment[]; rest: Commitment[]; restHelp: 'laterHelp' | 'laterHelpFree' } {
  const rest = later.filter((c) => !c.heldUp);
  return { held: later.filter((c) => c.heldUp), rest, restHelp: rest.some((c) => othersWaitOn(c, me)) ? 'laterHelp' : 'laterHelpFree' };
}

/**
 * The managers' own commitments in one line on Today: how many are open, how many are late, how many wait
 * for earlier work, and the next one. What waits is never told to its owner as late.
 */
export function yoursText(m: Messages, locale: Locale, open: readonly Pick<Commitment, 'overdue' | 'heldUp'>[], next: Pick<Commitment, 'name' | 'due' | 'otherDue'> | undefined): string {
  const held = open.filter((c) => c.heldUp).length;
  const late = open.filter((c) => c.overdue && !c.heldUp).length;
  return [
    pluralise(locale, m.today.yourOpen, open.length),
    late > 0 ? countOf(locale, { of: m.today.yourPast, ofTwo: m.today.yourPastOfTwo }, late, open.length) : null,
    held > 0 ? countOf(locale, { of: m.today.yourWaits, ofTwo: m.today.yourWaitsOfTwo }, held, open.length) : null,
    next ? interpolate(m.today.yourNext, { name: quotedName(locale, next.name), date: dueDayText(locale, next.due, next.otherDue, 'short') }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
