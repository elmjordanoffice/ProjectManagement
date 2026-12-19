/**
 * The Library (docs/knowledge-and-archive.md section 15; decision E77): what an organisation knows that
 * is not a project's record, in five kinds, each with the fields its kind adds, a keeper and, for
 * guides, contacts and client questions, a review date. Every member reads and adds; guests never do.
 * Nothing in the Library is drafted by Deputy: each item is someone's own knowledge.
 */
import { z } from 'zod';
import { isIsoDate } from './contract';
import { TagsSchema } from './lessons';

export const KNOWLEDGE_KINDS = ['guide', 'term', 'contact', 'client_question', 'template_file'] as const;
export type KnowledgeKind = (typeof KNOWLEDGE_KINDS)[number];

export const KNOWLEDGE_STATUSES = ['published', 'retired'] as const;
export type KnowledgeStatus = (typeof KNOWLEDGE_STATUSES)[number];

/** The kinds kept true by a review date, a year after saving by default. */
export const REVIEWED_KINDS: readonly KnowledgeKind[] = ['guide', 'contact', 'client_question'];

/** How long each kind's body may be: a guide's text, a term's meaning, a client question's usual answer, a template file's description. */
export const KNOWLEDGE_LIMITS = {
  title: 300,
  body: { guide: 8000, term: 500, contact: 0, client_question: 2000, template_file: 500 } satisfies Record<KnowledgeKind, number>,
  askAbout: 200,
  short: 200,
  links: 12,
} as const;

const line = (max: number = KNOWLEDGE_LIMITS.short) => z.string().trim().min(1).max(max);
const optional = (max: number = KNOWLEDGE_LIMITS.short) => z.string().trim().min(1).max(max).nullable();

/** The fields each kind adds (`knowledge_item.fields`), checked again by the database. */
export const KNOWLEDGE_FIELDS = {
  guide: z.strictObject({}),
  /** The word in English and in Arabic; its meaning here is the body. */
  term: z.strictObject({ english: line(120), arabic: line(120) }),
  /** Facts only: "What they can help with, not what you think of them." The name is the title. */
  contact: z.strictObject({
    organisation: line(),
    roleTitle: optional(),
    email: z.email().max(254).nullable(),
    phone: z
      .string()
      .trim()
      .regex(/^[+0-9 ()-]{5,40}$/)
      .nullable(),
    askAbout: line(KNOWLEDGE_LIMITS.askAbout),
  }),
  /** The question is the title, the usual answer the body. */
  client_question: z.strictObject({ client: line() }),
  /** A file to download and reuse; Almodeer does not fill it. */
  template_file: z.strictObject({
    fileKey: z.string().min(1).max(500),
    fileName: line(255),
    contentType: line(120),
    sizeBytes: z.number().int().positive().max(50 * 1024 * 1024),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
  }),
} as const satisfies Record<KnowledgeKind, z.ZodType>;
export type KnowledgeFields<K extends KnowledgeKind = KnowledgeKind> = z.infer<(typeof KNOWLEDGE_FIELDS)[K]>;

/** What a Library item can link to: a project's record, a passage of a document, or a file. */
export const KNOWLEDGE_TARGETS = ['register_entry', 'decision', 'change_request', 'plan_task', 'source_document', 'passage', 'outgoing'] as const;
export type KnowledgeTarget = (typeof KNOWLEDGE_TARGETS)[number];

export const KnowledgeLinkSchema = z.strictObject({ type: z.enum(KNOWLEDGE_TARGETS), id: z.uuid() });
export type KnowledgeLink = z.infer<typeof KnowledgeLinkSchema>;

const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');

/** One Library item as a person saves it. */
export const KnowledgeInputSchema = z.object({
  kind: z.enum(KNOWLEDGE_KINDS),
  title: z.string().trim().min(1).max(KNOWLEDGE_LIMITS.title),
  body: z.string().trim().max(KNOWLEDGE_LIMITS.body.guide),
  fields: z.record(z.string(), z.unknown()),
  tags: TagsSchema,
  reviewOn: isoDate.nullable(),
  links: z.array(KnowledgeLinkSchema).max(KNOWLEDGE_LIMITS.links),
});
export type KnowledgeInput = z.infer<typeof KnowledgeInputSchema>;

/** Checks a kind's body and fields; null when they break a rule, so the item is refused as invalid. */
export function checkKnowledge<K extends KnowledgeKind>(kind: K, body: string, fields: unknown): { body: string; fields: KnowledgeFields<K> } | null {
  const max = KNOWLEDGE_LIMITS.body[kind];
  const text = body.trim();
  if (text.length > max) return null;
  // A guide, a term, a client question each needs its body; a contact has none.
  if ((kind === 'guide' || kind === 'term' || kind === 'client_question') && text === '') return null;
  const parsed = KNOWLEDGE_FIELDS[kind].safeParse(fields);
  if (!parsed.success) return null;
  return { body: text, fields: parsed.data as KnowledgeFields<K> };
}

/** The review date a new item takes: a year after it is saved, for the kinds kept true by one; none for the others. */
export function defaultReviewOn(kind: KnowledgeKind, today: string): string | null {
  if (!REVIEWED_KINDS.includes(kind)) return null;
  return addYear(today);
}

/** The same day a year on; the 29th of February moves to the 28th. */
export function addYear(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const leapDay = m === 2 && d === 29;
  return `${String(y + 1).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(leapDay ? 28 : d).padStart(2, '0')}`;
}

/** An item past its review date reads "Due for a check" to everyone. */
export function dueForCheck(item: { kind: KnowledgeKind; reviewOn: string | null; status: KnowledgeStatus }, today: string): boolean {
  return item.status === 'published' && REVIEWED_KINDS.includes(item.kind) && item.reviewOn !== null && item.reviewOn < today;
}

/** An item's first paragraph, which a guide answers first with. */
export function firstParagraph(body: string): string {
  return body.split(/\n\s*\n/)[0]!.replace(/^#+\s*/, '').trim();
}

/** Who may change or retire an item: its keeper, and the organisation's owners and admins. */
export function editsKnowledge(item: { keeperId: string }, me: { userId: string; orgRole: string | null }): boolean {
  return item.keeperId === me.userId || me.orgRole === 'owner' || me.orgRole === 'admin';
}
