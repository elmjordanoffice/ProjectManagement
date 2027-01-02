import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { diamond } from '@almodeer/charts';
import type { ScheduleWords } from '@almodeer/i18n';
import { Shapes } from '../drawings/Shapes';
import { useLook } from '../kit/look';
import { Act } from '../kit/parts';
import { Words } from '../kit/Words';
import { dayNumber } from '../plan/scale';
import { Measured } from '../ui/Measured';
import { heightIn, useFaces } from './type';

/** Over and under the outline of the work, and the least that is high. */
const [OVER, UNDER, WORK] = [58, 62, 44];
const MOST = 1104;

/** An empty Schedule already knows two days, today and the contract's: the work goes between them. */
function Between({ today, contract, w }: { today: string; contract: string | null; w: ScheduleWords }) {
  const { c, rtl, scale } = useLook();
  const faces = useFaces();
  const [room, setRoom] = useState(0);
  const days = contract ? dayNumber(contract) - dayNumber(today) : 0;
  const width = Math.min(room, MOST);
  const from = 20;
  const said = contract ? w.fill(w.axis.contract, { date: w.day(contract) }) : '';
  const wide = Math.ceil(faces.wide(said, 'small', '600')) + 8;
  // Where the two days' words have no room beside each other, the contract's stand on a line of their own over today's.
  const apart = !width || width - wide - 4 >= faces.wide(w.axis.today, 'small', '600') + 12;
  const to = apart ? width - wide / 2 - 4 : width - 8;
  const between = w.count(w.empty.days, days);
  const work = Math.max(WORK, width && heightIn(faces, between, 'note', '400', to - from - 16) + 16);
  const flip = rtl ? [{ scaleX: -1 }] : undefined;
  const head = 24 * Math.max(1, scale);
  const under = apart ? 0 : head;
  const high = under + OVER + work + UNDER;
  if (days <= 0) return null;
  return (
    <Measured aria-hidden onSize={(size) => setRoom(size.width)} style={{ height: head + high, maxWidth: MOST }}>
      {width ? (
        <>
          <View style={{ position: 'absolute', top: head, start: 0, width, height: high, transform: flip }}>
            <Svg width={width} height={high}>
              <Rect x={from} y={under + OVER} width={to - from} height={work} rx={12} fill="none" stroke={c.control} strokeWidth={1.5} strokeDasharray="4 4" />
              <Path d={`M${from} ${under}V${high}`} stroke={c.today} strokeWidth={2} />
              <Path d={`M${to} 0V${high}`} stroke={c.ink} strokeWidth={1.5} />
              <Shapes of={diamond('promised', to, under + OVER + work / 2, { r: 7 })} />
            </Svg>
          </View>
          <View style={{ position: 'absolute', top: under, start: 0 }}>
            <Words as="small" weight="600" tone="today" piece>
              {w.axis.today}
            </Words>
          </View>
          <View style={{ position: 'absolute', top: 0, start: apart ? to - wide / 2 : Math.max(0, width - wide), width: Math.min(wide, width) }}>
            <Words as="small" weight="600" align={apart ? 'center' : 'end'} piece>
              {said}
            </Words>
          </View>
          <View style={{ position: 'absolute', top: head + under + OVER, height: work, start: from + 8, width: to - from - 16, justifyContent: 'center' }}>
            <Words as="note" tone="mute" align="center">
              {between}
            </Words>
          </View>
        </>
      ) : null}
    </Measured>
  );
}

/** Before the first task. */
export function EmptySchedule({ today, contract, canEdit, w, onImport }: { today: string; contract: string | null; canEdit: boolean; w: ScheduleWords; onImport: () => void }) {
  const ahead = contract !== null && contract > today;
  return (
    <View style={{ gap: 6, paddingTop: 16 }}>
      <Between today={today} contract={contract} w={w} />
      <Words as="name" heading={2} style={{ marginTop: 18 }}>
        {w.empty.title}
      </Words>
      <Words tone="mute" style={{ maxWidth: 540 }}>
        {!canEdit ? w.empty.read : ahead ? w.empty.body : w.empty.bodyOpen}
      </Words>
      {canEdit ? (
        <View style={{ marginTop: 14 }}>
          <Act onPress={onImport}>{w.import}</Act>
        </View>
      ) : null}
    </View>
  );
}
