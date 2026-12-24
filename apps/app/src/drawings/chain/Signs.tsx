import type { ReactNode } from 'react';
import { dayNumber, layReach, laySigns } from '@almodeer/charts';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { ReachProps, SignsProps } from './contract';
import { monthOf, placed, useAxisWords, useWorkRoom } from './shared';

/** When the first sign of each piece of work came: the two weeks before its date, its date, and the day the sign was given. */
export function Signs({ today, now, label, from, to, rows, noSign }: SignsProps) {
  const { locale } = useLook();
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const data = {
    rows: rows.map((r) => ({ id: r.id, due: dayNumber(r.on), sign: r.sign && dayNumber(r.sign.on), milestone: r.milestone, open: r.open })),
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
    return (
      row.sign && (
        <Words as="note">
          <Words weight="600">{row.sign.kind}</Words>
          {row.sign.rest}
        </Words>
      )
    );
  };
  return (
    <Drawing
      said={`${label}. ${rows.map((r) => `${r.said}: ${r.sign ? r.sign.kind + r.sign.rest : noSign}`).join('. ')}`}
      draw={(room) => {
        const laid = laySigns(roomOf(room), data);
        return { height: laid.height, under: <Shapes of={laid.under} />, over: <Shapes of={laid.over} />, labels: placed(laid.places, words, () => true) };
      }}
    />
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
