import { useRef, useState, type ReactNode } from 'react';
import { scopePageWords } from '@almodeer/i18n';
import { Done, useLanding, useLook } from '../kit';
import { Refused } from './Refused';

export type Back = () => Promise<unknown>;

/** What the last press did, said where the page keeps it, with its way back where there is one. The keyboard is put on it, since the panel or the button that did it is gone. */
export function useSaid(landing: string): { tell: (words: string, back?: Back) => void; said: ReactNode } {
  const { locale } = useLook();
  const land = useLanding();
  const [now, setNow] = useState<{ n: number; words: string; back?: Back } | { n: number; error: unknown } | null>(null);
  const count = useRef(0);
  const tell = (words: string, back?: Back) => {
    count.current += 1;
    setNow({ n: count.current, words, back });
    land(landing);
  };
  const takeBack = (back: Back) => () => {
    back().then(
      () => tell(scopePageWords(locale).undone),
      (error: unknown) => {
        count.current += 1;
        setNow({ n: count.current, error });
      },
    );
  };
  if (!now) return { tell, said: null };
  return { tell, said: 'error' in now ? <Refused key={now.n} error={now.error} /> : <Done key={now.n} words={now.words} undo={now.back && takeBack(now.back)} landing={landing} /> };
}
