import { useEffect, useRef } from 'react';
import { movement } from '@almodeer/tokens';
import { useLook } from '../kit/look';
import { useTell } from '../kit/parts/tell';

/**
 * Says what changed in a picture to someone who can't see it change, once it has settled. It says nothing when the
 * picture first comes: that is read with the page. Where the words are still being worked out, `settled` is false until they are.
 */
export function useToldChange(words: string, settled = true): void {
  const { still } = useLook();
  const tell = useTell();
  const said = useRef(words);
  useEffect(() => {
    if (!settled || words === said.current) return;
    const wait = setTimeout(
      () => {
        said.current = words;
        tell(words);
      },
      still ? 0 : movement.bend,
    );
    return () => clearTimeout(wait);
  }, [words, settled, still, tell]);
}
