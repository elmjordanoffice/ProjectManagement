/** The releases over the list: how much of each is done, as bars that stand beside each other. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { COUNTED } from '@almodeer/charts';
import { countedInItemsText, type SprintPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { LEVEL } from '../tasks/pieces';
import { Strip } from './Bricks';
import type { BacklogItem, BacklogPage } from './data';
import { releaseLabel } from './words';

type Release = BacklogPage['releases'][number];
type Unit = 'points' | 'items';

/** Likely after its milestone's date, while it isn't delivered. */
export const isAfter = ({ forecast, milestone }: Pick<Release, 'forecast'> & { milestone: { due: string | null } | null }): boolean => forecast.case === 'forecast' && !!forecast.likely && !!milestone?.due && forecast.likely > milestone.due;

/** Whether each of several can be shown point by point. Where one can't, all of them are bars, so they compare. */
export const allCounted = (of: readonly { unit: Unit; scope: number }[]): boolean => of.every(({ unit, scope }) => unit === 'points' && scope <= COUNTED);

/** Its items as runs of bricks where its points can be counted, or as a share done. */
export function StripOf({ items, counted, share, most }: { items: readonly Pick<BacklogItem, 'estimate' | 'status'>[]; counted: boolean; /** How much of it is done, for the bar. */ share: number; most?: number }) {
  return <Strip points={counted} share={share} items={items.map((i) => ({ points: i.estimate ?? 0, done: i.status === 'done' }))} most={most} />;
}

export interface BarOf {
  id: string;
  number: number;
  name: string | null;
  unit: Unit;
  done: number;
  scope: number;
  items: readonly Pick<BacklogItem, 'estimate' | 'status'>[];
  /** Where the release opens, for those who can read it. */
  href?: string;
  /** What is said under its bar. */
  under?: ReactNode;
}

/** The releases beside each other, or one under another on a phone. */
export function ReleaseBars({ of, label, w }: { of: readonly BarOf[]; label: string; w: SprintPageWords }) {
  const { layout, scale } = useLook();
  const counted = allCounted(of);
  const abreast = layout !== 'phone' && scale < 1.5;
  if (!of.length) return null;
  return (
    <View role="list" aria-label={label} style={abreast ? { flexDirection: 'row', flexWrap: 'wrap', columnGap: 40, rowGap: 16 } : { gap: 16 }}>
      {of.map((release) => (
        <Bar key={release.id} release={release} counted={counted} w={w} style={abreast ? { flexGrow: 1, flexBasis: 280, maxWidth: 560 } : null} />
      ))}
    </View>
  );
}

function Bar({ release, counted, w, style }: { release: BarOf; counted: boolean; w: SprintPageWords; style: object | null }) {
  const { locale } = useLook();
  const place = usePlace<TargetNode>(`release:${release.number}`);
  const { unit, done, scope, href } = release;
  const name = (hovered = false) => (
    <Words weight="600" record={!!release.name} style={hovered ? { textDecorationLine: 'underline' } : null}>
      {releaseLabel(locale, release)}
    </Words>
  );
  return (
    <View role="listitem" style={[{ gap: 6 }, style]}>
      <View style={[LEVEL, { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14 }]}>
        {href ? (
          <Target ref={place} to={{ href }} style={[LEVEL, { minHeight: 28, justifyContent: 'center', flexShrink: 1 }]}>
            {({ hovered }) => (
              <>
                {name(hovered)}
                <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 1 }} />
              </>
            )}
          </Target>
        ) : (
          name()
        )}
        <Words as="note" tone="mute" piece>
          {scope ? w.doneOf(w.tally, unit, done, scope) : w.backlog.releases.empty}
        </Words>
      </View>
      {scope ? <StripOf items={release.items} counted={counted} share={done / scope} most={560} /> : null}
      {release.under}
    </View>
  );
}

/** What stands under a release's bar for the team: that it is likely late, and that items are counted because some have no points. */
export function UnderBar({ release, points, w }: { release: Release; /** The project counts in points. */ points: boolean; w: SprintPageWords }) {
  const { locale } = useLook();
  const { unit, unestimated } = release.forecast;
  const after = isAfter(release);
  const unsized = points && unit === 'items' && unestimated > 0;
  if (!after && !unsized) return null;
  return (
    <View>
      {after ? (
        <Words as="note" weight="600" tone="lateInk">
          {w.backlog.release.after}
        </Words>
      ) : null}
      {unsized ? (
        <Words as="note" tone="mute">
          {countedInItemsText(locale, unestimated)}
        </Words>
      ) : null}
    </View>
  );
}
