import type { ReactNode } from 'react';
import { dayNumber, laySilence } from '@almodeer/charts';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { SilenceProps } from './contract';
import { placed, useAxisWords, useWorkRoom } from './shared';

/** The days without a word, with the day it was needed marked among them and what is past it in crimson, or the days that are left. */
export function Silence({ today, since, needed, level = false, late, words }: SilenceProps) {
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const data = { since: since === null ? null : dayNumber(since), needed: dayNumber(needed.on), today: dayNumber(today), level };
  const say = (key: string): ReactNode =>
    key === 'needed' ? (
      <Words as="note" weight="600" piece>
        {needed.words}
      </Words>
    ) : key === 'words' ? (
      <Words as="note" tone="mute">
        {late ? (
          <Words weight="600" tone="lateInk">
            {late}
          </Words>
        ) : null}
        {late ? ' · ' : null}
        {words}
      </Words>
    ) : (
      axis(key)
    );
  return (
    <Drawing
      said={[needed.words, late, words].filter(Boolean).join('. ')}
      draw={(room) => {
        const laid = laySilence(roomOf(room), data);
        return { height: laid.height, over: <Shapes of={laid.over} />, labels: placed(laid.places, say, () => true) };
      }}
    />
  );
}
