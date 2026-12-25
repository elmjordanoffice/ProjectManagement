import { useRef, useState, type ReactNode } from 'react';
import { Done, useLanding, useTell } from '../kit';

export type Back = () => Promise<unknown>;
/** Keeps what was done in the app's one undo, where Ctrl+Z finds it too, and gives the press that takes it back (`useDid`). */
export type Keep = (words: string, back: Back) => () => void;

/**
 * What the last press did, said where the page keeps it, with its way back where there is one. The keyboard is put on it,
 * since the panel or the button that did it is gone. Somebody who went on to something else in the meantime (`went`) keeps
 * the keyboard where they are, and only hears it. Taken back, from here or with Ctrl+Z, its words go, and the app says so.
 */
export function useSaid(landing: string, did?: Keep): { tell: (words: string, back?: Back, went?: boolean) => void; said: ReactNode } {
  const land = useLanding();
  const say = useTell();
  const [now, setNow] = useState<{ n: number; words: string; undo: (() => void) | undefined } | null>(null);
  const count = useRef(0);
  const tell = (words: string, back?: Back, went = false) => {
    const n = (count.current += 1);
    const undone = () => back!().finally(() => setNow((last) => (last?.n === n ? null : last)));
    setNow({ n, words, undo: back && did?.(words, undone) });
    if (went) say(words);
    else land(landing);
  };
  return { tell, said: now ? <Done key={now.n} words={now.words} undo={now.undo} landing={landing} /> : null };
}
