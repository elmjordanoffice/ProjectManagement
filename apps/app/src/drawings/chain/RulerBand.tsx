import { useImperativeHandle, type Ref } from 'react';
import { RulerDays, type RulerDaysProps } from './RulerDays';
import type { ROLLS } from './rolling';

/** What a hand does with the days of a ruler. */
export interface RulerHand {
  /** It has them: the day in the middle now, which may be a part of one. Null where they go under the mark a whole day at a time. */
  takes: () => number | null;
  /** It is this far. */
  follows: (day: number) => void;
  /** It let go of them with so many days a second. They go to the day that the page then has. */
  lets: (speed: number, how: keyof typeof ROLLS) => void;
}

export interface RulerBandProps extends RulerDaysProps {
  ref?: Ref<RulerHand>;
  width: number;
  still: boolean;
  rtl: boolean;
}

/** The days of a ruler under their mark. In the apps they go a day at a time, and the page says which. */
export function RulerBand({ ref, width: _width, still: _still, rtl: _rtl, ...days }: RulerBandProps) {
  useImperativeHandle(ref, () => ({ takes: () => null, follows: () => undefined, lets: () => undefined }), []);
  return <RulerDays {...days} moving={null} />;
}
