import { useCallback, useState } from 'react';
import { useSession } from '../state/session';
import { kept, keptKey } from './kept';
import type { KeptKey } from './local';

/** The name under which this device keeps something for whoever is signed in, under the project or whatever else it belongs to. */
export const useKeptKey = (name: string, under = 'none'): KeptKey => keptKey(useSession().me.user.id, under, name);

/** One of a few, kept on this device for the person. */
export function useKept<T extends string>(name: string, all: readonly T[], first: T): [T, (value: T) => void] {
  const key = useKeptKey(name);
  const [value, setValue] = useState<T>(() => all.find((x) => x === kept.get(key)) ?? first);
  return [
    value,
    useCallback(
      (next) => {
        setValue(next);
        kept.set(key, next);
      },
      [key],
    ),
  ];
}
