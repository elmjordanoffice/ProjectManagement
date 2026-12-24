/** A release in a line: its points as bricks, how much of it is done, when it is likely done and when it is due. */
import { View } from 'react-native';
import type { SprintPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { usePlace } from '../kit/parts/landing';
import { Facts } from '../kit/parts/Rows';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { LEVEL } from '../tasks/pieces';
import { Strip } from './Bricks';
import type { BacklogItem, BacklogPage } from './data';
import { clauseLabel, releaseLabel } from './words';

type Release = BacklogPage['releases'][number];

/** Likely after its milestone's date, while it isn't delivered. */
export const isAfter = ({ forecast, milestone }: Pick<Release, 'forecast' | 'milestone'>): boolean => forecast.case === 'forecast' && !!forecast.likely && !!milestone?.due && forecast.likely > milestone.due;

/** When it is likely done at the pace so far, and the day its milestone is due. A likely day never stands without what it rests on. */
export function whenOf(w: SprintPageWords, { forecast, milestone }: Pick<Release, 'forecast' | 'milestone'>, say: (source: string) => string): string[] {
  const { release: b } = w.backlog;
  const due = milestone?.due;
  return [
    ...(forecast.case === 'forecast' && forecast.likely ? [w.fill(b.likely, { date: w.day(forecast.likely) })] : forecast.case === 'delivered' ? [] : [b.early]),
    ...(due ? [milestone.source ? w.fill(b.dueBy, { date: w.day(due), clause: say(milestone.source) }) : w.fill(b.due, { date: w.day(due) })] : []),
  ];
}

/** Its items as runs of bricks where it is counted in points, or as a share where it is counted in items. */
export function StripOf({ items, unit, most }: { items: readonly Pick<BacklogItem, 'estimate' | 'status'>[]; unit: 'points' | 'items'; most?: number }) {
  return <Strip points={unit === 'points'} items={items.map((i) => ({ points: i.estimate ?? 0, done: i.status === 'done' }))} most={most} />;
}

export function ReleaseStrip({ release, items, w }: { release: Release; items: readonly BacklogItem[]; w: SprintPageWords }) {
  const { c, locale, layout, scale } = useLook();
  const place = usePlace<TargetNode>(`release:${release.number}`);
  const { forecast } = release;
  const { unit, done, scope } = forecast;
  const wide = layout !== 'phone' && scale < 1.5;
  const name = releaseLabel(locale, release);
  const after = isAfter(release);
  const tally = (
    <Words as="note" weight="600" piece>
      {scope ? w.doneOf(w.tally, unit, done, scope) : w.backlog.releases.empty}
    </Words>
  );
  return (
    <View role="listitem" style={[LEVEL, { paddingVertical: 10, borderTopWidth: 1, borderColor: c.hair, gap: 6 }]}>
      <View style={{ flexDirection: 'row', flexWrap: wide ? 'nowrap' : 'wrap', alignItems: 'center', columnGap: 18, rowGap: 6 }}>
        <Target ref={place} to={{ href: `/plan/backlog/releases/${release.number}` }} style={[LEVEL, { minHeight: 28, justifyContent: 'center', flexShrink: 1 }, wide ? { width: layout === 'desktop' ? 150 : 110 } : { flexGrow: 1 }]}>
          {({ hovered }) => (
            <>
              <Words weight="600" record={!!release.name} style={hovered ? { textDecorationLine: 'underline' } : null}>
                {name}
              </Words>
              <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 1 }} />
            </>
          )}
        </Target>
        {wide ? (
          <>
            <View style={{ flex: 1, minWidth: 0, maxWidth: 520 }}>{scope ? <StripOf items={items} unit={unit} most={520} /> : null}</View>
            {tally}
          </>
        ) : (
          tally
        )}
      </View>
      {wide || !scope ? null : <StripOf items={items} unit={unit} />}
      <Facts
        of={[
          ...whenOf(w, release, (source) => clauseLabel(locale, source)),
          after ? (
            <Words key="after" as="note" weight="600" tone="lateInk">
              {w.backlog.release.after}
            </Words>
          ) : null,
        ]}
      />
    </View>
  );
}
