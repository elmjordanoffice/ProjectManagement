/** An entry as its panel holds it, in the panel's own words for each thing, and what of it goes to the server. */
import { ENTRY_STATUSES_3B, emptyFields, isIsoDate, type RaidKind, type Sharing } from '@almodeer/domain';
import type { AppRouterInputs } from '@almodeer/server/router';
import type { RatingSoFar, Grade } from '../../drawings/chain/contract';
import type { Entry } from '../data';

/** What is written about an entry of each kind, in the order it is asked. */
export const TEXTS = { risk: ['response', 'earlySign', 'cause', 'effect'], issue: ['action', 'impact'], assumption: ['restsOn'], dependency: ['needed'] } as const satisfies Record<RaidKind, readonly string[]>;
export type TextId = (typeof TEXTS)[RaidKind][number];
const ALL_TEXTS = Object.values(TEXTS).flat() as TextId[];
/** The field of a kind that holds the day it bites on; a risk and an issue are looked at again on theirs. */
export const DAY = { risk: null, issue: null, assumption: 'confirmBy', dependency: 'neededBy' } as const;

export interface EntryDraft extends Record<TextId, string> {
  /** What a new one is. An entry that is there keeps its own. */
  kind: RaidKind;
  title: string;
  about: string;
  rating: RatingSoFar;
  owner: string | null;
  checker: string | null;
  direction: 'we_wait' | 'they_wait';
  party: string | null;
  day: string | null;
  sharing: Sharing;
  status: string;
  /** The day it was closed, as it is typed. */
  closedOn: string;
  /** What it is tied to in the Schedule. */
  task: string | null;
}

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const grade = (v: unknown) => (typeof v === 'number' ? (v as Grade) : null);

export function draftOf(kind: RaidKind, entry: Entry | null, task: string | null, dayAsTyped: (day: string) => string): EntryDraft {
  const fields = (entry?.fields ?? {}) as Record<string, unknown>;
  const day = DAY[kind];
  return {
    kind,
    ...(Object.fromEntries(ALL_TEXTS.map((k) => [k, text(fields[k])])) as Record<TextId, string>),
    title: entry?.title ?? '',
    about: entry?.description ?? '',
    rating: { likelihood: grade(fields.likelihood), impact: grade(fields.impact) },
    owner: entry?.owner?.id ?? null,
    checker: entry?.verifier?.id ?? null,
    direction: fields.direction === 'they_wait' ? 'they_wait' : 'we_wait',
    party: text(fields.onPartyId) || null,
    day: entry ? (day ? text(fields[day]) || null : entry.reviewOn) : null,
    sharing: entry?.sharing ?? 'internal',
    status: entry?.status ?? ENTRY_STATUSES_3B[kind][0]!,
    closedOn: entry?.closedOn ? dayAsTyped(entry.closedOn) : '',
    task,
  };
}

type Sent = Omit<AppRouterInputs['registers']['change'], 'entryId' | 'version'>;

/** What the panel set of an entry of this kind, as the server takes it. A field of another kind, set before the kind was, isn't sent. */
export function asSent(kind: RaidKind, set: Partial<EntryDraft>): Required<Pick<Sent, 'entry' | 'fields'>> {
  const entry: NonNullable<Sent['entry']> = {};
  const fields: Record<string, unknown> = {};
  const has = (key: keyof EntryDraft) => key in set;
  if (has('title')) entry.title = set.title!.trim();
  if (has('about')) entry.description = set.about!.trim() || null;
  if (has('owner')) entry.ownerPersonId = set.owner ?? null;
  if (has('sharing')) entry.sharing = set.sharing!;
  if (has('day')) {
    const on = DAY[kind];
    const day = set.day && isIsoDate(set.day) ? set.day : null;
    if (on) fields[on] = day;
    else entry.reviewOn = day;
  }
  for (const k of TEXTS[kind]) if (has(k)) fields[k] = set[k]!.trim() || null;
  if (kind === 'risk' && has('rating')) Object.assign(fields, set.rating);
  if (kind === 'dependency' && has('direction')) fields.direction = set.direction;
  if (kind === 'dependency' && has('party')) fields.onPartyId = set.party ?? null;
  if (kind === 'assumption' && has('checker')) fields.whoCanConfirm = set.checker ?? null;
  return { entry, fields };
}

/** A new entry, whole. */
export function asNew(kind: RaidKind, draft: EntryDraft) {
  const { entry, fields } = asSent(kind, draft);
  const { title = '', description = null, ownerPersonId = null, reviewOn = null, sharing = 'internal' } = entry;
  return { entry: { title, description, ownerPersonId, reviewOn, sharing, namedPersonIds: [] }, fields: { ...emptyFields(kind), ...fields } };
}
