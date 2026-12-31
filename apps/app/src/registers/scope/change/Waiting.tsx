import { scopePageWords } from '@almodeer/i18n';
import { Brief, Loading, NotLoaded, Nothing, useInFrame, useLook } from '../../../kit';

/** The page before its request has come, when it couldn't, and when there is none. */
export function Waiting({ failed, gone = false, onRetry }: { failed: unknown; gone?: boolean; onRetry: () => void }) {
  const { locale, m } = useLook();
  const name = scopePageWords(locale).change.anyOne;
  useInFrame({ name, back: { words: m.registerPages.views.changes, href: '/plan/scope?view=changes' } });
  return (
    <Brief
      name={name}
      waiting
      top={
        gone ? (
          <Nothing words={m.money.changes.notFound} start={{ words: m.registerPages.views.changes, href: '/plan/scope?view=changes' }} />
        ) : failed ? (
          <NotLoaded error={failed} onRetry={onRetry} />
        ) : (
          <Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: 60 }, { kind: 'rows', count: 4 }]} />
        )
      }
    />
  );
}
