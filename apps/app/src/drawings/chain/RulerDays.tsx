import type { ReactNode } from 'react';
import { dayNumber, isoOfDay, layRuler, rulerDays, rulerWords, type RulerData, type RulerMoving, type Shape, type WorkRoom } from '@almodeer/charts';
import type { Day } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { DayRulerProps } from './contract';
import type { Ends } from './rolling';
import { monthOf, placed, useAxisWords, useChainWords, useWorkRoom } from './shared';
import { Figure } from './Spans';

export interface RulerDaysProps extends Pick<DayRulerProps, 'today' | 'calendar' | 'notes'> {
  ends: Ends;
  /** The day under the mark; null while there is none, and the ruler begins with today. */
  value: number | null;
  /** The mark stands there: a day is given, or a hand has the days. */
  marked: boolean;
  /** The one sentence for a screen reader. */
  said: string;
}

/** What a picture of the days was laid out with. */
export interface RulerDrawn {
  room: WorkRoom;
  data: RulerData;
}

/** Those that look alike are one path, so that a month of days is moved as one thing. */
function joined(shapes: readonly Shape[]): Shape[] {
  const looks = new Map<string, Shape>();
  for (const { d, ...look } of shapes) {
    const key = JSON.stringify(look);
    looks.set(key, { ...look, d: (looks.get(key)?.d ?? '') + d });
  }
  return [...looks.values()];
}

/** The days, their words and the mark. `moving` lays more of them past each end, ready to come in, and `onDrawn` hears what they were laid out with. */
export function RulerDays({ today, ends, value, marked, calendar, notes, said, moving, onDrawn }: RulerDaysProps & { moving: RulerMoving | null; onDrawn?: (drawn: RulerDrawn) => void }) {
  const { locale } = useLook();
  const say = useChainWords(today);
  const roomOf = useWorkRoom();
  const axis = useAxisWords(today);
  const words = (key: string): ReactNode => {
    const [kind, at = ''] = key.split(':');
    if (kind === 'day') return <Figure of={Number(at)} />;
    if (kind === 'month')
      return (
        <Words as="small" tone="mute" piece>
          {monthOf(locale)(dayNumber(at))}
        </Words>
      );
    const note = kind === 'note' ? notes[Number(at)] : undefined;
    if (!note) return axis(key);
    return (
      <Words as="small" tone="mute" piece>
        {/* Under the mark its date stands in full over the ruler already. */}
        {marked && !moving && dayNumber(note.on) === value ? (
          note.words
        ) : (
          <>
            <Words weight="600" tone="ink">
              {say.date(note.on as Day, true)}
            </Words>
            {` ${note.words}`}
          </>
        )}
      </Words>
    );
  };
  return (
    <Drawing
      said={said}
      draw={(given) => {
        const room = roomOf(given);
        const data: RulerData = { today: dayNumber(today), ...ends, value: moving ? moving.centre : value, isOff: (day) => !calendar.isWorkday(isoOfDay(day)), notes: notes.map((n) => dayNumber(n.on)) };
        const laid = layRuler(room, data);
        onDrawn?.({ room, data });
        return {
          height: laid.height,
          under: <Shapes of={joined(moving ? rulerDays(room, data, moving) : laid.shapes)} />,
          over: laid.hand && marked ? <Shapes of={[laid.hand]} /> : undefined,
          labels: placed(moving ? rulerWords(room, data, moving) : laid.places, words).map((label) => ({ ...label, found: true })),
        };
      }}
    />
  );
}
