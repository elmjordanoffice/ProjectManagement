import type { ReactNode } from 'react';
import { scopePageWords, type HeadlineSaid } from '@almodeer/i18n';
import { View } from 'react-native';
import { Brief, Filter, LargeThing, useInFrame, useLook, type BriefProps } from '../../kit';
import { ClauseSources } from '../clauses';
import type { RegisterView } from '../views';

/** The views the reader is offered, and the way to another. */
export interface ScopeViews {
  offered: readonly RegisterView[];
  view: RegisterView;
  onView: (view: RegisterView) => void;
}

/** What the page's three views share: its name, its large thing, and the way from one view to the next. */
export function ScopeFrame({ views: { offered, view, onView }, says, end, top, ends, children }: { views: ScopeViews; says?: HeadlineSaid; /** At the end of the views' line, or under it on a phone. */ end?: ReactNode; top: ReactNode; /** The ground of its last band, which the page ends in. */ ends?: BriefProps['ends']; children?: ReactNode }) {
  const { locale, m, layout } = useLook();
  const phone = layout === 'phone';
  const name = m.registerPages.pages.scope;
  useInFrame({ name, back: { words: m.nav.spaces.plan, href: '/plan' } });
  return (
    <ClauseSources>
      <Brief
        name={name}
        ends={ends}
        top={
          <>
            {says ? <LargeThing says={says} /> : null}
            {offered.length > 1 || end ? (
              <View style={[{ marginTop: phone ? 18 : 32 }, phone ? { gap: 14 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 32, rowGap: 14 }]}>
                {offered.length > 1 ? <Filter label={scopePageWords(locale).show} kinds={offered.map((id) => ({ id, words: m.registerPages.views[id] }))} chosen={view} onChoose={onView} /> : null}
                {end}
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
