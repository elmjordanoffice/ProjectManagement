import { View } from 'react-native';
import type { ScheduleWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { edge } from '../kit/edge';
import { useLook } from '../kit/look';
import { Act } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { dayNumber } from '../plan/scale';
import { sprintHref, type LaneSprint } from '../plan/sprintRows';
import { sprintLabel } from '../sprints/words';
import { web } from '../ui/web';
import type { Ground } from './layout';

/** The sprints of a project that runs them, over the days of its work. */
export interface Lane {
  sprints: readonly LaneSprint[];
  /** For those who lay them out. */
  onAdd: (() => void) | null;
}

/** The sprints on one line over the phases: solid is closed, a heavy outline runs now, a light one is planned. Each opens its own page. */
export function SprintLane({ lane, ground, pane, height, w, quiet }: { lane: Lane; ground: Ground; pane: number; height: number; w: ScheduleWords; quiet: boolean }) {
  const { c, locale } = useLook();
  return (
    <View style={{ height, flexDirection: 'row', borderBottomWidth: 1, borderColor: c.hair }}>
      <View style={[{ width: pane, flexDirection: 'row', alignItems: 'center', gap: 12, paddingEnd: 12, backgroundColor: c.paper, zIndex: 4 }, web({ position: 'sticky', insetInlineStart: 0 })]}>
        <Words as="note" weight="600">
          {w.sprints.lane}
        </Words>
        {lane.onAdd ? (
          <Act small onPress={lane.onAdd}>
            {w.addSprints}
          </Act>
        ) : null}
      </View>
      <View role="list" aria-label={w.sprints.lane} style={{ width: ground.width }}>
        {lane.sprints.map((s) => {
          const from = ground.scale.at(dayNumber(s.startsOn));
          const width = Math.max(24, ground.scale.at(dayNumber(s.endsOn) + 1) - from - 3);
          const name = sprintLabel(locale, s);
          const closed = s.state === 'closed';
          return (
            <View key={s.id} role="listitem" style={{ position: 'absolute', top: 6, height: height - 13, start: from + 1, width }}>
              <Target
                to={{ href: sprintHref(s) }}
                ring="inside"
                aria-label={w.fill(w.sprints.said, { name, from: w.day(s.startsOn), to: w.day(s.endsOn), state: w.sprints.states[s.state === 'cancelled' ? 'closed' : s.state] })}
                style={({ hovered }) => [
                  { flex: 1, justifyContent: 'center', paddingHorizontal: 6, borderRadius: corners.field / 2, overflow: 'hidden', backgroundColor: closed ? c.ink : hovered ? c.hover : quiet ? c.quiet : c.paper },
                  closed ? null : edge(s.state === 'active' ? c.ink : c.planned, s.state === 'active' ? 2.25 : 1.5),
                ]}
              >
                <Words as="small" weight={s.state === 'active' ? '600' : '500'} tone={closed ? 'paper' : s.state === 'active' ? 'ink' : 'mute'} align="center" piece>
                  {width >= 74 ? name : String(s.number)}
                </Words>
              </Target>
            </View>
          );
        })}
      </View>
    </View>
  );
}
