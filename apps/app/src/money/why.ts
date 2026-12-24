import type { Messages } from '@almodeer/i18n';
import { errorCode } from '../lib/trpc';

/** Why the server refused a step of the budget, or of a request for a change, in words a person can use; nothing where it gave no reason of its own. */
export function whyNot(m: Messages, error: unknown): string | undefined {
  const code = errorCode(error);
  if (!code) return undefined;
  const { errors, budget } = m.money;
  return (errors as Record<string, string>)[code] ?? (m.contractErrors as Record<string, string>)[code] ?? (budget.importErrors as Record<string, string>)[code];
}
