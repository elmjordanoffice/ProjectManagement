/**
 * What has to be there before a release can be marked delivered. The contract's review rules are read as the panel opens: while
 * they are on their way, or didn't come, nobody knows yet whether the client has a review period, so nothing is sent.
 */
interface Sheet {
  owedToParty: string | null;
  rules: readonly { id: string; label: string }[];
}

/** Chosen for "no review period", beside the rules' own ids. */
export const NO_REVIEW = 'none';

export interface Delivery {
  /** The review asked for, where someone is owed the milestone and the contract gives a rule for it. */
  rules: Sheet['rules'];
  /** What the panel still waits for, first things first: the rules themselves, a day that has come, then the person's answer. */
  waits: 'rules' | 'rulesFailed' | 'day' | 'review' | null;
}

export function deliveryOf({ sheet, failed, day, today, chosen }: { sheet: Sheet | undefined; failed: boolean; day: string | null; today: string; chosen: string | null }): Delivery {
  if (!sheet) return { rules: [], waits: failed ? 'rulesFailed' : 'rules' };
  const rules = sheet.owedToParty ? sheet.rules : [];
  if (!day || day > today) return { rules, waits: 'day' };
  const answered = chosen === NO_REVIEW || rules.some(({ id }) => id === chosen);
  return { rules, waits: rules.length && !answered ? 'review' : null };
}

/** The rule that goes with the delivery: only one that was offered and chosen. */
export const ruleOf = ({ rules }: Pick<Delivery, 'rules'>, chosen: string | null): string | null => rules.find(({ id }) => id === chosen)?.id ?? null;
