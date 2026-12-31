import type { Bit } from './view';
import { Words } from '../../kit';

const TONES = { ink: 'ink', mute: 'mute', late: 'lateInk', risk: 'riskInk' } as const;

/** A line of words, each part in its own weight: what is late stands out, and what it rests on stands back. It goes inside `Words`. */
export function Say({ of }: { of: readonly Bit[] }) {
  return of.map(({ words, tone = 'ink', strong }, i) => (
    <Words key={i} weight={strong ? '600' : undefined} tone={TONES[tone]} piece={strong}>
      {words}
    </Words>
  ));
}
