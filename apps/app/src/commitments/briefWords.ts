/**
 * How a meeting brief names who the meeting is with, in the reader's language. The server sends
 * names only (the party, or the sponsors); the words for "the sponsor" or "the team", and how
 * several names are joined, come from here, so an Arabic page never shows English.
 */
import { interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { MeetingWith } from '@almodeer/domain';
import { names } from '../plan/format';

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
  return list.length > 0 ? names(locale, list) : m.brief.withLower[b.with];
}

/** "Meeting with Qamar Health Cluster", "Team meeting", or the brief's own title. */
export function briefTitle(locale: Locale, m: Messages, b: BriefNaming): string {
  if (b.title) return b.title;
  if (b.with === 'team') return m.brief.titleTeam;
  return interpolate(m.brief.titleWith, { who: briefWho(locale, m, b) });
}
