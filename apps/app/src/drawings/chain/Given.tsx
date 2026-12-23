import type { ReactNode } from 'react';
import { dayNumber, isoOfDay, layGiven, layTerm } from '@almodeer/charts';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { GivenProps, TermProps } from './contract';
import { placed, useAxisWords, useChainWords, useWorkRoom } from './shared';

/** A day somebody just gave, counted from today, and what can start after it. */
export function Given({ today, on, words, then, calendar }: GivenProps) {
  const say = useChainWords(today);
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const from = dayNumber(today);
  const said = [say.date(on), words].filter(Boolean).join(say.comma);
  const wordsOf = (key: string): ReactNode => {
    if (key === 'said')
      return (
        <Words as="body" weight="600" tight>
          {said}
        </Words>
      );
    if (key === 'then' && then)
      return (
        <>
          <Words as="note" weight="600" record>
            {then.name}
          </Words>
          <Words as="note" tone="mute">
            {then.words}
          </Words>
        </>
      );
    return axis(key);
  };
  return (
    <Drawing
      said={said}
      draw={(room) => {
        const laid = layGiven(roomOf(room), { today: from, on: Math.max(from, dayNumber(on)), isOff: (day) => !calendar.isWorkday(isoOfDay(day)), then: !!then });
        return { height: laid.height, over: <Shapes of={laid.shapes} />, labels: placed(laid.places, wordsOf) };
      }}
    />
  );
}

/** So many working days from whatever starts them to an answer: a length with no date yet. */
export function Term({ days, from, to }: TermProps) {
  const roomOf = useWorkRoom();
  const words = (key: string) => (
    <Words as="note" weight={key === 'to' ? '600' : '500'}>
      {key === 'to' ? to : from}
    </Words>
  );
  return (
    <Drawing
      said={`${from}. ${to}`}
      draw={(room) => {
        const laid = layTerm(roomOf(room), { days });
        return { height: laid.height, over: <Shapes of={laid.shapes} />, labels: placed(laid.places, words) };
      }}
    />
  );
}
