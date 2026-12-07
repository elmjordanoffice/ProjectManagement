/**
 * The filter bar's state for one list (UX-45). The page's address holds it, so a filtered list
 * survives a reload and can be shared; when the address names no filter, the last one used on this
 * list comes back. Saved views are named filters the person keeps on this device.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { kept, keptKey } from '../lib/kept';
import { useSession } from '../state/session';
import { filtersFrom, filtersParse, NO_FILTERS, paramsOf, sameFilters, type Filters } from './filters';

/** The lists with the filter bar. */
export type FilterPage = 'tasks' | 'board' | 'commitments';

export interface SavedView {
  name: string;
  filters: Filters;
}

/** At most this many saved views on one list: past that the row of views stops being a shortcut. */
export const MAX_SAVED = 8;

function readSaved(text: string | null): SavedView[] {
  if (!text) return [];
  try {
    const list = JSON.parse(text) as unknown;
    if (!Array.isArray(list)) return [];
    return list.flatMap((v: { name?: unknown; filters?: unknown }) => {
      const filters = filtersParse(JSON.stringify(v?.filters ?? null));
      return typeof v?.name === 'string' && v.name.trim() && filters ? [{ name: v.name.trim(), filters }] : [];
    });
  } catch {
    return [];
  }
}

export function useFilters(page: FilterPage, fallback: Filters = NO_FILTERS) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { me, project } = useSession();
  const base = keptKey(me.user.id, project?.id ?? 'none', `filters.${page}`);
  const lastKey = `${base}.last`;
  const savedKey = `${base}.saved`;
  const fromAddress = filtersFrom(params);
  // Read on every render: a cleared filter is kept too, so clearing it is not undone by the one before.
  const rememberedText = kept.get(lastKey);
  const remembered = useMemo(() => filtersParse(rememberedText), [rememberedText]);
  const filters = fromAddress ?? remembered ?? fallback;
  const [saved, setSaved] = useState<SavedView[]>(() => readSaved(kept.get(savedKey)));
  useEffect(() => setSaved(readSaved(kept.get(savedKey))), [savedKey]);

  // The last filter came back from the device: put it in the address too, so the page says what it shows.
  const restore = !fromAddress && !!remembered && !sameFilters(remembered, NO_FILTERS);
  useEffect(() => {
    if (restore && remembered) router.setParams(paramsOf(remembered));
  }, [restore, remembered, router]);

  const set = useCallback(
    (next: Filters) => {
      kept.set(lastKey, JSON.stringify(next));
      // Replaces the address rather than adding to the history: Back returns to the previous view, not the previous filter.
      router.setParams(paramsOf(next));
    },
    [lastKey, router],
  );

  const writeSaved = useCallback(
    (next: SavedView[]) => {
      setSaved(next);
      kept.set(savedKey, next.length > 0 ? JSON.stringify(next) : null);
    },
    [savedKey],
  );

  /** Saves the filter shown now under a name; a view of the same name is replaced. */
  const save = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      writeSaved([...saved.filter((v) => v.name.toLocaleLowerCase() !== clean.toLocaleLowerCase()), { name: clean, filters }].slice(-MAX_SAVED));
    },
    [saved, filters, writeSaved],
  );

  const remove = useCallback((name: string) => writeSaved(saved.filter((v) => v.name !== name)), [saved, writeSaved]);

  return { filters, set, saved, save, remove };
}
