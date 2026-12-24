import { Coming, useLook, useTilesInFrame } from '../kit';
import type { ScopeViews } from '../registers/scope/ScopeFrame';
import { ViewsBar } from '../registers/scope/ViewsBar';

/** Benefits before they have come, and when they couldn't, with the way to the page's other views. */
export function BenefitsWaiting({ views, failed, onRetry }: { views: ScopeViews; failed: unknown; onRetry: () => void }) {
  const { m } = useLook();
  useTilesInFrame({ name: m.registerPages.pages.scope, back: { words: m.nav.spaces.plan, href: '/plan' } });
  return <Coming title={m.registerPages.views.benefits} views={<ViewsBar {...views} />} failed={failed} onRetry={onRetry} />;
}
