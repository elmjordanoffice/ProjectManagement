/**
 * How a meeting brief names who the meeting is with, in the reader's language. The server sends
 * names only (the party, or the sponsors); the words for "the sponsor" or "the team", and how
 * several names are joined, come from here, so an Arabic page never shows English.
 */
import { interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { MeetingWith } from '@almodeer/domain';
import { joinList, names } from '../plan/format';
import type { BriefItem } from './data';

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

/** The words an item is known by: the commitment's name, the obligation, or the issue's title. */
export function itemName(item: BriefItem): string {
  return item.source === 'commitment' ? item.name : item.source === 'obligation' ? item.description : item.title;
}
