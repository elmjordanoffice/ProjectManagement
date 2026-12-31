/** Work in flow, seen two more ways: whether it is piling up anywhere, and what has been in progress too long. Items, never people. */
import { View } from 'react-native';
import { drawingFor, FLOW_WEEKS, layPiles } from '@almodeer/charts';
import { countPhrase, flowOverTimeRows, flowOverTimeSoFar, flowOverTimeText, flowOverTimeTitle, itemAgeLine, itemAgeLineLabel, itemAgeRows, itemAgeTitle } from '@almodeer/i18n';
import { Drawing } from '../drawings/Drawing';
import { placed, useWorkRoom } from '../drawings/chain/shared';
import { Shapes } from '../drawings/Shapes';
import { useLook } from '../kit/look';
import { Empty, Loading, NotLoaded } from '../kit/parts';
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

export function OverTime({ page, data }: { page: Page; data: FlowChartsPage }) {
  const { w } = page;
  const { locale } = useLook();
  const roomOf = useWorkRoom();
  const tall = useTall();
  const { overTime: o } = data;
  const name = nameOf(data, w);
  if (!o.drawn) return <Empty title={flowOverTimeTitle(locale, { drawn: false, growth: null })} words={flowOverTimeSoFar(locale, o.moveDays)} />;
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
    <Drawn name={w.board.perDay} rows={flowOverTimeRows(locale, o.days.map((d) => ({ day: d.day, parts: parts(d.counts) })))}>
      <Drawing
        said={(width) => (last ? flowOverTimeText(locale, Math.min(o.weeks, FLOW_WEEKS[drawingFor(width)]), parts(last.counts)) : w.board.perDay)}
        draw={(room) => {
          const laid = layPiles(roomOf(room), { columns: o.columns, days: o.days, since: o.since, today: data.today }, tall);
          return { height: laid.height, under: <Shapes of={laid.shapes} />, labels: placed(laid.places, words, (key) => !key.startsWith('pile:')) };
        }}
      />
    </Drawn>
  );
}

const BAR = 12;
/** A name's column before its bar, and its days' after it. */
const NAME = 260;
const SAID = 250;

/**
 * One row for each item in progress, the longest first: its bar is its working days. The line is the age by which 85 of
 * every 100 finished items were done; what is past it is amber, and said.
 */
export function Age({ page, data }: { page: Page; data: FlowChartsPage }) {
  const { w } = page;
  const { c, locale, layout, scale } = useLook();
  const { age } = data;
  const name = nameOf(data, w);
  if (!age.items.length) return <Empty title={itemAgeTitle(locale, null)} words={w.flow.age.noneBody} />;
  const { line } = age;
  const most = Math.max(1, line ?? 0, ...age.items.map((i) => i.days));
  const wide = layout === 'desktop' && scale < 1.5;
  const share: Share = (days) => `${(days / most) * 100}%`;
  // Which column it is in is said only where they are in more than one.
  const apart = new Set(age.items.map((i) => i.columnId)).size > 1;
  const ends = line !== null && line / most > 0.5;
  return (
    <Drawn
      name={w.board.inProgress}
      rows={itemAgeRows(locale, age.items.map((i) => ({ name: i.name, days: i.days, column: name(i.columnId), olderThanMost: i.olderThanMost })))}
      under={
        wide && line !== null ? undefined : (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            {line === null ? null : <View aria-hidden style={{ width: 2, alignSelf: 'stretch', backgroundColor: c.control }} />}
            <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
              {itemAgeLine(locale, line, age.finished)}
            </Words>
          </View>
        )
      }
    >
      <View>
        {wide && line !== null ? (
          <View style={{ paddingStart: NAME, paddingEnd: SAID, paddingBottom: 4 }}>
            {/* The words end at the line where it is past the middle, and begin at it before that. */}
            <View style={ends ? { width: share(line), alignItems: 'flex-end', paddingEnd: 8 } : { marginStart: share(line), paddingStart: 8 }}>
              <Words as="small" tone="mute" piece>
                {itemAgeLineLabel(locale, line)}
              </Words>
            </View>
          </View>
        ) : null}
        <View role="list" aria-label={w.board.inProgress}>
          {age.items.map((item) => (
            <AgeRow key={item.itemId} page={page} item={item} line={line} share={share} column={apart ? name(item.columnId) : null} wide={wide} />
          ))}
          {wide && line !== null ? (
            <View aria-hidden style={{ position: 'absolute', top: -22, bottom: 0, start: NAME, end: SAID, pointerEvents: 'none' }}>
              <View style={{ position: 'absolute', top: 0, bottom: 0, start: share(line), width: 2, backgroundColor: c.control }} />
            </View>
          ) : null}
        </View>
      </View>
    </Drawn>
  );
}

type Share = (days: number) => `${number}%`;

function AgeRow({ page, item, line, share, column, wide }: { page: Page; item: FlowChartsPage['age']['items'][number]; line: number | null; share: Share; column: string | null; wide: boolean }) {
  const { c, locale } = useLook();
  const { older } = page.w.flow.age;
  const place = usePlace<TargetNode>(`item:${item.itemId}`);
  const past = item.olderThanMost && line !== null;
  const days = countPhrase(locale, 'workingDays', item.days);
  /** Its days stand where its bar ends, but in a column of their own where the line of the others runs past the bars. */
  const near = wide && line === null;
  const said = (
    <Words as="note" tone={past ? 'riskInk' : 'mute'} weight={past ? '600' : '400'} style={wide ? { width: SAID, paddingStart: near ? 12 : 20 } : null}>
      {past ? `${days} · ${older}` : days}
    </Words>
  );
  const bar = (
    <View aria-hidden style={[{ height: BAR + 8, justifyContent: 'center' }, wide && !near ? { flex: 1 } : null]}>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: share(past ? line : item.days), minWidth: BAR, height: BAR, borderRadius: BAR / 2, backgroundColor: c.ink }} />
        {past ? <View style={{ width: share(item.days - line), height: BAR, paddingStart: 4 }}><View style={{ flex: 1, borderRadius: BAR / 2, backgroundColor: c.risk }} /></View> : null}
      </View>
      {wide || line === null ? null : <View style={{ position: 'absolute', top: 0, bottom: 0, start: share(line), width: 2, backgroundColor: c.control }} />}
    </View>
  );
  return (
    <View role="listitem">
      <Target ref={place} to={{ onPress: () => page.openItem(item.itemId) }} style={wide ? { flexDirection: 'row', alignItems: 'center', minHeight: 52 } : { gap: 4, paddingVertical: 12 }}>
        {({ hovered }) => {
          const named = (
            <View style={wide ? { width: NAME, paddingEnd: 20, paddingVertical: 6 } : { flexShrink: 1 }}>
              <Words record="whole" weight="500" tight style={hovered ? { textDecorationLine: 'underline' } : null}>
                {item.name}
              </Words>
              {column ? (
                <Words as="small" tone="mute">
                  {column}
                </Words>
              ) : null}
            </View>
          );
          return near ? (
            <>
              {named}
              <View style={{ flex: 1, marginEnd: SAID }}>
                {bar}
                <View style={{ position: 'absolute', top: 0, bottom: 0, start: share(item.days), justifyContent: 'center' }}>{said}</View>
              </View>
            </>
          ) : wide ? (
            <>
              {named}
              {bar}
              {said}
            </>
          ) : (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 14 }}>
                {named}
                {said}
              </View>
              {bar}
            </>
          );
        }}
      </Target>
    </View>
  );
}
