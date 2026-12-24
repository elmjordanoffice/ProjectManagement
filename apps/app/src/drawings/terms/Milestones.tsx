import type { ReactNode } from 'react';
import { View } from 'react-native';
import { milestoneLine } from '@almodeer/charts/draw/milestoneLine';
import { dayNumber } from '@almodeer/charts/time';
import type { Day } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Diamond } from '../marks';
import { Shapes } from '../Shapes';

export interface MilestonesProps {
  /** In the order of their days, each with the words that say it whole: its name, its day, how it stands. */
  of: readonly { id: string; day: Day; done: boolean; words: ReactNode }[];
  today: Day;
  /** What today is called. A paper is read on other days as well, so there it is a date. */
  now: string;
  /** What the line is, in a sentence. Its milestones are read after it. */
  said: string;
  /** The width it stands in. */
  width: number;
}

/** The least room for a milestone's words beside another's, and the most of them on one line. */
const LEAST = 132;
const MOST = 4;
const GUTTER = 28;

/** Milestones on one line of days, their words under them; down the page where they have no room beside each other. */
export function Milestones({ of, today, now, said, width }: MilestonesProps) {
  const { scale } = useLook();
  const facts = { marks: of.map(({ day, done }) => ({ day: dayNumber(day), done })), today: dayNumber(today) };
  const top = 24 * scale;
  const level = milestoneLine(facts, width, top);
  if (of.length > MOST || level.each < LEAST * scale || !level.fits) return <Down of={of} today={today} now={now} said={said} />;
  return (
    <Drawing
      said={said}
      draw={({ width: across, sizeOf }) => {
        const drawn = milestoneLine(facts, across, top);
        const y = drawn.height + 8;
        const own = sizeOf('today')?.width ?? 0;
        return {
          height: y + Math.max(0, ...of.map((m) => sizeOf(m.id)?.height ?? 0)),
          under: <Shapes of={drawn.under} />,
          over: <Shapes of={drawn.over} />,
          labels: [
            { key: 'today', s: Math.min(across - own / 2, Math.max(own / 2, drawn.today)), y: 0, w: across, a: 'mid', bare: true, words: <Today>{now}</Today> },
            ...of.map((m, i) => ({ key: m.id, s: drawn.starts[i]!, y, w: drawn.each, bare: true, words: m.words })),
          ],
        };
      }}
    />
  );
}

const Today = ({ children }: { children: string }) => (
  <Words as="small" weight="600" tone="today" piece>
    {children}
  </Words>
);

/** The same down the page: the line runs beside the words, solid as far as today. */
function Down({ of, today, now, said }: Omit<MilestonesProps, 'width'>) {
  const { c, letters } = useLook();
  const past = of.filter((m) => m.day <= today).length;
  const first = letters('body').lineHeight / 2;
  const line = (solid: boolean, from: number, to: number | null) => (
    <View style={{ position: 'absolute', start: solid ? 6 : 7.25, width: solid ? 4 : 1.5, top: from, ...(to === null ? { bottom: 0 } : { height: to - from }), backgroundColor: solid ? c.ink : c.planned }} />
  );
  const rows = [...of.map((m, i) => ({ ...m, at: i })), null].sort((a, b) => (a ? a.at : past - 0.5) - (b ? b.at : past - 0.5));
  return (
    <View role="list" aria-label={said}>
      {rows.map((m, i) => {
        const [start, end] = [i === 0, i === rows.length - 1];
        // Before today the line is what was lived, after it what is still ahead.
        const before = i <= past;
        return (
          <View key={m ? m.id : 'today'} role="listitem" style={{ flexDirection: 'row' }}>
            <View aria-hidden style={{ width: GUTTER }}>
              {start ? null : line(before, 0, first)}
              {end ? null : line(i < past, first, null)}
              {m ? (
                <View style={{ position: 'absolute', start: 0, top: first - 8, width: 16, alignItems: 'center' }}>
                  <Diamond state={m.done ? 'met' : 'promised'} />
                </View>
              ) : (
                <View style={{ position: 'absolute', start: 1, top: first - 1.25, width: 14, height: 2.5, borderRadius: 1.25, backgroundColor: c.today }} />
              )}
            </View>
            <View style={{ flex: 1, minHeight: first * 2, paddingBottom: end ? 0 : 16 }}>{m ? m.words : <Today>{now}</Today>}</View>
          </View>
        );
      })}
    </View>
  );
}
