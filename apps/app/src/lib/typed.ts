import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

/** How long after the last letter the address takes the words that were typed. */
const SETTLES = 400;

/** What was typed into a page's own field. The address takes it (as `words`) once it settles, so the way back finds it again. */
export function useTyped(): readonly [string, (words: string) => void] {
  const router = useRouter();
  const params = useLocalSearchParams<{ words?: string }>();
  const [typed, setTyped] = useState(params.words ?? '');
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  // What the field itself wrote there never comes back over what was typed since.
  const wrote = useRef(params.words);
  useEffect(() => {
    if (wrote.current === params.words) return;
    wrote.current = params.words;
    setTyped(params.words ?? '');
  }, [params.words]);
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
  return [typed, type];
}
