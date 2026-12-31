/** Where a person was on a page: in the apps the page itself stays as they left it (`Pages.native.tsx`), so there is nothing to bring back. */
import { useState, type Dispatch, type SetStateAction } from 'react';

export function usePagePlace(): void {}

export function useHere<T>(_key: string, first: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  return useState(first);
}

export function useHereRef<T>(_key: string, first: T): { current: T } {
  const [kept] = useState(() => ({ current: first }));
  return kept;
}

const nowhere = () => null;
/** A space's tab opens the space itself. */
export const useSpaces = () => nowhere;
