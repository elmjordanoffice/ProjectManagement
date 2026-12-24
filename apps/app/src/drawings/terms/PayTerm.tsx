import { dayNumber, payTerm } from '@almodeer/charts';
import type { Day } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';

export interface PayTermProps {
  /** The day the client received the invoice, and the day it is due. */
  from: Day;
  due: Day;
  today: Day;
  /** The whole of it in one sentence. */
  said: string;
  words: { from: string; due: string; today: string };
}

/** The days a client has to pay in, solid as far as today. */
export function PayTerm({ from, due, today, said, words }: PayTermProps) {
  const { scale } = useLook();
  const line = 22 * scale;
  return (
    <Drawing
      said={said}
      draw={({ width, sizeOf }) => {
        const drawn = payTerm({ from: dayNumber(from), due: dayNumber(due), today: dayNumber(today) }, width);
        const size = (key: string) => sizeOf(key)?.width ?? 0;
        const y = drawn.height + 4;
        // Today says its name only where it stands clear of both dates. Unsaid it is only measured, and widens nothing.
        const clear = drawn.today - size('today') / 2 > size('from') + 8 && drawn.today + size('today') / 2 < drawn.dueAt - size('due') - 8;
        const right = drawn.dueAt > width - size('due') / 2;
        const label = (key: 'from' | 'due' | 'today', s: number, a: 'start' | 'mid' | 'end', shown = true) => ({
          key, s, y, w: width, a, silent: true, bare: !shown,
          words: (
            <Words as="small" weight={key === 'from' ? '400' : '600'} tone={key === 'today' ? 'today' : key === 'due' ? 'ink' : 'mute'} piece style={shown ? undefined : { opacity: 0 }}>
              {words[key]}
            </Words>
          ),
        });
        return {
          height: y + line,
          under: <Shapes of={drawn.under} />,
          over: <Shapes of={drawn.over} />,
          labels: [label('from', 0, 'start'), label('due', right ? width : drawn.dueAt, right ? 'end' : 'mid'), clear ? label('today', drawn.today, 'mid') : label('today', 0, 'start', false)],
        };
      }}
    />
  );
}
