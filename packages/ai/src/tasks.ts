/**
 * The document-reading tasks: extract what a contract commits the parties to, find the issues in
 * it, and ask the questions only the PM can answer. Each returns only verified results: every
 * citation is checked word for word against its passage (verify.ts).
 */
import { z } from 'zod';
import { FINDING_KINDS, ITEM_FIELDS, SEVERITIES, itemTitle, type AnyItem, type ContractItemKind } from '@almodeer/domain';
import { addUsage, NO_USAGE, type AiProvider, type Effort, type Usage } from './provider';
import { EXTRACT_INSTRUCTION, issuesInstruction, PROMPT_VERSIONS, questionsInstruction, renderDocuments, SYSTEM, type RenderedDocuments, type SourceDocument, type TaskName } from './prompts';
import { canonicalJson, verifyFindings, verifyItems, verifyQuestions, type Rejection, type VerifiedFinding, type VerifiedItem, type VerifiedQuestion } from './verify';

const Citation = z.object({
  passage: z.string().describe('The id of the passage quoted, such as P12.'),
  quote: z.string().describe('A span copied character for character from that passage.'),
});
export type RawCitation = z.infer<typeof Citation>;

const cited = <S extends z.ZodObject>(fields: S) => z.object({ fields, citations: z.array(Citation).describe('At least one.') });

/** Output keys in the order the model writes them, and the item kind each holds. */
export const EXTRACT_KEYS = {
  scope: 'scope',
  deliverables: 'deliverable',
  acceptance_criteria: 'acceptance_criterion',
  milestones: 'milestone',
  payment_terms: 'payment_term',
  penalties: 'penalty',
  obligations: 'obligation',
  parties: 'party',
  agreement: 'agreement',
} as const satisfies Record<string, ContractItemKind>;

export const ExtractOutput = z.object({
  scope: z.array(cited(ITEM_FIELDS.scope)),
  deliverables: z.array(cited(ITEM_FIELDS.deliverable)),
  acceptance_criteria: z.array(cited(ITEM_FIELDS.acceptance_criterion)),
  milestones: z.array(cited(ITEM_FIELDS.milestone)),
  payment_terms: z.array(cited(ITEM_FIELDS.payment_term)),
  penalties: z.array(cited(ITEM_FIELDS.penalty)),
  obligations: z.array(cited(ITEM_FIELDS.obligation)),
  parties: z.array(cited(ITEM_FIELDS.party)),
  agreement: z.array(cited(ITEM_FIELDS.agreement)).describe('At most one.'),
});
export type ExtractOutput = z.infer<typeof ExtractOutput>;

export const IssuesOutput = z.object({
  findings: z.array(
    z.object({
      kind: z.enum(FINDING_KINDS),
      severity: z.enum(SEVERITIES),
      title: z.string(),
      explanation: z.string(),
      citations: z.array(Citation).describe('At least one; a contradiction cites both passages.'),
    }),
  ),
});
export type IssuesOutput = z.infer<typeof IssuesOutput>;

export const QuestionsOutput = z.object({
  questions: z.array(
    z.object({
      question: z.string(),
      why: z.string(),
      citations: z.array(Citation),
    }),
  ),
});
export type QuestionsOutput = z.infer<typeof QuestionsOutput>;

export interface TaskSettings {
  effort: Effort;
}

const MAX_TOKENS: Record<TaskName, number> = { extract_contract: 64000, find_issues: 32000, ask_questions: 16000 };

export interface StepResult<T> {
  results: T[];
  rejected: Rejection[];
  usage: Usage;
  model: string;
  replayed: boolean;
}

export async function extractContract(provider: AiProvider, rendered: RenderedDocuments, settings: TaskSettings): Promise<StepResult<VerifiedItem>> {
  const response = await provider.complete({
    task: 'extract_contract',
    promptVersion: PROMPT_VERSIONS.extract_contract,
    system: SYSTEM,
    documents: rendered.text,
    instruction: EXTRACT_INSTRUCTION,
    schema: ExtractOutput,
    effort: settings.effort,
    maxTokens: MAX_TOKENS.extract_contract,
  });
  const raw = (Object.keys(EXTRACT_KEYS) as (keyof typeof EXTRACT_KEYS)[]).flatMap((key) =>
    response.output[key].map((entry) => ({ kind: EXTRACT_KEYS[key], fields: entry.fields, citations: entry.citations }) as AnyItem & { citations: RawCitation[] }),
  );
  const { items, rejected } = verifyItems(raw, rendered);
  return { results: items, rejected, usage: response.usage, model: response.model, replayed: response.replayed };
}

/** Lists verified items for a later prompt, with the passages they cite. */
export function describeItems(items: VerifiedItem[], rendered: RenderedDocuments): string {
  const shortId = new Map(Array.from(rendered.passages, ([id, p]) => [p.id, id]));
  if (items.length === 0) return '(none)';
  // Canonical field order and sorted passage ids: items read back from the database must describe
  // exactly as they did when first read, so recordings replay and the prompt cache holds.
  return items
    .map((item, i) => {
      const ids = [...new Set(item.citations.map((c) => shortId.get(c.passageId)).filter((id): id is string => Boolean(id)))];
      const where = ids.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).join(', ');
      return `I${i + 1} ${item.kind}: ${itemTitle(item)} ${canonicalJson(item.fields)} [${where}]`;
    })
    .join('\n');
}

export async function findIssues(provider: AiProvider, rendered: RenderedDocuments, items: VerifiedItem[], language: 'en' | 'ar', settings: TaskSettings): Promise<StepResult<VerifiedFinding>> {
  const response = await provider.complete({
    task: 'find_issues',
    promptVersion: PROMPT_VERSIONS.find_issues,
    system: SYSTEM,
    documents: rendered.text,
    instruction: issuesInstruction(describeItems(items, rendered), language),
    schema: IssuesOutput,
    effort: settings.effort,
    maxTokens: MAX_TOKENS.find_issues,
  });
  const { findings, rejected } = verifyFindings(response.output.findings, rendered);
  return { results: findings, rejected, usage: response.usage, model: response.model, replayed: response.replayed };
}

export function describeFindings(findings: VerifiedFinding[]): string {
  if (findings.length === 0) return '(none)';
  return findings.map((f, i) => `F${i + 1} ${f.kind}, ${f.severity}: ${f.title}. ${f.explanation}`).join('\n');
}

export async function askQuestions(
  provider: AiProvider,
  rendered: RenderedDocuments,
  items: VerifiedItem[],
  findings: VerifiedFinding[],
  language: 'en' | 'ar',
  settings: TaskSettings,
): Promise<StepResult<VerifiedQuestion>> {
  const response = await provider.complete({
    task: 'ask_questions',
    promptVersion: PROMPT_VERSIONS.ask_questions,
    system: SYSTEM,
    documents: rendered.text,
    instruction: questionsInstruction(describeItems(items, rendered), describeFindings(findings), language),
    schema: QuestionsOutput,
    effort: settings.effort,
    maxTokens: MAX_TOKENS.ask_questions,
  });
  const { questions, rejected } = verifyQuestions(response.output.questions, rendered);
  return { results: questions, rejected, usage: response.usage, model: response.model, replayed: response.replayed };
}

export interface Reading {
  items: VerifiedItem[];
  findings: VerifiedFinding[];
  questions: VerifiedQuestion[];
  rejected: Rejection[];
  usage: Usage;
  model: string;
  replayed: boolean;
}

/** Runs the three tasks in order over the same documents. The server runs them as separate, resumable steps. */
export async function readDocuments(provider: AiProvider, documents: SourceDocument[], language: 'en' | 'ar', settings: TaskSettings): Promise<Reading> {
  const rendered = renderDocuments(documents);
  const extracted = await extractContract(provider, rendered, settings);
  const issues = await findIssues(provider, rendered, extracted.results, language, settings);
  const questions = await askQuestions(provider, rendered, extracted.results, issues.results, language, settings);
  return {
    items: extracted.results,
    findings: issues.results,
    questions: questions.results,
    rejected: [...extracted.rejected, ...issues.rejected, ...questions.rejected],
    usage: [extracted.usage, issues.usage, questions.usage].reduce(addUsage, NO_USAGE),
    model: questions.model,
    replayed: extracted.replayed && issues.replayed && questions.replayed,
  };
}

