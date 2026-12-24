import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { G } from 'react-native-svg';
import { CHAIN_REACH, dayNumber, heldBy, layChain, type ChainData, type ChainLaid } from '@almodeer/charts';
import { deliveryWords, personName } from '@almodeer/i18n';
import { movement } from '@almodeer/tokens';
import { useLook } from '../../kit/look';
import { Act } from '../../kit/parts/Buttons';
import { Facts, Lines } from '../../kit/parts/Rows';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { web } from '../../ui/web';
import { Drawing, type Label } from '../Drawing';
import { Face } from '../marks';
import { Shapes } from '../Shapes';
import type { ChainListProps, ChainProps, DrawnList, LateWork, Step } from './contract';
import { DateEnd, placed, useAxisWords, useChainWords, useNames, useWorkRoom } from './shared';

const daysSince = (day: string, today: string) => dayNumber(today) - dayNumber(day);

function dataOf({ today, late, then, waiting }: Pick<ChainProps, 'today' | 'late' | 'then' | 'waiting'>): ChainData {
  const last = then[then.length - 1];
  const early = last?.doneOn && last.due ? daysSince(last.doneOn, last.due) : 0;
  return {
    // What waited on a finished task alone no longer waits.
    late: late.map((r) => (r.doneOn ? { id: r.id, days: null, alone: 0 } : { id: r.id, days: daysSince(r.due, today), alone: r.alone ?? 0 })),
    then: then.map((t) => ({ id: t.id, done: !!t.doneOn })),
    early: early > 0 ? early : null,
    waiting,
  };
}

/** Who has it, what is late and what stands behind it. In one row, in two or standing, by its own width. */
export function Chain(props: ChainProps) {
  const { today, late, then, waiting, onList } = props;
  const { keyboard } = useLook();
  const say = useChainWords(today);
  const roomOf = useWorkRoom();
  const axis = useAxisWords(today);
  const [held, setHeld] = useState<string | null>(null);
  const data = useMemo(() => dataOf({ today, late, then, waiting }), [today, late, then, waiting]);
  const lit = held === null ? null : heldBy(data, held);
  const isLit = (lane: string | null) => lit === null || lane === null || lit.includes(lane);

  const undone = late.filter((r) => !r.doneOn).length;
  const freed = undone === 0;
  const alone = data.late.slice(0, 2).reduce((sum, r) => sum + r.alone, 0);
  const last = then[then.length - 1];
  const said = say.chainSaid({
    late: undone,
    behind: then.length + waiting + alone,
    last: last?.doneOn ? { name: last.name, on: last.doneOn, days: last.due ? daysSince(last.due, last.doneOn) : null } : null,
    freed: freed ? waiting : 0,
  });

  const byId = new Map(late.map((r) => [r.id, r]));
  const lateBy = (r: LateWork) => say.workLate(daysSince(r.due, today));
  const whole = (r: LateWork) => [r.name, r.who.name, r.doneOn ? say.finished(r.doneOn) : r.done !== null && r.done !== undefined && say.done(r.done), !r.doneOn && lateBy(r) + say.andDue(r.due)].filter(Boolean).join(say.comma);

  const wordsOf = (laid: ChainLaid) => {
    const standing = laid.form === 0;
    const places = data.late.slice(0, 2);
    return (key: string): ReactNode => {
      const [kind, id = ''] = key.split(':');
      const task = byId.get(id);
      const step = then.find((t) => t.id === id);
      const size = standing ? 'phone' : 'medium';
      switch (kind) {
        case 'face': {
          const who = task?.who ?? step?.who;
          return who ? <Face initials={who.initials} side={who.side} photo={who.photo} size={size} /> : <Face size={size} />;
        }
        case 'who':
          return (
            task && (
              <Name name={task.name} lined={held === id}>
                <Doing task={task} today={today} />
                {standing && task.doneOn ? (
                  <Words as="note" tone="mute">
                    {say.finished(task.doneOn)}
                  </Words>
                ) : null}
              </Name>
            )
          );
        case 'late':
          return (
            task && (
              <Words as="note" tone="mute" align={standing ? 'start' : 'end'}>
                <Words weight="600" tone="lateInk" piece>
                  {lateBy(task)}
                </Words>
                {standing ? '' : say.andDue(task.due)}
              </Words>
            )
          );
        case 'done':
          return (
            task?.doneOn && (
              <Words as="note" tone="mute" piece>
                {say.finished(task.doneOn)}
              </Words>
            )
          );
        case 'step':
          return (
            step && (
              <Name name={step.name}>
                <StepLines step={step} today={today} short={standing} after={step === then[0] ? undone : 0} />
              </Name>
            )
          );
        case 'early':
          return (
            <Words as="note" weight="600" piece>
              {say.stands(-(data.early ?? 0)).words}
            </Words>
          );
        case 'more':
          return (
            <Act small onPress={onList}>
              {say.moreLate(late.length - laid.rows.length, standing)}
            </Act>
          );
        case 'waiting': {
          const all = say.waiting(waiting, freed);
          const others = places.flatMap((r, i) => (r.alone > 0 ? [{ i, n: r.alone }] : []));
          if (!standing)
            return (
              <View>
                <Words as="body" tight weight="600">
                  {all.count}
                </Words>
                <Words as="note" tone="mute">
                  {all.rest}
                </Words>
              </View>
            );
          const lead = waiting > 0 ? all : say.alone(others[0]!.n, others[0]!.i, places.length);
          return (
            <Words as="note" tone="mute" balance>
              <Words weight="600" tone="ink">
                {lead.count}
              </Words>
              {` ${lead.rest}`}
              {others
                .slice(waiting > 0 ? 0 : 1)
                .map((o) => say.andAlone(o.n, o.i, places.length))
                .join('')}
            </Words>
          );
        }
        case 'alone': {
          const at = places.findIndex((r) => r.id === id);
          const only = say.alone(places[at]?.alone ?? 0, at, places.length);
          return (
            <Words as="note" tone="mute" balance>
              <Words weight="600" tone="ink">
                {only.count}
              </Words>
              {` ${only.rest}`}
            </Words>
          );
        }
        default:
          return axis(key);
      }
    };
  };

  return (
    <Drawing
      said={said}
      draw={(room) => {
        const laid = layChain(roomOf(room), data);
        const words = wordsOf(laid);
        // What a row's own words say, its press says to a screen reader, once and whole.
        const inRow = (key: string) => /^(who|late|done|face):/.test(key) && byId.has(key.slice(key.indexOf(':') + 1));
        const lanes = new Map(laid.places.map((p) => [p.key, p.lane]));
        const labels: Label[] = placed(laid.places, words, inRow).map((label) => ({ ...label, words: <Lit on={isLit(lanes.get(label.key) ?? null)}>{label.words}</Lit> }));
        return {
          height: laid.height,
          reach: laid.form === 0 ? CHAIN_REACH + 1 : 0,
          over: laid.lanes.map(({ lane, shapes }, i) => (
            <Lane key={i} on={isLit(lane)}>
              <Shapes of={shapes} />
            </Lane>
          )),
          labels,
          press: laid.rows.map((row) => {
            const task = byId.get(row.id)!;
            const leave = () => setHeld((was) => (was === row.id ? null : was));
            return (
              <Target
                key={row.id}
                to={task.open}
                aria-label={whole(task)}
                onHoverIn={() => setHeld(row.id)}
                onHoverOut={leave}
                onFocus={() => keyboard && setHeld(row.id)}
                onBlur={leave}
                style={{ position: 'absolute', start: row.s, top: row.y, width: row.w, height: row.h, borderRadius: 12 }}
              />
            );
          }),
        };
      }}
    />
  );
}

/** A record's name over its own lines. */
function Name({ name, lined = false, children }: { name: string; lined?: boolean; children: ReactNode }) {
  return (
    <View>
      <Words record tight weight="600" style={lined ? web({ textDecorationLine: 'underline', textDecorationThickness: '1.5px', textUnderlineOffset: '4px' }) : undefined}>
        {name}
      </Words>
      {children}
    </View>
  );
}

/** Who has a late task and how far it is. With very large letters each takes a line of its own, and no dot is left at the end of one. */
function Doing({ task: { who, done, doneOn, said }, today }: { task: LateWork; today: string }) {
  const { locale } = useLook();
  const say = useChainWords(today);
  if (said) return said;
  return <Facts of={[personName(locale, who.name), !doneOn && done !== null && done !== undefined ? say.done(done) : null]} />;
}

/** What a step is: a date of the contract first, in red once it has passed; then whose it is, how long it takes and what it releases. */
export function StepLines({ step, today, short, after }: { step: Step; today: string; short: boolean; /** How many late tasks it waits for. */ after: number }) {
  const { locale } = useLook();
  const say = useChainWords(today);
  const { who, days, once, due, doneOn, contract, delivered, releases } = step;
  if (delivered && !doneOn) {
    return (
      <Words as="note" tone="mute" balance>
        {deliveryWords(locale, today, delivered).line}
      </Words>
    );
  }
  const passed = contract && due && !doneOn && daysSince(due, today) > 0 ? { by: say.stands(daysSince(due, today)).words, due } : null;
  const date = doneOn ? (contract ? say.date(doneOn) : null) : contract && due && !passed ? say.dueLine(say.date(due)) : null;
  const whose = who?.side === 'you' ? (short || doneOn ? null : say.yours) : who ? personName(locale, who.name) : say.nobody;
  const long = days ? (once && !doneOn ? `${say.workingDays(days)}${say.comma}${once}` : say.workingDays(days, short || doneOn ? 0 : after)) : null;
  const money = releases && !doneOn ? say.releases(releases, short && !!(passed || whose || long)) : null;
  if (short) {
    const late = passed ? (
      <Words weight="600" tone="lateInk" piece>
        {passed.by}
      </Words>
    ) : null;
    const facts = <Facts of={[late, date, whose, once && !doneOn ? null : long, money]} />;
    return once && !doneOn ? (
      <>
        {facts}
        <Words as="note" tone="mute" balance>
          {once}
        </Words>
      </>
    ) : (
      facts
    );
  }
  return (
    <>
      {passed ? (
        <Words as="note" tone="mute">
          <Words weight="600" tone="lateInk" piece>
            {passed.by}
          </Words>
          {say.andDue(passed.due)}
        </Words>
      ) : null}
      {[date, whose, long].map((line) =>
        line ? (
          <Words key={line} as="note" tone="mute" balance>
            {line}
          </Words>
        ) : null,
      )}
      {money ? (
        <Words as="note" weight="600">
          {money}
        </Words>
      ) : null}
    </>
  );
}

const AnimatedG = Animated.createAnimatedComponent(G);
/** How much is left of what a late task doesn't hold, while that task is pointed at. */
const LOWERED = 0.28;

function useLit(on: boolean) {
  const { still } = useLook();
  const seen = useSharedValue(on ? 1 : LOWERED);
  useEffect(() => {
    seen.set(withTiming(on ? 1 : LOWERED, { duration: still ? 0 : movement.quick, reduceMotion: ReduceMotion.Never }));
  }, [on, still, seen]);
  return seen;
}

function Lane({ on, children }: { on: boolean; children: ReactNode }) {
  const seen = useLit(on);
  const props = useAnimatedProps(() => ({ opacity: seen.get() }));
  return <AnimatedG animatedProps={props}>{children}</AnimatedG>;
}

function Lit({ on, children }: { on: boolean; children: ReactNode }) {
  const seen = useLit(on);
  const style = useAnimatedStyle(() => ({ opacity: seen.get() }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** The chain as a list: every late task, what it goes through, and every commitment behind it with its own date. */
export function useChainList({ today, late, then, waits }: ChainListProps): DrawnList {
  const { locale } = useLook();
  const say = useChainWords(today);
  const namesOf = useNames();
  const short = (on: string | null) => (on ? say.date(on, true) : null);
  const undone = late.filter((r) => !r.doneOn);
  const end = (on: string | null) => (on ? <DateEnd on={short(on)} lines={[]} /> : undefined);
  const waiting = (all: ChainListProps['waits']) => all.map((r) => ({ id: r.id, name: r.name, note: namesOf(r.who), ...(r.due ? { end: end(r.due) } : {}), ...(r.open ? { open: r.open } : {}) }));
  const task = (r: LateWork) => ({
    id: r.id,
    name: r.name,
    note: <Doing task={r} today={today} />,
    state: r.doneOn ? ('done' as const) : ('late' as const),
    end: r.doneOn ? <DateEnd on={short(r.doneOn)} lines={[]} /> : <DateEnd on={short(r.due)} lines={[{ words: say.workLate(daysSince(r.due, today)), late: true }]} />,
    open: r.open,
  });
  const finished = late.filter((r) => r.doneOn);
  const groups: DrawnList['groups'] = [
    { id: 'late', title: say.lists.late(undone.length), counted: true, items: undone.map(task) },
    { id: 'finished', title: say.lists.finished, items: finished.map(task) },
    {
      id: 'then',
      ...(undone.length > 0 ? { title: say.lists.both(undone.length), counted: true } : {}),
      items: then.map((t, i) => ({
        id: t.id,
        name: t.name,
        note: t.delivered && !t.doneOn ? deliveryWords(locale, today, t.delivered).line : <Lines of={[t.who ? personName(locale, t.who.name) : say.nobody, i === 0 && undone.length > 0 && !t.doneOn && !t.delivered ? say.lists.startsAfter(undone.length) : null]} />,
        ...(t.doneOn ? { state: 'done' as const } : {}),
        end: t.contract && t.due && !t.doneOn && !t.delivered && daysSince(t.due, today) > 0 ? <DateEnd on={short(t.due)} lines={[{ words: say.stands(daysSince(t.due, today)).words, late: true }]} /> : end(t.doneOn ?? t.due),
      })),
    },
    { id: 'after', ...(undone.length > 0 ? { title: say.lists.after } : {}), items: waiting(waits.filter((r) => r.on === undefined)) },
    ...late.map((r) => {
      const own = waits.filter((x) => x.on === r.id);
      return { id: `alone:${r.id}`, title: say.lists.alone(own.length, r.name), counted: true, items: waiting(own) };
    }),
  ];
  return { title: say.lists.chain(undone.length), note: say.lists.chainNote, groups: groups.filter((g) => g.items.length > 0) };
}
