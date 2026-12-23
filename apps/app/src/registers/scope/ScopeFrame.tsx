import type { ReactNode } from 'react';
import { scopePageWords, type HeadlineSaid } from '@almodeer/i18n';
import { View } from 'react-native';
import { Brief, Filter, LargeThing, useInFrame, useLook } from '../../kit';
import { ClauseSources } from '../clauses';
import type { RegisterView } from '../views';

/** The views the reader is offered, and the way to another. */
export interface ScopeViews {
  offered: readonly RegisterView[];
  view: RegisterView;
  onView: (view: RegisterView) => void;
}

/** What the page's three views share: its name, its large thing, and the way from one view to the next. */
export function ScopeFrame({ views: { offered, view, onView }, says, top, children }: { views: ScopeViews; says?: HeadlineSaid; top: ReactNode; children?: ReactNode }) {
  const { locale, m, layout } = useLook();
  const name = m.registerPages.pages.scope;
  useInFrame({ name, back: { words: m.nav.spaces.plan, href: '/plan' } });
  return (
    <ClauseSources>
      <Brief
        name={name}
        top={
          <>
            {says ? <LargeThing says={says} /> : null}
            {offered.length > 1 ? (
              <View style={{ marginTop: layout === 'phone' ? 18 : 32 }}>
                <Filter label={scopePageWords(locale).show} kinds={offered.map((id) => ({ id, words: m.registerPages.views[id] }))} chosen={view} onChoose={onView} />
              </View>
            ) : null}
            {top}
          </>
        }
      >
        {children}
      </Brief>
    </ClauseSources>
  );
}
