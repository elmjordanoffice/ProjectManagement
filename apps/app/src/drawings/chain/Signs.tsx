import type { ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, layReach, laySigns } from '@almodeer/charts';
import { marks as drawn } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { ReachProps, SignsProps } from './contract';
import { monthOf, placed, useAxisWords, useWorkRoom } from './shared';

/** When the first sign of each piece of work came: the two weeks before its date, its date, and the day the sign was given. */
export function Signs({ today, now, label, from, to, rows, marks }: SignsProps) {
  const { c, locale } = useLook();
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const data = {
    rows: rows.map((r) => ({ id: r.id, due: dayNumber(r.on), sign: r.sign && dayNumber(r.sign.on), late: r.sign || !r.none.until ? null : dayNumber(r.none.until), milestone: r.milestone, open: r.open })),
    from: dayNumber(from),
    to: dayNumber(to),
    today: now ? dayNumber(today) : null,
    monthName: monthOf(locale),
  };
  const words = (key: string): ReactNode => {
    const at = key.indexOf(':');
    const row = byId.get(key.slice(at + 1));
    if (!row) return axis(key);
    if (key.startsWith('name:'))
      return (
        <Words weight="500" record="longer">
          {row.name}
        </Words>
      );
    const { sign, none } = row;
    return sign ? (
      <Words as="note">
        <Words weight="600">{sign.kind}</Words>
        {sign.rest}
      </Words>
    ) : (
      <Words as="note">
        {none.before}
        {none.late ? (
          <Words weight="600" tone="lateInk">
            {none.late}
          </Words>
        ) : null}
        {none.after}
      </Words>
    );
  };
  const saidOf = ({ sign, none }: SignsProps['rows'][number]) => (sign ? sign.kind + sign.rest : [none.before, none.late, none.after].filter(Boolean).join(''));
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 4, marginBottom: 16 }}>
        <Meaning words={marks.band}>
          <View style={{ width: 28, height: 14, borderRadius: 5, backgroundColor: c.fill }} />
        </Meaning>
        <Meaning words={marks.past}>
          <View style={{ width: drawn.tick.width, height: 18, backgroundColor: c.late }} />
        </Meaning>
      </View>
      <Drawing
        said={`${label}. ${rows.map((r) => `${r.said}: ${saidOf(r)}`).join('. ')}`}
        draw={(room) => {
          const laid = laySigns(roomOf(room), data);
          return { height: laid.height, under: <Shapes of={laid.under} />, over: <Shapes of={laid.over} />, labels: placed(laid.places, words, () => true) };
        }}
      />
    </View>
  );
}

/** One mark and what it is, over the drawing it is in. */
function Meaning({ children, words }: { children: ReactNode; words: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      {children}
      <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
        {words}
      </Words>
    </View>
  );
}

/** One milestone and its date: on its way there, or reached after it with a red tick a day. */
export function Reach({ from, due, on, today }: ReachProps) {
  const axis = useAxisWords(today ?? from);
  const roomOf = useWorkRoom();
  const data = { start: dayNumber(from), due: dayNumber(due.on), ...(on ? { on: dayNumber(on.on) } : {}), ...(today ? { today: dayNumber(today) } : {}) };
  const words = (key: string): ReactNode =>
    key === 'due' || key === 'on' ? (
      <Words as="small" weight={key === 'on' ? '600' : undefined} tone={key === 'on' || !on ? 'ink' : 'mute'} piece>
        {key === 'on' ? on?.words : due.words}
      </Words>
    ) : (
      axis(key)
    );
  return (
    <Drawing
      said={[due.words, on?.words].filter(Boolean).join('. ')}
      draw={(room) => {
        const laid = layReach(roomOf(room), data);
        return { height: laid.height, over: <Shapes of={laid.shapes} />, labels: placed(laid.places, words, () => true) };
      }}
    />
  );
}
