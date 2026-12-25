/** The two drawings of a sprint's points: what is left day by day, and what each sprint finished. Both are on one scale, and each can be read as a list. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { layBurn, layPast, type BurnData, type PointsLayout, type PointsScale } from '@almodeer/charts';
import type { Burndown } from '@almodeer/domain';
import { burndownListRows, burndownTextEquivalent, burndownTitle, velocityListRows, velocityTitle, type CountUnitWord, type SprintPageWords } from '@almodeer/i18n';
import { Drawing, type Label, type Room } from '../drawings/Drawing';
import { placed, useWorkRoom } from '../drawings/chain/shared';
import { Shapes } from '../drawings/Shapes';
import { useLook } from '../kit/look';
import { Act } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';

/** At this text size a drawing keeps its marks and figures, and the rest of its words stand under it. */
export const LARGE = 1.6;

export function useTall(): number {
  const { layout, scale } = useLook();
  return (layout === 'phone' ? 250 : 330) * Math.min(1.2, scale);
}

/** A part with a drawing: its name, the drawing or its list, and what the drawing had no room to say. */
export function Drawn({ name, rows, under, children }: { name: string; rows: readonly string[]; under?: ReactNode; children: ReactNode }) {
  const { m } = useLook();
  const [list, setList] = useState(false);
  const w = m.rituals.charts;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16 }}>
        <Words weight="600" heading={2} balance={false}>
          {name}
        </Words>
        {rows.length ? (
          <Act small said={`${list ? w.showChart : w.showList}: ${name}`} onPress={() => setList(!list)}>
            {list ? w.showChart : w.showList}
          </Act>
        ) : null}
      </View>
      {list ? (
        <View role="list" aria-label={name} style={{ gap: 2 }}>
          {rows.map((row) => (
            <View key={row} role="listitem">
              <Words as="note">{row}</Words>
            </View>
          ))}
        </View>
      ) : (
        children
      )}
      {under}
    </View>
  );
}

const Note = ({ children, tone = 'mute' }: { children: string; tone?: 'mute' | 'ink' | 'lateInk' }) => (
  <Words as="note" tone={tone} weight={tone === 'lateInk' ? '600' : undefined}>
    {children}
  </Words>
);

export type Burn = Pick<Burndown, 'case' | 'number' | 'unit' | 'days' | 'left' | 'start' | 'now' | 'added' | 'addedTotal' | 'ideal' | 'daysToGo' | 'done' | 'scope' | 'late' | 'unestimated'>;

/** The figures as the layout takes them. `days` gets the days after the last while the sprint stays open. */
export function burnDataOf(b: Burn): BurnData & { all: string[] } {
  const all = [...b.days, ...b.left.map(({ day }) => day).filter((day) => !b.days.includes(day))];
  const running = b.now !== null;
  const today = running ? b.left.length : null;
  const after = Math.max(0, b.left.length + (running ? 1 : 0) - b.days.length);
  return {
    all,
    days: b.days.length,
    after,
    start: b.start,
    remaining: b.left.map((day) => day.left),
    added: b.added.map(({ day, amount }) => ({ day: Math.max(0, all.includes(day) ? all.indexOf(day) : b.left.length), amount })),
    now: b.now,
    today,
    steady: b.ideal,
  };
}

/** What is left, day by day, over the line of a steady pace. `told`: the page's title says already how it ended. */
export function LeftDrawing({ b, w, today, endsOn, scale, told = false }: { b: Burn; w: SprintPageWords; today: string; endsOn: string; scale: PointsScale; told?: boolean }) {
  const { locale, scale: text } = useLook();
  const roomOf = useWorkRoom();
  const title = w.left.title[b.unit];
  const said = burndownTitle(locale, b, endsOn);
  const data = burnDataOf(b);
  const gap = b.now === null || b.ideal === null ? 0 : Math.round(b.now - b.ideal);
  const behind = gap === 0 ? null : w.count((gap > 0 ? w.left.behind : w.left.ahead)[b.unit], Math.abs(gap));
  if (b.case === 'no_items' || b.case === 'not_started')
    return (
      <Drawn name={title} rows={[]}>
        <Note>{b.case === 'no_items' ? w.left.noItems : said}</Note>
      </Drawn>
    );
  const words = (key: string): ReactNode => {
    const [kind, at] = key.split(':') as [string, string | undefined];
    if (kind === 'mark')
      return (
        <Words as="small" tone="mute" figures>
          {w.n(Number(at))}
        </Words>
      );
    if (kind === 'day') {
      const i = Number(at);
      const day = data.all[i];
      if (!day) return null;
      const whole = i === 0 || i === data.all.length - 1 || day.endsWith('-01') || (data.all.length > 3 && !data.all[i - 1]);
      return (
        <Words as="small" tone="mute" piece>
          {whole || text > 1.25 ? w.day(day) : w.n(Number(day.slice(8)))}
        </Words>
      );
    }
    if (kind === 'today')
      return (
        <Words as="small" weight="600" tone="today" piece>
          {w.left.today}
        </Words>
      );
    if (kind === 'left')
      return (
        <Words as="note" weight="600" piece>
          {w.fill(w.left.left, { n: w.n(b.now ?? 0) })}
        </Words>
      );
    if (kind === 'gap' && behind)
      return text >= LARGE ? null : (
        <Words as="note" weight="600">
          {behind}
        </Words>
      );
    if (kind === 'added') {
      const amount = data.added.filter(({ day }) => day === Number(at)).reduce((sum, x) => sum + x.amount, 0);
      return (
        <Words as="small" tone="mute" piece>
          {w.amount(w.left.added, b.unit, amount)}
        </Words>
      );
    }
    if (kind === 'steady')
      return (
        <Words as="small" tone="mute" piece>
          {w.left.steady}
        </Words>
      );
    return null;
  };
  return (
    <Drawn
      name={title}
      rows={burndownListRows(locale, b, today)}
      under={
        <View style={{ gap: 2 }}>
          {b.case === 'past_end' || (b.case === 'closed' && !told) || b.case === 'nothing_left' ? <Note tone={b.late ? 'lateInk' : 'ink'}>{said}</Note> : null}
          {b.unestimated > 0 ? <Note>{w.count(w.left.unsized, b.unestimated)}</Note> : null}
        </View>
      }
    >
      <Chart
        lines={{ gap: behind }}
        said={burndownTextEquivalent(locale, b, today)}
        lay={(room) => layBurn(roomOf(room), data, scale)}
        words={words}
      />
    </Drawn>
  );
}

export interface PastBar {
  number: number;
  name: string;
  planned: number | null;
  done: number;
  /** Where it opens. The sprint that runs is on this page already. */
  href?: string;
}

/** What each sprint finished, in the outline of what was planned. A bar opens its sprint. */
export function PastDrawing({ bars, average, unit, w, scale, most = 460 }: { bars: readonly PastBar[]; average: number | null; unit: CountUnitWord; w: SprintPageWords; scale: PointsScale; most?: number }) {
  const { locale, scale: text } = useLook();
  const roomOf = useWorkRoom();
  if (!bars.length)
    return (
      <Drawn name={w.left.past} rows={[]}>
        <Note>{w.left.noPast}</Note>
      </Drawn>
    );
  const closed = bars.filter((b) => b.href);
  const known = { case: closed.length < 3 ? ('too_few' as const) : ('measured' as const), unit, closed: closed.length, lastThree: closed.slice(-3).map((b) => b.done), average };
  const words = (key: string): ReactNode => {
    if (key === 'average')
      return (
        <Words as="small" weight="600">
          {w.fill(w.left.average, { n: w.n(average ?? 0) })}
        </Words>
      );
    const [kind, at] = key.split(':') as [string, string];
    const bar = bars[Number(at)]!;
    if (kind === 'done')
      return (
        <Words as="note" weight="600" figures tone={bar.done > 0 ? 'paper' : 'ink'}>
          {w.n(bar.done)}
        </Words>
      );
    if (kind === 'planned')
      return (
        <Words as="small" tone="mute" piece>
          {Number(at) === bars.length - 1 ? w.fill(w.left.planned, { n: w.n(bar.planned!) }) : w.n(bar.planned!)}
        </Words>
      );
    return (
      <Words as="small" tone={bar.href ? 'mute' : 'ink'} weight={bar.href ? '500' : '600'} piece>
        {w.sprint({ number: bar.number, name: null })}
      </Words>
    );
  };
  return (
    <View style={{ maxWidth: most }}>
      <Drawn name={w.left.past} rows={velocityListRows(locale, { unit, sprints: bars })} under={text >= LARGE ? <Note>{w.left.outline}</Note> : null}>
        <Chart
          lines={{ average: average === null ? null : w.fill(w.left.average, { n: w.n(average) }) }}
          said={`${velocityTitle(locale, known)} ${w.left.outline}`}
          lay={(room) => layPast(roomOf(room), bars, average, scale)}
          words={words}
          bare={(key) => key.startsWith('done:')}
          press={(laid) =>
            laid.bars.map((at, i) => {
              const { href, number, name } = bars[i]!;
              if (!href) return null;
              const across = Math.max(44, at.w);
              const tall = Math.max(44, at.h);
              return <Target key={number} to={{ href }} aria-label={w.fill(w.left.openSprint, { sprint: name })} style={{ position: 'absolute', start: Math.max(0, at.x - (across - at.w) / 2), top: at.y + at.h - tall, width: across, height: tall }} />;
            })
          }
        />
      </Drawn>
    </View>
  );
}

/** A drawing of points. What it had no room for stands on lines of its own at its foot. */
function Chart<Laid extends PointsLayout>({ said, lay, words, lines, press, bare }: { said: string; lay: (room: Room) => Laid; words: (key: string) => ReactNode; lines: Record<string, string | null>; press?: (laid: Laid) => ReactNode; bare?: (key: string) => boolean }) {
  const { scale } = useLook();
  return (
    <Drawing
      said={said}
      draw={(room) => {
        const laid = lay(room);
        let height = laid.height;
        const labels: Label[] = placed(laid.places, words).map((label) => (bare?.(label.key) ? { ...label, bare: true } : label));
        for (const [key, line] of Object.entries(lines)) {
          if (!line || !(laid.unsaid.includes(key) || (scale >= LARGE && key === 'gap'))) continue;
          labels.push({
            key: `foot:${key}`,
            s: 0,
            y: height + 4,
            w: room.width,
            words: (
              <Words as="note" weight="600">
                {line}
              </Words>
            ),
          });
          height += 4 + (room.sizeOf(`foot:${key}`)?.height ?? 22);
        }
        return { height, under: <Shapes of={laid.shapes} />, labels, press: press?.(laid) };
      }}
    />
  );
}
