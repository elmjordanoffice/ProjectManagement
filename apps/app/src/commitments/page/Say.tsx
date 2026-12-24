import type { Bit } from './view';
import { Words } from '../../kit';

/** A line of words, each part in its own weight: what is late stands out, and what it rests on stands back. It goes inside `Words`. */
export function Say({ of }: { of: readonly Bit[] }) {
  return of.map(({ words, tone = 'ink', strong }, i) => (
    <Words key={i} weight={strong ? '600' : undefined} tone={tone === 'late' ? 'lateInk' : tone} piece={strong}>
      {words}
    </Words>
  ));
}
