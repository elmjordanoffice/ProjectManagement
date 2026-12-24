/** A message of the communication plan, and a person's place, as their panels hold them, and what of them goes to the server. */
import type { CommunicationKind, Level, Sharing } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import type { AppRouterInputs } from '@almodeer/server/router';
import type { Item, StakeholderRow } from '../registers/data';

/** The rhythms that are one press; `own` is anything else, in the writer's words. */
export const RHYTHMS = ['week', 'two', 'month'] as const;
export type Rhythm = (typeof RHYTHMS)[number];
export type Every = Rhythm | 'own';
export const GROUP = 'group';

export interface MessageDraft {
  what: string;
  /** A party of the project, or a group and what it is called. */
  to: { party: string | null; group: string };
  /** How often, and the words it is written in where they are the writer's own. */
  often: { every: Every | null; words: string };
  owner: string | null;
  kind: CommunicationKind | null;
  purpose: string;
  channel: string;
  language: Locale | null;
  duty: string | null;
  sharing: Sharing;
}

/** `rhythm` is the one its words say, where they say one of the three; `to` the party a new one is for. */
export const messageDraftOf = (of: Item | null, { rhythm, duty, to }: { rhythm: Rhythm | null; duty: string | null; to: string | null }): MessageDraft => ({
  what: of?.what ?? '',
  to: of ? { party: of.audiencePartyId ?? (of.audienceGroup ? GROUP : null), group: of.audienceGroup ?? '' } : { party: to, group: '' },
  often: { every: rhythm ?? (of?.frequency ? 'own' : null), words: rhythm ? '' : (of?.frequency ?? '') },
  owner: of?.owner?.id ?? null,
  kind: of?.kind ?? null,
  purpose: of?.purpose ?? '',
  channel: of?.channel ?? '',
  language: of?.language ?? null,
  duty,
  sharing: of?.sharing ?? 'internal',
});

const text = (v: string) => v.trim() || null;

/** The whole message, as the server takes it. `of` is the record as it stands: what the panel doesn't show, and the words of a rhythm nobody changed, stay as they are there. */
export function messageFrom(d: MessageDraft, of: Item | null, rhythm: Rhythm | null, words: Record<Rhythm, string>): AppRouterInputs['communication']['add']['item'] {
  const { every } = d.often;
  return {
    what: d.what.trim(),
    audiencePartyId: d.to.party === GROUP ? null : d.to.party,
    audienceGroup: d.to.party === GROUP ? text(d.to.group) : null,
    purpose: text(d.purpose),
    frequency: every === 'own' ? text(d.often.words) : every && (of && every === rhythm ? of.frequency : words[every]),
    channel: text(d.channel),
    ownerPersonId: d.owner,
    namedPersonIds: of?.named.map((n) => n.id) ?? [],
    kind: d.kind,
    language: d.language,
    obligationFactId: d.duty,
    sharing: d.sharing,
  };
}

export interface PlaceDraft {
  /** Whom a new one is about: a person of the project, or a group of one party and what it is called. */
  who: { person: string | null; grouped: boolean; party: string | null; group: string };
  influence: Level | null;
  interest: Level | null;
  part: string;
  owner: string | null;
}

export const placeDraftOf = (of: StakeholderRow | null): PlaceDraft => ({ who: { person: null, grouped: false, party: null, group: '' }, influence: of?.influence ?? null, interest: of?.interest ?? null, part: of?.role ?? '', owner: of?.relationshipOwner?.id ?? null });

export const ratingsFrom = ({ influence, interest, part, owner }: PlaceDraft): AppRouterInputs['stakeholders']['update']['ratings'] => ({ role: text(part), influence, interest, relationshipOwnerId: owner });
