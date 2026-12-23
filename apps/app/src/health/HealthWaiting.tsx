import { Brief, Loading, NotLoaded, useInFrame, useLook } from '../kit';

/** The page before the project's checks have come, and when they couldn't. */
export function HealthWaiting({ failed, onRetry }: { failed: unknown; onRetry: () => void }) {
  const { m, layout } = useLook();
  const name = m.sponsor.report.pages.health;
  useInFrame({ name, back: { words: m.nav.spaces.report, href: '/report' } });
  return <Brief name={name} top={failed ? <NotLoaded error={failed} onRetry={onRetry} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'drawing', height: layout === 'phone' ? 420 : 130 }, { kind: 'title' }, { kind: 'rows', count: 5 }]} />} />;
}
