import { useEffect, useRef } from 'react';
import { movement } from '@almodeer/tokens';
import { useLook } from '../kit/look';
import { useTell } from '../kit/parts/tell';

/**
 * Says what changed in a picture to someone who can't see it change, once it has settled. It says nothing when the
 * picture first comes: that is read with the page.
 */
export function useToldChange(words: string): void {
  const { still } = useLook();
  const tell = useTell();
  const said = useRef(words);
  useEffect(() => {
    if (words === said.current) return;
    const settled = setTimeout(
      () => {
        said.current = words;
        tell(words);
      },
      still ? 0 : movement.bend,
    );
    return () => clearTimeout(settled);
  }, [words, still, tell]);
}
