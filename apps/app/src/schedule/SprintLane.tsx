import { View } from 'react-native';
import type { ScheduleWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { edge } from '../kit/edge';
import { useLook } from '../kit/look';
import { Act, Menu } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { dayNumber } from '../plan/scale';
import { sprintHref, type LaneSprint } from '../plan/sprintRows';
import { sprintLabel } from '../sprints/words';
import { Tooltip } from '../ui/Tooltip';
import { web } from '../ui/web';
import type { Ground } from './layout';
import { mark } from './mark';

/** The sprints of a project that runs them, over the days of its work. */
export interface Lane {
  sprints: readonly LaneSprint[];
  /** For those who lay them out. */
  onAdd: (() => void) | null;
}

/** Narrower than this, a sprint is no fair thing to press. */
const PRESSED = 24;

/**
 * The sprints on one line over the phases: solid is closed, a heavy outline runs now, a light one is planned. Each opens its
 * own page. Over a whole year some come out too narrow to press or to read, and then the lane's own name opens the list of them.
 */
export function SprintLane({ lane, ground, pane, height, w, quiet }: { lane: Lane; ground: Ground; pane: number; height: number; w: ScheduleWords; quiet: boolean }) {
  const { c, locale, scale } = useLook();
  const drawn = lane.sprints.map((s) => {
    const from = ground.scale.at(dayNumber(s.startsOn));
    const days = { from: w.day(s.startsOn), to: w.day(s.endsOn), state: w.sprints.states[s.state === 'cancelled' ? 'closed' : s.state] };
    return { s, from, width: Math.max(4, ground.scale.at(dayNumber(s.endsOn) + 1) - from - 3), name: sprintLabel(locale, s), days };
  });
  const narrow = drawn.some(({ width }) => width < PRESSED);
  return (
    <View {...mark({ lane: '' })} style={{ height, flexDirection: 'row', borderBottomWidth: 1, borderColor: c.hair }}>
      <View style={[{ width: pane, flexDirection: 'row', alignItems: 'center', gap: 12, paddingEnd: 12, backgroundColor: c.paper, zIndex: 4 }, web({ position: 'sticky', insetInlineStart: 0 })]}>
        {narrow ? (
          <Menu
            label={w.sprints.lane}
            button={(way) => (
              <Act small {...way}>
                {w.sprints.lane}
              </Act>
            )}
            groups={[drawn.map(({ s, name, days }) => ({ words: name, note: w.fill(w.sprints.lasts, days), href: sprintHref(s) }))]}
          />
        ) : (
          <Words as="note" weight="600">
            {w.sprints.lane}
          </Words>
        )}
        {lane.onAdd ? (
          <Act small onPress={lane.onAdd}>
            {w.addSprints}
          </Act>
        ) : null}
      </View>
      <View role="list" aria-label={w.sprints.lane} aria-hidden={narrow} style={[{ width: ground.width }, web({ overflowX: 'clip' })]}>
        {drawn.map(({ s, from, width, name, days }) => {
          // Over a whole year a sprint is too narrow for any words: it says its name when it is pointed at.
          const words = width >= 74 * scale ? name : width >= String(s.number).length * 9 * scale + 6 ? String(s.number) : null;
          const closed = s.state === 'closed';
          return (
            <View key={s.id} role="listitem" {...mark({ lies: String(from + 1 + width / 2) })} style={{ position: 'absolute', top: 6, height: height - 13, start: from + 1, width }}>
              <Target
                to={{ href: sprintHref(s) }}
                ring="inside"
                tabIndex={narrow ? -1 : 0}
                aria-label={w.fill(w.sprints.said, { name, ...days })}
                style={({ hovered }) => [
                  { flex: 1, justifyContent: 'center', paddingHorizontal: words === name ? 6 : 0, borderRadius: corners.field / 2, overflow: 'hidden', backgroundColor: closed ? c.ink : hovered ? c.hover : quiet ? c.quiet : c.paper },
                  closed ? null : edge(s.state === 'active' ? c.ink : c.planned, s.state === 'active' ? 2.25 : 1.5),
                ]}
              >
                {({ named }) => (
                  <>
                    {words ? (
                      <Words as="small" weight={s.state === 'active' ? '600' : '500'} tone={closed ? 'paper' : s.state === 'active' ? 'ink' : 'mute'} align="center" piece>
                        {words}
                      </Words>
                    ) : null}
                    <Tooltip label={name} show={named && words !== name} />
                  </>
                )}
              </Target>
            </View>
          );
        })}
      </View>
    </View>
  );
}
