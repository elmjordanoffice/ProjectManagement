import { SHOWN_STATUSES, type ApproachChoice, type ShownStatus, type Stage } from '@almodeer/domain';
import { approachName, messages, projectStatusWord, type Locale } from '@almodeer/i18n';
import { FILTER_KEYS, type PortfolioFilters, type PortfolioList } from './data';

export type FilterKey = (typeof FILTER_KEYS)[number];

export interface FilterGroup {
  key: FilterKey;
  title: string;
  choices: { id: string; words: string }[];
}

/**
 * What the projects can be filtered by, each with only what the projects hold, and with what is chosen now, so that no
 * choice shows nothing. One that holds a single value parts nothing, so it isn't offered.
 */
export function filterGroups(locale: Locale, options: PortfolioList['options'], filters: PortfolioFilters): FilterGroup[] {
  const m = messages(locale);
  const f = m.portfolio.filters;
  const words: Record<FilterKey, (id: string) => string> = {
    stage: (id) => m.stages[id as Stage],
    status: (id) => (id === 'none' ? f.noStatus : projectStatusWord(locale, id as ShownStatus)),
    client: (id) => id,
    approach: (id) => approachName(locale, id as ApproachChoice),
  };
  const held: Record<FilterKey, readonly string[]> = {
    stage: options.stages,
    status: [...SHOWN_STATUSES, 'none'].filter((id) => (options.statuses as readonly string[]).includes(id)),
    client: options.clients,
    approach: options.approaches,
  };
  return (['status', 'stage', 'client', 'approach'] as const).flatMap((key) => {
    const chosen = filters[key];
    const ids = [...new Set([...held[key], ...(chosen ? [chosen] : [])])];
    return ids.length > 1 || chosen ? [{ key, title: f[key], choices: ids.map((id) => ({ id, words: words[key](id) })) }] : [];
  });
}

/** What is filtered by now, in words: "At risk", "Closing". */
export const filteredBy = (groups: readonly FilterGroup[], filters: PortfolioFilters): string[] => groups.flatMap(({ key, choices }) => choices.filter(({ id }) => id === filters[key]).map(({ words }) => words));
