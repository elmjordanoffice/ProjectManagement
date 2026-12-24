/** The releases: when each is likely done beside the day its milestone is due, and what each sprint finished, which that rests on. */
import { useMemo } from 'react';
import { View } from 'react-native';
import { releaseLeftText, releasesSentenceText, type SprintPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Facts } from '../kit/parts/Rows';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { LEVEL } from '../tasks/pieces';
import type { BacklogItem, BacklogPage } from './data';
import { PastDrawing, useTall } from './Points';
import { isAfter, StripOf, whenOf } from './ReleaseStrip';
import { clauseLabel, releaseLabel } from './words';

export function ReleasesView({ page, w }: { page: BacklogPage; w: SprintPageWords }) {
  const { locale, m, layout, scale } = useLook();
  const { releases, velocity, groups } = page;
  const b = w.backlog.releases;
  const height = useTall();
  const items = useMemo(() => [...(groups.current?.items ?? []), ...(groups.next?.items ?? []), ...groups.notInSprint, ...groups.done], [groups]);
  const bars = velocity.sprints.map((s) => ({ number: s.number, name: w.sprint({ number: s.number, name: null }), planned: s.planned, done: s.done, href: `/run/sprint/${s.number}` }));
  const beside = layout === 'desktop' && scale < 1.5;
  if (!releases.length)
    return (
      <View style={{ gap: 4, paddingTop: 12, maxWidth: 480 }}>
        <Words as="title" heading={2}>
          {b.none.title}
        </Words>
        <Words tone="mute">{b.none.words}</Words>
      </View>
    );
  const sentence = releasesSentenceText(
    locale,
    releases.map((r) => ({ name: releaseLabel(locale, r), case: r.forecast.case, likely: r.forecast.likely, due: r.milestone?.due ?? null })),
  );
  return (
    <View style={{ gap: 22, paddingTop: 8 }}>
      <View testID="releases-sentence">
        <Words as="title" heading={2} style={{ maxWidth: 760 }}>
          {sentence}
        </Words>
      </View>
      <View style={beside ? { flexDirection: 'row', alignItems: 'flex-start', gap: 56 } : { gap: 34 }}>
        <View role="list" aria-label={m.agile.backlogViews.releases} style={beside ? { flex: 1, minWidth: 0 } : null}>
          {releases.map((r, i) => (
            <Release key={r.id} release={r} items={items.filter((item) => item.release?.id === r.id)} w={w} first={i === 0} />
          ))}
        </View>
        {velocity.sprints.length ? (
          <View testID="velocity-sentence" style={beside ? { width: 356 } : null}>
            <PastDrawing bars={bars} average={velocity.average} unit={velocity.unit} w={w} scale={{ most: Math.max(1, ...bars.flatMap((bar) => [bar.planned ?? 0, bar.done])), height }} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Release({ release, items, w, first }: { release: BacklogPage['releases'][number]; items: readonly BacklogItem[]; w: SprintPageWords; first: boolean }) {
  const { c, locale } = useLook();
  const place = usePlace<TargetNode>(`release:${release.number}`);
  const b = w.backlog.releases;
  const { forecast, milestone, plannedOn, deliveredOn } = release;
  const name = releaseLabel(locale, release);
  const say = (source: string) => clauseLabel(locale, source);
  return (
    <View role="listitem" style={[LEVEL, { borderTopWidth: first ? 0 : 1, borderColor: c.hair, paddingTop: first ? 0 : 18, paddingBottom: 18, gap: 8 }]}>
      <Target ref={place} to={{ href: `/plan/backlog/releases/${release.number}` }} style={[LEVEL, { minHeight: 32, justifyContent: 'center' }]}>
        {({ hovered }) => (
          <>
            <Words as="title" record={!!release.name} heading={3} style={hovered ? { textDecorationLine: 'underline' } : null}>
              {name}
            </Words>
            <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 1 }} />
          </>
        )}
      </Target>
      {forecast.scope ? <StripOf items={items} unit={forecast.unit} most={620} /> : null}
      <Words weight="600">{forecast.scope ? w.doneOf(w.tally, forecast.unit, forecast.done, forecast.scope) : b.empty}</Words>
      {isAfter(release) ? (
        <Words as="note" weight="600" tone="lateInk">
          {w.backlog.release.after}
        </Words>
      ) : null}
      <Facts of={[...(milestone ? [w.own(milestone.name)] : [b.noMilestone]), ...whenOf(w, release, say)]} />
      <Facts
        of={[
          deliveredOn ? w.fill(b.delivered, { date: w.day(deliveredOn) }) : plannedOn ? w.fill(b.planned, { date: w.day(plannedOn) }) : null,
          release.items > 0 ? (releaseLeftText(locale, release.left) ?? b.allAccepted) : null,
        ]}
      />
    </View>
  );
}
