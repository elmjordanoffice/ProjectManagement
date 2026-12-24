import { View } from 'react-native';
import { formatNumber, pluralise, portfolioPageWords } from '@almodeer/i18n';
import { Act, Choices, Go, Panel, useLook, Words } from '../kit';
import type { PortfolioFilters } from './data';
import type { FilterGroup, FilterKey } from './filters';

export interface FilterPanelProps {
  open: boolean;
  onClose: () => void;
  groups: readonly FilterGroup[];
  filters: PortfolioFilters;
  onFilter: (key: FilterKey, value: string | null) => void;
  onAll: () => void;
  /** How many projects are shown with what is chosen; null while they are read. */
  shown: number | null;
}

const ALL = 'all';

/** Which projects are shown. A press applies at once, so what is behind the panel already shows it. */
export function FilterPanel({ open, onClose, groups, filters, onFilter, onAll, shown }: FilterPanelProps) {
  const { locale, m } = useLook();
  const w = portfolioPageWords(locale).filter;
  const on = groups.some(({ key }) => filters[key] !== undefined);
  return (
    <Panel
      open={open}
      onClose={onClose}
      title={w.title}
      foot={
        <>
          <Go wide onPress={onClose}>
            {shown === null ? m.feel.showingDone : pluralise(locale, w.show, shown, { count: formatNumber(locale, shown) })}
          </Go>
          {on ? <Act onPress={onAll}>{w.all}</Act> : null}
        </>
      }
    >
      <View style={{ gap: 22 }}>
        {groups.map(({ key, title, choices }) => (
          <View key={key} style={{ gap: 8 }}>
            <Words as="note" weight="600" heading={3}>
              {title}
            </Words>
            <Choices label={title} choices={[{ id: ALL, words: m.portfolio.filters.all }, ...choices]} chosen={filters[key] ?? ALL} onChoose={(id) => onFilter(key, id === ALL ? null : id)} />
          </View>
        ))}
      </View>
    </Panel>
  );
}
