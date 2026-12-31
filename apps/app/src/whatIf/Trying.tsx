import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { WhatIfChange, WhatIfResult } from '@almodeer/domain';
import { corners } from '@almodeer/tokens';
import { useLook } from '../kit/look';
import { Act } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { weekdayName } from '../plan/format';
import { partsOf, type Part } from './changes';
import { meansOf, startsOn } from './say';
import { saidWhole, Sentence } from './Sentence';
import { linesUnder, TryDrawing } from './TryDrawing';
import type { WhatIf } from './useWhatIf';

/** How long the hand rests on the handle before what it stands on is taken. */
const REST = 140;
const SHARES = [50, 60, 70, 80, 90, 100];

interface TryingProps {
  page: WhatIf;
  /** The changes as they are worked out, and what they come to. */
  changes: readonly WhatIfChange[];
  result: WhatIfResult;
  /** The hand has it there now, and has left it there. */
  onFollow: (index: number, next: WhatIfChange) => void;
  onChange: (index: number, next: WhatIfChange) => void;
  onPart: (index: number, part: Part) => void;
  /** Without it there is one change, and nothing to take out of it. */
  onTakeOut?: (index: number) => void;
  /** What the questions come to. */
  answer: ReactNode;
  /** At the end of the line under the last drawing. */
  end: ReactNode;
}

/**
 * What is tried: each change as a question whose parts are pressed, the end date that answers them, and under it a
 * drawing for each, whose handle sets the same. The handle, the work it holds and what it is set to are with the hand at
 * once. The question goes with its answer, so what the page says is true together, also where a slow machine is behind the hand.
 */
export function Trying({ page, changes, result, onFollow, onChange, onPart, onTakeOut, answer, end }: TryingProps) {
  const { w, plan } = page;
  const { locale, layout } = useLook();
  const phone = layout === 'phone';
  const [hand, setHand] = useState<{ index: number; change: WhatIfChange } | null>(null);
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef<{ index: number; change: WhatIfChange } | null>(null);
  // The change can get its record under the hand: what the hand settles on is given to the page as it is then, also when this goes with it.
  const give = useRef(onChange);
  useEffect(() => void (give.current = onChange), [onChange]);
  useEffect(
    () => () => {
      clearTimeout(waiting.current);
      if (latest.current) give.current(latest.current.index, latest.current.change);
    },
    [],
  );
  const settle = (index: number, next: WhatIfChange) => {
    clearTimeout(waiting.current);
    latest.current = null;
    give.current(index, next);
    setHand(null);
  };
  const follow = (index: number) => (next: WhatIfChange) => {
    setHand({ index, change: next });
    onFollow(index, next);
    latest.current = { index, change: next };
    clearTimeout(waiting.current);
    waiting.current = setTimeout(() => settle(index, next), REST);
  };
  const rest = () => latest.current && settle(latest.current.index, latest.current.change);
  const about = { w, locale, plan, result };
  const said = changes.map((change) => partsOf(locale, w, change, plan));
  const nth = (index: number) => said.slice(0, index).filter(Boolean).length;
  return (
    <View style={{ gap: phone ? 20 : 18 }}>
      <View style={{ gap: phone ? 12 : 14 }}>
        <View style={{ gap: phone ? 4 : 8 }}>
          {changes.map((change, i) => {
            const parts = said[i];
            if (!parts) return null;
            return (
              <Sentence
                key={i}
                w={w}
                change={change}
                parts={parts}
                asked={nth(i)}
                onPart={(part) => onPart(i, part)}
                {...(change.kind === 'overlap' ? { shares: { of: sharesOf(change, about), chosen: change.percent, onChoose: (percent: number) => settle(i, { ...change, percent }) } } : {})}
              />
            );
          })}
        </View>
        {answer}
      </View>
      {changes.map((change, i) => {
        const parts = said[i];
        const last = i === changes.length - 1 ? end : null;
        const takeOut = onTakeOut ? (
          <Act small onPress={() => onTakeOut(i)} said={parts ? `${w.takeOut}: ${saidWhole(w, change, parts)}` : undefined}>
            {w.takeOut}
          </Act>
        ) : null;
        const under = parts ? linesUnder(about, change, phone) : w.says.gone;
        return (
          <View key={i} role="group" aria-label={parts ? saidWhole(w, change, parts) : w.says.gone} style={{ gap: phone ? 18 : 14 }}>
            {!parts ? null : change.kind === 'weekdays' ? (
              <Week page={page} change={change} onChange={(next) => settle(i, next)} />
            ) : (
              <TryDrawing w={w} plan={plan} change={hand?.index === i ? hand.change : change} worked={{ change, result }} onChange={follow(i)} onRest={rest} />
            )}
            {under || takeOut || last ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 4, marginTop: phone ? -6 : -10 }}>
                {under ? (
                  <View style={{ flexShrink: 1 }}>
                    <Words as="note" tone="mute">
                      {under}
                    </Words>
                  </View>
                ) : null}
                <View style={{ marginStart: phone ? 0 : 'auto', flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>
                  {takeOut}
                  {last}
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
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
function Week({ change, onChange, page: { w, plan } }: { change: Extract<WhatIfChange, { kind: 'weekdays' }>; onChange: (next: WhatIfChange) => void; page: WhatIf }) {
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
            to={{ onPress: () => onChange({ ...change, workingWeekdays: works ? change.workingWeekdays.filter((d) => d !== day) : [...change.workingWeekdays, day].sort((a, b) => a - b) }) }}
            off={last}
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
