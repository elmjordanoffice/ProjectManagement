import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { KINDS, WHOLE, type Narrowing, type ThingKind } from './ways';

export interface At {
  /** One kind of thing, or whatever is due for a check. */
  kind: ThingKind | 'due' | null;
  tag: string | null;
  words: string;
  narrow: Narrowing;
}

/** How long after the last letter the address takes the words that were typed. */
const SETTLES = 400;
const NAMES = ['kind', 'tag', 'words', 'project', 'client', 'stage', 'approach'] as const;
type Params = Partial<Record<(typeof NAMES)[number], string>>;

/** What of Knowledge is being looked at. It lives in the page's address, so it is there again when the reader comes back. */
export function useAddress() {
  const router = useRouter();
  const params = useLocalSearchParams<Params>();
  const [typed, setTyped] = useState(params.words ?? '');
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  // The way back brings the words it was left with. What the field itself wrote there never comes back over what was typed since.
  const wrote = useRef(params.words);
  useEffect(() => {
    if (wrote.current === params.words) return;
    wrote.current = params.words;
    setTyped(params.words ?? '');
  }, [params.words]);
  const kind = ([...KINDS, 'due'] as readonly string[]).includes(params.kind ?? '') ? (params.kind as At['kind']) : null;
  const at: At = {
    kind,
    tag: params.tag || null,
    words: typed,
    narrow: { ...WHOLE, project: params.project || null, client: params.client || null, stage: (params.stage as Narrowing['stage']) || null, approach: (params.approach as Narrowing['approach']) || null },
  };
  const put = useCallback(
    ({ narrow, ...some }: Partial<Omit<At, 'words'>>) => {
      const next = { ...some, ...narrow };
      router.setParams(Object.fromEntries(Object.entries(next).map(([name, value]) => [name, value ?? undefined])));
    },
    [router],
  );
  const type = useCallback(
    (words: string) => {
      setTyped(words);
      clearTimeout(wait.current);
      wait.current = setTimeout(() => {
        wrote.current = words.trim() || undefined;
        router.setParams({ words: wrote.current });
      }, SETTLES);
    },
    [router],
  );
  return { at, looking: at.words.trim().length > 1 || at.tag !== null, put, type };
}
export type Address = ReturnType<typeof useAddress>;
