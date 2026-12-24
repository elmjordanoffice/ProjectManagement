import type { ReactNode } from 'react';
import { dayNumber, isoOfDay, laySilence } from '@almodeer/charts';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { SilenceProps } from './contract';
import { placed, useAxisWords, useWorkRoom } from './shared';

/** The days without a word, a tick each, with the day it was needed among them, or the days that are left. In ink: silence isn't lateness. */
export function Silence({ today, since, needed, off, level = false, words }: SilenceProps) {
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const data = { since: since === null ? null : dayNumber(since), needed: dayNumber(needed.on), today: dayNumber(today), off: (day: number) => off?.(isoOfDay(day)) ?? false, level };
  const say = (key: string): ReactNode =>
    key === 'needed' ? (
      <Words as="note" weight="600" piece>
        {needed.words}
      </Words>
    ) : key === 'words' ? (
      <Words as="note" tone="mute">
        {words}
      </Words>
    ) : (
      axis(key)
    );
  return (
    <Drawing
      said={`${needed.words}. ${words}`}
      draw={(room) => {
        const laid = laySilence(roomOf(room), data);
        return { height: laid.height, over: <Shapes of={laid.over} />, labels: placed(laid.places, say, () => true) };
      }}
    />
  );
}
