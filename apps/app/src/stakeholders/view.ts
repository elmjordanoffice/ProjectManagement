/**
 * What Stakeholders shows of a project (docs/ui/pages/roles.md section 11): each party with what it is told, its next
 * message, and how to deal with each person. Free of components, so that it can be checked on its own.
 */
import { calendarDaysBetween, LEVELS, messageRhythm, type StakeholderQuarter } from '@almodeer/domain';
import { headlines, type HeadlineAt, type HeadlineSaid } from '@almodeer/i18n';
import type { DismissedGap, Item, OpenGap, StakeholderRow } from '../registers/data';
import type { StakesRead } from './useStakes';

export interface Party {
  id: string;
  name: string;
  kind: string;
}

/** Someone messages go to: a party of the project, or a group named in words. */
export interface Audience {
  key: string;
  party: Party | null;
  /** The group's name as it was written, where it isn't a party. Neither is a message with nobody named yet. */
  group: string | null;
  messages: Item[];
  /** The register's own word that nobody there is told anything, which a manager can answer. */
  unplanned: OpenGap | null;
  /** Somebody said that none is needed. */
  unneeded: DismissedGap | null;
}

const OURS = ['internal', 'sponsor'];
export const outside = (party: Pick<Party, 'kind'>): boolean => !OURS.includes(party.kind);
const RANK = ['client', 'vendor'];
const rankOf = (p: Party) => (RANK.includes(p.kind) ? RANK.indexOf(p.kind) : RANK.length);

/** Every party outside our own, the client first, whether it is told anything or not; then whoever else a message goes to, in the messages' own order. */
export function audiencesOf(items: readonly Item[], parties: readonly Party[], gaps: { open: readonly OpenGap[]; dismissed: readonly DismissedGap[] } | null): Audience[] {
  const gapOf = <G extends OpenGap | DismissedGap>(list: readonly G[] | undefined, id: string) => list?.find((g) => g.check === 'party_not_reached' && g.target.kind === 'party' && g.target.id === id) ?? null;
  const rows: Audience[] = parties
    .filter(outside)
    .sort((a, b) => rankOf(a) - rankOf(b))
    .map((party) => ({ key: party.id, party, group: null, messages: [], unplanned: gapOf(gaps?.open, party.id), unneeded: gapOf(gaps?.dismissed, party.id) }));
  for (const item of items) {
    const key = item.audiencePartyId ?? item.audienceGroup ?? '';
    let row = rows.find((r) => r.key === key);
    if (!row) {
      const party = parties.find((p) => p.id === item.audiencePartyId) ?? (item.audiencePartyId ? { id: item.audiencePartyId, name: item.audiencePartyName ?? '', kind: 'other' } : null);
      row = { key, party, group: item.audienceGroup, messages: [], unplanned: null, unneeded: null };
      rows.push(row);
    }
    row.messages.push(item);
  }
  // Whom nobody has named yet comes last.
  return [...rows.filter((r) => r.key), ...rows.filter((r) => !r.key)];
}

/** The next day a message has: from the contract's rule, or from the days a report was given. */
export type NextOf = (item: Item) => string | null;

/** The soonest message of an audience that has a day. */
export function soonest(messages: readonly Item[], nextOf: NextOf): { item: Item; on: string } | null {
  const dated = messages.flatMap((item) => (nextOf(item) ? [{ item, on: nextOf(item)! }] : []));
  return dated.sort((a, b) => a.on.localeCompare(b.on))[0] ?? null;
}

/** Why the messages of an audience have no day: they wait for something to happen, they go out on a rhythm that has no first day, or nothing says when. */
export function undatedAs(messages: readonly Item[], notice: (item: Item) => boolean): 'event' | 'rhythm' | 'timing' {
  if (messages.some((item) => !notice(item) && messageRhythm(item.frequency) !== null)) return 'rhythm';
  return messages.length > 0 && messages.every(notice) ? 'event' : 'timing';
}

/** The message whose first day can be set here: a report, which is then prepared before each of its days. */
export const toDate = (messages: readonly Item[], nextOf: NextOf): Item | null => messages.find((item) => item.kind === 'report' && nextOf(item) === null) ?? null;

const FAR = 45;
/** The days ahead with a message on them, where more than one of them is near. */
export function aheadOf(items: readonly Item[], nextOf: NextOf, today: string): { on: string; items: Item[] }[] | null {
  const near = items.filter((item) => nextOf(item) !== null && nextOf(item)! > today && calendarDaysBetween(today, nextOf(item)!) <= FAR);
  const days = [...new Set(near.map((item) => nextOf(item)!))].sort();
  return days.length < 2 ? null : days.map((on) => ({ on, items: near.filter((item) => nextOf(item) === on) }));
}

/** In the order of what each asks of us: the people to manage closely first, those to watch last. */
const WAYS = ['manage_closely', 'keep_satisfied', 'keep_informed', 'watch'] as const satisfies readonly StakeholderQuarter[];
export const placedOf = (rows: readonly StakeholderRow[]): StakeholderRow[] => rows.filter((r) => r.quarter !== null).sort((a, b) => WAYS.indexOf(a.quarter!) - WAYS.indexOf(b.quarter!));
/** Whether a line of the register is about the reader. Their place isn't told to them, so it is never said to be missing either. */
export const isReader = ({ me }: Pick<StakesRead, 'me'>, { person }: Pick<StakeholderRow, 'person'>): boolean => !!person && me.includes(person.id);
export const unplacedOf = (rows: readonly StakeholderRow[], of: Pick<StakesRead, 'me'>): StakeholderRow[] => rows.filter((r) => r.quarter === null && !isReader(of, r));

/** Less involved than the project needs them, by what a manager wrote down. Whoever isn't a manager is sent no assessment. */
export const lessEngaged = ({ assessment: a }: Pick<StakeholderRow, 'assessment'>): boolean => !!a?.engagementNow && !!a.engagementWanted && LEVELS.indexOf(a.engagementNow) > LEVELS.indexOf(a.engagementWanted);

/** Which messages reach somebody: those to their party, and those that name them. */
export const reaching = (row: Pick<StakeholderRow, 'partyId' | 'person'>, items: readonly Item[]): Item[] => items.filter((i) => i.audiencePartyId === row.partyId || (!!row.person && i.named.some((n) => n.id === row.person!.id)));

/** Outside our own organisation, told nothing, and nobody has said that nothing is needed. */
export const lacks = (a: Audience): boolean => !!a.party && outside(a.party) && !a.messages.length && !a.unneeded;

/** Those first, for whoever plans the messages; the rest in their own order. */
export const leading = (audiences: readonly Audience[]): Audience[] => [...audiences.filter(lacks), ...audiences.filter((a) => !lacks(a))];

/** For whoever keeps the page: which parties no message is planned for. For whoever reads it: who has a stake, or what goes out with their name. */
export function headlineFor(at: HeadlineAt, { manages, audiences, people, messages, archived = false }: { manages: boolean; audiences: readonly Audience[]; people: number; messages: number; /** Nobody more is to come. */ archived?: boolean }): HeadlineSaid {
  const say = headlines.stakeholders;
  const none = archived ? say.noneEver(at) : say.none(at);
  if (!manages) return people ? say.people(at, { n: people }) : messages ? say.messages(at, { n: messages }) : none;
  const n = audiences.filter(lacks).length;
  if (n) return say.unreached(at, { n });
  const parties = audiences.filter((a) => a.party && outside(a.party));
  if (!parties.length) return people ? say.people(at, { n: people }) : none;
  if (parties.every((a) => a.messages.length)) return say.reached(at);
  return parties.some((a) => a.messages.length) ? say.settled(at) : say.unneeded(at);
}
