import { useState } from 'react';
import { View } from 'react-native';
import { formatDate, formatNumber, partsWords } from '@almodeer/i18n';
import { corners, growthOf } from '@almodeer/tokens';
import { isWeb } from '../../ui/web';
import { OWN_INKS } from '../edge';
import { useLook } from '../look';
import { Target } from '../Target';
import { Words } from '../Words';
import type { DayChoiceProps } from './contract';
import { daysToChoose, moveDay, weekdayOf } from './days';
import type { KeyPress } from './Floating';
import { Gauge, useWidths } from './Gauge';

/** The most it needs: past this the days stand too far apart to read as weeks. */
const WIDEST = 420;
const GAP = 2;

/**
 * One day of the next weeks, a week to a line and each day a target of 44. It is one stop for the keyboard, and the
 * arrows go from day to day. The names of the days grow shorter as letters grow, so seven of them always fit.
 */
export function DayChoice({ label, today, chosen, onChoose, weeks, row = false, calendar }: DayChoiceProps) {
  const { c, layout, locale, rtl, scale } = useLook();
  const say = partsWords(locale);
  const [room, setRoom] = useState(0);
  const names = [say.week.long, say.week.short, say.week.letter] as const;
  const { widths, measure } = useWidths(14);
  const days = daysToChoose(today, { weeks, row });
  const stop = chosen && days.includes(chosen) ? chosen : today;
  const cell = (Math.min(WIDEST, room) - GAP * 6) / 7;
  const fits = (from: number) => !!widths && widths.slice(from, from + 7).every((w) => w + 3 <= cell);
  const heads = !widths || !room || fits(0) ? names[0] : fits(7) ? names[1] : names[2];
  const keys = (e: KeyPress & { currentTarget: unknown }) => {
    const at = (document.activeElement as HTMLElement | null)?.dataset.day;
    const next = at ? moveDay(e.key, at, days, rtl) : null;
    if (next === null) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus();
  };
  return (
    <View role="radiogroup" aria-label={label} onLayout={(e) => setRoom(e.nativeEvent.layout.width)} {...(isWeb ? ({ onKeyDown: keys } as object) : null)} style={{ maxWidth: WIDEST, gap: GAP }}>
      <Gauge
        measure={measure}
        of={[...names[0], ...names[1]].map((name, i) => (
          <Words key={i} as="small" piece>
            {name}
          </Words>
        ))}
      />
      <View aria-hidden style={{ flexDirection: 'row', gap: GAP }}>
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={{ flex: 1, minWidth: 0, alignItems: 'center', paddingBottom: 4 }}>
            <Words as="small" tone="mute" piece>
              {heads[row ? weekdayOf(days[i]!) : i]}
            </Words>
          </View>
        ))}
      </View>
      {Array.from({ length: Math.ceil(days.length / 7) }, (_, week) => (
        <View key={week} style={{ flexDirection: 'row', gap: GAP }}>
          {days.slice(week * 7, week * 7 + 7).map((day, i) => {
            if (day === null) return <View key={i} style={{ flex: 1 }} />;
            const on = day === chosen;
            // A finger rests on nothing, so on a phone a filled day is always the one that was chosen.
            const rested = (hovered: boolean) => hovered && layout !== 'phone';
            const off = !calendar.isWorkday(day);
            const first = day.endsWith('-01') && day !== today;
            return (
              <Target
                key={day}
                to={{ onPress: () => onChoose(day) }}
                role="radio"
                aria-checked={on}
                aria-label={say.wholeDay(day)}
                tabIndex={day === stop ? 0 : -1}
                {...(isWeb ? ({ dataSet: { day } } as object) : null)}
                style={({ hovered }) => ({ flex: 1, minWidth: 0, height: 44 * Math.max(1, growthOf('body', scale) * 0.9), alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, backgroundColor: on ? c.ink : rested(hovered) ? c.hover : 'transparent', ...(on ? OWN_INKS : null) })}
              >
                <Words as="body" tight weight={off && !on ? '400' : '600'} tone={on ? 'paper' : off ? 'mute' : 'ink'} figures piece>
                  {formatNumber(locale, Number(day.slice(8)))}
                </Words>
                {first ? (
                  <Words as="small" tone={on ? 'paper' : 'mute'} piece>
                    {formatDate(locale, day, 'month')}
                  </Words>
                ) : null}
                {day === today && !on ? <View style={{ position: 'absolute', bottom: 5, width: 14, height: 2, borderRadius: 1, backgroundColor: c.today }} /> : null}
              </Target>
            );
          })}
        </View>
      ))}
    </View>
  );
}
