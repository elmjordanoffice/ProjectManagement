import { scopePageWords } from '@almodeer/i18n';
import { useLook } from '../../kit';
import { Clause } from '../clauses';
import type { ScopeEdge } from './compose';
import { Steps } from './Steps';

/** The way of a request, with the clauses that give it its days and its signatures. `now` is the step it stands on. */
export function RequestSteps({ edge: { weighAt, signAt }, now }: { edge: Pick<ScopeEdge, 'weighAt' | 'signAt'>; now: number }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).steps;
  return (
    <Steps
      label={w.title}
      now={now}
      of={[
        { name: w.asked, note: w.askedHow },
        {
          name: w.weighed,
          note: (
            <>
              {w.weighedHow}
              <Clause at={weighAt} />
            </>
          ),
        },
        { name: w.answered, note: w.answeredHow },
        {
          name: w.signed,
          note: (
            <>
              {w.signedHow}
              <Clause at={signAt} />
            </>
          ),
        },
      ]}
    />
  );
}
