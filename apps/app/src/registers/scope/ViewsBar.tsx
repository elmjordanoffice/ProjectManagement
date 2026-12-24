import { View } from 'react-native';
import { scopePageWords } from '@almodeer/i18n';
import { Filter, useLook } from '../../kit';
import type { ScopeViews } from './ScopeFrame';

/** The way from one of the page's views to the next, under the head of the view that is a page of tiles. */
export function ViewsBar({ offered, view, onView }: ScopeViews) {
  const { locale, m, layout } = useLook();
  if (offered.length < 2) return null;
  const phone = layout === 'phone';
  return (
    <View style={{ paddingHorizontal: phone ? 6 : 4, paddingBottom: phone ? 14 : 16, marginTop: phone ? -10 : -12 }}>
      <Filter label={scopePageWords(locale).show} kinds={offered.map((id) => ({ id, words: m.registerPages.views[id] }))} chosen={view} onChoose={onView} />
    </View>
  );
}
