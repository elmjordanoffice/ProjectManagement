import type { ReactNode } from 'react';
import { View } from 'react-native';
import { layLoad, worstRun, type LoadWeek } from '@almodeer/charts';
import { healthPageWords, interpolate, overWeeks, weekOver } from '@almodeer/i18n';
import { Drawing, Face, Shapes } from '../drawings';
import { useLook, Words } from '../kit';
import { PARTY_SIDE } from '../lib/partySide';
import { initialsOf } from '../ui/initials';
import type { Load } from './contract';

/** A day of work, tall. */
const DAY = 5;
/** The widest a week is drawn. */
const WEEK = 44;

export interface HeldProps {
  today: string;
  load: Pick<Load, 'weeks'>;
  people: Load['people'];
}

/** Whoever has more work than days: each one's weeks, with what is over the week's own days standing on it, hatched. It measures the plan, so the plan's order is theirs. */
export function Held({ today, load, people }: HeldProps) {
  const { locale, layout, scale } = useLook();
  const w = healthPageWords(locale).load;
  const stacked = layout === 'phone' || scale >= 1.6;
  const { weeks } = load;
  const most = weeks.length * WEEK;
  return (
    <View testID="health-load" style={{ marginTop: 8, gap: 20, maxWidth: 640 }}>
      {stacked ? null : (
        <Beside first={null} close>
          <Weeks starts={weeks.map(({ start }) => start)} most={most} />
        </Beside>
      )}
      <View role="list" style={{ gap: 20 }}>
        {people.map((person) => {
          const held: LoadWeek[] = person.cells.map(({ assignedDays, capacityDays }) => ({ days: assignedDays, line: capacityDays }));
          const over = held.filter(({ days, line }) => days > line).length;
          const run = worstRun(held);
          const worst = run && { days: held[run.from]!.days, line: held[run.from]!.line, starts: weeks[run.from]!.start };
          const said = overWeeks({ locale, today }, over, worst) ?? '';
          return (
            <View key={person.personId} role="listitem">
              <Beside
                stacked={stacked}
                first={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <Face initials={initialsOf(person.name)} side={PARTY_SIDE[person.partyKind]} size="small" />
                    <Words weight="600" record style={{ flex: 1 }}>
                      {person.name}
                    </Words>
                  </View>
                }
              >
                <View style={{ maxWidth: most }}>
                  <Drawing
                    said={interpolate(w.said, { name: person.name, over: said })}
                    draw={({ width }) => {
                      const { height, shapes } = layLoad(held, { width, unit: DAY });
                      return { height, under: <Shapes of={shapes} />, labels: [] };
                    }}
                  />
                </View>
                <View aria-hidden>
                  <Words as="small" tone="mute" style={{ marginTop: 4 }}>
                    {said}
                  </Words>
                </View>
              </Beside>
            </View>
          );
        })}
      </View>
      <Words as="note" tone="mute" style={{ maxWidth: 560 }}>
        {w.settles}
      </Words>
    </View>
  );
}

/** Who it is, and at the end their weeks, or under them where they have no room beside each other. */
function Beside({ first, stacked = false, close = false, children }: { first: ReactNode; stacked?: boolean; close?: boolean; children: ReactNode }) {
  if (stacked)
    return (
      <View style={{ gap: 8 }}>
        {first}
        <View>{children}</View>
      </View>
    );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, marginBottom: close ? -14 : 0 }}>
      <View style={{ flex: 1, minWidth: 0 }}>{first}</View>
      <View style={{ flex: 1.7, minWidth: 0 }}>{children}</View>
    </View>
  );
}

/** The day each week starts, over the columns: every second one, or fewer where the letters are large. A drawing's sentence says the week that matters. */
function Weeks({ starts, most }: { starts: readonly string[]; most: number }) {
  const { locale, scale } = useLook();
  const each = scale >= 1.25 ? 4 : 2;
  return (
    <View aria-hidden style={{ flexDirection: 'row', maxWidth: most }}>
      {starts
        .filter((_, i) => i % each === 0)
        .map((start) => (
          <View key={start} style={{ flex: 1 }}>
            <Words as="small" tone="mute" piece>
              {weekOver(locale, start)}
            </Words>
          </View>
        ))}
    </View>
  );
}
