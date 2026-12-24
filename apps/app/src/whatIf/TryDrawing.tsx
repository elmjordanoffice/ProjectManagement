import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PanResponder, View } from 'react-native';
import { layTry, type TryLayout } from '@almodeer/charts';
import type { WhatIfChange, WhatIfPlan, WhatIfResult } from '@almodeer/domain';
import type { WhatIfPageWords } from '@almodeer/i18n';
import { styleOf } from '@almodeer/tokens';
import { Drawing } from '../drawings/Drawing';
import { Shapes } from '../drawings/Shapes';
import { monthOf, placed, useChainWords, useWorkRoom } from '../drawings/chain/shared';
import { useLook } from '../kit/look';
import { Round } from '../kit/parts/Choosing';
import { useTell } from '../kit/parts';
import { Words } from '../kit/Words';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { web } from '../ui/web';
import { amountOf, lineOf } from './changes';
import { clamped, stepped, tryOf, type Hold, type Tried } from './hold';
import { handleOf, meansOf, standsAt } from './say';

const KNOB = 28;
const REACH = 44;
/** How far a hand goes before a press is a pull. */
const PULL = 4;

interface TryDrawingProps {
  w: WhatIfPageWords;
  plan: WhatIfPlan;
  /** The change as the hand has it. */
  change: WhatIfChange;
  /** What the plan makes of it, which may come a moment after the hand. */
  worked: { change: WhatIfChange; result: WhatIfResult };
  onChange: (next: WhatIfChange) => void;
  /** The hand has let go. */
  onRest: () => void;
}

type Held = Tried['holds'][number];

/** What the hand has hold of, as the change says it now. */
const valueOf = (change: WhatIfChange, hold: Held, plan: WhatIfPlan): number => tryValue(change, hold.id, plan) ?? hold.value;
function tryValue(change: WhatIfChange, id: Hold['id'], plan: WhatIfPlan): number | null {
  const day = (on: string) => Math.round(Date.parse(`${on}T00:00:00Z`) / 86_400_000);
  if (id === 'share' && change.kind === 'overlap') return Math.max(change.percent, plan.schedule.tasks.find((t) => t.id === change.fromTaskId)?.percentComplete ?? 0);
  if (id === 'days' && (change.kind === 'duration' || change.kind === 'assumption')) return change.days;
  if (id === 'on' && (change.kind === 'start' || change.kind === 'dependency' || change.kind === 'duty')) return day(change.on);
  if (id === 'offFrom' && change.kind === 'daysOff') return day(change.from);
  if (id === 'offTo' && change.kind === 'daysOff') return day(change.to);
  if (id === 'amount' && change.kind === 'cost') return Number(change.amountMinor);
  return null;
}

/** The control: the work the change is about, on its days, over where the plan has it, and a handle on what is asked. */
export function TryDrawing({ w, plan, change, worked, onChange, onRest }: TryDrawingProps) {
  const { locale, layout, scale } = useLook();
  const roomOf = useWorkRoom();
  const { today: todayWord } = useChainWords(plan.today);
  /** While the hand holds it, the days under it stand still. */
  const [still, setStill] = useState<Pick<Tried, 'from' | 'to'> | null>(null);
  const now = tryOf(worked.change, plan, worked.result, layout === 'phone');
  if (!now) return null;
  const tried: Tried = still ? { ...now, ...still } : now;
  const about = { w, locale, plan, result: worked.result };
  const wide = (words: string) => words.length * styleOf('small', locale, layout).size * scale * 0.56;
  const month = monthOf(locale);
  const words = (key: string): ReactNode => {
    if (key === 'today')
      return (
        <Words as="small" weight="600" tone="today" piece>
          {todayWord}
        </Words>
      );
    if (key.startsWith('month:'))
      return (
        <Words as="small" tone="mute" piece>
          {month(Number(key.slice(6)))}
        </Words>
      );
    if (key === 'line')
      return (
        <Words as="small" weight="600" piece>
          {`${w.keyName(worked.result.key.name)} ${w.day(worked.result.key.dates.earliest)}`}
        </Words>
      );
    return <RowWords row={key.slice(4)} w={w} plan={plan} worked={worked} />;
  };
  const give = (hold: Held, to: number) => onChange(hold.set(to));
  return (
    <View style={{ gap: 4 }}>
      <Drawing
        said={lineOf(locale, w, worked.change, plan)}
        draw={(room) => {
          const laid = layTry(roomOf(room), { ...tried, nameWidth: (day) => wide(month(day)) });
          const handles = tried.holds.map((hold) => {
            const at = laid.holds.find(({ id }) => id === hold.id)!;
            const value = valueOf(change, hold, plan);
            return { hold, at, value, x: at.from + knobAt(hold, at, value) };
          });
          return {
            height: laid.height,
            under: <Shapes of={laid.under} />,
            over: <Shapes of={laid.over} />,
            labels: placed(laid.places, words),
            press: handles.map(({ hold, at, value, x }) => (
              <Handle
                key={hold.id}
                hold={hold}
                at={at}
                own={ownOf(x, at, handles.flatMap((other) => (other.hold.row === hold.row && other.hold.id !== hold.id ? [other.x] : [])))}
                value={value}
                label={handleOf(about, change, hold.id)}
                heard={(to) => standsAt(about, change, hold.id, to).heard}
                onHold={(on) => setStill(on ? { from: tried.from, to: tried.to } : null)}
                onChange={(to) => give(hold, to)}
                onRest={onRest}
              />
            )),
          };
        }}
      />
      {layout === 'phone' ? tried.holds.map((hold) => <Between key={hold.id} hold={{ ...hold, value: valueOf(change, hold, plan) }} says={standsAt(about, change, hold.id, valueOf(change, hold, plan))} label={handleOf(about, change, hold.id)} w={w} onChange={(value) => give(hold, value)} />) : null}
    </View>
  );
}

/** Whether the line under the drawing still has something to say that a phone's two buttons don't. */
export function linesUnder(about: Parameters<typeof meansOf>[0], change: WhatIfChange, phone: boolean): string | null {
  if (phone && change.kind !== 'daysOff' && change.kind !== 'weekdays' && change.kind !== 'defer' && change.kind !== 'cost') return null;
  return meansOf(about, change);
}

/** A name over what is said of it: what holds in ink, what was or is quiet. */
function Two({ w, name, record = true, strong, quiet }: { w: WhatIfPageWords; name: string; record?: boolean; strong?: string; quiet?: string }) {
  return (
    <View>
      <Words as="small" weight="500" record={record ? 1 : undefined}>
        {name}
      </Words>
      <Words as="small" tone="mute">
        {strong ? (
          <Words as="small" weight="600" tone="ink" piece>
            {strong}
          </Words>
        ) : null}
        {strong && quiet ? w.comma : ''}
        {quiet ?? ''}
      </Words>
    </View>
  );
}

/** What a row says: whose days these are, and which. */
function RowWords({ row, w, plan, worked: { change, result } }: { row: string; w: WhatIfPageWords; plan: WhatIfPlan; worked: TryDrawingProps['worked'] }) {
  const { locale } = useLook();
  const taskOf = (id: string | null | undefined) => plan.schedule.tasks.find((t) => t.id === id);
  const d = w.drawing;
  if (row === 'from' && change.kind === 'overlap') {
    const from = taskOf(change.fromTaskId);
    return from ? <Two w={w} name={from.name} quiet={from.percentComplete > 0 ? w.fill(d.done, { share: w.percent(from.percentComplete) }) : d.notBegun} /> : null;
  }
  if (row === 'off' && change.kind === 'daysOff') return <Two w={w} name={d.off} record={false} strong={w.span(change.from, change.to)} />;
  if (row === 'arrives' && (change.kind === 'dependency' || change.kind === 'duty')) {
    const entry = change.kind === 'dependency' ? plan.dependencies.find((x) => x.id === change.entryId) : undefined;
    const name = entry?.title ?? (change.kind === 'duty' ? plan.clientDuties.find((x) => x.id === change.itemId)?.label : undefined) ?? '';
    return <Two w={w} name={name} strong={w.fill(d.arrives, { date: w.day(change.on) })} quiet={entry?.neededBy ? w.fill(d.needed, { date: w.day(entry.neededBy) }) : undefined} />;
  }
  if (row === 'line' && change.kind === 'cost') {
    const line = plan.lines.find((l) => l.id === change.lineId);
    return line ? <Two w={w} name={line.name} strong={w.fill(d.added, { amount: amountOf(locale, plan, change.amountMinor) })} quiet={w.fill(d.planned, { amount: amountOf(locale, plan, line.plannedMinor) })} /> : null;
  }
  const taskId = 'taskId' in change ? change.taskId : change.kind === 'overlap' ? plan.schedule.links.find((l) => l.id === change.linkId)?.successorId : change.kind === 'dependency' ? plan.dependencies.find((x) => x.id === change.entryId)?.taskId : change.kind === 'assumption' ? plan.assumptions.find((x) => x.id === change.entryId)?.taskId : null;
  const task = taskOf(taskId);
  if (!task) return null;
  const t = result.tasks.find((x) => x.taskId === taskId);
  if (change.kind === 'defer') return <Two w={w} name={task.name} strong={d.after} quiet={t ? w.wasSpan(t.asIsStart, t.asIsFinish) : undefined} />;
  if (!t) return null;
  const same = t.start === t.asIsStart && t.finish === t.asIsFinish;
  return <Two w={w} name={task.name} strong={w.span(t.start, t.finish)} quiet={same ? undefined : w.wasSpan(t.asIsStart, t.asIsFinish)} />;
}

type Laid = TryLayout['holds'][number];
interface Stretch {
  from: number;
  to: number;
}

const wideOf = ({ from, to }: Laid) => Math.max(1, to - from);

/** Where a handle stands on its stretch. */
function knobAt(hold: Held, at: Laid, value: number): number {
  const x = ((hold.placeOf(value) - (hold.placeOf(hold.value) - hold.at) - hold.from) / (hold.to - hold.from || 1)) * wideOf(at);
  return Math.min(wideOf(at), Math.max(0, x));
}

/** What is pressed for a handle: its stretch and what a finger needs around it. Two on one line share it at the middle between them, so neither lies over the other. */
function ownOf(x: number, at: Laid, others: readonly number[]): Stretch {
  const middles = others.map((other) => ({ before: other < x, at: (other + x) / 2 }));
  return {
    from: Math.max(at.from - REACH / 2, ...middles.flatMap((middle) => (middle.before ? [middle.at] : []))),
    to: Math.min(at.from + wideOf(at) + REACH / 2, ...middles.flatMap((middle) => (middle.before ? [] : [middle.at]))),
  };
}

interface HandleProps {
  hold: Held;
  at: Laid;
  own: Stretch;
  value: number;
  label: string;
  heard: (value: number) => string;
  onHold: (held: boolean) => void;
  onChange: (value: number) => void;
  onRest: () => void;
}

/** A round handle on its own stretch of the drawing: pulled, pressed where it should go, or moved with the keys. */
function Handle({ hold, at, own, value, label, heard, onHold, onChange, onRest }: HandleProps) {
  const { c, rtl, focusRing, keyboard } = useLook();
  const [on, setOn] = useState(false);
  const [held, setHeld] = useState(false);
  const wide = wideOf(at);
  const span = hold.to - hold.from || 1;
  const knob = knobAt(hold, at, value);
  const give = (to: number) => {
    const next = clamped(hold, Math.round(to));
    if (next !== value) onChange(next);
  };
  const live = useRef({ wide, span, rtl, hold, knob, at, own, give, onHold, onRest });
  useLayoutEffect(() => {
    live.current = { wide, span, rtl, hold, knob, at, own, give, onHold, onRest };
  });
  const [hand] = useState(() => {
    let from = 0;
    let moved = false;
    const to = (x: number) => {
      const { wide: w, span: s, hold: h, give: set } = live.current;
      const aside = h.at - h.placeOf(h.value);
      const raw = h.valueAt(h.from + (Math.min(w, Math.max(0, x)) / w) * s - aside);
      set(h.step > h.fine ? Math.round(raw / h.step) * h.step : raw);
    };
    const end = () => {
      setHeld(false);
      live.current.onHold(false);
      live.current.onRest();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !moved,
      onPanResponderGrant: (e) => {
        const { rtl: turned, knob: k, at: line, own: part, onHold: hold1 } = live.current;
        const x = part.from - line.from + (turned ? part.to - part.from - e.nativeEvent.locationX : e.nativeEvent.locationX);
        // On the handle it stays where it is; beside it, it goes there.
        from = Math.abs(x - k) <= KNOB / 2 + 4 ? k : x;
        moved = false;
        setHeld(true);
        hold1(true);
      },
      onPanResponderMove: (_, { dx }) => {
        if (Math.abs(dx) > PULL) moved = true;
        if (moved) to(from + (live.current.rtl ? -dx : dx));
      },
      onPanResponderRelease: (_, { dx }) => {
        if (moved) to(from + (live.current.rtl ? -dx : dx));
        else if (from !== live.current.knob) to(from);
        end();
      },
      onPanResponderTerminate: end,
    });
  });
  const onKeyDown = (e: { key: string; shiftKey: boolean; preventDefault: () => void }) => {
    const [back, ahead] = rtl ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    const by = e.shiftKey ? hold.fine : hold.step;
    const far = hold.step === hold.fine ? hold.step * 5 : hold.step * 2;
    const here = { ...hold, value };
    const next: Record<string, () => number> = { [back]: () => stepped(here, -by), ArrowDown: () => stepped(here, -by), [ahead]: () => stepped(here, by), ArrowUp: () => stepped(here, by), PageDown: () => clamped(hold, value - far), PageUp: () => clamped(hold, value + far), Home: () => hold.min, End: () => (hold.max > hold.valueAt(hold.to) ? hold.valueAt(hold.to) : hold.max) };
    if (!(e.key in next)) return;
    e.preventDefault();
    give(next[e.key]!());
  };
  return (
    <View
      role="slider"
      accessible
      focusable
      aria-label={label}
      aria-valuemin={hold.min}
      aria-valuemax={hold.max}
      aria-valuenow={value}
      aria-valuetext={heard(value)}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => give(stepped({ ...hold, value }, e.nativeEvent.actionName === 'increment' ? hold.step : -hold.step))}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
      {...({ onKeyDown, ...hand.panHandlers } as object)}
      style={[{ position: 'absolute', top: at.y - REACH / 2, start: own.from, width: own.to - own.from, height: REACH }, web({ cursor: held ? 'grabbing' : 'grab', touchAction: 'pan-y', userSelect: 'none', outlineStyle: 'none' })]}
    >
      <View
        pointerEvents="none"
        style={[
          { position: 'absolute', top: (REACH - KNOB) / 2, start: at.from + knob - own.from - KNOB / 2, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 1.75, borderColor: c.ink, backgroundColor: c.raised, boxShadow: held ? '0 3px 10px rgba(0,0,0,0.24)' : '0 1px 4px rgba(0,0,0,0.16)' },
          on && keyboard ? web({ outlineStyle: 'solid', outlineWidth: focusRing, outlineColor: c.focus, outlineOffset: 3 }) : null,
        ]}
      />
    </View>
  );
}

/** On a phone, a step back, where it stands, and a step on. */
function Between({ hold, says, label, w, onChange }: { hold: Held; says: { heard: string; title: string; note: string | null }; label: string; w: WhatIfPageWords; onChange: (value: number) => void }) {
  const tell = useTell();
  const pressed = useRef(false);
  const dated = hold.id === 'on' || hold.id === 'offFrom' || hold.id === 'offTo';
  useEffect(() => {
    if (pressed.current) tell(says.heard);
    pressed.current = false;
  }, [says.heard, tell]);
  const go = (by: number) => () => {
    pressed.current = true;
    onChange(stepped(hold, by));
  };
  return (
    <View role="group" aria-label={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
      <Round icon={MinusIcon} ringed label={dated ? w.hold.earlier : w.hold.less} off={hold.value <= hold.min} onPress={go(-hold.step)} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Words weight="600" align="center">
          {says.title}
        </Words>
        {says.note ? (
          <Words as="note" tone="mute" align="center">
            {says.note}
          </Words>
        ) : null}
      </View>
      <Round icon={PlusIcon} ringed label={dated ? w.hold.later : w.hold.more} off={hold.value >= hold.max} onPress={go(hold.step)} />
    </View>
  );
}
