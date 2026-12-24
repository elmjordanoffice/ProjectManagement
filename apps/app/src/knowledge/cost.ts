/** What a lesson cost or saved, as a manager types it: its kind, the amount in the project's currency, and how it was worked out. */
import { currencyDigits, minorToDecimal, toMinor, type CostKind, type CostOrSaving } from '@almodeer/domain';
import { useSession } from '../state/session';

export interface CostDraft {
  kind: CostKind | 'none';
  amount: string;
  how: string;
}

export function costDraftOf(cost: CostOrSaving | null | undefined): CostDraft {
  if (!cost) return { kind: 'none', amount: '', how: '' };
  return { kind: cost.kind, amount: minorToDecimal(BigInt(cost.amountMinor), currencyDigits(cost.currency)), how: cost.how ?? '' };
}

/** The cost or saving to save, or undefined while the amount typed is not one the currency holds. */
export function costFromDraft(d: CostDraft, currency: string): CostOrSaving | null | undefined {
  if (d.kind === 'none') return null;
  try {
    const minor = toMinor(d.amount.replace(/[,\s]/g, ''), currencyDigits(currency));
    if (minor <= 0n) return undefined;
    return { kind: d.kind, amountMinor: Number(minor), currency, how: d.how.trim() || null };
  } catch {
    return undefined;
  }
}

/** The project's currency, which a lesson's cost or saving is typed in. */
export function useProjectCurrency(): string {
  const { project } = useSession();
  return project?.currency ?? 'SAR';
}
