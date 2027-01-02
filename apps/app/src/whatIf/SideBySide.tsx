import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { calendarDaysBetween, changeDates, WHAT_IF_LIMITS, type ChangeDates, type WhatIfBase, type WhatIfResult } from '@almodeer/domain';
import { dayNumber, laneHead, laneLines, layLane, type LaneData } from '@almodeer/charts';
import { dueDays, ownDay } from '@almodeer/i18n';
import { styleOf } from '@almodeer/tokens';
import { Drawing } from '../drawings/Drawing';
import { Shapes } from '../drawings/Shapes';
import { monthOf, monthSaid, placed, useWorkRoom } from '../drawings/chain/shared';
import { OWN_INKS } from '../kit/edge';
import { Heard } from '../kit/Heard';
import { useLook } from '../kit/look';
import { usePage } from '../kit/Page';
import { Act, Drop, Either, Menu, Nothing } from '../kit/parts';
import { moveTo } from '../kit/parts/keys';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { Icon } from '../ui/Icon';
import { Measured } from '../ui/Measured';
import { CaretRightIcon, CheckIcon } from '../ui/icons';
import { isWeb } from '../ui/web';
import { lateWords, missedWords } from './Answer';
import { landsOn } from './Rest';
import { setApart, type SideCell } from './side';
import { gainOf, type Option, type WhatIf } from './useWhatIf';

/** One option with its figures: its own for what was moved already, as they were worked out then. */
interface Lane {
  option: Option | null;
  name: string;
  dates: ChangeDates;
  result: WhatIfResult;
}

function useLanes(page: WhatIf): Lane[] {
  const { shown, plan, locally, w } = page;
  const trpc = useTRPC();
  const { project } = useSession();
  const moved = shown.filter((o) => o.state === 'moved').map((o) => o.id!);
  const { data } = useQuery(trpc.whatIf.compare.queryOptions({ projectId: project?.id ?? '', ids: moved }, { enabled: !!project && moved.length > 0 }));
  return useMemo(() => {
    const lane = (option: Option | null, name: string, result: WhatIfResult): Lane => ({ option, name, result, dates: changeDates(plan, option?.changes ?? [], result) });
    return [
      lane(null, w.side.asIs, locally([])),
      ...shown.flatMap((o) => {
        const result = o.state === 'moved' ? data?.scenarios.find((s) => s.scenario.id === o.id)?.result : locally(o.changes);
        return result ? [lane(o, o.name, result)] : [];
      }),
    ];
  }, [shown, plan, locally, w, data]);
}

const keyOf = (lane: Lane) => lane.option?.key ?? 'plan';

/** From this wide a page on, the lanes have room beside the names and the counts. */
const BESIDE = 600;

/** Up to three options beside the plan as it is: the end date of each on one scale, what each would miss, and where the contract's dates land. */
export function SideBySide({ page, picked, onPick }: { page: WhatIf; picked: Option | null; onPick: (option: Option) => void }) {
  const { w, base } = page;
  const { layout, scale } = useLook();
  const { width } = usePage();
  const lanes = useLanes(page);
  if (!page.comparable.length && !page.shown.length) return <Nothing words={w.side.empty} />;
  const stacked = layout === 'phone' || scale >= 1.6 || width < BESIDE * scale;
  const lateIn = (lane: Lane) => (lane.result.commitments.dates ?? []).filter((c) => landsOn(c.dates, base) > c.due).length;
  const all = { missed: lanes[0]!.dates.milestones.length, late: lanes[0]!.result.commitments.dates?.length ?? 0 };
  return (
    <View style={{ gap: 28, paddingTop: stacked ? 14 : 0 }}>
      <View>
        <Lanes page={page} lanes={lanes} picked={picked} onPick={onPick} stacked={stacked} lateIn={lateIn} all={all} />
        <Shown page={page} />
      </View>
      {stacked ? (
        <>
          <Counted title={w.count(w.side.missed, all.missed)} lanes={lanes} of={(lane) => lane.dates.missed[base]} none={w.list.noPace} />
          <Counted title={w.fill(w.side.late, { count: all.late })} lanes={lanes} of={lateIn} none={w.list.noPace} />
        </>
      ) : null}
      <WhereTheyLand page={page} lanes={lanes} stacked={stacked} />
    </View>
  );
}

const ends = ({ dates }: Lane): LaneData['ends'] => ({ plan: dayNumber(dates.key.dates.earliest), pace: dates.key.dates.likely === null ? null : dayNumber(dates.key.dates.likely) });

function Lanes({ page, lanes, picked, onPick, stacked, lateIn, all }: { page: WhatIf; lanes: readonly Lane[]; picked: Option | null; onPick: (option: Option) => void; stacked: boolean; lateIn: (lane: Lane) => number; all: { missed: number; late: number } }) {
  const { w, base } = page;
  const { c, locale, layout, rtl, scale } = useLook();
  const { wide: ample } = usePage();
  const roomOf = useWorkRoom();
  const month = monthOf(locale);
  const wide = (day: number, year: boolean) => month(day, year).length * styleOf('small', locale, layout).size * scale * 0.6 + 8;
  const { key } = lanes[0]!.dates;
  const due = key.contract ? { on: key.contract, off: key.taskId === null ? null : page.plan.off?.[key.taskId] } : null;
  // The line stands on the day the contract gives, as its words do.
  const contract = due && dayNumber(ownDay(due));
  const days = lanes.flatMap((lane) => [ends(lane).plan, ends(lane).pace ?? ends(lane).plan]).concat(contract ?? []);
  const [low, high] = [Math.min(...days), Math.max(...days)];
  const room = Math.max(14, Math.round((high - low) * 0.12));
  const axis = { from: low - (stacked ? room : Math.round(room / 3)), to: high + room * 2, contract };
  const desktop = layout === 'desktop';
  const roomy = desktop && ample;
  const head = (
    <Drawing
      said={due === null ? w.keyed(w.side.lanesPlain, key.name) : w.keyed(w.side.lanes, key.name, { date: dueDays(locale, due, w.long) })}
      draw={(room1) => {
        const laid = laneHead(roomOf(room1), axis, wide);
        return {
          height: laid.height,
          labels: placed(laid.places, (at) =>
            at === 'contract' ? (
              <Words as="small" weight="600" piece>
                {w.fill(w.side.contract, { date: w.day(ownDay(due!)) })}
              </Words>
            ) : (
              <Words as="small" tone="mute" piece>
                {monthSaid(locale, at)}
              </Words>
            ),
          ),
        };
      }}
    />
  );
  const lane = (of: Lane, first: boolean) => {
    const { dates } = of;
    const now = ends(of);
    const was = ends(lanes[0]!);
    const late = (on: string) => !!key.contract && on > key.contract;
    // Beside each other the two have half of a narrow drawing each.
    const words = (width: number) => (at: string): ReactNode => {
      const on = at === 'plan' ? dates.key.dates.earliest : dates.key.dates.likely!;
      return (
        <View style={{ alignItems: 'center' }}>
          <Words as="small" weight="600" tone={late(on) ? 'lateInk' : 'ink'} piece>
            {w.day(on)}
          </Words>
          {first ? (
            <Words as="small" tone="mute" align="center" style={desktop ? undefined : { maxWidth: Math.min(84 * scale, (width - 14) / 2) }}>
              {at === 'plan' ? w.side.toPlan : w.side.atPace}
            </Words>
          ) : null}
        </View>
      );
    };
    return (
      <Drawing
        said={`${of.name}: ${[`${w.long(dates.key.dates.earliest)} ${w.side.toPlan}`, ...(dates.key.dates.likely ? [`${w.long(dates.key.dates.likely)} ${w.side.atPace}`] : [])].join(w.comma)}`}
        draw={(room1) => {
          const laid = layLane(roomOf(room1), { ...axis, ends: now, was: first ? null : was });
          return { height: laid.height, under: <Shapes of={laid.shapes} />, labels: placed(laid.places, words(room1.width), () => true) };
        }}
      />
    );
  };
  if (stacked)
    return (
      <View style={{ gap: 14 }}>
        <Words as="name" heading={2}>
          {w.keyName(key.name)}
        </Words>
        {head}
        <View role="list">
          {lanes.map((of, i) => (
            <View key={keyOf(of)} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingTop: i ? 14 : 0, paddingBottom: 6 }}>
              {of.option ? (
                <Target to={{ href: page.hrefOf(of.option) as string, before: () => page.see(of.option!) }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
                  <View style={{ flex: 1 }}>
                    <Words weight="500" record="longer">
                      {of.name}
                    </Words>
                    <Gain page={page} lane={of} />
                  </View>
                  <Icon icon={CaretRightIcon} directional size={16} weight="bold" color={c.mute} />
                </Target>
              ) : (
                <Words weight="500">{of.name}</Words>
              )}
              <View style={{ marginTop: 6 }}>
                <Through axis={axis} />
                {lane(of, i === 0)}
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  const [pick, name, count, open] = [30, roomy ? 298 : 190, roomy ? 124 : 92, 64];
  const strong = (now: number | null, was: number | null, says: (count: number) => string) => (
    <View style={{ width: count, alignItems: 'flex-end' }}>
      <Figure now={now} was={was} says={now === null ? w.list.noPace : says(now)} />
    </View>
  );
  const picks = lanes.flatMap(({ option }) => (option && option.state !== 'moved' ? [option] : []));
  const stop = Math.max(0, picks.findIndex(({ key: its }) => its === picked?.key));
  // The choices are one stop for the keyboard. What else a row holds keeps its own keys.
  const keys = (e: { key: string; target: unknown; currentTarget: unknown; preventDefault: () => void }) => {
    const next = (e.target as HTMLElement).role === 'radio' ? moveTo(e.key, stop, picks.length, rtl) : null;
    if (next === null) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
    onPick(picks[next]!);
  };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderColor: c.hair, paddingBottom: 4 }}>
        <View style={{ width: pick + name }}>
          <Words as="small" tone="mute">
            {w.keyed(base === 'pace' ? w.list.pace : w.list.plan, key.name)}
          </Words>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>{head}</View>
        {[roomy ? w.count(w.side.missed, all.missed) : w.fill(w.side.missedShort, { count: all.missed }), w.fill(roomy ? w.side.late : w.side.lateShort, { count: all.late })].map((words) => (
          <View key={words} style={{ width: count, paddingStart: 10 }}>
            <Words as="small" tone="mute" align="end">
              {words}
            </Words>
          </View>
        ))}
        <View style={{ width: open }} />
      </View>
      <View role="radiogroup" aria-label={w.bar.label} {...(isWeb ? ({ onKeyDown: keys } as object) : null)}>
        {lanes.map((of, i) => {
          const { option } = of;
          const on = !!option && option.key === picked?.key;
          return (
            <View key={keyOf(of)} style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: c.hair }}>
              <View style={{ width: pick }}>
                {option && option.state !== 'moved' ? (
                  <Target to={{ onPress: () => onPick(option) }} role="radio" aria-checked={on} tabIndex={option === picks[stop] ? 0 : -1} aria-label={w.named(w.side.pick, of.name)} style={{ width: 44, height: 44, marginStart: -13, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={[{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: on ? c.ink : c.control, backgroundColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }, OWN_INKS]}>{on ? <Icon icon={CheckIcon} weight="bold" size={11} color={c.paper} /> : null}</View>
                  </Target>
                ) : null}
              </View>
              <View style={{ width: name, paddingVertical: 8, paddingEnd: 16 }}>
                <Words weight="600" as="body" record={option ? 'longer' : undefined}>
                  {of.name}
                </Words>
                <Gain page={page} lane={of} />
              </View>
              <View style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center' }}>
                <Through axis={axis} />
                {lane(of, i === 0)}
              </View>
              {strong(of.dates.missed[base], lanes[0]!.dates.missed[base], (n) => missedWords(w, n, { others: of.dates.unlinked.length > 0 }))}
              {strong(lateIn(of), lateIn(lanes[0]!), (n) => lateWords(w, n, all.late))}
              <View style={{ width: open, paddingStart: 20 }}>
                {option ? (
                  <Act small href={page.hrefOf(option) as string} said={w.named(w.side.openNamed, of.name)}>
                    {w.side.open}
                  </Act>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** The months and the contract's day, through the whole height of a lane, so that from one lane to the next they are one line. */
function Through({ axis }: { axis: Pick<LaneData, 'from' | 'to' | 'contract'> }) {
  const { c } = useLook();
  const [width, setWidth] = useState(0);
  const { months, contract } = laneLines(width, axis);
  const line = (at: number, wide: number, colour: string) => <View key={at} style={{ position: 'absolute', top: 0, bottom: 0, start: at - wide / 2, width: wide, backgroundColor: colour }} />;
  return (
    <Measured aria-hidden onSize={(size) => setWidth(size.width)} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }}>
      {width ? months.map((at) => line(at, 1, c.hair)) : null}
      {width && contract !== null ? line(contract, 2, c.ink) : null}
    </Measured>
  );
}

function Gain({ page: { w, base }, lane }: { page: WhatIf; lane: Lane }) {
  const { layout } = useLook();
  if (!lane.option) return null;
  const moves = calendarDaysBetween(lane.dates.key.asIs.earliest, lane.dates.key.dates.earliest) !== 0;
  if (lane.option.state === 'moved' && lane.option.record?.applied)
    return (
      <Words as="note" tone="mute">
        {w.fill(w.side.frozen, { date: w.day(lane.option.record.applied.on) })}
      </Words>
    );
  return (
    <Words as="note" tone={moves ? 'ink' : 'mute'}>
      {gainOf(w, lane.dates, base)}
      {layout === 'phone' && moves ? (
        <Words as="note" tone="mute">
          {` ${base === 'pace' ? w.side.atPace : w.side.toPlan}`}
        </Words>
      ) : null}
    </Words>
  );
}

/** What is kept and isn't on the scale, and which three are. */
function Shown({ page }: { page: WhatIf }) {
  const { w, comparable, options, shown, show } = page;
  const rest = comparable.filter((o) => !shown.some((x) => x.key === o.key));
  if (!rest.length && options.length < 2) return null;
  const toggle = (option: Option) => () => {
    const on = shown.some((o) => o.key === option.key);
    if (on ? shown.length > 1 : shown.length < WHAT_IF_LIMITS.compared) show(on ? shown.filter((o) => o.key !== option.key) : [...shown, option]);
  };
  const ways = (of: readonly Option[]) =>
    of.map((option) => {
      const on = shown.some((o) => o.key === option.key);
      const full = !on && shown.length >= WHAT_IF_LIMITS.compared;
      return { words: option.name, record: true, on, off: full || (on && shown.length === 1), note: full ? w.side.full : undefined, onPress: toggle(option) };
    });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, marginTop: 8 }}>
      {rest.length ? (
        <>
          <Words as="note" tone="mute">
            {w.side.hidden}
          </Words>
          <Words as="note" weight="500">
            {w.names(rest.map((o) => o.name))}
          </Words>
        </>
      ) : null}
      <View style={{ flexShrink: 1 }}>
        <Menu many label={w.side.swap} button={(way) => <Drop {...way}>{w.side.swap}</Drop>} groups={[ways(comparable), ways(options.filter((o) => o.state === 'moved'))]} />
      </View>
    </View>
  );
}

/** On a phone each count is a question, and every option answers it. */
function Counted({ title, lanes, of, none }: { title: string; lanes: readonly Lane[]; of: (lane: Lane) => number | null; /** What is heard where it isn't known. */ none: string }) {
  const { c } = useLook();
  const was = of(lanes[0]!);
  return (
    <View>
      <Words as="name" heading={2}>
        {title}
      </Words>
      <View role="list" style={{ marginTop: 4 }}>
        {lanes.map((lane, i) => {
          const now = of(lane);
          return (
            <View key={keyOf(lane)} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
              <View style={{ flex: 1, paddingVertical: 8 }}>
                <Words record={lane.option ? 'longer' : undefined}>{lane.name}</Words>
              </View>
              <Figure now={now} was={was} says={now === null ? none : null} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** How many there are, strong where it isn't what the plan has. It is heard as `says`, where what it counts stands only over its column or it isn't known. */
function Figure({ now, was, says }: { now: number | null; was: number | null; says: string | null }) {
  return (
    <>
      {says ? <Heard>{says}</Heard> : null}
      <Words aria-hidden={says ? true : undefined} weight={now === was ? '400' : '600'} tone={now === was ? 'mute' : 'ink'} figures>
        {now === null ? '–' : String(now)}
      </Words>
    </>
  );
}

/** Every contract date and sum the options don't agree on, a column each; what is alike in all of them is one sentence. */
function WhereTheyLand({ page, lanes, stacked }: { page: WhatIf; lanes: readonly Lane[]; stacked: boolean }) {
  const { w, base, setBase, plan } = page;
  const { c, locale, m, scale } = useLook();
  /** Letters this large leave a cell no room beside its option's name, so it goes under it. */
  const big = scale >= 1.4;
  const { rows: kept, alike } = setApart({ w, m, locale, base, today: page.dates.today, plan }, lanes.map(({ dates, result }) => ({ milestones: dates.milestones, unlinked: dates.unlinked, money: result.money })));
  const basis = (
    <Either
      label={w.answer.basis}
      ways={[
        { id: 'plan', words: w.answer.plan },
        { id: 'pace', words: w.answer.pace },
      ]}
      chosen={base}
      onChoose={(id: WhatIfBase) => setBase(id)}
    />
  );
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16, rowGap: 10 }}>
        <Words as="name" heading={2}>
          {w.side.table}
        </Words>
        {page.dates.paced ? basis : null}
      </View>
      {!kept.length ? null : stacked ? (
        <View role="list">
          {kept.map((line, i) => (
            <View key={line.key} role="listitem" style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: c.hair, gap: 6 }}>
              <View>
                <Words weight="600" record={line.record ? 'longer' : undefined}>
                  {line.name}
                </Words>
                {line.due ? (
                  <Words as="note" tone="mute">
                    {`${w.side.due} ${line.due}`}
                  </Words>
                ) : null}
              </View>
              {line.cells.map((cell, j) => (
                <View key={keyOf(lanes[j]!)} style={big ? null : { flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <Words as="note" tone="mute" record={j ? 'longer' : undefined} style={{ flexShrink: 1 }}>
                    {lanes[j]!.name}
                  </Words>
                  <CellWords cell={cell} inline={!big} />
                </View>
              ))}
            </View>
          ))}
        </View>
      ) : (
        <View role="table" aria-label={w.side.table}>
          <View role="row" style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14, paddingBottom: 6, borderBottomWidth: 1, borderColor: c.control }}>
            {[base === 'pace' ? w.answer.pace : w.answer.plan, w.side.due, ...lanes.map((lane) => lane.name)].map((words, i) => (
              <View key={i} role="columnheader" style={{ flex: i === 0 ? 2.1 : i === 1 ? 1 : 1.35 }}>
                <Words as="small" tone="mute" record={i > 2 ? 'longer' : undefined}>
                  {words}
                </Words>
              </View>
            ))}
          </View>
          {kept.map((line) => (
            <View key={line.key} role="row" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 53, paddingVertical: 6, borderBottomWidth: 1, borderColor: c.hair }}>
              <View role="rowheader" style={{ flex: 2.1 }}>
                <Words as="note" weight="500" record={line.record ? true : undefined}>
                  {line.name}
                </Words>
              </View>
              <View role="cell" style={{ flex: 1 }}>
                <Words as="note">{line.off?.on ?? line.due}</Words>
                {line.off ? (
                  <Words as="note" tone="mute">
                    {line.off.by}
                  </Words>
                ) : null}
              </View>
              {line.cells.map((cell, j) => (
                <View key={keyOf(lanes[j]!)} role="cell" style={{ flex: 1.35 }}>
                  <CellWords cell={cell} />
                </View>
              ))}
            </View>
          ))}
        </View>
      )}
      <Words as="note" tone="mute">
        {[kept.length ? w.side.asPlan : null, ...alike].filter(Boolean).join(' ')}
      </Words>
    </View>
  );
}

function CellWords({ cell, inline = false }: { cell: SideCell; inline?: boolean }) {
  const { c } = useLook();
  if (cell.same)
    return (
      <Words as="note" tone="mute" align={inline ? 'end' : undefined}>
        {cell.words}
      </Words>
    );
  return (
    <View style={inline ? { alignItems: 'flex-end', flexShrink: 0 } : null}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Words as="note" weight="600">
          {cell.words}
        </Words>
        {cell.met ? <Icon icon={CheckIcon} weight="bold" size={13} color={c.ink} /> : null}
      </View>
      {cell.under ? (
        <Words as="note" tone={cell.late ? 'lateInk' : 'mute'}>
          {cell.under}
        </Words>
      ) : null}
    </View>
  );
}
