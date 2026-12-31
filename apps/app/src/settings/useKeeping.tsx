import { useCallback, useRef, useState, type ReactNode } from 'react';
import { settingsPageWords } from '@almodeer/i18n';
import { Done, NotSaved, useLook } from '../kit';
import { errorCode } from '../lib/trpc';
import { useDid } from '../state/history';

export interface Keeping<Id extends string> {
  /**
   * Keeps one thing as it is left: `make` saves it and `back` puts back what stood there, which Ctrl+Z finds too. Both read
   * what is saved when they run, and throw when the server refuses.
   */
  keep: (id: Id, words: string, make: () => Promise<unknown>, back: () => Promise<unknown>) => void;
  /** What stands under that thing: that it is saved, with the way back, or why it isn't. */
  under: (id: Id) => ReactNode;
}

type Kept<Id> = { id: Id; undo: () => void } | { id: Id; error: unknown } | null;

/**
 * A settled page has no Save: what is changed is kept as it is left, and says so in its own place, the last one only. One is
 * kept after the other, so leaving a field by pressing another choice keeps both. `refusals` are the server's reasons that
 * the page has words for.
 */
export function useKeeping<Id extends string>(refusals: Readonly<Record<string, string>> = {}): Keeping<Id> {
  const { locale } = useLook();
  const did = useDid();
  const [kept, setKept] = useState<Kept<Id>>(null);
  const line = useRef(Promise.resolve());
  const keep = useCallback<Keeping<Id>['keep']>(
    (id, words, make, back) => {
      line.current = line.current.then(async () => {
        setKept(null);
        try {
          await make();
          const undone = async () => {
            await back();
            // What was kept since says so still.
            setKept((now) => (now && 'undo' in now && now.undo === undo ? null : now));
          };
          const undo = did(words, undone, make);
          setKept({ id, undo });
        } catch (error) {
          setKept({ id, error });
        }
      });
    },
    [did],
  );
  const under = (id: Id) => {
    if (kept?.id !== id) return null;
    return 'undo' in kept ? <Done words={settingsPageWords(locale).saved} undo={kept.undo} /> : <NotSaved error={kept.error} why={refusals[errorCode(kept.error) ?? '']} />;
  };
  return { keep, under };
}
