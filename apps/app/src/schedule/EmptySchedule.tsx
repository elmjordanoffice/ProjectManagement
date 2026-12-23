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
import { useFaces } from './type';

const HEIGHT = 188;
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
  const to = Math.max(from + 60, width - wide / 2 - 4);
  const flip = rtl ? [{ scaleX: -1 }] : undefined;
  const head = 24 * Math.max(1, scale);
  if (days <= 0) return null;
  return (
    <View aria-hidden onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ height: HEIGHT + head - 24, maxWidth: MOST }}>
      {width ? (
        <>
          <View style={{ position: 'absolute', top: head, start: 0, width, height: HEIGHT - 24, transform: flip }}>
            <Svg width={width} height={HEIGHT - 24}>
              <Rect x={from} y={58} width={to - from} height={44} rx={12} fill="none" stroke={c.control} strokeWidth={1.5} strokeDasharray="4 4" />
              <Path d={`M${from} 0V${HEIGHT - 24}`} stroke={c.today} strokeWidth={2} />
              <Path d={`M${to} 0V${HEIGHT - 24}`} stroke={c.ink} strokeWidth={1.5} />
              <Shapes of={diamond('promised', to, 80, { r: 7 })} />
            </Svg>
          </View>
          <View style={{ position: 'absolute', top: 0, start: 0 }}>
            <Words as="small" weight="600" tone="today" piece>
              {w.axis.today}
            </Words>
          </View>
          <View style={{ position: 'absolute', top: 0, start: to - wide / 2, width: wide }}>
            <Words as="small" weight="600" align="center" piece>
              {said}
            </Words>
          </View>
          <View style={{ position: 'absolute', top: head + 58, height: 44, start: from + 8, width: to - from - 16, justifyContent: 'center' }}>
            <Words as="note" tone="mute" align="center">
              {w.count(w.empty.days, days)}
            </Words>
          </View>
        </>
      ) : null}
    </View>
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
