/** The share of the fee and the sum in the clause, where the contract gives both and they disagree: which one a request asks for. */
import { formatMoneyMinor, interpolate, ofHundred, outgoingPageWords } from '@almodeer/i18n';
import { Answers, useLook } from '../../kit';
import type { ManagerPage } from '../data';

export type Sum = 'percentage' | 'amount';

export function SumAnswers({ choice, chosen, onAnswer }: { choice: Omit<NonNullable<ManagerPage['methodChoice']>, 'chosen'>; chosen: Sum | null; onAnswer: (sum: Sum) => void }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale).note.two;
  const uses = (minor: string | null) => (minor === null ? {} : { does: interpolate(w.uses, { sum: formatMoneyMinor(locale, minor, choice.digits, choice.currency) }) });
  return (
    <Answers
      label={w.body}
      answers={[
        { id: 'percentage' as const, words: interpolate(w.percentage, { percent: ofHundred(locale, choice.percent) }), ...uses(choice.percentage) },
        { id: 'amount' as const, words: w.amount, ...uses(choice.amount) },
      ]}
      chosen={chosen}
      onAnswer={onAnswer}
    />
  );
}
