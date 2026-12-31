import { Coming, useLook, useInFrame } from '../kit';

/** The page before the project's checks have come, and when they couldn't. */
export function HealthWaiting({ failed, onRetry }: { failed: unknown; onRetry: () => void }) {
  const { m } = useLook();
  const name = m.sponsor.report.pages.health;
  useInFrame({ name, back: { words: m.nav.spaces.report, href: '/report' } });
  return <Coming title={name} failed={failed} onRetry={onRetry} />;
}
