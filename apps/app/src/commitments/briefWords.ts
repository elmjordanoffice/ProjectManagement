/**
 * How a meeting brief names who the meeting is with, in the reader's language. The server sends
 * names only (the party, or the sponsors); the words for "the sponsor" or "the team", and how
 * several names are joined, come from here, so an Arabic page never shows English.
 */
import { interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { MeetingWith } from '@almodeer/domain';
import { isolate, joinList, names } from '../plan/format';

export interface BriefNaming {
  title: string | null;
  with: MeetingWith;
  /** Names from the brief itself: the party, or the sponsors. */
  who?: string[];
  /** The party's name, as the list of briefs gives it. */
  partyName?: string | null;
}

/** "Qamar Health Cluster", "Omar Saleh and Sara Ali", or, with no name, "the sponsor" or "the team". */
export function briefWho(locale: Locale, m: Messages, b: BriefNaming): string {
  const list = b.who ?? (b.partyName ? [b.partyName] : []);
  if (list.length === 0) return m.brief.withLower[b.with];
  // Sponsors are people, kept whole on one line; a party is named as the project wrote it.
  return b.with === 'sponsor' ? names(locale, list) : joinList(locale, list);
}

/** "Meeting with Qamar Health Cluster", "Team meeting", or the brief's own title. */
export function briefTitle(locale: Locale, m: Messages, b: BriefNaming): string {
  if (b.title) return b.title;
  if (b.with === 'team') return m.brief.titleTeam;
  return interpolate(m.brief.titleWith, { who: briefWho(locale, m, b) });
}

/** The two sides of a contract by name; null where the project has no such party. */
export interface BriefSides {
  supplier: string | null;
  client: string | null;
}

/**
 * Who owes an obligation, as a party's name: our organisation for "Supplier" and "Client (name)"
 * for the client, so the vendor's Arabic word never stands for our side (UX-07). The contract's
 * own role word is the fallback when the project has no such party.
 */
export function owedBySide(locale: Locale, m: Messages, owedBy: 'client' | 'supplier' | 'both' | 'other', sides: BriefSides): string {
  if (owedBy === 'supplier' && sides.supplier) return isolate(locale, sides.supplier);
  if (owedBy === 'client' && sides.client) return interpolate(m.brief.clientParty, { name: isolate(locale, sides.client) });
  return m.itemValues.owedBy[owedBy];
}
