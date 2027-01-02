/**
 * The closure pack (docs/closure-and-portfolio.md section 4; decisions E109 to E117): what a pack may hold of
 * the archive's index, what code proposes, the pack's content as code composes it from records, its state, and
 * how its letter reads. The database holds the same rules for what a pack may hold (migration 0108,
 * `app.pack_item_facts`) and checks them again at approval; nothing here is drafted.
 */
import { z } from 'zod';
import type { ArchiveItemType } from './archive';
import { ReportContentLogo } from './reportDelivery';
import { calendarDaysBetween } from './workCalendar';

/** An item's type in a pack: the archive index's types, a task's file counted once it is kept in the archive. */
export const PACK_ITEM_TYPES = ['source', 'file', 'plan', 'outgoing', 'task_file'] as const;
export type PackItemType = (typeof PACK_ITEM_TYPES)[number];

/**
 * What "What goes in" does with one row of the archive's index (section 4.2):
 * - `proposed`: ticked by code, because the party had it already;
 * - `offered`: there to tick, flagged "Not shared with {party} before." once ticked;
 * - `keep_first`: a task's file not kept in the archive, "Keep it in the archive first";
 * - `never`: not offered at all.
 */
export type PackOffer = 'proposed' | 'offered' | 'keep_first' | 'never';

/**
 * One row of the archive's index, as a pack reads it for a party. A file sent in the team's conversation is
 * no candidate: it is the team's own until a manager keeps it in the archive, and is then a file like any other.
 */
export interface PackCandidate {
  type: Exclude<ArchiveItemType, 'conversation_file'>;
  /** A file's kind, a plan's kind, a document's kind. */
  subKind: string | null;
  lifecycle: string;
  /** Shared with the party (a file), or sent to it (a document). */
  sharedWithParty: boolean;
  /** The latest version of its chain. */
  current: boolean;
  /** A file of the archive kept from a task. */
  fromTask: boolean;
  /** The reader may open its content. */
  access: 'content' | 'metadata';
}

/** What a pack does with an item of the index (section 4.2; E110). */
export function packOffer(c: PackCandidate): PackOffer {
  if (c.access !== 'content') return 'never';
  switch (c.type) {
    case 'task_file':
      return 'keep_first';
    case 'plan':
      // Versions of the stakeholder register hold the managers' notes on named people (E37); a draft is never handed over.
      if (c.subKind === 'stakeholders' || (c.lifecycle !== 'approved' && c.lifecycle !== 'replaced')) return 'never';
      return 'offered';
    case 'outgoing':
      // Drafts, approved documents not sent, cancelled documents and another pack are never handed over.
      if (c.subKind === 'closure_pack' || (c.lifecycle !== 'sent' && c.lifecycle !== 'signed')) return 'never';
      return c.sharedWithParty ? 'proposed' : 'offered';
    case 'source':
    case 'file':
      return c.sharedWithParty && c.current ? 'proposed' : 'offered';
  }
}

/** The pack item's type for an index row: a file kept from a task is a task's file in the pack. */
export function packItemType(c: Pick<PackCandidate, 'type' | 'fromTask'>): PackItemType {
  return c.type === 'file' && c.fromTask ? 'task_file' : c.type;
}

// ---------------------------------------------------------------------------------------------
// The content, as code composes it from records and the approval fingerprints it.

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const id = z.uuid();

/** How a milestone's acceptance stands (section 4.3): accepted in the app, counted as accepted under a clause, or delivered with none recorded. */
export const PackAcceptance = z.object({
  how: z.enum(['app', 'deemed', 'recorded', 'delivered', 'none']),
  on: day.nullable(),
  by: z.string().max(200).nullable(),
  clause: z.string().max(200).nullable(),
});
export type PackAcceptance = z.infer<typeof PackAcceptance>;

/** The longest reason for a late milestone, in characters. */
export const PACK_LATE_WHY = 500;

export const PackMilestone = z.object({
  id,
  name: z.string().min(1).max(300),
  dueOn: day.nullable(),
  clause: z.string().max(200).nullable(),
  /** The contract's second date for it and where it stands, for as long as nobody has settled which holds. */
  dueOr: z.object({ on: day, clause: z.string().max(200).nullable() }).optional(),
  /** The contract's own day, where that is a day off and `dueOn` the working day before it. */
  dueOff: z.object({ on: day, by: day, holiday: z.boolean() }).optional(),
  /** Whether it is done; a pack kept before this was recorded says so by its day alone. */
  done: z.boolean().optional(),
  /** The day it was done; null while it is not, and when no day is recorded. */
  doneOn: day.nullable(),
  /** Why it was delivered after its day, as a manager words it for the party. */
  lateWhy: z.string().min(1).max(PACK_LATE_WHY).optional(),
  acceptance: PackAcceptance,
});
export type PackMilestone = z.infer<typeof PackMilestone>;

/** Whether a pack's milestone is done, with or without a day recorded for it. */
export const packMilestoneDone = (m: Pick<PackMilestone, 'done' | 'doneOn'>): boolean => m.done ?? m.doneOn !== null;

/**
 * Days from the day a milestone was due to the day it was delivered: more than none is late, fewer is early. Nothing where a day is
 * missing, or where the contract gives two and nobody has settled which it is late against. It is counted to the day it was
 * delivered, never to the day it was accepted, and from the day the contract gives, which the pack names.
 */
export function packLateBy(m: { dueOn: string | null; dueOr?: unknown; dueOff?: { on: string } | undefined; doneOn: string | null }): number | null {
  return m.dueOn && !m.dueOr && m.doneOn ? calendarDaysBetween(m.dueOff?.on ?? m.dueOn, m.doneOn) : null;
}

export const PackItem = z.object({
  type: z.enum(PACK_ITEM_TYPES),
  id,
  identity: z.string().regex(/^[0-9a-f]{64}$/),
  title: z.string().min(1).max(300),
  description: z.string().max(500).nullable(),
  kind: z.string().max(40),
  label: z.string().max(6).nullable(),
  version: z.number().int().positive().nullable(),
  versions: z.number().int().positive().nullable(),
  lifecycle: z.string().max(20),
  datedOn: day,
  /** The name of its file in the package. */
  file: z.string().min(1).max(300),
  flagged: z.boolean(),
  /** Of a paper that both sides signed: whether a signed copy of it is kept. A pack from before this was recorded says nothing of it. */
  copyHeld: z.boolean().optional(),
});
export type PackItem = z.infer<typeof PackItem>;

export const PackPayment = z.object({
  id,
  number: z.number().int().positive(),
  instalment: z.string().max(300),
  amountMinor: z.string().regex(/^-?\d{1,20}$/),
  digits: z.number().int().min(0).max(4),
  currency: z.string().max(8),
  sentOn: day,
  paidOn: day.nullable(),
  /** What part of the fee it is, and the clause that says so, where the request names them. */
  percentage: z.number().nullable().optional(),
  clause: z.string().max(200).nullable().optional(),
});
export type PackPayment = z.infer<typeof PackPayment>;

/** A line of "Still open": an open commitment, a change request with no outcome, a contract duty still to come, an entry a manager added. */
export const PackOpenLine = z.object({
  type: z.enum(['commitment', 'change', 'duty', 'entry']),
  id,
  text: z.string().min(1).max(500),
  on: day.nullable(),
  /** The contract's second date for it, while neither is settled. */
  or: day.optional(),
  /** An entry not marked safe to share outside: flagged until included on purpose. */
  flagged: z.boolean(),
});
export type PackOpenLine = z.infer<typeof PackOpenLine>;

/** Who wrote a sentence of the letter: Deputy (checked by code), code's own words, or a manager who edited or added it. */
export const PACK_SENTENCE_ORIGINS = ['deputy', 'code', 'edited', 'added'] as const;
export const PackSentence = z.object({
  text: z.string().min(1).max(800),
  /** The pack's lines it cites, H1…, for Deputy's sentences. */
  refs: z.array(z.string().regex(/^H\d{1,3}$/)).max(12),
  origin: z.enum(PACK_SENTENCE_ORIGINS),
  /** Who edited or added it. */
  by: z.string().max(200).nullable(),
});
export type PackSentence = z.infer<typeof PackSentence>;

export const PackLetter = z.object({
  sentences: z.array(PackSentence).max(8),
  /** Deputy's sentences kept and dropped by code's checks ("Kept 2, dropped 1"); none when the letter is code's. */
  kept: z.number().int().min(0),
  dropped: z.number().int().min(0),
  /** Deputy answered from hand-written fixtures, labelled as such where it shows. */
  handWritten: z.boolean(),
  /** The pack's lines as Deputy read them, so the page can say when they changed since. */
  linesKey: z.string().max(64).nullable(),
});
export type PackLetter = z.infer<typeof PackLetter>;

export const ClosurePackContent = z.object({
  kind: z.literal('closure_pack'),
  number: z.number().int().positive(),
  organisation: z.string().min(1).max(300),
  /** The organisation's logo as it was when the pack was approved. A draft has none of its own: it is shown with the one there now. */
  logo: ReportContentLogo.nullable().optional(),
  project: z.object({ name: z.string().min(1).max(300), code: z.string().max(40) }),
  party: z.object({ id, name: z.string().min(1).max(300) }),
  /** The agreement's title, as the contract source is titled. */
  agreement: z.string().max(300).nullable(),
  preparedOn: day,
  preparedBy: z.string().max(200),
  /** The project manager, who hands over for the organisation. */
  manager: z.string().max(200).nullable(),
  /** Their role, as the project's people records it, for the certificate. */
  managerRole: z.string().max(200).nullable().optional(),
  answerBy: day,
  milestones: z.array(PackMilestone).max(200),
  items: z.array(PackItem).max(500),
  payments: z.array(PackPayment).max(200),
  open: z.array(PackOpenLine).max(200),
  /** Lines of sections 4 and 5 a manager removed, kept in the history copy with who removed them. */
  removed: z.array(z.object({ section: z.enum(['payments', 'open']), id, by: z.string().max(200) })).max(400),
  /** Register entries the pack holds, for the database's check of what is shared outside. */
  entries: z.array(id).max(200),
  /** Flagged items and entries included on purpose at approval. */
  includedOnPurpose: z.array(id).max(700),
  letter: z.object({ en: PackLetter.optional(), ar: PackLetter.optional() }),
});
export type ClosurePackContent = z.infer<typeof ClosurePackContent>;

/** Where a pack stands, from its document's status and outcome and how the answer came. */
export type PackState = 'draft' | 'approved' | 'sent' | 'accepted' | 'signed' | 'returned' | 'cancelled';

export function packState(p: { status: 'draft' | 'approved' | 'sent' | 'cancelled'; outcome: 'signed' | 'declined' | null; answerVia: 'app' | 'paper' | null }): PackState {
  if (p.status !== 'sent') return p.status;
  if (p.outcome === 'declined') return 'returned';
  if (p.outcome === 'signed') return p.answerVia === 'app' ? 'accepted' : 'signed';
  return 'sent';
}

/** Whether a pack is the party's live one: a draft, approved, or sent with no answer (one per party, E109). */
export const packLive = (s: PackState) => s === 'draft' || s === 'approved' || s === 'sent';

/** The flagged items and lines still to settle before approval: those not yet included on purpose. */
export function packFlags(c: Pick<ClosurePackContent, 'items' | 'open' | 'removed' | 'includedOnPurpose'>): { id: string; kind: 'item' | 'entry' }[] {
  const included = new Set(c.includedOnPurpose);
  const removed = new Set(c.removed.map((r) => r.id));
  return [
    ...c.items.filter((i) => i.flagged && !included.has(i.id)).map((i) => ({ id: i.id, kind: 'item' as const })),
    ...c.open.filter((l) => l.flagged && !removed.has(l.id) && !included.has(l.id)).map((l) => ({ id: l.id, kind: 'entry' as const })),
  ];
}

/** Days a pack link lasts: 1 to 90, 30 by default (E28, E112). */
export const PACK_LINK_DAYS = { min: 1, max: 90, standard: 30 } as const;

/** The reason a party gives when returning a pack, and a paper return's: 1 to 1,000 characters. */
export const PackReasonSchema = z.string().trim().min(1).max(1000);
