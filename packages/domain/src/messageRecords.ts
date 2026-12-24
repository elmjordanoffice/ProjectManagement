/**
 * What a message of the project conversation can become (docs/conversation.md section 6; decisions E148, E149
 * and E156): the seven kinds of record, what the sheet of each holds, what code fills it with, who records and
 * who proposes, and which records of the project already say the same thing.
 *
 * A record is always made by the code its own page uses (apps/server/src/conversationRecords/record.ts), so
 * nothing here decides what a task, a decision or an entry is: only what of it comes from the words. The
 * database decides again who may record, propose, mark and dismiss (migration 0113).
 */
import { z } from 'zod';
import { isIsoDate } from './contract';
import { cleanWords, CONVERSATION_LIMITS, RecordRefSchema, teamChannelMay, type ChannelPerson } from './conversation';
import type { PartyKind } from './project';
import { asksAsClient, ENTRY_FIELDS } from './registers';
import { comparedWords } from './search';

/** A commitment is a task of the plan with an owner and an agreed date; a risk and an issue are one entry's two kinds. */
export const RECORD_KINDS = ['commitment', 'task', 'decision', 'risk', 'issue', 'lesson', 'request'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/** What Deputy proposes, and nothing else (E155). */
export const DEPUTY_KINDS = ['commitment', 'decision'] as const satisfies readonly RecordKind[];
export type DeputyKind = (typeof DEPUTY_KINDS)[number];

/** Where a record of each kind lives: the "to" end of its link from the message. */
export const RECORD_TABLE = {
  commitment: 'plan_task',
  task: 'plan_task',
  decision: 'decision',
  risk: 'register_entry',
  issue: 'register_entry',
  lesson: 'register_entry',
  request: 'change_request',
} as const satisfies Record<RecordKind, string>;
export type RecordTable = (typeof RECORD_TABLE)[RecordKind];
export const RECORD_TABLES = ['plan_task', 'decision', 'register_entry', 'change_request'] as const satisfies readonly RecordTable[];

/** A proposal waiting on a message, or settled: every record made from one has its own, a manager's too. Set aside, it keeps a key of its words and nothing else. */
export const CARD_STATES = ['waiting', 'recorded', 'dismissed'] as const;
export type CardState = (typeof CARD_STATES)[number];
export const CARD_ORIGINS = ['deputy', 'person'] as const;
export type CardOrigin = (typeof CARD_ORIGINS)[number];

export const RECORD_LIMITS = {
  /** What a proposal would save, in characters, as the database holds it. */
  fieldsLength: 8192,
  /** The messages one proposal rests on: a promise and the request it answers, or a decision and its reason. */
  messages: 2,
  /** The stretches of those messages it quotes. */
  quotes: 3,
  /** Why a decision was made. */
  reason: 2000,
  /** The words a date was read from. */
  dateWords: 200,
  /** The title code takes from a message's first sentence, in characters. */
  title: 120,
  /** "Already in the project". */
  alike: 3,
} as const;

/** The refusals of turning a message into a record, by name, each said in words by packages/i18n. The database raises all but the first three. */
export const CONVERSATION_RECORD_REFUSALS = [
  'dueNeeded',
  'reasonNeeded',
  'notFromClient',
  'alreadyProposed',
  'alreadyRecorded',
  'cardWaits',
  'messageChanged',
  'proposalSettled',
  'recordUnfit',
  'alreadyLinked',
  'proposalTooLong',
] as const;
export type ConversationRecordRefusal = (typeof CONVERSATION_RECORD_REFUSALS)[number];

// Who.

/**
 * What pressing "Turn into…" does for this person (section 6.3): the managers record, a team member proposes,
 * and nobody who does not write in the channel does either. An archived project takes neither.
 */
export function turnsInto(person: ChannelPerson, archived: boolean): 'record' | 'propose' | null {
  if (!teamChannelMay(person, archived).write) return null;
  return person.projectRole === 'team' ? 'propose' : 'record';
}

/** The kinds offered for a message: a client request only for the words of the client's person, since a vendor's would stand in the change log as the client's (section 6.2). */
export function kindsOffered(speakerSide: PartyKind | null): RecordKind[] {
  return RECORD_KINDS.filter((k) => k !== 'request' || asksAsClient(speakerSide));
}

// What the sheet holds, kind by kind.

const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const line = (max: number) => z.string().trim().min(1).max(max);
/** Optional words: nothing written is null, never an empty string. */
const lines = (max: number) => z.string().trim().min(1).max(max).nullable();

/** Where a task goes: beside another or at the end of a phase, or in the backlog of work that runs in sprints. Null leaves it to code. */
export const PlaceSchema = z.discriminatedUnion('in', [
  z.strictObject({ in: z.literal('plan'), afterTaskId: z.uuid().nullable(), parentId: z.uuid().nullable() }),
  z.strictObject({ in: z.literal('backlog') }),
]);
export type RecordPlace = z.infer<typeof PlaceSchema>;

/** Who waits on a commitment: the project manager, as on everything the plan holds; a party outside; or a task that needs it. */
export const WaitsSchema = z.discriminatedUnion('who', [
  z.strictObject({ who: z.literal('manager') }),
  z.strictObject({ who: z.literal('party'), partyId: z.uuid() }),
  z.strictObject({ who: z.literal('task'), taskId: z.uuid() }),
]);
export type RecordWaits = z.infer<typeof WaitsSchema>;

/** The words a date was read from, which are always shown beside it. */
const DateWordsSchema = lines(RECORD_LIMITS.dateWords);

export const RECORD_FIELDS = {
  commitment: z.strictObject({
    title: line(300),
    ownerPersonId: z.uuid(),
    due: isoDate.nullable(),
    dateWords: DateWordsSchema,
    waits: WaitsSchema,
    place: PlaceSchema.nullable(),
  }),
  task: z.strictObject({ title: line(300), ownerPersonId: z.uuid().nullable(), due: isoDate.nullable(), dateWords: DateWordsSchema, place: PlaceSchema.nullable() }),
  /**
   * What was chosen is kept as the decision's option. `decided` decides it at once, with the reason, when the project
   * manager saves it; from the co-manager it is saved open.
   */
  decision: z.strictObject({
    question: line(500),
    context: lines(4000),
    decideBy: isoDate.nullable(),
    taskId: z.uuid().nullable(),
    involved: z.array(z.uuid()).max(30),
    chosen: lines(500),
    reason: lines(RECORD_LIMITS.reason),
    decided: z.boolean(),
  }),
  risk: z.strictObject({ title: line(300), description: lines(4000), ownerPersonId: z.uuid().nullable(), namedPersonIds: z.array(z.uuid()).max(30), fields: ENTRY_FIELDS.risk }),
  issue: z.strictObject({ title: line(300), description: lines(4000), ownerPersonId: z.uuid().nullable(), namedPersonIds: z.array(z.uuid()).max(30), fields: ENTRY_FIELDS.issue }),
  lesson: z.strictObject({ title: line(300), description: lines(4000), ownerPersonId: z.uuid().nullable(), namedPersonIds: z.array(z.uuid()).max(30), fields: ENTRY_FIELDS.lesson }),
  /** As received, the day it was said, and who asked. */
  request: z.strictObject({ request: line(4000), receivedOn: isoDate, fromPersonId: z.uuid() }),
} as const satisfies Record<RecordKind, z.ZodType>;
export type RecordFields<K extends RecordKind = RecordKind> = z.infer<(typeof RECORD_FIELDS)[K]>;

/** A kind and its fields together, as a sheet sends them and a proposal keeps them. */
export const RecordDraftSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('commitment'), fields: RECORD_FIELDS.commitment }),
  z.strictObject({ kind: z.literal('task'), fields: RECORD_FIELDS.task }),
  z.strictObject({ kind: z.literal('decision'), fields: RECORD_FIELDS.decision }),
  z.strictObject({ kind: z.literal('risk'), fields: RECORD_FIELDS.risk }),
  z.strictObject({ kind: z.literal('issue'), fields: RECORD_FIELDS.issue }),
  z.strictObject({ kind: z.literal('lesson'), fields: RECORD_FIELDS.lesson }),
  z.strictObject({ kind: z.literal('request'), fields: RECORD_FIELDS.request }),
]);
export type RecordDraft = z.infer<typeof RecordDraftSchema>;

/** What a card is called: a decision by its question, a request by its words, anything else by its title. */
export function draftTitle(draft: RecordDraft): string {
  if (draft.kind === 'decision') return draft.fields.question;
  if (draft.kind === 'request') return titleFrom(draft.fields.request);
  return draft.fields.title;
}

/**
 * What a draft still needs before this person can record it, or null. A commitment in the backlog takes its date
 * from its sprint. Only the project manager decides, so only from them does a decision need what was chosen and why.
 */
export function draftGap(draft: RecordDraft, at: { place: RecordPlace['in']; decides: boolean }): ConversationRecordRefusal | null {
  if (draft.kind === 'commitment' && at.place === 'plan' && draft.fields.due === null) return 'dueNeeded';
  if (draft.kind === 'decision' && at.decides && draft.fields.decided && (draft.fields.chosen === null || draft.fields.reason === null)) return 'reasonNeeded';
  return null;
}

/**
 * The words a proposal rests on, as they stood when it was made: whole sentences of a message for Deputy's, the whole
 * message for a person's. `records`: what each mark in them stood for then, whatever the message has come to name since.
 * `asked`: the request a promise answers, or the question a decision does; `reason`: the words that say why a decision was
 * made. Neither of them is what says the thing itself.
 */
export const QuoteSchema = z.strictObject({
  messageId: z.uuid(),
  words: z.string().min(1).max(4000),
  personId: z.uuid().nullable(),
  on: isoDate,
  records: z.array(RecordRefSchema).max(CONVERSATION_LIMITS.records),
  asked: z.literal(true).optional(),
  reason: z.literal(true).optional(),
});
export type RecordQuote = z.infer<typeof QuoteSchema>;

// What code fills the sheet with.

/** Where a sentence ends: at the space after its mark, or at a new line. The database cuts a message the same way (app.sentences, migration 0113). */
const SENTENCE_BREAK = /(?<=[.!?؟…])\s+|\s*\n\s*/gu;

/** The sentences of a text, in their order. */
export const sentencesIn = (text: string): string[] => text.split(SENTENCE_BREAK).filter((s) => s.trim() !== '');

/** The whole sentences that a part of a text stands in, as one stretch of it. */
export function sentencesAround(text: string, part: { start: number; end: number }): { start: number; end: number } {
  const breaks = [...text.matchAll(SENTENCE_BREAK)].map((m) => ({ end: m.index, next: m.index + m[0].length }));
  return { start: breaks.findLast((b) => b.next <= part.start)?.next ?? 0, end: breaks.find((b) => b.end >= part.end)?.end ?? text.length };
}

/**
 * A title from a message's own words: the sentence that holds some words, such as the date it names, else its
 * first; without its full stop, and cut at 120 characters between two words. Something to finish, never
 * something invented.
 */
export function titleFrom(words: string, holding?: string): string {
  const sentences = sentencesIn(cleanWords(words).replace(/(?<![\p{L}\p{N}_])@(?=\p{L})/gu, '')).map((s) => s.replace(/\s+/gu, ' ').trim());
  const sentence = ((holding && sentences.find((s) => s.includes(holding))) || (sentences[0] ?? '')).replace(/[.!…]+$/u, '').trim();
  const letters = [...sentence];
  if (letters.length <= RECORD_LIMITS.title) return sentence;
  const cut = letters.slice(0, RECORD_LIMITS.title - 1).join('');
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,،;؛:]+$/u, '')}…`;
}

/** Words too common to say that two texts are about one thing. */
const COMMON = new Set(
  (
    'the and for are was were with that this from have has had will would can could should not but you your our his her its they them there then than into onto about after before ' +
    'who what when where which how why all any one two out over more most some such only also just now new set does did done been being need needs ' +
    'من في علي الي عن مع هذا هذه ذلك تلك التي الذي كان كانت يكون تكون لا لم لن ما هل كل بعد قبل عند حتي او ثم قد كما بين هو هي هم نحن انا الان اليوم غدا كيف لماذا متي اين واحد جديد'
  ).split(' '),
);

/** One form for a word however it is joined or counted: «والبيئات» as «بيئات», "environments" as "environment". */
function bare(word: string): string {
  if (/^\p{Script=Arabic}+$/u.test(word)) {
    const plain = word.replace(/^(?:وال|فال|بال|كال|لل|ال|[وفبل](?=\p{L}{4}))/u, '');
    return plain.length >= 3 ? plain : word;
  }
  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
}

/** The words of a text that say what it is about, each in one form. */
export function tellingWords(text: string): Set<string> {
  return new Set(comparedWords(text).filter((w) => w.length > 2 && !COMMON.has(w)).map(bare));
}

/**
 * "Already in the project" (section 6.1): up to three records whose titles share words with the message, those it
 * names first. A title shares enough when two of its telling words are in the message, or its only one is.
 */
export function alikeRecords<T extends { id: string; title: string }>(words: string, records: readonly T[], named: ReadonlySet<string> = new Set()): T[] {
  const said = tellingWords(words);
  return records
    .map((r, at) => {
      const title = [...tellingWords(r.title)];
      const shared = title.filter((w) => said.has(w)).length;
      const enough = shared > 0 && shared >= Math.min(2, title.length);
      return { r, at, named: named.has(r.id), shared, share: title.length ? shared / title.length : 0, enough };
    })
    .filter((x) => x.named || x.enough)
    .sort((a, b) => Number(b.named) - Number(a.named) || b.shared - a.shared || b.share - a.share || a.at - b.at)
    .slice(0, RECORD_LIMITS.alike)
    .map((x) => x.r);
}

/** Whose a promise is, and for when: `owners` null where nobody says whose, `due` null where it names no day. */
export interface Promised {
  owners: readonly string[] | null;
  due: string | null;
}
/**
 * Whether a promise can be an open one said again: of the same person, and for the same day or with a day that one of
 * them leaves out. Two people may each promise their part, and one person the same again for next week.
 */
export function onePromise(a: Promised, b: Promised): boolean {
  return (a.owners === null || b.owners === null || a.owners.some((o) => b.owners!.includes(o))) && (a.due === null || b.due === null || a.due === b.due);
}

/**
 * The phase under way (section 6.1): the first phase of the plan with unfinished work, which is where a task goes
 * that names no other. A phase is a row at the top of the plan with rows under it. Null in a plan with none.
 */
export function phaseUnderWay(rows: readonly { id: string; parentId: string | null; position: number; percentComplete: number }[]): string | null {
  const under = new Map<string, string[]>();
  const by = new Map(rows.map((r) => [r.id, r]));
  for (const r of rows) if (r.parentId) under.set(r.parentId, [...(under.get(r.parentId) ?? []), r.id]);
  const unfinished = (id: string): boolean => (under.has(id) ? under.get(id)!.some(unfinished) : by.get(id)!.percentComplete < 100);
  return rows.filter((r) => r.parentId === null && under.has(r.id)).sort((a, b) => a.position - b.position).find((r) => unfinished(r.id))?.id ?? null;
}

/** What a record made from a message is, read from the record itself, so the message says what it is now: a task someone owns by a date is a commitment. */
export function recordKindNow(record: { type: 'plan_task'; owned: boolean; due: string | null } | { type: 'decision' } | { type: 'change_request' } | { type: 'register_entry'; kind: string }): RecordKind | null {
  switch (record.type) {
    case 'plan_task':
      return record.owned && record.due ? 'commitment' : 'task';
    case 'decision':
      return 'decision';
    case 'change_request':
      return 'request';
    case 'register_entry':
      return record.kind === 'risk' || record.kind === 'issue' || record.kind === 'lesson' ? record.kind : null;
  }
}

// What the routes take.

/** What a sheet or a card is about: a message, or a proposal waiting on one. */
const aboutOne = { messageId: z.uuid().nullable().default(null), proposalId: z.uuid().nullable().default(null) };
const onlyOne = (v: { messageId: string | null; proposalId: string | null }) => (v.messageId === null) !== (v.proposalId === null);

export const PrefillSchema = z.strictObject({ projectId: z.uuid(), ...aboutOne, kind: z.enum(RECORD_KINDS) }).refine(onlyOne, { message: 'invalid' });
/**
 * What every press that puts a message on record sends (section 6.1): the app's own id of the press, so that one
 * sent twice counts once, and the mark of the words the sheet or the card was filled from, so that nothing is
 * recorded from words that were changed since.
 */
const pressed = { pressId: z.uuid(), mark: z.string().regex(/^[0-9a-f]{64}$/) };
/** "This is another one": the person was told that the message is such a record already, or that a card waits on it, and says that this is another. */
const again = z.boolean().default(false);

export const RecordMessageSchema = z
  .strictObject({ projectId: z.uuid(), ...aboutOne, ...pressed, again, draft: RecordDraftSchema, language: z.enum(['en', 'ar']) })
  .refine(onlyOne, { message: 'invalid' });
export const ProposeRecordSchema = z.strictObject({ projectId: z.uuid(), messageId: z.uuid(), ...pressed, again, draft: RecordDraftSchema });
export const LinkMessageSchema = z.strictObject({ projectId: z.uuid(), ...aboutOne, ...pressed, again, kind: z.enum(RECORD_KINDS), recordId: z.uuid() }).refine(onlyOne, { message: 'invalid' });
