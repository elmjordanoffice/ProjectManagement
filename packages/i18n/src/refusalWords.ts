import { formatNumber, interpolate } from './format';
import type { Messages } from './messages/en';

/**
 * Where the words for a refusal are, for a page that has none of its own for it. The first that knows the server's word says it: what
 * holds for any record (`refusals.why`), and then the area that the refusal comes from.
 */
const spoken = (m: Messages): readonly Readonly<Record<string, string>>[] => [
  m.refusals.why,
  m.conversation.refusals,
  m.conversationRecords.refusals,
  m.contractErrors,
  m.money.errors,
  m.sprints.errors,
  m.rituals.errors,
  m.plan.errors,
  m.plans.errors,
  m.reports.errors,
  m.reportDelivery.errors,
  m.whatIf.errors,
  m.closure.errors,
  m.flow.convert.errors,
  m.projects.settings.refused,
  m.projects.organisation.memberList.refused,
  m.newProjectPage.refused,
  m.settingsPage.agreed.refused,
  m.money.budget.importErrors,
  m.benefits.record.refusals,
  m.benefits.verdict.refusals,
  m.jira.errors,
];

/** What an area says where it knows no reason. */
const NO_REASON: ReadonlySet<string> = new Set(['generic', 'failed']);

/** Why the server refused, by the one word it gave. Undefined for a word that nobody wrote a sentence for. */
export function refusalWords(m: Messages, word: string): string | undefined {
  if (NO_REASON.has(word)) return undefined;
  return spoken(m).find((words) => Object.hasOwn(words, word))?.[word];
}

/** One thing that the server couldn't take as it was entered, as its check of what it is sent puts it (zod). */
export interface Unfit {
  code?: string;
  origin?: string;
  format?: string;
  maximum?: number;
  minimum?: number;
  message?: string;
}

/** What didn't fit, and what would. Undefined for an address that names nothing: there is no such record, and nothing to enter otherwise. */
export function unfitWords(m: Messages, { code, origin, format, maximum, minimum, message }: Unfit): string | undefined {
  const w = m.refusals.unfit;
  const saying = (words: string, count: number | undefined) => interpolate(words, { most: formatNumber('en', count ?? 0), least: formatNumber('en', count ?? 0) });
  const text = origin === 'string';
  const list = origin === 'array' || origin === 'set';
  switch (code) {
    case 'too_big':
      return saying(text ? w.tooLong : list ? w.tooManyOf : w.tooLarge, maximum);
    case 'too_small':
      if ((text || list) && (minimum ?? 1) <= 1) return w.empty;
      return saying(text ? w.tooShort : list ? w.tooFew : w.tooSmall, minimum);
    case 'invalid_format':
      if (format === 'uuid') return undefined;
      return format === 'date' ? w.day : format === 'email' ? w.address : format === 'url' ? w.link : m.refusals.why.invalid;
    case 'not_multiple_of':
      return m.refusals.why.invalid;
    case 'custom':
      return refusalWords(m, message ?? '') ?? m.refusals.why.invalid;
    default:
      return w.other;
  }
}
