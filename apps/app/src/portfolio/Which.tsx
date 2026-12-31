import { useState } from 'react';
import { View } from 'react-native';
import { formatNumber, joinList, interpolate, pluralise, portfolioPageWords } from '@almodeer/i18n';
import { Act, Filter, Showing, useLook, Words } from '../kit';
import { FunnelIcon } from '../ui/icons';
import type { PortfolioFilters } from './data';
import { FilterPanel } from './FilterPanel';
import { filteredBy, type FilterGroup, type FilterKey } from './filters';

export type ProjectsView = 'current' | 'archived';

export interface WhichActs {
  onView: (view: ProjectsView) => void;
  onFilter: (key: FilterKey, value: string | null) => void;
  /** Takes every filter off. */
  onAll: () => void;
}

interface WhichProps {
  view: ProjectsView;
  acts: WhichActs;
  groups?: readonly FilterGroup[];
  filters?: PortfolioFilters;
  /** How many of the projects are shown; null while they are read. */
  shown?: number | null;
  total?: number;
  /** The filter stands open when the page comes. */
  open?: boolean;
}

const ALL = 'all';

/** Which projects the page shows: current or archived, and what they are filtered by. On a phone the two are one control. */
export function Which({ view, acts, groups = [], filters = {}, shown = null, total = 0, open: opened = false }: WhichProps) {
  const { locale, layout, m } = useLook();
  const w = portfolioPageWords(locale);
  const [open, setOpen] = useState(opened);
  const kinds = (['current', 'archived'] as const).map((id) => ({ id, words: w.views[id] }));
  const by = filteredBy(groups, filters);
  const count = shown === null ? null : pluralise(locale, w.filter.shown, shown, { total: formatNumber(locale, total) });
  if (layout === 'phone') {
    return (
      <View style={{ paddingHorizontal: 6, paddingBottom: 16, marginTop: -4, gap: 8 }}>
        <Showing
          groups={[
            { label: w.views.label, kinds, chosen: view, onChoose: (id) => acts.onView(id as ProjectsView) },
            ...groups.map(({ key, title, choices }) => ({ label: title, kinds: [{ id: ALL, words: m.portfolio.filters.all }, ...choices], chosen: filters[key] ?? ALL, usual: ALL, onChoose: (id: string) => acts.onFilter(key, id === ALL ? null : id) })),
          ]}
        />
        {by.length && shown !== 0 ? (
          <Words as="note" tone="mute">
            {count}
          </Words>
        ) : null}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 28, rowGap: 4, paddingHorizontal: 4, paddingBottom: 16, marginTop: -10 }}>
      <Filter label={w.views.label} kinds={kinds} chosen={view} onChoose={acts.onView} />
      {by.length && shown !== 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 }}>
          <Words as="note" tone="mute">
            {[interpolate(w.filter.on, { by: joinList(locale, by) }), count].filter(Boolean).join(' · ')}
          </Words>
          <Act small onPress={acts.onAll}>
            {w.filter.all}
          </Act>
        </View>
      ) : null}
      {groups.length ? (
        // At the line's end and with its mark, so that it isn't taken for one more kind of project.
        <View style={{ marginStart: 'auto' }}>
          <Act small icon={FunnelIcon} onPress={() => setOpen(true)}>
            {w.filter.open}
          </Act>
        </View>
      ) : null}
      <FilterPanel open={open} onClose={() => setOpen(false)} {...{ groups, filters, shown }} onFilter={acts.onFilter} onAll={acts.onAll} />
    </View>
  );
}
