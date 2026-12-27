import { useRef, useState } from 'react';
import { ends, failed, kept, sentBy } from '../lib/fromPanel';
import { errorCode } from '../lib/trpc';
import { useTalk } from './talk';

/** Why a panel's press did nothing. `another`: says that it is another one, where the server holds such a one already. */
export interface Refused {
  error?: unknown;
  why?: string;
  another?: () => void;
}

/** The one save a panel's foot does: a second press while it is answered does nothing, and a refusal stands over the button in words. */
export function useSaving() {
  const { acts } = useTalk();
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<Refused | null>(null);
  const now = useRef(false);
  /** True once it is saved. `on`: what a refusal does besides being said. */
  const save = async (doing: () => Promise<unknown>, on?: (code: string | null) => Pick<Refused, 'another'> | void): Promise<boolean> => {
    if (now.current) return false;
    now.current = true;
    const press = sentBy();
    setBusy(true);
    setRefused(null);
    try {
      await doing();
      kept(press);
      return true;
    } catch (error) {
      setRefused({ ...acts.refusal(error), ...on?.(errorCode(error)) });
      ends(press);
      failed(press, error);
      return false;
    } finally {
      now.current = false;
      setBusy(false);
    }
  };
  return { busy, refused, save, forget: () => setRefused(null) };
}
