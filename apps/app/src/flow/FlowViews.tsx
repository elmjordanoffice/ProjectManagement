/** Work in flow, seen two more ways: whether it is piling up anywhere, and what has been in progress too long. Items, never people. */
import { View } from 'react-native';
import { layPiles } from '@almodeer/charts';
import { flowOverTimeRows, flowOverTimeSoFar, flowOverTimeText, flowOverTimeTitle, itemAgeLine, itemAgeRows, itemAgeTitle, itemAgeValue } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Drawing } from '../drawings/Drawing';
import { placed, useWorkRoom } from '../drawings/chain/shared';
import { Shapes } from '../drawings/Shapes';
import { useLook } from '../kit/look';
import { Loading, NotLoaded } from '../kit/parts';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { Drawn, useTall } from '../sprints/Points';
import type { Work } from '../sprints/useWork';
import { useFlowCharts, type FlowChartsPage } from './data';

type Page = Pick<Work, 'w' | 'openItem' | 'today'>;

export function FlowView({ page, view }: { page: Page; view: 'over-time' | 'age' }) {
  const charts = useFlowCharts();
  if (charts.isError && !charts.data) return <NotLoaded error={charts.error} onRetry={() => void charts.refetch()} />;
  if (!charts.data) return <Loading blocks={view === 'age' ? [{ kind: 'title' }, { kind: 'rows', count: 5 }] : [{ kind: 'title' }, { kind: 'drawing', height: 320 }]} />;
  return view === 'age' ? <Age page={page} data={charts.data} /> : <OverTime page={page} data={charts.data} />;
}

const nameOf = (data: FlowChartsPage, w: Page['w']) => (id: string | null) => {
  const column = data.columns.find((c) => c.id === id);
  return column ? w.column(column) : '';
};

function Answer({ children, note }: { children: string; note?: string }) {
  return (
    <View style={{ gap: 4, maxWidth: 760 }}>
      <Words as="title" heading={2}>
        {children}
      </Words>
      {note ? <Words tone="mute">{note}</Words> : null}
    </View>
  );
}

export function OverTime({ page, data }: { page: Page; data: FlowChartsPage }) {
  const { w } = page;
  const { locale } = useLook();
  const roomOf = useWorkRoom();
  const tall = useTall();
  const { overTime: o } = data;
  const name = nameOf(data, w);
  const title = flowOverTimeTitle(locale, { drawn: o.drawn, growth: o.growth ? { column: name(o.growth.columnId), from: o.growth.from, to: o.growth.to } : null });
  if (!o.drawn) return <Answer note={flowOverTimeSoFar(locale, o.moveDays)}>{title}</Answer>;
  const parts = (counts: readonly number[]) => o.columns.map((c, i) => ({ column: name(c.id), count: counts[i] ?? 0 }));
  const last = o.days.at(-1);
  const words = (key: string) => {
    const [kind, at] = key.split(':') as [string, string];
    if (kind === 'pile')
      return (
        <Words as="note" weight={at === o.growth?.columnId ? '600' : '400'}>
          {`${name(at)} ${w.n(last?.counts[o.columns.findIndex((c) => c.id === at)] ?? 0)}`}
        </Words>
      );
    return (
      <Words as="small" weight={kind === 'today' ? '600' : '400'} tone={kind === 'today' ? 'today' : 'mute'} piece>
        {kind === 'today' ? w.left.today : w.day(at)}
      </Words>
    );
  };
  return (
    <View style={{ gap: 26 }}>
      <Answer>{title}</Answer>
      <Drawn
        name={w.board.perDay}
        rows={flowOverTimeRows(locale, o.days.map((d) => ({ day: d.day, parts: parts(d.counts) })))}
        under={
          <Words as="note" tone="mute">
            {w.flow.overTime.help}
          </Words>
        }
      >
        <Drawing
          said={last ? flowOverTimeText(locale, o.weeks, parts(last.counts)) : title}
          draw={(room) => {
            const laid = layPiles(roomOf(room), { columns: o.columns, days: o.days, emphasis: o.growth?.columnId ?? null, since: o.since, today: data.today }, tall);
            return { height: laid.height, under: <Shapes of={laid.shapes} />, labels: placed(laid.places, words, (key) => !key.startsWith('pile:')) };
          }}
        />
      </Drawn>
    </View>
  );
}

const BAR = 10;

/** One row for each item in progress, the longest first: its bar is its working days, and what is past the line of most finished items is amber and said. */
export function Age({ page, data }: { page: Page; data: FlowChartsPage }) {
  const { w } = page;
  const { locale } = useLook();
  const { age } = data;
  const name = nameOf(data, w);
  const oldest = age.items[0];
  const title = itemAgeTitle(locale, oldest ? { name: oldest.name, days: oldest.days } : null);
  if (!oldest) return <Answer note={w.flow.age.noneBody}>{title}</Answer>;
  const most = Math.max(1, age.line ?? 0, ...age.items.map((i) => i.days));
  return (
    <View style={{ gap: 26 }}>
      <Answer note={itemAgeLine(locale, age.line, age.finished)}>{title}</Answer>
      <Drawn
        name={w.board.inProgress}
        rows={itemAgeRows(locale, age.items.map((i) => ({ name: i.name, days: i.days, column: name(i.columnId), olderThanMost: i.olderThanMost })))}
        under={
          <Words as="note" tone="mute">
            {w.flow.age.help}
          </Words>
        }
      >
        <View role="list" aria-label={w.board.inProgress} style={{ gap: 4, maxWidth: 760 }}>
          {age.items.map((item) => (
            <AgeRow key={item.itemId} page={page} item={item} most={most} line={age.line} said={itemAgeValue(locale, item.days, name(item.columnId))} older={w.flow.age.older} />
          ))}
        </View>
      </Drawn>
    </View>
  );
}

function AgeRow({ page, item, most, line, said, older }: { page: Page; item: FlowChartsPage['age']['items'][number]; most: number; line: number | null; said: string; older: string }) {
  const { c } = useLook();
  const place = usePlace<TargetNode>(`item:${item.itemId}`);
  const share = (days: number) => `${(days / most) * 100}%` as const;
  const past = item.olderThanMost && line !== null;
  return (
    <View role="listitem">
      <Target ref={place} to={{ onPress: () => page.openItem(item.itemId) }} style={({ hovered }) => ({ gap: 6, paddingVertical: 10, paddingHorizontal: 10, marginHorizontal: -10, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 16 }}>
          <Words record="whole" weight="600" tight style={{ flexShrink: 1 }}>
            {item.name}
          </Words>
          <Words as="note" tone={past ? 'riskInk' : 'mute'} weight={past ? '600' : '400'}>
            {past ? `${said} · ${older}` : said}
          </Words>
        </View>
        <View aria-hidden style={{ height: BAR + 6, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', height: BAR, gap: past ? 2 : 0 }}>
            <View style={{ width: share(past ? line : item.days), minWidth: BAR, borderRadius: BAR / 2, backgroundColor: c.ink }} />
            {past ? <View style={{ width: share(item.days - line), borderRadius: BAR / 2, backgroundColor: c.risk }} /> : null}
          </View>
          {line === null ? null : <View style={{ position: 'absolute', top: 0, bottom: 0, start: share(line), width: 2, backgroundColor: c.control }} />}
        </View>
      </Target>
    </View>
  );
}
