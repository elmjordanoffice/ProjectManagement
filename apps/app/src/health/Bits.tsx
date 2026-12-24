import type { SlipBit } from '@almodeer/i18n';
import { Words } from '../kit';

/**
 * Words with their red part, or their heavy one, in a line of any size. The plain parts are `Words` too: a line sets only
 * the words it holds itself, so without it a name in the other language would keep the line's letters, and "go-live" could part.
 */
export function Bits({ of }: { of: readonly SlipBit[] }) {
  return of.map(({ words, strong, late }, i) => (
    <Words key={i} {...(strong || late ? { weight: '600', tone: late ? 'lateInk' : 'ink' } : {})}>
      {words}
    </Words>
  ));
}
