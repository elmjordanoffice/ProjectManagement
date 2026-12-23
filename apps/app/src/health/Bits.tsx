import type { SlipBit } from '@almodeer/i18n';
import { Words } from '../kit';

/** Words with their red part, or their heavy one, in a line of any size. */
export function Bits({ of }: { of: readonly SlipBit[] }) {
  return of.map(({ words, strong, late }, i) =>
    strong || late ? (
      <Words key={i} weight="600" tone={late ? 'lateInk' : 'ink'}>
        {words}
      </Words>
    ) : (
      words
    ),
  );
}
