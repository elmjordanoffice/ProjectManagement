import { useCallback, useEffect, useState } from 'react';
import { columnDate, type Locale } from '@almodeer/i18n';
import type { CellChange } from './contract';
import type { At } from './tableKeys';

/** What was given to a cell and wasn't kept: as it was given, and in words. Null for nothing at all. */
export interface Refusal {
  value: string | null;
  said: string | null;
}

/** The refusals of a table: by row, and in it by column, the row's own name under no name. Those of the rows that haven't changed are the same objects. */
export type Refusals = ReadonlyMap<string, Readonly<Record<string, Refusal>>>;
export const cellKey = (cell: string | null) => cell ?? '';

export function withRefusal(all: Refusals, { row, cell }: At, refusal: Refusal | null): Refusals {
  const key = cellKey(cell);
  const { [key]: was, ...others } = all.get(row) ?? {};
  if (!refusal && !was) return all;
  const next = new Map(all);
  const own = refusal ? { ...others, [key]: refusal } : others;
  if (Object.keys(own).length) next.set(row, own);
  else next.delete(row);
  return next;
}

export function saidOf(change: CellChange, value: string | null, locale: Locale): string | null {
  if (change.as === 'one') return change.ways.find((way) => way.id === value)?.words ?? null;
  return value && change.as === 'day' ? columnDate(locale, change.today, { on: value }) : value;
}

/**
 * What the server didn't keep stays with its cell until that is opened or given something else, so that no typed word is
 * lost with a change that was refused. `kept` is where the page keeps it for the way back.
 */
export function useRefused(kept: Map<string, unknown>, place: string, locale: Locale) {
  const [refused, setRefused] = useState<Refusals>(() => (kept.get(place) as Refusals | undefined) ?? new Map());
  const [turns] = useState(() => new Map<string, number>());
  useEffect(() => {
    kept.set(place, refused);
  }, [kept, place, refused]);
  const set = useCallback((at: At, refusal: Refusal | null) => setRefused((all) => withRefusal(all, at, refusal)), []);
  const seen = useCallback((at: At) => set(at, null), [set]);
  /** The change as its cell gives it: refused, the cell says so, unless it was given something else since. */
  const noted = useCallback(
    (at: At, change: CellChange): CellChange => {
      const key = `${at.row}\n${cellKey(at.cell)}`;
      const onGive = (value: string | null) => {
        const turn = (turns.get(key) ?? 0) + 1;
        turns.set(key, turn);
        set(at, null);
        const answer = change.onGive(value);
        void answer?.then((ok) => {
          if (!ok && turns.get(key) === turn) set(at, { value, said: saidOf(change, value, locale) });
        });
        return answer;
      };
      return { ...change, onGive };
    },
    [set, turns, locale],
  );
  return { refused, noted, seen };
}
