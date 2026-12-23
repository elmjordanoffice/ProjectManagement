import { Brief, Loading, NotLoaded, useInFrame, useLook } from '../kit';

/** The page before the project has come, and when it couldn't. */
export function StagesWaiting({ failed, onRetry }: { failed: unknown; onRetry: () => void }) {
  const { m, layout } = useLook();
  const name = m.stagesPage.title;
  useInFrame({ name, back: { words: m.nav.spaces.report, href: '/report' } });
  return <Brief name={name} top={failed ? <NotLoaded error={failed} onRetry={onRetry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: layout === 'phone' ? 260 : 130 }, { kind: 'rows', count: 5 }]} />} />;
}
