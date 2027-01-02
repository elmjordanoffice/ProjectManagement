import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

/** How long after the last letter the address takes the words that were typed. */
const SETTLES = 400;

/**
 * What was typed into a page's own field. The address takes it (as `words`) once it settles, so the way back finds it again. The
 * third takes it at once, for when the field is left: whoever opens what they found may do it before the pause is over.
 */
export function useTyped(): readonly [string, (words: string) => void, () => void] {
  const router = useRouter();
  const params = useLocalSearchParams<{ words?: string }>();
  const [typed, setTyped] = useState(params.words ?? '');
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** What the address hasn't taken yet. */
  const waiting = useRef<string | null>(null);
  useEffect(() => () => clearTimeout(wait.current), []);
  // What the field itself wrote there never comes back over what was typed since.
  const wrote = useRef(params.words);
  useEffect(() => {
    if (wrote.current === params.words) return;
    wrote.current = params.words;
    setTyped(params.words ?? '');
  }, [params.words]);
  const settle = useCallback(() => {
    clearTimeout(wait.current);
    if (waiting.current === null) return;
    wrote.current = waiting.current.trim() || undefined;
    waiting.current = null;
    router.setParams({ words: wrote.current });
  }, [router]);
  const type = useCallback(
    (words: string) => {
      setTyped(words);
      waiting.current = words;
      clearTimeout(wait.current);
      wait.current = setTimeout(settle, SETTLES);
    },
    [settle],
  );
  return [typed, type, settle];
}
