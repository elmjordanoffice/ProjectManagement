import type { ReactNode } from 'react';
import type { HeadlineSaid } from '@almodeer/i18n';
import { Coming, PageHead, TilePage, useLook, useTilesInFrame } from '../../kit';
import { ClauseSources } from '../clauses';
import type { RegisterView } from '../views';
import { ViewsBar } from './ViewsBar';

/** The views the reader is offered, and the way to another. */
export interface ScopeViews {
  offered: readonly RegisterView[];
  view: RegisterView;
  onView: (view: RegisterView) => void;
}

function useScopeName(): string {
  const { m } = useLook();
  const name = m.registerPages.pages.scope;
  useTilesInFrame({ name, back: { words: m.nav.spaces.plan, href: '/plan' } });
  return name;
}

/** What the page's three views share: what the view says, the page's name under it, and the way from one view to the next, each in the same place on all three. */
export function ScopeFrame({ views, says, children }: { views: ScopeViews; says: HeadlineSaid | string; /** `Tile`s. */ children: ReactNode }) {
  const name = useScopeName();
  return (
    <ClauseSources>
      <TilePage
        head={
          <>
            <PageHead title={typeof says === 'string' ? says : says.lines.join(' ')} line={name} />
            <ViewsBar {...views} />
          </>
        }
      >
        {children}
      </TilePage>
    </ClauseSources>
  );
}

/** Benefits stand three to a row over the days that come. */
const BENEFITS = [...Array.from({ length: 3 }, () => ({ size: 'third', height: 170 }) as const), { size: 'full', height: 100 } as const];

/** The page before the view asked for has come, or when it couldn't, with the way to the others. */
export function ScopeWaiting({ views, failed, onRetry }: { views: ScopeViews; failed: unknown; onRetry: () => void }) {
  return <Coming title={useScopeName()} views={<ViewsBar {...views} />} tiles={views.view === 'benefits' ? BENEFITS : undefined} failed={failed} onRetry={onRetry} />;
}
