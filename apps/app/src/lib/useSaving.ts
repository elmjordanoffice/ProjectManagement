import { useCallback, useRef, useState } from 'react';

/** One press at a time: whether it is being answered, and what it failed with. */
export function useSaving(): { busy: boolean; error: unknown; save: (act: () => Promise<void>) => void } {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const going = useRef(false);
  const save = useCallback((act: () => Promise<void>) => {
    if (going.current) return;
    going.current = true;
    setBusy(true);
    setError(null);
    act()
      .catch(setError)
      .finally(() => {
        going.current = false;
        setBusy(false);
      });
  }, []);
  return { busy, error, save };
}
