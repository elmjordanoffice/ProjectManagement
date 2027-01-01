/** The burndown: what is left on the sprint's days, what each sprint finished, what is still open and what waits for its answer. */
import { useMemo } from 'react';
import { View } from 'react-native';
import { useLook } from '../kit/look';
import { usePage } from '../kit/Page';
import { Row, Rows } from '../kit/parts';
import { Words } from '../kit/Words';
import { LEVEL } from '../tasks/pieces';
import type { SprintPage } from './data';
import { AcceptBox, Kept, NameOf, OwnersOf, SaidOf, SizeRow } from './pieces';
import { burnDataOf, LeftDrawing, PastDrawing, useTall, type PastBar } from './Points';
import type { Item, Work } from './useWork';

/** The sprints that closed and, where it is counted the same way, the one that runs, as the drawing takes them. */
export function barsOf(page: Pick<SprintPage, 'velocity' | 'count' | 'sprint' | 'past'>, name: (s: { number: number; name: string | null }) => string): PastBar[] {
  const { velocity, count, sprint, past } = page;
  const known = new Map(past.map((s) => [s.number, s]));
  const bars: PastBar[] = velocity.sprints.map((s) => ({ number: s.number, name: name(known.get(s.number) ?? { number: s.number, name: null }), planned: s.planned, done: s.done, href: `/run/sprint/${s.number}` }));
  if (!sprint || !count || count.unit !== velocity.unit) return bars;
  return [...bars, { number: sprint.number, name: name(sprint), planned: count.planned, done: count.done }];
}

export function LeftView({ page, data }: { page: Work; data: SprintPage & { retrospective: boolean; records: boolean } & { sprint: NonNullable<SprintPage['sprint']>; burndown: NonNullable<SprintPage['burndown']> } }) {
  const { w, items, today, phone } = page;
  const { wide: beside } = usePage();
  const { burndown, sprint, velocity } = data;
  const bars = useMemo(() => barsOf(data, w.sprint), [data, w]);
  const height = useTall();
  const reached = (more: readonly PastBar[]) => {
    const { start, remaining, now, added } = burnDataOf(burndown);
    const grown = added.reduce((sum, { amount }) => sum + amount, start);
    return Math.max(1, grown, now ?? 0, ...remaining, ...more.flatMap((b) => [b.planned ?? 0, b.done]));
  };
  // Both count the same thing, so a point is as tall in one as in the other.
  const same = velocity.unit === burndown.unit;
  const most = reached(same ? bars : []);
  const other = Math.max(1, ...bars.flatMap((b) => [b.planned ?? 0, b.done]));
  const open = items.filter((i) => i.status !== 'done').sort((a, b) => (b.estimate ?? 0) - (a.estimate ?? 0));
  return (
    <View style={{ gap: phone ? 34 : 26, paddingTop: phone ? 8 : 0 }}>
      <View style={beside ? { flexDirection: 'row', alignItems: 'flex-start', gap: 40 } : { gap: 34 }}>
        <View style={beside ? { flex: 1, minWidth: 0 } : null}>
          <LeftDrawing b={burndown} w={w} today={today} endsOn={sprint.endsOn} scale={{ most, height }} />
        </View>
        <View style={beside ? { width: 356 } : null}>
          <PastDrawing bars={bars} average={velocity.average} unit={velocity.unit} w={w} scale={{ most: same ? most : other, height }} />
        </View>
      </View>
      <Records data={data} w={w} />
      {items.length ? (
        <View>
          <Words weight="600" heading={2} balance={false} style={{ marginBottom: 6 }}>
            {w.left.open}
          </Words>
          {open.length ? <ItemRows items={open} page={page} label={w.left.open} column /> : <Words tone="mute">{w.left.allDone}</Words>}
        </View>
      ) : null}
      <AcceptBox page={page} />
    </View>
  );
}

/** From these widths of the page a line of items has its points, its name and one more column, and then a column for who has it and one for where it stands. Under the first it all stands under the points. */
const COLUMNS = { three: 628, four: 880 };

/** Items one under the other: points, the whole name, who has it, and where it stands: its column, or on a past sprint's page where it went. */
export function ItemRows({ items, page, label, column = false, went, on }: { items: readonly Item[]; page: Pick<Work, 'w' | 'voices' | 'openItem' | 'columns'>; label: string; column?: boolean; went?: (item: Item) => string; /** The past sprint whose page this is, by number. */ on?: number }) {
  const { c, scale } = useLook();
  const room = usePage().width / scale;
  const { w, columns } = page;
  const wide = room >= COLUMNS.three;
  // Without room for four columns, who has it and where it stands share the last one, and the name keeps its own.
  const shares = wide && room < COLUMNS.four;
  return (
    <View role="list" aria-label={label}>
      {items.map((item, i) => {
        const at = column ? columns.find((x) => x.id === item.columnId) : undefined;
        const place = at ? w.column(at) : went?.(item);
        const where = place ? (
          <Words as="note" tone="mute" align="end" piece>
            {place}
          </Words>
        ) : null;
        return (
          <View key={item.id} role="listitem" style={[{ borderTopWidth: i || column ? 1 : 0, borderColor: c.hair, paddingVertical: 10 }, wide ? { flexDirection: 'row', alignItems: 'center', gap: 20, minHeight: 56 } : { gap: 6 }]}>
            <View style={wide ? { width: 172 } : null}>
              <SizeRow item={item} w={w} kept={!wide} on={on} />
            </View>
            <View style={[LEVEL, wide ? { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 } : null]}>
              <NameOf item={item} page={page} large />
              {wide ? <Kept item={item} w={w} on={on} /> : null}
            </View>
            <View style={shares ? { width: 216, gap: 4, alignItems: 'flex-start' } : wide ? { width: 190 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <OwnersOf names={item.owners} page={page} />
              {wide && !shares ? null : where}
              {column && shares ? <SaidOf item={item} page={page} /> : null}
            </View>
            {/* Where it stands, and under it what its owner last said, in the words and whose they are. A past sprint's lists keep one line of columns. */}
            {wide && !shares && (column || on !== undefined) ? (
              <View style={{ width: 216, alignItems: 'flex-end' }}>
                {where}
                {column ? <SaidOf item={item} page={page} /> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** The review and the retrospective: two lines from the sprint's last day, and for as long as it is kept. The retrospective is the team's alone. */
export function Records({ data, w, always = false }: { data: { today: string; sprint: { number: number; endsOn: string; recorded: { review: boolean; retrospective: boolean } }; retrospective: boolean; /** Whether the reader may record the review, or only read it. */ records: boolean }; w: Work['w']; always?: boolean }) {
  const { sprint, today, retrospective, records: may } = data;
  const { recorded, number } = sprint;
  if (!always && today < sprint.endsOn && !recorded.review && !recorded.retrospective) return null;
  const { records } = w;
  return (
    <Rows label={w.page}>
      <Row plain name={<>{recorded.review || !may ? records.openReview : records.review}</>} caret open={{ href: `/run/sprint/${number}/review` }} />
      {retrospective ? <Row plain name={<>{recorded.retrospective ? records.openRetrospective : records.retrospective}</>} caret open={{ href: `/run/sprint/${number}/retrospective` }} /> : null}
    </Rows>
  );
}
