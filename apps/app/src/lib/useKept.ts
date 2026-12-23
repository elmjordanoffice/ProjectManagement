import { useCallback, useState } from 'react';
import { local } from './local';

/** One of a few, kept on this device. */
export function useKept<T extends string>(key: string, all: readonly T[], first: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => all.find((x) => x === local.get(key)) ?? first);
  return [
    value,
    useCallback(
      (next) => {
        setValue(next);
        local.set(key, next);
      },
      [key],
    ),
  ];
}
