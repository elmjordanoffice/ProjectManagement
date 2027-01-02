/** The releases: on one line of time, when each is likely done and the day it is due, and under it what each sprint finished, which that rests on. */
import { useState } from 'react';
import { View } from 'react-native';
import { dayNumber, layDues } from '@almodeer/charts';
import { calendarDaysBetween } from '@almodeer/domain';
import { releasesSentenceText, slipLateness, type SprintPageWords } from '@almodeer/i18n';
import { Drawing } from '../drawings/Drawing';
import { monthOf, monthSaid, placed, useWorkRoom } from '../drawings/chain/shared';
import { Shapes } from '../drawings/Shapes';
import { useLook } from '../kit/look';
import { Empty, Go } from '../kit/parts';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { useFaces } from '../schedule/type';
import { Measured } from '../ui/Measured';
import type { BacklogPage } from './data';
import { PastDrawing, useTall } from './Points';
import { isAfter } from './ReleaseBars';
import { clauseLabel, releaseLabel } from './words';

type Release = BacklogPage['releases'][number];

/** The name over the drawing of what each sprint finished. */
const HEAD = 34;

export function ReleasesView({ page, w, onAdd }: { page: BacklogPage; w: SprintPageWords; onAdd: (() => void) | undefined }) {
  const { layout, scale } = useLook();
  const { releases, velocity } = page;
  const b = w.backlog.releases;
  const tall = useTall();
  // On a wide page what the days rest on stands beside them, as high as they are.
  const beside = layout === 'desktop' && scale < 1.5;
  const [lines, setLines] = useState(0);
  const height = beside ? Math.min(tall, Math.max(200, lines - HEAD)) : tall;
  const bars = velocity.sprints.map((s) => ({ number: s.number, name: w.sprint({ number: s.number, name: null }), planned: s.planned, done: s.done, href: `/run/sprint/${s.number}` }));
  if (!releases.length) return <Empty says={[b.none.title, b.none.words]} go={onAdd ? <Go arrow onPress={onAdd}>{w.backlog.addRelease}</Go> : undefined} />;
  return (
    <View style={[{ paddingTop: 8 }, beside ? { flexDirection: 'row', alignItems: 'flex-start', gap: 56 } : { gap: 40 }]}>
      <Measured onSize={({ height }) => setLines(height)} style={beside ? { flex: 1, minWidth: 0 } : null}>
        <Dues releases={releases} today={page.today} w={w} />
      </Measured>
      {velocity.sprints.length ? (
        <View testID="velocity" style={beside ? { width: 356 } : null}>
          <PastDrawing most={Infinity} bars={bars} average={velocity.average} unit={velocity.unit} w={w} scale={{ most: Math.max(1, ...bars.flatMap((bar) => [bar.planned ?? 0, bar.done])), height }} />
        </View>
      ) : null}
    </View>
  );
}

/** How far the likely day is from the day it is due, in days of the calendar: "7 days early". */
export function useStands(): (release: Pick<Release, 'forecast'> & { milestone: { due: string | null } | null }) => string | null {
  const { locale } = useLook();
  return ({ forecast, milestone }) => (forecast.case === 'forecast' && forecast.likely && milestone?.due ? slipLateness(locale, calendarDaysBetween(milestone.due, forecast.likely)) : null);
}

function Dues({ releases, today, w }: { releases: readonly Release[]; today: string; w: SprintPageWords }) {
  const { locale } = useLook();
  const faces = useFaces();
  const roomOf = useWorkRoom();
  const standsOf = useStands();
  const { releases: b, release: r, one } = w.backlog;
  const byId = new Map(releases.map((release) => [release.id, release]));
  const month = monthOf(locale);
  const tally = ({ forecast: { scope, unit, done } }: Release) => (scope ? w.workDone(unit, done, scope) : b.empty);
  /** The words at its marks, as they stand there and as a screen reader hears them. */
  const at = (release: Release) => {
    const { forecast, milestone, deliveredOn } = release;
    const due = milestone?.due;
    const clause = milestone?.source ? clauseLabel(locale, milestone.source) : null;
    return {
      at: deliveredOn ? w.fill(b.delivered, { date: w.day(deliveredOn) }) : forecast.case === 'forecast' && forecast.likely ? { date: w.day(forecast.likely), stands: standsOf(release) } : null,
      due: due ? (clause ? w.fill(r.dueBy, { date: w.day(due), clause }) : w.fill(r.due, { date: w.day(due) })) : null,
      none: deliveredOn || forecast.case === 'forecast' ? null : forecast.scope ? r.early : null,
    };
  };
  const heard = (release: Release): string => {
    const said = at(release);
    const likely = typeof said.at === 'string' || !said.at ? said.at : [w.fill(b.likelyOnly, { date: said.at.date }), said.at.stands].filter(Boolean).join(w.comma);
    return [releaseLabel(locale, release), tally(release), likely, said.due, said.none].filter(Boolean).join('. ');
  };
  const words = (key: string) => {
    if (key === 'today')
      return (
        <Words as="small" weight="600" tone="today" piece>
          {one.today}
        </Words>
      );
    if (key === 'basis')
      return (
        <Words as="small" tone="mute">
          {b.basis}
        </Words>
      );
    const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    if (kind === 'month')
      return (
        <Words as="small" tone="mute" piece>
          {monthSaid(locale, key)}
        </Words>
      );
    const release = byId.get(id)!;
    const said = at(release);
    if (kind === 'name')
      return (
        <View>
          <Words weight="600" record={!!release.name}>
            {releaseLabel(locale, release)}
          </Words>
          <Words as="note" tone="mute">
            {tally(release)}
          </Words>
        </View>
      );
    if (kind === 'due')
      return (
        <Words as="note" tone="mute" piece>
          {said.due}
        </Words>
      );
    if (kind === 'none')
      return said.none ? (
        <Words as="note" tone="mute" piece>
          {said.none}
        </Words>
      ) : null;
    if (typeof said.at === 'string' || !said.at)
      return (
        <Words as="note" weight="600" piece>
          {said.at}
        </Words>
      );
    return (
      <Words as="note" weight="600" tone={isAfter(release) ? 'lateInk' : 'ink'} piece>
        {said.at.stands ? w.fill(b.likely, { date: said.at.date, stands: said.at.stands }) : w.fill(b.likelyOnly, { date: said.at.date })}
      </Words>
    );
  };
  return (
    <View testID="releases">
      <Drawing
        said={releasesSentenceText(
          locale,
          releases.map((release) => ({ name: releaseLabel(locale, release), case: release.forecast.case, likely: release.forecast.likely, due: release.milestone?.due ?? null })),
        )}
        draw={(room) => {
          const laid = layDues(roomOf(room), {
            today: dayNumber(today),
            rows: releases.map(({ id, forecast, milestone, deliveredOn }) => ({ id, due: milestone?.due ? dayNumber(milestone.due) : null, likely: forecast.case === 'forecast' && forecast.likely ? dayNumber(forecast.likely) : null, delivered: deliveredOn ? dayNumber(deliveredOn) : null })),
            nameWidth: (day, year) => faces.wide(month(day, year), 'small', '500') + 8,
          });
          return {
            height: laid.height,
            under: <Shapes of={laid.under} />,
            over: <Shapes of={laid.over} />,
            labels: placed(laid.places, words, (key) => /^(name|at|due|none):/.test(key)),
            press: laid.rows.map(({ id, y, height }) => <Pressed key={id} number={byId.get(id)!.number} heard={heard(byId.get(id)!)} y={y} height={height} width={room.width} />),
          };
        }}
      />
    </View>
  );
}

function Pressed({ number, heard, y, height, width }: { number: number; heard: string; y: number; height: number; width: number }) {
  const { c } = useLook();
  const place = usePlace<TargetNode>(`release:${number}`);
  return <Target ref={place} to={{ href: `/plan/backlog/releases/${number}` }} ring="inside" aria-label={heard} style={({ hovered }) => ({ position: 'absolute', start: 0, top: y, width, height, backgroundColor: hovered ? c.hover : 'transparent' })} />;
}
