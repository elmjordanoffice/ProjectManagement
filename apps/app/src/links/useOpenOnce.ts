import { useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';

/** What a link opens, asked for once in one visit whatever renders the page again: every opening is counted. */
export function useOpenOnce<T>(ask: () => Promise<T>) {
  const { data, isError, isPending, isIdle, mutate } = useMutation({ mutationFn: ask });
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    mutate();
  }, [mutate]);
  return { data, failed: isError, waits: isIdle || isPending, again: () => mutate() };
}
