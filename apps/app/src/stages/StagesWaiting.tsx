import { Coming, useLook, useTilesInFrame } from '../kit';

/** The page before the project has come, and when it couldn't. */
export function StagesWaiting({ failed, onRetry }: { failed: unknown; onRetry: () => void }) {
  const { m } = useLook();
  const name = m.stagesPage.title;
  useTilesInFrame({ name, back: { words: m.nav.spaces.report, href: '/report' } });
  return <Coming title={name} failed={failed} onRetry={onRetry} />;
}
