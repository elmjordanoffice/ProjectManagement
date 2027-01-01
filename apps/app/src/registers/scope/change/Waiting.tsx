import { scopePageWords } from '@almodeer/i18n';
import { BackTo, Brief, Loading, NotLoaded, Nothing, useInFrame, useLook } from '../../../kit';

/** The page before its request has come, when it couldn't, and when there is none. */
export function Waiting({ failed, gone = false, onRetry }: { failed: unknown; gone?: boolean; onRetry: () => void }) {
  const { locale, m } = useLook();
  const name = scopePageWords(locale).change.anyOne;
  const back = { words: m.registerPages.views.changes, href: '/plan/scope?view=changes' };
  useInFrame({ name, back });
  return (
    <Brief
      name={name}
      back={<BackTo {...back} />}
      waiting
      top={
        gone ? (
          <Nothing words={m.money.changes.notFound} start={back} />
        ) : failed ? (
          <NotLoaded error={failed} onRetry={onRetry} />
        ) : (
          <Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 60 }, { kind: 'rows', count: 4 }]} />
        )
      }
    />
  );
}
