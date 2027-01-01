import type { ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, laySlips } from '@almodeer/charts';
import { landsWords, ownDay, partsWords } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Act } from '../../kit/parts/Buttons';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { ContractDay, SlipsProps } from './contract';
import { monthOf, placed, useAxisWords, useWorkRoom } from './shared';

const numbered = (on: string | null | undefined): number | null => (on ? dayNumber(on) : null);

/** Several of the contract's dates: each promised day, the day it lands and the red between them, on one calendar. */
export function Slips({ today, label, dates, onList }: SlipsProps) {
  const { locale, rtl } = useLook();
  const say = landsWords(locale, today);
  const axis = useAxisWords(today);
  const roomOf = useWorkRoom();
  const byId = new Map(dates.map((d) => [d.id, d]));
  const between = (d: ContractDay) => (d.delivered ? null : d.lands && !d.met ? say.fromTo(d.due, d.lands) : null);
  const rows = dates.map((d) => ({ id: d.id, due: dayNumber(ownDay(d.due)), or: numbered(d.due.or), lands: d.met || d.delivered ? null : numbered(d.lands), delivered: d.met ? null : numbered(d.delivered?.on), met: d.met ? dayNumber(d.metOn ?? ownDay(d.due)) : null }));

  return (
    <Drawing
      said={`${label}. ${dates.map((d) => say.named(d.name, [between(d)?.said ?? '', say.dateStands(d).words, d.note ?? ''])).join('. ')}`}
      draw={(room) => {
        const laid = laySlips(roomOf(room), { today: dayNumber(today), rows, monthName: monthOf(locale) });
        const words = (key: string): ReactNode => {
          if (key === 'more')
            return (
              <Act small onPress={onList}>
                {partsWords(locale).more(laid.left)}
              </Act>
            );
          const d = key.startsWith('row:') && byId.get(key.slice(4));
          if (!d) return axis(key);
          const way = between(d);
          const stands = say.dateStands(d);
          return (
            <View style={{ width: room.width }}>
              <Words as="note" weight="500" record>
                {d.name}
              </Words>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 14 }}>
                {way ? (
                  <Words as="note" tone="mute">
                    {`${way.from} ${rtl ? '←' : '→'} ${way.to}`}
                  </Words>
                ) : null}
                <Words as="note" weight={stands.late ? '600' : undefined} tone={stands.late ? 'lateInk' : way ? 'ink' : 'mute'}>
                  {stands.words}
                </Words>
              </View>
              {d.note ? (
                <Words as="small" tone="mute">
                  {d.note}
                </Words>
              ) : null}
            </View>
          );
        };
        return { height: laid.height, under: <Shapes of={laid.under} />, over: <Shapes of={laid.over} />, labels: placed(laid.places, words, (key) => key !== 'more') };
      }}
    />
  );
}
