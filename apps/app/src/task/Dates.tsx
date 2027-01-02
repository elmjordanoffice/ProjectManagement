import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { MilestoneDates } from '@almodeer/domain';
import { clauseLabel, formatDate, isolate, unlinkedItsWords, type TaskPanelWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { DayRuler } from '../drawings/chain';
import { Act, Acts, Answers, Choices, DayField, Field, PickField, Second } from '../kit/parts';
import { Round } from '../kit/parts/Choosing';
import { land } from '../kit/parts/landing';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { parseDay } from '../lib/dates';
import { usePlanActions, type PlanActions } from '../plan/actions';
import { previewSchedule, type PlanTask, type Preview } from '../plan/data';
import { contractDue } from '../plan/due';
import { datesOf, useFinish } from '../plan/finish';
import { durationToFinish, parseDuration } from '../plan/format';
import { dayNumber, isoOf } from '../plan/scale';
import { useWrittenOver } from '../registers/Stands';
import { useProject } from '../screens/hooks';
import type { Correcting } from '../registers/useCorrection';
import { canBeTask } from '../schedule/cells';
import { NewDaysHere } from '../schedule/NewDaysBar';
import { agreedChangeHref, PAGE_HREF } from '../shell/navOrder';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { Comes, Fact, Fold, Said } from './parts';
import { useTaskPage } from './useTask';

type Rule = PlanTask['constraint']['type'];
const RULES: readonly (readonly Rule[])[] = [
  ['ASAP', 'ALAP'],
  ['SNET', 'SNLT', 'FNET', 'FNLT'],
  ['MSO', 'MFO'],
];
const dateless = (rule: Rule) => rule === 'ASAP' || rule === 'ALAP';
/** As far as a date of the plan can be given, in days. */
const FAR = 3650;
const LONGEST = 3650;

type Patch = Parameters<PlanActions['updateTask']>[1];

/**
 * One change to the task from the version the edit began at, unless its own value hasn't changed since: then on top of the
 * task as it is now. What was given while a save was on its way (`given`) stays, and is saved next if that was pressed too.
 * After a refusal the plan shows what it holds now, so the next press is a choice made over that. Where what is given is
 * a draft (`own`), the draft says which version it is made over, and goes with the part of it that was saved.
 */
function useSave<D extends object>(at: string, value: unknown, given: unknown, onSaved: () => void, own?: Pick<Correcting<D>, 'version' | 'saved' | 'letGo' | 'refused'>) {
  const { task, change, say, w } = useTaskPage();
  const actions = usePlanActions();
  const is = JSON.stringify(value);
  const typed = JSON.stringify(given);
  const [began, setBegan] = useState<{ value: string; version: number } | null>({ value: is, version: task.version });
  if (!began) setBegan({ value: is, version: task.version });
  const [busy, setBusy] = useState(false);
  const latest = useRef(typed);
  useEffect(() => {
    latest.current = typed;
  });
  const running = useRef(false);
  const next = useRef<(() => Promise<void>) | null>(null);
  const send = async (patch: Patch, words: string, part?: Partial<D>) => {
    running.current = true;
    setBusy(true);
    const version = own?.version ?? (!began || is === began.value ? task.version : began.version);
    const kept = await change(at, () => actions.updateTask({ ...task, version }, patch));
    running.current = false;
    setBusy(false);
    const after = next.current;
    next.current = null;
    if (kept) say(at, { tone: 'success', words, undo: kept.undo });
    if (kept && latest.current === typed) {
      for (const key in part) own?.letGo(key);
      return onSaved();
    }
    setBegan(null);
    if (!kept) own?.refused();
    else if (part) own?.saved(part);
    if (kept) await after?.();
  };
  const save = async (patch: Patch, words: string = w.dates.saved, part?: Partial<D>) => {
    if (running.current) next.current = () => send(patch, words, part);
    else await send(patch, words, part);
  };
  return { save, busy };
}

/** What a change does to the rest of the plan, said before it is saved, after what it does to the task itself. */
function Does({ change, first }: { change: Preview; first?: string }) {
  const { snapshot, calendar } = useTaskPage();
  return (
    <View style={{ gap: 4 }}>
      {first ? (
        <Words as="note" tone="mute" style={{ marginTop: -4 }}>
          {first}
        </Words>
      ) : null}
      <NewDaysHere snapshot={snapshot} calendar={calendar} change={change} reading="plan" />
    </View>
  );
}

/** The day the task then ends in the Schedule. */
function useEnds() {
  const { snapshot, calendar, task } = useTaskPage();
  return (change: Preview): string => previewSchedule(snapshot, calendar, change)?.tasks.find((t) => t.id === task.id)?.finish ?? task.finish;
}

/** A date of the plan or of the contract, on the ruler. */
function Day({ label, value, onChange, first }: { label: string; value: string | null; onChange: (on: string) => void; first?: string }) {
  const { locale } = useLook();
  const { today, calendar, snapshot, w } = useTaskPage();
  return <DayRuler today={today} value={value} onChange={onChange} label={label} first={first ?? snapshot.projectStart} before={first ? undefined : w.fill(w.dates.before, { date: w.long(snapshot.projectStart) })} last={isoOf(dayNumber(today) + FAR)} says={(on) => formatDate(locale, on, 'full')} calendar={calendar} notes={[]} />;
}

function StartEdit({ onDone, at, to = null }: { onDone: () => void; at: string; to?: string | null }) {
  const { w, task } = useTaskPage();
  // Until a day is chosen it is the plan's own, which another change may still move.
  const [chosen, setOn] = useState(to);
  const on = chosen ?? task.start;
  const endsOn = useEnds();
  const { save, busy } = useSave(at, task.start, on, onDone);
  const change = on === task.start ? null : { taskId: task.id, start: on };
  return (
    <>
      <Day label={task.milestone ? w.dates.on : w.dates.start} value={on} onChange={setOn} />
      {change ? (
        <Comes>
          <Does change={change} />
          <Acts>
            <Second waiting={busy} onPress={() => void save({ start: on }, w.fill(w.dates.ends, { date: w.long(endsOn(change)) }))}>
              {w.fill(w.dates.saveDay, { date: w.long(on) })}
            </Second>
          </Acts>
        </Comes>
      ) : null}
    </>
  );
}

function FinishEdit({ onDone, at, to = null }: { onDone: () => void; at: string; to?: string | null }) {
  const { w, task, calendar } = useTaskPage();
  const [chosen, setOn] = useState(to);
  const on = chosen ?? task.finish;
  const endsOn = useEnds();
  const { save, busy } = useSave(at, task.finish, on, onDone);
  const duration = durationToFinish(calendar, task.start, on);
  const change = on === task.finish || duration === null ? null : { taskId: task.id, duration };
  return (
    <>
      <Day label={w.dates.finish} value={on} onChange={setOn} first={task.start} />
      {duration === null ? (
        <Words as="note" weight="600" tone="lateInk">
          {w.dates.beforeStart}
        </Words>
      ) : null}
      {change ? (
        <Comes>
          <Does change={change} first={`${w.count(w.dates.days, change.duration)}.`} />
          <Acts>
            <Second waiting={busy} onPress={() => void save({ duration: change.duration }, w.fill(w.dates.ends, { date: w.long(endsOn(change)) }))}>
              {w.fill(w.dates.saveDay, { date: w.long(on) })}
            </Second>
          </Acts>
        </Comes>
      ) : null}
    </>
  );
}

function LengthEdit({ onDone, at }: { onDone: () => void; at: string }) {
  const { layout } = useLook();
  const { w, task } = useTaskPage();
  const [written, setText] = useState<string | null>(null);
  const text = written ?? (task.milestone ? '' : String(task.duration));
  const endsOn = useEnds();
  const { save, busy } = useSave(at, task.duration, text, onDone);
  const days = parseDuration(text);
  const good = days !== null && days >= 1 && days <= LONGEST;
  const change = good && days !== task.duration ? { taskId: task.id, duration: days } : null;
  const ends = change && w.fill(w.dates.ends, { date: w.long(endsOn(change)) });
  const send = () => {
    if (change) void save({ duration: change.duration }, ends!);
  };
  const by = (n: number) => setText(String(Math.max(1, Math.min(LONGEST, (good ? days : task.duration) + n))));
  return (
    <>
      {task.milestone ? (
        <Words as="note" tone="mute">
          {w.dates.toTask}
        </Words>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Round icon={MinusIcon} label={w.dates.shorter} ringed off={good ? days <= 1 : task.milestone} onPress={() => by(-1)} />
        <View style={{ flex: 1 }}>
          <Field label={w.dates.length} unlabelled kind="number" value={text} onChange={setText} onSubmit={send} typesOn focused={layout !== 'phone'} end={w.order.units.d} error={text.trim() && !good ? w.dates.badLength : null} />
        </View>
        <Round icon={PlusIcon} label={w.dates.longer} ringed onPress={() => by(1)} />
      </View>
      {change ? <Does change={change} first={`${ends}.`} /> : null}
      {change ? (
        <Acts>
          <Second waiting={busy} onPress={send}>
            {w.dates.save}
          </Second>
        </Acts>
      ) : null}
    </>
  );
}

function PlacedEdit({ onDone, at }: { onDone: () => void; at: string }) {
  const { m } = useLook();
  const { w, task } = useTaskPage();
  const [mode, setMode] = useState(task.mode);
  const [rule, setRule] = useState<Rule>(task.constraint.type);
  const [on, setOn] = useState(task.constraint.date);
  const { save, busy } = useSave(at, [task.mode, task.constraint], [mode, rule, on], onDone);
  const d = w.dates;
  const choose = (next: Rule) => {
    setRule(next);
    if (!dateless(next) && !on) setOn(next.startsWith('F') || next === 'MFO' ? task.finish : task.start);
  };
  const date = dateless(rule) ? null : on;
  const same = mode === task.mode && (mode === 'manual' || (rule === task.constraint.type && date === task.constraint.date));
  // Only this rule moves the task as a dragged bar would, so only its effect is known before it is saved.
  const change = !same && mode === 'auto' && rule === 'SNET' && date ? { taskId: task.id, start: date } : null;
  return (
    <>
      <Answers
        label={d.placed}
        chosen={mode}
        onAnswer={setMode}
        answers={[
          { id: 'auto', words: d.byLinks },
          { id: 'manual', words: d.byHand },
        ]}
      />
      {mode === 'manual' ? (
        <Words as="note" tone="mute">
          {d.byHandNote}
        </Words>
      ) : (
        <PickField label={d.rule} chosen={rule} onChoose={choose} groups={RULES.map((group) => group.map((id) => ({ id, words: m.plan.constraints[id] })))} />
      )}
      {mode === 'auto' && !dateless(rule) ? <Day label={d.ruleDay} value={on} onChange={setOn} /> : null}
      {change ? <Does change={change} /> : null}
      {same ? null : (
        <Acts>
          <Second waiting={busy} onPress={() => void save({ ...(mode === task.mode ? null : { mode }), ...(mode === 'auto' ? { constraint: { type: rule, date } } : null) })}>
            {d.save}
          </Second>
        </Acts>
      )}
    </>
  );
}

/** Whether it is the project's go-live, whose date in the contract is the whole project's. */
const useGoLive = () => {
  const { task, snapshot } = useTaskPage();
  return snapshot.keyDate?.taskId === task.id;
};

/** The day the contract gives it, where the contract says so, and a second one while it gives two. What is begun here is kept, and what a colleague changed since stands under it. */
function ContractEdit({ onDone, at }: { onDone: () => void; at: string }) {
  const { locale } = useLook();
  const { w, task } = useTaskPage();
  const d = w.dates;
  const goLive = useGoLive();
  const mayMove = useProject().data?.can.editDetails ?? false;
  const alt = task.altDeadline;
  const now = { on: task.deadline, source: task.deadlineSource ?? '', other: '', otherSource: '' };
  const own = useWrittenOver('contractDate', task.id, task.version, now, {
    on: { label: d.contract, said: now.on && w.long(now.on) },
    source: { label: d.source, said: now.source || null },
    other: { label: d.second, said: null },
    otherSource: { label: d.source, said: null },
  });
  const { on, source, other, otherSource } = own.draft;
  const [adds, setAdding] = useState(false);
  const adding = adds || !!other || !!otherSource;
  const { save, busy } = useSave(at, [task.deadline, task.deadlineSource, alt], [on, source, other, otherSource], onDone, own);
  const kept = (date: string) => w.fill(d.kept, { date: w.long(date) });
  if (task.deadline && alt) {
    const both = [
      { date: task.deadline, source: task.deadlineSource, patch: { altDeadline: null } as Patch },
      { date: alt.date, source: alt.source, patch: { deadline: alt.date, deadlineSource: alt.source, altDeadline: null } as Patch },
    ];
    return (
      <>
        {both.map((x) => (
          <Words key={x.date} as="note">
            <Words weight="600">{w.long(x.date)}</Words>
            {x.source ? <Words tone="mute">{`${w.comma}${clauseLabel(locale, x.source)}`}</Words> : null}
          </Words>
        ))}
        <Words as="note" tone="mute">
          {d.secondNote}
        </Words>
        <Acts>
          {both.map((x) => (
            <Second key={x.date} waiting={busy} onPress={() => void save(x.patch, kept(x.date))}>
              {w.fill(d.keep, { date: w.day(x.date) })}
            </Second>
          ))}
        </Acts>
      </>
    );
  }
  const second = parseDay(other);
  const changed = on !== task.deadline || source.trim() !== (task.deadlineSource ?? '');
  const asks = goLive && on !== null && on !== task.deadline;
  return (
    <>
      <Words as="note" tone="mute">
        {goLive ? (mayMove ? d.goLive.note : `${d.goLive.note} ${d.goLive.who}`) : d.contractNote}
      </Words>
      <Brought of={own} changed={own.clashes.length > 0} />
      {goLive && !mayMove ? null : <Day label={d.contract} value={on} onChange={(day) => own.set({ on: day })} />}
      {own.under('on')}
      <Field label={d.source} placeholder={d.sourceLike} help={own.help('source')} value={source} onChange={(words) => own.set({ source: words.slice(0, 80) })} />
      {own.under('source', true)}
      {asks ? (
        <Words as="note" weight="600">
          {w.fill(d.goLive.ask, { date: w.long(on) })}
        </Words>
      ) : null}
      <Acts>
        {asks ? (
          <>
            <Second href={agreedChangeHref(on)}>{d.goLive.agreed}</Second>
            <Second waiting={busy} onPress={() => void save({ deadline: on, deadlineSource: source.trim() || null, correction: true }, kept(on), { on, source })}>
              {d.goLive.copied}
            </Second>
          </>
        ) : changed && on ? (
          <Second waiting={busy} onPress={() => void save({ ...(on === task.deadline ? null : { deadline: on }), deadlineSource: source.trim() || null }, kept(on), { on, source })}>
            {on === task.deadline ? d.save : w.fill(d.saveDay, { date: w.long(on) })}
          </Second>
        ) : null}
        {task.deadline && !goLive ? (
          <Act small onPress={() => void save({ deadline: null }, d.saved, { on, source })}>
            {d.remove}
          </Act>
        ) : null}
        {task.deadline && !adding ? (
          <Act small onPress={() => setAdding(true)}>
            {d.second}
          </Act>
        ) : null}
      </Acts>
      {adding && task.deadline ? (
        <View style={{ gap: 14 }}>
          <DayField label={d.second} help={d.secondNote} value={other} onChange={(typed) => own.set({ other: typed })} error={second !== null && second === task.deadline ? d.same : null} />
          <Field label={d.source} placeholder={d.sourceLike} value={otherSource} onChange={(words) => own.set({ otherSource: words.slice(0, 80) })} />
          {second && second !== task.deadline ? (
            <Acts>
              <Second waiting={busy} onPress={() => void save({ altDeadline: { date: second, source: otherSource.trim() || null } }, undefined, { other, otherSource })}>
                {w.fill(d.saveDay, { date: w.long(second) })}
              </Second>
            </Acts>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

function PromisedEdit({ onDone, at }: { onDone: () => void; at: string }) {
  const { w, task, data } = useTaskPage();
  const { save } = useSave(at, task.owedToPartyId, null, onDone);
  const parties = (data?.parties ?? []).filter((p) => p.kind !== 'internal');
  return (
    <Choices
      label={w.dates.promised}
      chosen={task.owedToPartyId ?? 'team'}
      onChoose={(id) => void save({ owedToPartyId: id === 'team' ? null : id })}
      choices={[{ id: 'team', words: w.dates.team }, ...parties.map((p) => ({ id: p.id, words: isolate(p.name) }))]}
    />
  );
}

/** The day it ends on, or stands on, opened at the one a decision gave it. What it does to the plan is read before it is kept. */
export function MovesTo({ on }: { on: string }) {
  const { task, go } = useTaskPage();
  const Edit = task.milestone ? StartEdit : FinishEdit;
  return <Edit at={task.milestone ? 'dates start' : 'dates finish'} to={on} onDone={() => go({ at: 'task' })} />;
}

type Which = 'start' | 'finish' | 'length' | 'placed' | 'contract' | 'promised';
const EDIT: Record<Which, (props: { onDone: () => void; at: string }) => ReactNode> = { start: StartEdit, finish: FinishEdit, length: LengthEdit, placed: PlacedEdit, contract: ContractEdit, promised: PromisedEdit };

/** Its days in the plan and in the contract, and what they rest on. A press on one changes it in its place. */
export function DatesFold({ first = false }: { first?: boolean }) {
  const { w, task, snapshot } = useTaskPage();
  const d = w.dates;
  const { locale } = useLook();
  const { finish } = useFinish(snapshot.projectId);
  const dates = datesOf(task, snapshot, finish);
  // When a milestone is expected stands with what that rests on; the plan's own day alone would answer another question, and is no answer while no work leads to it.
  const expected = dates.restToPlan ? w.fill(d.ifPlan, { date: w.day(dates.restToPlan) }) : dates.atPace ? w.fill(d.ifPace, { date: w.day(dates.atPace) }) : null;
  const note = task.milestone
    ? (varianceOf(task, w) ?? (dates.unlinked ? unlinkedItsWords(locale).title : null) ?? expected ?? w.long(dates.doneOn ?? dates.delivered?.on ?? task.finish))
    : task.summary
      ? `${w.long(task.start)} ${w.fill(w.give.to, { date: w.long(task.finish) })}`
      : w.count(d.days, task.duration);
  return (
    <Fold id="dates" title={d.title} note={note} first={first}>
      <Facts key={task.id} task={task} started={snapshot.progressKeptFrom} dates={dates} />
    </Fold>
  );
}

/** What the contract itself says of go-live, once both sides agreed to another day. */
function FirstSaid() {
  const { locale } = useLook();
  const { w } = useTaskPage();
  const goLive = useGoLive();
  const agreed = useProject().data?.agreedFinish;
  if (!goLive || !agreed) return null;
  const said = w.fill(w.dates.goLive.first, { date: w.long(agreed.contract.on) });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', columnGap: 12, marginTop: -8, marginBottom: 4 }}>
      <Words as="note" tone="mute" align="end">
        {agreed.contract.source ? `${said}${w.comma}${clauseLabel(locale, agreed.contract.source)}` : said}
      </Words>
      <Act small href={`${PAGE_HREF.decisions}/${agreed.decisionId}`}>
        {w.dates.goLive.decision}
      </Act>
    </View>
  );
}

/** How far its finish stands from the first plan, or null where it stands on it or there is none. */
const varianceOf = (task: PlanTask, w: TaskPanelWords): string | null => {
  const days = task.variance?.finishDays ?? 0;
  return days > 0 ? w.count(w.dates.later, days) : days < 0 ? w.count(w.dates.earlier, -days) : null;
};

function Facts({ task, started, dates }: { task: PlanTask; started: string | null; dates: MilestoneDates }) {
  const { m } = useLook();
  const { w, canEdit, data, snapshot } = useTaskPage();
  const [open, setOpen] = useState<Which | null>(null);
  const opened = useRef<Which | null>(null);
  const see = (which: Which | null) => {
    opened.current = which;
    setOpen(which);
  };
  const d = w.dates;
  const variance = varianceOf(task, w);
  // A row in a sprint takes its sprint's dates, and a phase that runs in sprints its planned sprints', so neither is typed.
  const own = canEdit && !task.summary && !task.sprintDated;
  const dated = own && !task.inSprints;
  const party = data?.parties.find((p) => p.id === task.owedToPartyId);
  const placed = task.mode === 'manual' ? d.byHand : [m.plan.constraints[task.constraint.type], task.constraint.date ? w.long(task.constraint.date) : null].filter(Boolean).join(' ');
  const contract = contractDue(task);
  const rows = useMemo(
    () =>
      [
        // Whoever can't change them reads both days as one fact.
        task.milestone || dated
          ? { id: 'start' as const, name: task.milestone ? d.on : d.start, value: w.long(task.start), can: dated }
          : { id: 'start' as const, name: d.planned, value: w.span(task.start, task.finish), can: false },
        task.milestone || !dated ? null : { id: 'finish' as const, name: d.finish, value: w.long(task.finish), can: dated },
        task.milestone
          ? dated && canBeTask(task, snapshot) && { id: 'length' as const, name: d.length, value: d.milestone, can: true }
          : { id: 'length' as const, name: d.length, value: w.count(d.days, task.duration), can: dated },
        task.summary || task.sprintDated ? null : { id: 'placed' as const, name: d.placed, value: placed, can: own },
        { id: 'contract' as const, name: d.contract, value: contract ? w.due(contract) : d.none, can: canEdit },
        task.summary ? null : { id: 'promised' as const, name: d.promised, value: party ? isolate(party.name) : d.team, can: canEdit && data !== null },
      ].filter((x) => !!x),
    [task, snapshot, w, d, dated, own, canEdit, placed, contract, party, data],
  );
  // The days it is expected on, each with its basis, where they say more than the plan's own day does.
  const expected = [
    { name: d.plan, day: dates.restToPlan },
    { name: d.pace, day: dates.atPace },
  ].filter((x) => !task.summary && x.day !== null && x.day !== task.finish);
  // The days it was really worked on, under the planned ones: one fact once it has ended.
  const actual =
    task.summary || !started ? null : task.percentComplete > 0 && !task.actualStartOn ? (
      <Fact name={d.started} value={w.fill(d.keptFrom, { date: w.long(started) })} />
    ) : task.actualStartOn && task.actualFinishOn ? (
      <Fact name={d.actual} value={w.span(task.actualStartOn, task.actualFinishOn)} />
    ) : (
      <Fact name={d.started} value={task.actualStartOn ? w.long(task.actualStartOn) : d.notStarted} />
    );
  return (
    <View>
      {rows.map((row, i) => {
        const at = `dates ${row.id}`;
        const Edit = EDIT[row.id];
        return (
          <View key={row.id}>
            <Fact
              name={row.name}
              value={row.value}
              first={i === 0}
              open={open === row.id}
              onPress={row.can ? () => see(open === row.id ? null : row.id) : undefined}
              said={row.can ? w.fill(d.change, { name: row.name, value: row.value }) : undefined}
              landing={at}
            >
              <Edit
                at={at}
                onDone={() => {
                  // Another one was opened while this one was saved: that is where the person is now.
                  if (opened.current !== row.id) return;
                  see(null);
                  land(at);
                }}
              />
            </Fact>
            <Said at={at} />
            {row.id === 'contract' ? <FirstSaid /> : null}
            {row.id === (task.milestone || !dated ? 'start' : 'finish') ? (
              <>
                {expected.map((x) => (
                  <Fact key={x.name} name={x.name} value={w.long(x.day!)} />
                ))}
                {actual}
              </>
            ) : null}
          </View>
        );
      })}
      {task.baseline && task.baseline.finish !== task.finish ? (
        <>
          <Fact name={d.first} value={w.long(task.baseline.finish)} />
          {variance ? (
            <Words as="note" tone="mute" align="end" style={{ marginTop: -8, marginBottom: 8 }}>
              {variance}
            </Words>
          ) : null}
        </>
      ) : null}
      {task.summary || task.status === 'done' || task.delivered ? null : <Fact name={d.slack} value={task.totalSlack <= 0 ? d.none : w.count(d.days, task.totalSlack)} />}
      {task.sprintDated || task.inSprints || task.summary ? (
        <Words as="note" tone="mute" style={{ marginTop: 8 }}>
          {task.sprintDated ? d.sprint : task.inSprints ? d.sprints : d.fromTasks}
        </Words>
      ) : null}
    </View>
  );
}
