import { View } from 'react-native';
import { layLoad } from '@almodeer/charts';
import { formatNumber, type TeamPageWords } from '@almodeer/i18n';
import { Say } from '../commitments/page/Say';
import { Drawing } from '../drawings/Drawing';
import { Shapes } from '../drawings/Shapes';
import { Act, useLook, Words } from '../kit';
import { weeksOf, type LoadPerson, type Workload } from '../tasks/weeks';
import { daysIn, leftOut, overOf } from './view';

/** A day's height, and the most eight weeks take: they are read as one shape. */
const DAY = 5.4;
const WIDEST = 380;
/** How many weeks apart the ones are that say their date. */
const APART = 2;

/** The dates over the weeks, and the days their dotted line stands at. */
export function WeeksHead({ of, w }: { of: Workload; w: TeamPageWords }) {
  return (
    <View aria-hidden style={{ maxWidth: WIDEST, gap: 2 }}>
      <Words as="small" tone="mute">
        {w.lineOf(daysIn(of.weeks))}
      </Words>
      <View style={{ flexDirection: 'row' }}>
        {of.weeks
          .filter((_, i) => i % APART === 0)
          .map(({ start }) => (
            <View key={start} style={{ width: `${(APART / of.weeks.length) * 100}%` }}>
              <Words as="small" tone="mute" piece>
                {w.shortDay(start)}
              </Words>
            </View>
          ))}
      </View>
    </View>
  );
}

export const NothingPlanned = ({ w }: { w: TeamPageWords }) => (
  <Words as="note" tone="mute">
    {w.weeks.none}
  </Words>
);

/** Somebody's planned work in the weeks ahead, or that there is none: an empty chart would read as free time. What is over the days there are is said in words, never in a colour. */
export function Weeks({ of, starts, tasks, today, told = false, w, onTask }: { of: LoadPerson; starts: readonly string[]; tasks: Parameters<typeof leftOut>[0]; today: string; /** The page has said already that they are too full. */ told?: boolean; w: TeamPageWords; onTask: (id: string) => void }) {
  const { letters, locale } = useLook();
  const weeks = weeksOf(of);
  const over = overOf(weeks, starts);
  const [first, ...rest] = leftOut(tasks, of.personId, today);
  return (
    <View style={{ gap: 6 }}>
      {weeks.some((week) => week.days > 0) ? (
        <View style={{ maxWidth: WIDEST }}>
          <Drawing
            said={w.saidOf(of.name, weeks.map((week, i) => ({ on: starts[i]!, planned: week.days, there: week.line })))}
            draw={({ width }) => {
              const { height, shapes, counts, pitch } = layLoad(weeks, { width, unit: DAY, count: letters('small').lineHeight + 1 });
              return {
                height,
                over: <Shapes of={shapes} />,
                labels: counts.map(({ days, x, y }) => ({
                  key: String(x),
                  s: x,
                  y,
                  w: pitch,
                  a: 'mid' as const,
                  bare: true,
                  silent: true,
                  words: (
                    <Words as="small" weight="600" figures piece>
                      {formatNumber(locale, days)}
                    </Words>
                  ),
                })),
              };
            }}
          />
        </View>
      ) : (
        <NothingPlanned w={w} />
      )}
      {over && !told ? <Words as="small">{w.overOf(over)}</Words> : null}
      {first ? (
        <View>
          <Words as="note" weight="600" record>
            {first.name}
          </Words>
          <Words as="note">{first.late ? <Say of={[{ words: w.lateOf(first.late), tone: 'late', strong: true }, { words: w.weeks.late }]} /> : w.weeks.undated}</Words>
          {rest.length ? (
            <Words as="note" tone="mute">
              {w.moreOf(rest.length)}
            </Words>
          ) : null}
          <View style={{ alignItems: 'flex-start' }}>
            <Act small said={w.actOf(w.weeks.again, first.name)} onPress={() => onTask(first.id)}>
              {w.weeks.again}
            </Act>
          </View>
        </View>
      ) : null}
    </View>
  );
}
