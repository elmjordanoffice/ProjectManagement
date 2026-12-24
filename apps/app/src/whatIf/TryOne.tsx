import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { WhatIfChange } from '@almodeer/domain';
import { corners } from '@almodeer/tokens';
import { useLook } from '../kit/look';
import { Act } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { weekdayName } from '../plan/format';
import { partsOf, type Part } from './changes';
import { meansOf, startsOn } from './say';
import { Sentence } from './Sentence';
import { linesUnder, TryDrawing } from './TryDrawing';
import type { WhatIf } from './useWhatIf';

/** How long the hand rests on the handle before what it stands on is taken. */
const REST = 140;
const SHARES = [50, 60, 70, 80, 90, 100];

interface TryOneProps {
  page: WhatIf;
  changes: readonly WhatIfChange[];
  index: number;
  /** Without it the change is only read: it is in the plan. */
  onChange?: (next: WhatIfChange) => void;
  onPart?: (part: Part) => void;
  onTakeOut?: () => void;
  /** At the end of the line under the drawing. */
  end?: ReactNode;
}

/**
 * One change: its sentence, whose parts are pressed, and the drawing under it, whose handle sets the same. The hand is
 * followed here, and what it settles on is given to the page.
 */
export function TryOne({ page, changes, index, onChange, onPart, onTakeOut, end }: TryOneProps) {
  const { w, plan, locally } = page;
  const { locale, layout } = useLook();
  const change = changes[index]!;
  const [hand, setHand] = useState<WhatIfChange | null>(null);
  const shown = hand ?? change;
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef<WhatIfChange | null>(null);
  useEffect(() => () => clearTimeout(waiting.current), []);
  const settle = (next: WhatIfChange) => {
    clearTimeout(waiting.current);
    latest.current = null;
    onChange?.(next);
    setHand(null);
  };
  const follow = (next: WhatIfChange) => {
    setHand(next);
    latest.current = next;
    clearTimeout(waiting.current);
    waiting.current = setTimeout(() => settle(next), REST);
  };
  // The knob goes with the hand at once; the days under it come as soon as they are worked out.
  const late = useDeferredValue(shown);
  const worked = useMemo(() => ({ change: late, result: locally(changes.map((c, i) => (i === index ? late : c))) }), [late, locally, changes, index]);
  const parts = partsOf(locale, w, shown, plan);
  if (!parts)
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24 }}>
        <Words tone="mute">{w.says.gone}</Words>
        {onTakeOut ? <Act small onPress={onTakeOut}>{w.takeOut}</Act> : null}
      </View>
    );
  const about = { w, locale, plan, result: worked.result };
  const whole = w.plain(shown.kind, Object.fromEntries(Object.entries(parts).map(([part, said]) => [part, said.words])));
  const under = linesUnder(about, shown, layout === 'phone' && !!onChange);
  const shares = shown.kind === 'overlap' ? sharesOf(shown, about) : null;
  return (
    <View role="group" aria-label={whole} style={{ gap: layout === 'phone' ? 18 : 14 }}>
      <Sentence w={w} change={shown} parts={parts} {...(onPart ? { onPart } : {})} {...(shares && shown.kind === 'overlap' && onChange ? { shares: { of: shares, chosen: shown.percent, onChoose: (percent: number) => settle({ ...shown, percent }) } } : {})} />
      {shown.kind === 'weekdays' ? <Week change={shown} {...(onChange ? { onChange: settle } : {})} page={page} /> : <TryDrawing w={w} plan={plan} change={shown} worked={worked} {...(onChange ? { onChange: follow, onRest: () => latest.current && settle(latest.current) } : {})} />}
      {under || end || onTakeOut ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 4, marginTop: layout === 'phone' ? -6 : -10 }}>
          {under ? (
            <View style={{ flexShrink: 1 }}>
              <Words as="note" tone="mute">
                {under}
              </Words>
            </View>
          ) : null}
          <View style={{ marginStart: layout === 'phone' ? 0 : 'auto', flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>
            {onTakeOut ? (
              <Act small onPress={onTakeOut} said={`${w.takeOut}: ${whole}`}>
                {w.takeOut}
              </Act>
            ) : null}
            {end}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** The shares worth asking about, each with the day it gives, worked out when they are asked for. */
function sharesOf(change: Extract<WhatIfChange, { kind: 'overlap' }>, about: Parameters<typeof meansOf>[0]) {
  return () => {
    const { w, plan } = about;
    const done = plan.schedule.tasks.find((t) => t.id === change.fromTaskId)?.percentComplete ?? 0;
    const shares = [...new Set([...SHARES, change.percent])].filter((share) => share >= Math.min(done, 100)).sort((a, b) => a - b);
    return shares.map((percent) => {
      const on = startsOn(about, change, percent);
      return { percent, note: !on || on === plan.today ? w.choose.shareToday : w.fill(w.choose.shareOn, { date: w.long(on) }) };
    });
  };
}

/** The days of the working week, each pressed on or off. */
function Week({ change, onChange, page: { w, plan } }: { change: Extract<WhatIfChange, { kind: 'weekdays' }>; onChange?: (next: WhatIfChange) => void; page: WhatIf }) {
  const { c, locale } = useLook();
  const on = new Set(change.workingWeekdays);
  const was = new Set(plan.schedule.calendar.workingWeekdays);
  // The week starts on its first working day.
  const first = [0, 1, 2, 3, 4, 5, 6].find((d) => was.has(d) && !was.has((d + 6) % 7)) ?? 0;
  return (
    <View role="group" aria-label={w.choose.week} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const day = (first + i) % 7;
        const works = on.has(day);
        // One day at least is worked.
        const last = works && on.size === 1;
        return (
          <Target
            key={day}
            to={{ onPress: () => onChange?.({ ...change, workingWeekdays: works ? change.workingWeekdays.filter((d) => d !== day) : [...change.workingWeekdays, day].sort((a, b) => a - b) }) }}
            off={!onChange || last}
            role="checkbox"
            aria-checked={works}
            aria-label={weekdayName(locale, day)}
            style={({ hovered }) => ({ minWidth: 64, minHeight: 44, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: corners.field, borderWidth: 1.5, borderStyle: !works && was.has(day) ? 'dashed' : 'solid', borderColor: works ? c.ink : hovered ? c.control : c.hair, backgroundColor: works ? c.ink : 'transparent' })}
          >
            <Words as="note" weight="600" tone={works ? 'paper' : 'mute'}>
              {weekdayName(locale, day)}
            </Words>
          </Target>
        );
      })}
    </View>
  );
}
