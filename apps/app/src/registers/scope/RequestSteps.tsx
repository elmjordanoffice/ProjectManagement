import type { ChangeStatus } from '@almodeer/domain';
import { scopePageWords } from '@almodeer/i18n';
import { useLook } from '../../kit';
import { Clause } from '../clauses';
import { wayOf } from './change/standing';
import type { ScopeEdge } from './compose';
import { Steps } from './Steps';

/** The way of a request, with the clauses that give it its days and its signatures, and how far one that is `at` this standing has come. */
export function RequestSteps({ edge: { weighAt, signAt }, at }: { edge: Pick<ScopeEdge, 'weighAt' | 'signAt'>; at: ChangeStatus | null }) {
  const { locale } = useLook();
  const w = scopePageWords(locale).steps;
  return (
    <Steps
      label={w.title}
      {...(at ? wayOf(at) : null)}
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
