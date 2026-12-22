import type { ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, layWait } from '@almodeer/charts';
import type { Span } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { WaitProps } from './contract';
import { monthOf, placed, useAxisWords, useChainWords, useWorkRoom } from './shared';

const stretch = ([from, to]: Span) => [dayNumber(from), dayNumber(to)] as const;

/** What an answer does to a promised date, if it comes in time and if it takes as long as last time. */
export function Wait({ today, what, due, clause, rows }: WaitProps) {
  const { locale, scale } = useLook();
  const say = useChainWords(today);
  const roomOf = useWorkRoom();
  const axis = useAxisWords(today);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const landsOf = (r: (typeof rows)[number]) => r.work.over[1];
  const first = rows[0];
  const last = rows[rows.length - 1];
  const saves = first && last ? dayNumber(landsOf(last)) - dayNumber(landsOf(first)) : 0;
  const standsOf = (r: (typeof rows)[number]) => say.stands(dayNumber(landsOf(r)) - dayNumber(due));
  const data = {
    today: dayNumber(today),
    due: dayNumber(due),
    rows: rows.map((r) => ({ id: r.id, wait: r.wait ? stretch(r.wait.over) : null, idle: r.idle ? stretch(r.idle.over) : null, work: stretch(r.work.over) })),
    saves: saves > 0,
    monthName: monthOf(locale),
  };
  // Large text wraps the date's two lines, and they then start at one edge.
  const loose = scale >= 1.25;

  const words = (key: string): ReactNode => {
    if (key === 'due')
      return (
        <View style={{ alignItems: loose ? 'flex-start' : 'center' }}>
          <Words as="note" weight="600" align={loose ? 'start' : 'center'}>
            {say.waitDue(what, due)}
          </Words>
          {clause ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: loose ? 'flex-start' : 'center' }}>
              <Words as="small" tone="mute">
                {`${say.inClause(clause.on).trimEnd()}\u00A0`}
              </Words>
              {clause.source}
            </View>
          ) : null}
        </View>
      );
    if (key === 'saves')
      return (
        <Words as="small" weight="600" piece>
          {say.moved(saves)}
        </Words>
      );
    const at = key.indexOf(':');
    const row = byId.get(key.slice(at + 1));
    const quiet = (said: string, align: 'start' | 'center' = 'center') => (
      <Words as="small" tone="mute" align={align} balance>
        {said}
      </Words>
    );
    switch (row ? key.slice(0, at) : null) {
      case 'head':
        return (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 }}>
            <Words as="note" weight="600">
              {row!.words}
            </Words>
            {row!.source}
          </View>
        );
      case 'idle':
        return row!.idle && quiet(row!.idle.words, 'start');
      case 'wait':
        return row!.wait && quiet(row!.wait.words);
      case 'work':
        return quiet(say.workingDays(row!.work.days));
      case 'lands': {
        const stands = standsOf(row!);
        return (
          <View>
            <Words as="note" weight="600" align="center" piece>
              {say.date(landsOf(row!))}
            </Words>
            <Words as="note" tone={stands.late ? 'lateInk' : 'mute'} align="center" piece>
              {stands.words}
            </Words>
          </View>
        );
      }
      default:
        return axis(key);
    }
  };

  return (
    <Drawing
      said={say.waitSaid(what, due, rows.map((r) => ({ words: r.words, on: landsOf(r), stands: standsOf(r).words })))}
      draw={(room) => {
        const laid = layWait(roomOf(room), data);
        return { height: laid.height, under: <Shapes of={laid.under} />, over: <Shapes of={laid.over} />, labels: placed(laid.places, words) };
      }}
    />
  );
}
