/**
 * The project's registers (step 3b; docs/spaces-and-registers.md sections 5 and 6, docs/architecture.md
 * section 3.8): one table of entries for risks, assumptions, issues, dependencies, lessons and benefits,
 * and the stakeholder register, the responsibility matrix, the communication plan, the quality checks,
 * the budget, the decision log and the change log beside it.
 *
 * What every register row shares, the statuses and fields of each kind of entry, the numbers shown for
 * entries (R4, A2, I1 …), the risk scale and the stakeholder quarters are defined here once, for the
 * database's checks, the server, the screens and the exports. Everything here is computed by code from
 * what a row holds: no rule here judges a person or ranks anyone.
 */
import { z } from 'zod';
import { BENEFIT_MEASURE_FIELDS } from './benefits';
import { isIsoDate } from './contract';
import { FactLinkSchema } from './factLink';
import { CostOrSavingSchema, type LessonScope } from './lessons';
import { LEVELS, type Level, type RaciLetter } from './plans';
import type { PartyKind } from './project';
import { foldText } from './textFold';
import { readRhythm, readTiming } from './timing';

/** The kinds of entry kept in the one table `register_entry`. */
export const REGISTER_KINDS = ['risk', 'assumption', 'issue', 'dependency', 'lesson', 'benefit'] as const;
export type RegisterKind = (typeof REGISTER_KINDS)[number];

/** The kinds the RAID log lists, and whose filters are the issue, assumption and dependency logs. */
export const RAID_KINDS = ['risk', 'assumption', 'issue', 'dependency'] as const satisfies readonly RegisterKind[];
export type RaidKind = (typeof RAID_KINDS)[number];

/**
 * Draft, confirmed or set aside. Code and Deputy write drafts; the project manager or co-manager
 * confirms, corrects or sets one aside. An entry a manager adds by hand is confirmed when saved.
 */
export const REGISTER_STATES = ['draft', 'confirmed', 'set_aside'] as const;
export type RegisterState = (typeof REGISTER_STATES)[number];

/**
 * Where a row came from: the contract, one of the four Phase 1b plans carried over, the project's
 * team list, Deputy, a check-in, a decision, another register entry (an issue from a risk that
 * happened, a lesson from a resolved issue), minutes (step 3e) or a manager; and, from step 3h, a
 * change request signed and a contract date missed, the moments that draft a lesson
 * (docs/knowledge-and-archive.md section 13.3).
 */
export const REGISTER_ORIGINS = ['contract', 'plan', 'team', 'deputy', 'checkin', 'decision', 'entry', 'minutes', 'manager', 'change_request', 'contract_date'] as const;
export type RegisterOrigin = (typeof REGISTER_ORIGINS)[number];

/** The origins step 3b stores: minutes come with step 3e (the named checks `*_origin_3b`). */
export const REGISTER_ORIGINS_3B = REGISTER_ORIGINS.filter((o) => o !== 'minutes') as Exclude<RegisterOrigin, 'minutes'>[];

/** Internal by default; safe to share outside when the project manager or co-manager says so. A stakeholder row is always internal. */
export const SHARINGS = ['internal', 'external_safe'] as const;
export type Sharing = (typeof SHARINGS)[number];

/**
 * The registers whose export offers no "Only entries safe to share outside" (docs/spaces-and-registers.md
 * section 14): a stakeholder row is never safe to share outside, and nothing marks a letter of the
 * responsibility matrix or a quality check so in this step, so each of their rows is internal.
 */
export const INTERNAL_ONLY_EXPORTS = ['stakeholders', 'responsibilities', 'quality'] as const;

/** The register tables a proposed change can be about (`register_proposal.subject_table`). */
export const REGISTER_TABLES = ['register_entry', 'stakeholder', 'raci_assignment', 'communication_item', 'quality_check'] as const;
export type RegisterTable = (typeof REGISTER_TABLES)[number];

/** Each kind's statuses, as the database stores them. The interface says "verified" for an assumption's `confirmed`. */
export const ENTRY_STATUSES = {
  risk: ['open', 'happened', 'closed'],
  assumption: ['open', 'confirmed', 'proved_wrong'],
  issue: ['open', 'resolved'],
  dependency: ['open', 'met', 'dropped'],
  lesson: ['open', 'applied'],
  benefit: ['planned', 'realised', 'not_realised'],
} as const satisfies Record<RegisterKind, readonly string[]>;
export type EntryStatus<K extends RegisterKind = RegisterKind> = (typeof ENTRY_STATUSES)[K][number];

/** The statuses step 3b lets an entry hold: a benefit is realised or not only once it is measured, in Phase 5. */
export const ENTRY_STATUSES_3B: { readonly [K in RegisterKind]: readonly EntryStatus<K>[] } = { ...ENTRY_STATUSES, benefit: ['planned'] };

/** The status an entry starts with, and the one that counts as still open. */
export const OPEN_STATUS = {
  risk: 'open',
  assumption: 'open',
  issue: 'open',
  dependency: 'open',
  lesson: 'open',
  benefit: 'planned',
} as const satisfies { [K in RegisterKind]: EntryStatus<K> };

export function isEntryStatus(kind: RegisterKind, status: string): boolean {
  return (ENTRY_STATUSES[kind] as readonly string[]).includes(status);
}

export function isOpenEntry(entry: { kind: RegisterKind; status: string }): boolean {
  return entry.status === OPEN_STATUS[entry.kind];
}

/** The letter in front of an entry's number: R4, A2, I1, D3, L1, B2. */
export const ENTRY_PREFIX: Record<RegisterKind, string> = { risk: 'R', assumption: 'A', issue: 'I', dependency: 'D', lesson: 'L', benefit: 'B' };

/**
 * How an entry's number reads. Numbers count per project and kind, and an entry gets its number when
 * it is first confirmed, so a draft that is set aside leaves no gap. A draft has none.
 */
export function entryLabel(kind: RegisterKind, number: number | null): string | null {
  return number === null ? null : `${ENTRY_PREFIX[kind]}${number}`;
}

/** Reads "R4" or "r4" back as the kind and number it names; null for anything else. */
export function parseEntryLabel(label: string): { kind: RegisterKind; number: number } | null {
  const m = /^([RAIDLB])([1-9]\d{0,5})$/i.exec(label.trim());
  if (!m) return null;
  const kind = REGISTER_KINDS.find((k) => ENTRY_PREFIX[k] === m[1]!.toUpperCase())!;
  return { kind, number: Number(m[2]) };
}

/** The number the next confirmed entry of a kind takes: one more than the highest so far, as the database assigns it. */
export function nextEntryNumber(taken: readonly (number | null)[]): number {
  return taken.reduce<number>((max, n) => (n !== null && n > max ? n : max), 0) + 1;
}

// The risk scale (docs/spaces-and-registers.md section 6.2). Stored from 1 to 5, shown as words.

export const RISK_POINTS = [1, 2, 3, 4, 5] as const;
export type RiskPoint = (typeof RISK_POINTS)[number];
export const LIKELIHOOD_WORDS = ['rare', 'unlikely', 'possible', 'likely', 'almost_certain'] as const;
export type LikelihoodWord = (typeof LIKELIHOOD_WORDS)[number];
export const IMPACT_WORDS = ['negligible', 'minor', 'moderate', 'major', 'severe'] as const;
export type ImpactWord = (typeof IMPACT_WORDS)[number];

/**
 * A rating on five points, or the three-level rating a risk carried over from a Phase 1b plan keeps
 * until someone rates it on five points. Null while nobody has rated it.
 */
export type RiskRating = RiskPoint | Level;

export function likelihoodPoint(word: LikelihoodWord): RiskPoint {
  return (LIKELIHOOD_WORDS.indexOf(word) + 1) as RiskPoint;
}

export function impactPoint(word: ImpactWord): RiskPoint {
  return (IMPACT_WORDS.indexOf(word) + 1) as RiskPoint;
}

export function likelihoodWord(point: RiskPoint): LikelihoodWord {
  return LIKELIHOOD_WORDS[point - 1]!;
}

export function impactWord(point: RiskPoint): ImpactWord {
  return IMPACT_WORDS[point - 1]!;
}

/** The phone's 3 by 3 map folds each axis: 1 and 2 are low, 3 is medium, 4 and 5 are high. A three-level rating stays as it is. */
export function foldRating(rating: RiskRating): Level {
  if (typeof rating === 'string') return rating;
  return rating >= 4 ? 'high' : rating === 3 ? 'medium' : 'low';
}

/** Whether a rating still has to be given on five points (carried over from a Phase 1b plan). */
export function ratedOnThreeLevels(rating: RiskRating | null): boolean {
  return typeof rating === 'string';
}

/** Whether a rating alone calls for attention: one of its two is high (4 or 5) and the other at least medium (3). */
export function ratingNeedsAttention(likelihood: RiskRating, impact: RiskRating): boolean {
  const l = foldRating(likelihood);
  const i = foldRating(impact);
  return (l === 'high' && i !== 'low') || (i === 'high' && l !== 'low');
}

/**
 * The one fixed rule in the registers: an open risk needs attention when one of its likelihood and
 * impact is high and the other at least medium, when it has no owner on the project or no response,
 * or when it is past its review date.
 */
export function riskNeedsAttention(
  risk: { status: string; likelihood: RiskRating | null; impact: RiskRating | null; ownerOnProject: boolean; response: string | null; reviewOn: string | null },
  today: string,
): boolean {
  if (risk.status !== 'open') return false;
  if (!risk.ownerOnProject || (risk.response ?? '').trim() === '') return true;
  if (risk.reviewOn !== null && risk.reviewOn < today) return true;
  return risk.likelihood !== null && risk.impact !== null && ratingNeedsAttention(risk.likelihood, risk.impact);
}

// The fields each kind of entry adds (register_entry.fields). Every key is present, null when unknown.

const LIMIT = { title: 300, description: 4000, text: 1000, note: 500, why: 600, label: 120, refs: 12, named: 30, reason: 500 } as const;
/** How long what an entry is called may be, and each thing that is written of it: a field stops there, so that nothing typed is refused. */
export const ENTRY_WORDS = { title: LIMIT.title, text: LIMIT.text } as const;
const words = (max: number = LIMIT.text) => z.string().trim().min(1).max(max).nullable();
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const rating = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.enum(LEVELS)]).nullable();

/** The longest each of an entry's words may be, for whoever types them. */
export const ENTRY_LIMITS = LIMIT;

export const DEPENDENCY_DIRECTIONS = ['we_wait', 'they_wait'] as const;
export type DependencyDirection = (typeof DEPENDENCY_DIRECTIONS)[number];

export const ENTRY_FIELDS = {
  risk: z.strictObject({ likelihood: rating, impact: rating, cause: words(), effect: words(), response: words(), earlySign: words() }),
  /** `confirmBy` is the verify-by date; `whoCanConfirm` the person who can verify it. */
  assumption: z.strictObject({ restsOn: words(), whoCanConfirm: z.uuid().nullable(), confirmBy: isoDate.nullable() }),
  issue: z.strictObject({ impact: words(), action: words() }),
  /** On whom: a party or a person of the project. */
  dependency: z.strictObject({
    onPartyId: z.uuid().nullable(),
    onPersonId: z.uuid().nullable(),
    needed: words(),
    neededBy: isoDate.nullable(),
    direction: z.enum(DEPENDENCY_DIRECTIONS).nullable(),
  }),
  /** What it cost or saved is typed by a manager and never drafted (docs/knowledge-and-archive.md section 13.1); absent until then. */
  lesson: z.strictObject({ whatHappened: words(), learned: words(), nextTime: words(), costOrSaving: CostOrSavingSchema.nullable().optional() }),
  /**
   * A starting value or target is filled only when a source gives one; the measure is words. How it is
   * measured (docs/closure-and-portfolio.md section 5.2) is absent until a manager sets it through
   * `app.set_benefit_measure`, and never drafted.
   */
  benefit: z.strictObject({ measure: words(), startingValue: words(LIMIT.label), target: words(LIMIT.label), targetDate: isoDate.nullable(), ...BENEFIT_MEASURE_FIELDS }),
} as const satisfies Record<RegisterKind, z.ZodType>;
export type EntryFields<K extends RegisterKind = RegisterKind> = z.infer<(typeof ENTRY_FIELDS)[K]>;

/** A kind's fields with nothing known yet. */
export function emptyFields<K extends RegisterKind>(kind: K): EntryFields<K> {
  const empty = {
    risk: { likelihood: null, impact: null, cause: null, effect: null, response: null, earlySign: null },
    assumption: { restsOn: null, whoCanConfirm: null, confirmBy: null },
    issue: { impact: null, action: null },
    dependency: { onPartyId: null, onPersonId: null, needed: null, neededBy: null, direction: null },
    lesson: { whatHappened: null, learned: null, nextTime: null },
    benefit: { measure: null, startingValue: null, target: null, targetDate: null },
  } satisfies { [Q in RegisterKind]: EntryFields<Q> };
  return empty[kind] as EntryFields<K>;
}

/** Checks a kind's fields; throws a ZodError naming what is wrong. */
export function parseFields<K extends RegisterKind>(kind: K, value: unknown): EntryFields<K> {
  return ENTRY_FIELDS[kind].parse(value) as EntryFields<K>;
}

/**
 * The date that matters for an entry of the RAID log: the review date of a risk or an issue, the
 * verify-by date of an assumption, the needed-by date of a dependency.
 */
export function dateThatMatters(entry: { kind: RegisterKind; reviewOn: string | null; fields: Record<string, unknown> }): string | null {
  switch (entry.kind) {
    case 'risk':
    case 'issue':
      return entry.reviewOn;
    case 'assumption':
      return (entry.fields.confirmBy as string | null | undefined) ?? null;
    case 'dependency':
      return (entry.fields.neededBy as string | null | undefined) ?? null;
    default:
      return null;
  }
}

/** An open entry whose date that matters has passed (docs/spaces-and-registers.md section 7.2). */
export function pastItsDate(entry: { kind: RegisterKind; status: string; reviewOn: string | null; fields: Record<string, unknown> }, today: string): boolean {
  const on = dateThatMatters(entry);
  return isOpenEntry(entry) && on !== null && on < today;
}

/**
 * Whether an open assumption is to be asked about instead of called late: every task that rests on it
 * is done, so only whether it held is left to say, and its verify-by date has passed or was never set.
 * Its status is a person's to give: nothing here answers the question.
 */
export function asksIfHeld(entry: { kind: RegisterKind; status: string; reviewOn: string | null; fields: Record<string, unknown> }, workDone: boolean, today: string): boolean {
  return entry.kind === 'assumption' && workDone && isOpenEntry(entry) && (dateThatMatters(entry) === null || pastItsDate(entry, today));
}

/** What an open entry can be short of (docs/spaces-and-registers.md section 7.1). */
export type EntryLack = 'owner' | 'verifier' | 'response' | 'review_date';

/**
 * What an open entry lacks, in one place for the gap checks, the health rings, the register pages and
 * their exports: a risk an owner on the project, a response or a review date; an assumption someone on
 * the project who can verify it, never an owner, which nothing asks of it; any other entry an owner.
 */
export function lacks(entry: { kind: RegisterKind; open: boolean; hasOwner: boolean; hasVerifier?: boolean; hasResponse?: boolean; reviewOn?: string | null }): EntryLack[] {
  if (!entry.open) return [];
  if (entry.kind === 'assumption') return entry.hasVerifier ? [] : ['verifier'];
  const out: EntryLack[] = entry.hasOwner ? [] : ['owner'];
  if (entry.kind !== 'risk') return out;
  if (!entry.hasResponse) out.push('response');
  if ((entry.reviewOn ?? null) === null) out.push('review_date');
  return out;
}

/** What a register entry lacks, read from it as the screens and the exports show it. */
export function entryLacks(e: Pick<RegisterEntryView, 'kind' | 'open' | 'owner' | 'verifier' | 'reviewOn' | 'fields'>): EntryLack[] {
  const fields = e.fields as Record<string, unknown>;
  return lacks({
    kind: e.kind,
    open: e.open,
    hasOwner: e.owner?.onProject === true,
    hasVerifier: e.verifier?.onProject === true,
    hasResponse: typeof fields.response === 'string' && fields.response.trim() !== '',
    reviewOn: e.reviewOn,
  });
}

/** A risk with no owner on the project or no response: the amber "Incomplete" on the map (section 14.4). */
export function isIncomplete(e: Parameters<typeof entryLacks>[0]): boolean {
  return e.kind === 'risk' && entryLacks(e).some((l) => l === 'owner' || l === 'response');
}

/**
 * An open entry of the RAID log needs attention when it is past its date, when it asks whether it held,
 * when it lacks the person who answers for it, and a risk by the one fixed rule (section 6.2). A missing
 * review date is a gap, and does not by itself call for attention.
 */
export function entryNeedsAttention(e: Pick<RegisterEntryView, 'kind' | 'open' | 'owner' | 'verifier' | 'reviewOn' | 'fields' | 'pastItsDate' | 'asksIfHeld' | 'needsAttention'>): boolean {
  if (!e.open) return false;
  return e.pastItsDate || e.asksIfHeld || e.needsAttention === true || entryLacks(e).some((l) => l === 'owner' || l === 'verifier');
}

/** What one of the RAID log's logs holds, as the sentence over it reads it, on the page and in its export. */
export interface LogCounts {
  total: number;
  open: number;
  /** Open and past the date that matters for its kind. */
  late: number;
  /** Open with nobody on the project who answers for it: no owner, or for an assumption no one who can verify it. */
  unanswered: number;
  /** Open assumptions whose work is done, which ask whether they held. */
  asks: number;
  /** The date that matters for the only open entry, when just one is open. */
  due: string | null;
  today: string;
}

export function logCounts(entries: readonly RegisterEntryView[], kind: RegisterKind, today: string): LogCounts {
  const of = entries.filter((e) => e.kind === kind);
  const open = of.filter((e) => e.open);
  return {
    total: of.length,
    open: open.length,
    late: open.filter((e) => e.pastItsDate).length,
    unanswered: open.filter((e) => entryLacks(e).some((l) => l === 'owner' || l === 'verifier')).length,
    asks: open.filter((e) => e.asksIfHeld).length,
    due: open.length === 1 ? open[0]!.dueOn : null,
    today,
  };
}

/** How often a message goes out: every so many days, weeks or months, or on a rhythm only its own words say ("Every sprint"). */
export type MessageRhythm = { every: 'day' | 'week' | 'month'; n: number } | 'as_written';

const DAILY = /^(?:daily|(?:every|each) day|يوميا|كل يوم|يومي)$/;
const REPEATS = /^(?:every|each|كل) /;

/**
 * The rhythm in a message's frequency, or null when it gives none: "Within 24 hours of becoming aware
 * of it" says when a notice goes, not how often. A message with a rhythm is scheduled, though no next
 * date is worked out for it.
 */
export function messageRhythm(frequency: string | null): MessageRhythm | null {
  const text = foldText(frequency ?? '').text.trim().toLowerCase();
  if (text === '') return null;
  if (DAILY.test(text)) return { every: 'day', n: 1 };
  const read = readRhythm(text);
  if (read) return { every: read.unit === 'weeks' ? 'week' : 'month', n: read.n };
  return REPEATS.test(text) ? 'as_written' : null;
}

/**
 * A message that goes out when something happens, by its own words: "Within 24 hours of becoming aware
 * of it". It is a notice whether or not a rule for its obligation has been confirmed yet.
 */
export function waitsForEvent(frequency: string | null): boolean {
  if (!frequency || messageRhythm(frequency) !== null) return false;
  return (['en', 'ar'] as const).some((language) => readTiming(frequency, language).proposal.mode === 'on_event');
}

/**
 * What the communication plan's sentence counts, for a reader who is told the messages' dates: the
 * notices, and the messages with neither a date, a rhythm nor an event. The rest are regular.
 */
export function messageCounts(items: readonly { id: string; frequency: string | null }[], dates: Readonly<Record<string, { nextOn: string | null; notice: boolean } | undefined>>): { total: number; notices: number; unscheduled: number } {
  const notice = (i: { id: string }) => dates[i.id]?.notice === true;
  return {
    total: items.length,
    notices: items.filter(notice).length,
    unscheduled: items.filter((i) => !notice(i) && !dates[i.id]?.nextOn && messageRhythm(i.frequency) === null).length,
  };
}

/** The messages that go out on a rhythm, with its words as written, in the plan's order. */
export function regularMessages(items: readonly { what: string; frequency: string | null }[]): { what: string; rhythm: MessageRhythm; written: string }[] {
  return items.flatMap((i) => {
    const rhythm = messageRhythm(i.frequency);
    return rhythm ? [{ what: i.what, rhythm, written: i.frequency ?? '' }] : [];
  });
}

/**
 * What a register row may cite besides its contract quotes (kept in `citation`), the records it is
 * linked to (kept in `record_link`) and an issue's check-in (kept apart, docs/architecture.md 4.1): a
 * confirmed fact, an answer or an issue from the reading, a task comment, or an acceptance.
 */
export const REGISTER_REF_KINDS = ['fact', 'answer', 'finding', 'comment', 'acceptance'] as const;
export type RegisterRefKind = (typeof REGISTER_REF_KINDS)[number];
export const RegisterRefSchema = z.strictObject({
  kind: z.enum(REGISTER_REF_KINDS),
  id: z.uuid(),
  /** How the source reads in a list, such as "Clause 4.3" or "Comment of 4 March 2027". Never a quote. */
  label: z.string().trim().min(1).max(LIMIT.label),
});
export type RegisterRef = z.infer<typeof RegisterRefSchema>;
export const RegisterRefsSchema = z.array(RegisterRefSchema).max(LIMIT.refs);

/** What a manager writes when adding or correcting an entry. Numbers, states and who confirmed are the database's. */
export const EntryInputSchema = z.object({
  title: z.string().trim().min(1).max(LIMIT.title),
  description: z.string().trim().max(LIMIT.description).nullable(),
  ownerPersonId: z.uuid().nullable(),
  namedPersonIds: z.array(z.uuid()).max(LIMIT.named),
  reviewOn: isoDate.nullable(),
  sharing: z.enum(SHARINGS),
});
export type EntryInput = z.infer<typeof EntryInputSchema>;

/** A reason for setting a confirmed row aside, or for dismissing a gap check: 1 to 500 characters. */
export const ReasonSchema = z.string().trim().min(1).max(LIMIT.reason);
/** The owner's note with a status change or a review. */
export const EntryNoteSchema = z.string().trim().min(1).max(LIMIT.note);
/** Deputy's reason for a draft or a proposal: at most two sentences. */
export const WhySchema = z.string().trim().min(1).max(LIMIT.why);

// The stakeholder register (section 6.3).

export const STAKEHOLDER_LEVELS = LEVELS;
export const STAKEHOLDER_QUARTERS = ['manage_closely', 'keep_satisfied', 'keep_informed', 'watch'] as const;
export type StakeholderQuarter = (typeof STAKEHOLDER_QUARTERS)[number];

/**
 * The quarter a stakeholder sits in, from influence and interest: high and high are managed closely,
 * high influence otherwise is kept satisfied, high interest otherwise is kept informed, and the rest
 * are watched. Null while either rating is missing (our side's people until a manager rates them).
 */
export function stakeholderQuarter(influence: Level | null, interest: Level | null): StakeholderQuarter | null {
  if (influence === null || interest === null) return null;
  if (influence === 'high') return interest === 'high' ? 'manage_closely' : 'keep_satisfied';
  return interest === 'high' ? 'keep_informed' : 'watch';
}

export const ATTITUDES = ['supportive', 'neutral', 'opposed', 'unknown'] as const;
export type Attitude = (typeof ATTITUDES)[number];

/** Whether an assessment says someone is less engaged than the project needs. */
export function lessEngagedThanNeeded(assessment: { engagementNow: Level | null; engagementWanted: Level | null }): boolean {
  const rank = { low: 0, medium: 1, high: 2 } as const;
  return assessment.engagementNow !== null && assessment.engagementWanted !== null && rank[assessment.engagementNow] < rank[assessment.engagementWanted];
}

// The responsibility matrix (section 6.1).

export const RACI_SUBJECTS = ['deliverable', 'task', 'activity'] as const;
export type RaciSubjectKind = (typeof RACI_SUBJECTS)[number];

/** The key the database gives a matrix row's subject (raci_assignment.subject_key), so letters and quality checks meet on it. */
export function subjectKey(subject: { kind: 'deliverable'; factKey: string } | { kind: 'task'; taskId: string } | { kind: 'activity'; activity: string }): string {
  switch (subject.kind) {
    case 'deliverable':
      return `deliverable:${subject.factKey}`;
    case 'task':
      return `task:${subject.taskId}`;
    default:
      return `activity:${subject.activity.trim().toLowerCase()}`;
  }
}

/**
 * Who holds A on a row, counted over the people still on the project (docs/spaces-and-registers.md
 * section 5): none, exactly one, or more than one.
 */
export function accountability(letters: readonly { letter: string; personId: string }[], onProject: ReadonlySet<string>): 'none' | 'one' | 'several' {
  const held = new Set(letters.filter((l) => l.letter === 'A' && onProject.has(l.personId)).map((l) => l.personId));
  return held.size === 0 ? 'none' : held.size === 1 ? 'one' : 'several';
}

// The communication plan (section 6.8).

export const COMMUNICATION_KINDS = ['report', 'meeting', 'message'] as const;
export type CommunicationKind = (typeof COMMUNICATION_KINDS)[number];

// Quality and acceptance checklist (section 6.11).

export const QUALITY_SUBJECTS = ['deliverable', 'task'] as const;
export type QualitySubjectKind = (typeof QUALITY_SUBJECTS)[number];
export const QUALITY_STATUSES = ['not_checked', 'passed', 'failed', 'not_applicable'] as const;
export type QualityStatus = (typeof QUALITY_STATUSES)[number];

// Proposed changes (section 8).

export const PROPOSAL_ORIGINS = ['deputy', 'code', 'plan'] as const;
export type ProposalOrigin = (typeof PROPOSAL_ORIGINS)[number];
export const PROPOSAL_STATES = ['open', 'applied', 'set_aside', 'stale'] as const;
export type ProposalState = (typeof PROPOSAL_STATES)[number];
export const PROPOSAL_ACTIONS = ['change', 'set_aside'] as const;
export type ProposalAction = (typeof PROPOSAL_ACTIONS)[number];

/**
 * The columns a proposed change may set, per table, as app.apply_proposal applies them. Anything
 * else (who confirmed, the state, the sharing, the number) is never proposed.
 */
export const PROPOSABLE_COLUMNS = {
  register_entry: ['title', 'description', 'owner_person_id', 'named_person_ids', 'status', 'review_on', 'closed_on', 'fields'],
  stakeholder: ['role', 'influence', 'interest', 'relationship_owner_id'],
  raci_assignment: ['letter'],
  communication_item: ['what', 'audience_party_id', 'audience_group', 'purpose', 'frequency', 'channel', 'owner_person_id', 'named_person_ids', 'kind', 'language'],
  quality_check: ['check_text', 'status', 'evidence_acceptance_id', 'evidence_document_id', 'evidence_note', 'checked_on'],
} as const satisfies Record<RegisterTable, readonly string[]>;

/** Checks a proposed change's columns against its table; throws for a column that may not be proposed or an empty change. */
export function parseProposalChanges(table: RegisterTable, changes: Record<string, unknown>, kind?: RegisterKind): Record<string, unknown> {
  const allowed = PROPOSABLE_COLUMNS[table] as readonly string[];
  const keys = Object.keys(changes);
  if (keys.length === 0) throw new Error('A proposed change changes something');
  for (const key of keys) if (!allowed.includes(key)) throw new Error(`${key} is not proposed on ${table}`);
  if (table === 'register_entry') {
    if (!kind) throw new Error('An entry proposal names its kind');
    if ('fields' in changes) parseFields(kind, changes.fields);
    if ('status' in changes && (typeof changes.status !== 'string' || !(ENTRY_STATUSES_3B[kind] as readonly string[]).includes(changes.status))) {
      throw new Error(`${String(changes.status)} is not a status of a ${kind}`);
    }
  }
  return changes;
}

// Links between records (record_link).

export const LINK_RELATIONS = ['threatens', 'became', 'depends_on', 'raised_in', 'affects', 'related'] as const;
export type LinkRelation = (typeof LINK_RELATIONS)[number];
export const LINK_ENDS = ['register_entry', 'stakeholder', 'decision', 'change_request', 'plan_task', 'deliverable'] as const;
export type LinkEnd = (typeof LINK_ENDS)[number];

// Gap checks (section 7.1): the checks a manager can dismiss with a reason.

export const GAP_CHECKS = [
  'no_accountable',
  'two_accountable',
  'risk_without_owner',
  'assumption_unconfirmed',
  'risk_without_response',
  'entry_without_owner',
  'entry_without_date',
  'deliverable_without_criteria',
  'accepted_with_open_checks',
  'party_not_reached',
  'benefit_incomplete',
  'line_over_budget',
] as const;
export type GapCheck = (typeof GAP_CHECKS)[number];

// The budget (section 6.10). Amounts are whole minor units of the project's currency, never by person.

export const BUDGET_LINE_ORIGINS = ['typed', 'import'] as const;
export type BudgetLineOrigin = (typeof BUDGET_LINE_ORIGINS)[number];
export const COST_SOURCES = ['typed', 'import'] as const;
export type CostSource = (typeof COST_SOURCES)[number];

/** The key a cost line's name is matched on: case and spacing ignored, as the finance import matches names. */
export function lineNameKey(name: string): string {
  return name.replace(/\s+/g, '').toLowerCase();
}

// The decision log (docs/living-plans.md section 10) and the change log (section 6.5).

export const DECISION_KINDS = ['general', 'request', 'slip'] as const;
export type DecisionKind = (typeof DECISION_KINDS)[number];
export const DECISION_STATUSES = ['open', 'decided'] as const;
export type DecisionStatus = (typeof DECISION_STATUSES)[number];
export const DECISION_OUTCOMES = ['as_expected', 'better', 'worse', 'mixed'] as const;
export type DecisionOutcome = (typeof DECISION_OUTCOMES)[number];
export const OPTION_ORIGINS = ['code', 'deputy', 'manager'] as const;
export type OptionOrigin = (typeof OPTION_ORIGINS)[number];

/**
 * What an option's consequence cites, by id with how it reads in a list, never a quote: a confirmed
 * fact, an issue or answer of the reading, a register entry, a task, an earlier decision, a contract
 * date, or a clause of the contract by its passage, labelled with the clause number alone
 * (docs/living-plans.md sections 10.3 and 10.4; docs/spaces-and-registers.md section 10).
 */
export const DECISION_CITE_KINDS = ['fact', 'finding', 'answer', 'entry', 'task', 'decision', 'due', 'clause'] as const;
export type DecisionCiteKind = (typeof DECISION_CITE_KINDS)[number];
export const DecisionCiteSchema = z.strictObject({
  kind: z.enum(DECISION_CITE_KINDS),
  id: z.uuid(),
  label: z.string().trim().min(1).max(LIMIT.label),
});
export type DecisionCite = z.infer<typeof DecisionCiteSchema>;

/** One option of a decision, with where it came from, its consequence and what that cites. Deputy's options never recommend. */
export const DecisionOptionSchema = z.strictObject({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(500),
  origin: z.enum(OPTION_ORIGINS),
  consequence: z.string().trim().min(1).max(LIMIT.text).nullable(),
  /** Deputy's reason for listing it, in at most two sentences. */
  why: z.string().trim().min(1).max(LIMIT.why).nullable().optional(),
  cites: z.array(DecisionCiteSchema).max(LIMIT.refs).optional(),
  /**
   * What an option worded by code is worded from, such as its clause numbers, dates (YYYY-MM-DD)
   * and the client's name: the words themselves are the reader's language's, filled in when shown.
   */
  words: z.record(z.string().regex(/^[a-zA-Z]{1,24}$/), z.string().trim().min(1).max(200)).optional(),
});
export type DecisionOption = z.infer<typeof DecisionOptionSchema>;
export const DecisionOptionsSchema = z.array(DecisionOptionSchema).max(8);

/**
 * The evidence kept when a decision is made: the facts its options cite, the contract dates and the
 * task dates, so "What has changed since you decided" can compare them with today.
 */
export const DecisionEvidenceSchema = z.strictObject({
  facts: z.array(FactLinkSchema).max(50),
  dueDates: z.array(z.strictObject({ ruleId: z.uuid(), on: isoDate })).max(50),
  tasks: z.array(z.strictObject({ id: z.uuid(), start: isoDate.nullable(), finish: isoDate.nullable(), deadline: isoDate.nullable() })).max(50),
});
export type DecisionEvidence = z.infer<typeof DecisionEvidenceSchema>;

/** A decided decision to look back on: its look-back date has come and it has no outcome yet. */
export function toLookBackOn(decision: { status: DecisionStatus; lookBackOn: string | null; outcome: DecisionOutcome | null }, today: string): boolean {
  return decision.status === 'decided' && decision.outcome === null && decision.lookBackOn !== null && decision.lookBackOn <= today;
}

export const CHANGE_ORIGINS = ['client', 'our_side'] as const;
export type ChangeOrigin = (typeof CHANGE_ORIGINS)[number];

/**
 * Whose words are the client's request: a person of a party of kind client alone (docs/spaces-and-registers.md section 6.5).
 * The change log, the day a request is answered by, its paper and the reports that count `client_requests` speak of the client.
 */
export const asksAsClient = (side: PartyKind | null): boolean => side === 'client';

/** How a change request's number reads: CR1, CR2 … */
export function changeLabel(number: number): string {
  return `CR${number}`;
}

// What the server returns for the registers: the shapes the screens and exports read.

/** The entry lists of Plan → Risks and issues, Decisions and lessons, and Scope and quality, each a query over the one table. */
export const ENTRY_VIEWS = {
  risks: ['risk'],
  raid: RAID_KINDS,
  issues: ['issue'],
  assumptions: ['assumption'],
  dependencies: ['dependency'],
  lessons: ['lesson'],
  benefits: ['benefit'],
} as const satisfies Record<string, readonly RegisterKind[]>;
export type EntryView = keyof typeof ENTRY_VIEWS;

/** A person a row names, and whether they are still on the project (docs/spaces-and-registers.md section 5). */
export interface PersonRef {
  id: string;
  name: string;
  onProject: boolean;
}

export interface RegisterEntryView {
  id: string;
  kind: RegisterKind;
  number: number | null;
  /** R4, A2 …; null for a draft. */
  label: string | null;
  title: string;
  description: string | null;
  owner: PersonRef | null;
  named: PersonRef[];
  /** For an assumption, who can verify it (`fields.whoCanConfirm`); for a dependency, whom it waits on (`fields.onPersonId`). */
  verifier: PersonRef | null;
  onPerson: PersonRef | null;
  status: string;
  open: boolean;
  raisedOn: string;
  reviewOn: string | null;
  lastReviewedOn: string | null;
  closedOn: string | null;
  note: string | null;
  fields: EntryFields;
  /** Sources besides quotes and links. A reader who is not a manager gets task comments only: the reading's facts, answers and issues stay with the managers. */
  refs: RegisterRef[];
  state: RegisterState;
  origin: RegisterOrigin;
  /** Deputy's reason, for the managers. */
  why: string | null;
  sharing: Sharing;
  version: number;
  /** Step 3h-b: tags, and for a lesson who may learn from it (always `project` for other kinds). */
  tags: string[];
  scope: LessonScope;
  /** The date that matters for its kind (review on, verify by, needed by). */
  dueOn: string | null;
  /** Open and past that date. False while `asksIfHeld`, which is said instead of late. */
  pastItsDate: boolean;
  /** For an assumption: the work that rests on it is done, and nobody has said whether it held (`asksIfHeld`). */
  asksIfHeld: boolean;
  /** For a risk, the one fixed rule of section 6.2; null for other kinds. */
  needsAttention: boolean | null;
  /** Whether the reader may record its status in one tap (its owner who is a team member, or a manager). */
  canSetStatus: boolean;
}

export interface StakeholderAssessmentView {
  id: string;
  attitude: Attitude;
  engagementNow: Level | null;
  engagementWanted: Level | null;
  needs: string | null;
  approach: string | null;
  assessedBy: string;
  /** The project's day it was made. */
  assessedOn: string;
}

export interface StakeholderView {
  id: string;
  person: PersonRef | null;
  groupName: string | null;
  partyId: string;
  partyName: string;
  ourSide: boolean;
  role: string | null;
  /** Empty for our side's people for everyone but the managers. */
  influence: Level | null;
  interest: Level | null;
  quarter: StakeholderQuarter | null;
  relationshipOwner: PersonRef | null;
  state: RegisterState;
  origin: RegisterOrigin;
  why: string | null;
  version: number;
  /** The newest assessment, for the managers only. */
  assessment: StakeholderAssessmentView | null;
}

export interface RaciLetterView {
  id: string;
  subjectKind: RaciSubjectKind;
  subjectKey: string;
  /** The deliverable's or task's name, or the activity in words. */
  subject: string;
  taskId: string | null;
  person: PersonRef;
  letter: RaciLetter;
  state: RegisterState;
  origin: RegisterOrigin;
  why: string | null;
  version: number;
}

export interface CommunicationItemView {
  id: string;
  what: string;
  audiencePartyId: string | null;
  audiencePartyName: string | null;
  audienceGroup: string | null;
  purpose: string | null;
  frequency: string | null;
  channel: string | null;
  owner: PersonRef | null;
  named: PersonRef[];
  kind: CommunicationKind | null;
  language: 'en' | 'ar' | null;
  /** The obligation it answers, by its label; for the managers only, because it carries the reading's words. */
  obligation: string | null;
  state: RegisterState;
  origin: RegisterOrigin;
  why: string | null;
  sharing: Sharing;
  version: number;
}

export interface QualityCheckView {
  id: string;
  subjectKind: QualitySubjectKind;
  subjectKey: string;
  subject: string;
  check: string;
  /** The acceptance criterion it comes from, by its label; for the managers only. */
  criterion: string | null;
  status: QualityStatus;
  evidenceNote: string | null;
  hasEvidence: boolean;
  checkedBy: string | null;
  checkedOn: string | null;
  state: RegisterState;
  origin: RegisterOrigin;
  version: number;
}

/** Amounts are whole minor units of the project's currency, as decimal strings so none is rounded on the way. */
export interface BudgetLineView {
  id: string;
  name: string;
  category: string | null;
  role: string | null;
  plannedMinor: string;
  spentMinor: string;
  taskId: string | null;
  taskName: string | null;
  version: number;
}

export interface CostView {
  id: string;
  lineId: string;
  amountMinor: string;
  incurredOn: string;
  description: string;
  reference: string | null;
  source: CostSource;
  importId: string | null;
  /** Who typed it, a manager; an imported cost names its import instead. Never the person the cost is about: there is none. */
  typedBy: string | null;
  version: number;
}

export interface ProposalView {
  id: string;
  subjectTable: RegisterTable;
  subjectId: string;
  /** The row's title, the stakeholder's name, the letter's subject, the message or the check, as it reads now. */
  subject: string;
  readVersion: number;
  /** The row has changed since the proposal read it: applying it would mark it out of date. */
  outOfDate: boolean;
  action: ProposalAction;
  /** What the row holds now in the columns that can be proposed for it. An entry is read whole instead, so it has none here. */
  now: Record<string, unknown> | null;
  changes: Record<string, unknown> | null;
  reason: string | null;
  refs: RegisterRef[];
  origin: ProposalOrigin;
  createdAt: string;
}
