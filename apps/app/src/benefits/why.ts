import type { Messages } from '@almodeer/i18n';
import { errorCode } from '../lib/trpc';
import { whyNot } from '../money/why';

/** Why an import couldn't be kept. What it was read against has changed by then, so the file is read again. */
export function whyNotImported(m: Messages, error: unknown): string | undefined {
  const code = errorCode(error);
  return code && (code === 'nothingToImport' || code in m.benefits.record.refusals) ? m.benefits.import.errors.changed : whyNot(m, error);
}

/** Why the server refused a value, a verdict or a change to a benefit, in words a person can use; nothing where it gave no reason of its own. */
export function whyRefused(m: Messages, error: unknown): string | undefined {
  const code = errorCode(error);
  const { record, verdict } = m.benefits;
  const words: Record<string, string> = { ...record.refusals, ...verdict.refusals, changedElsewhere: m.benefitPage.measure.form.moved };
  return (code ? words[code] : undefined) ?? whyNot(m, error);
}
