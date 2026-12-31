import type { ReactNode } from 'react';
import { View } from 'react-native';
import { TaskTime } from '../drawings/chain';
import { Act, Acts, Done, Go, Row, Rows } from '../kit/parts';
import { heardAs } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { usePlanActions } from '../plan/actions';
import { landingPatch } from '../plan/due';
import { pastDates, standingOf } from '../schedule/work';
import { Icon } from '../ui/Icon';
import { CaretDownIcon } from '../ui/icons';
import { Stone } from '../drawings/marks';
import { AskForDate } from './Ask';
import type { Asked } from './asking';
import { Block, FaceOf, Heading, LARGE, Said } from './parts';
import { Question } from './Question';
import { ThenRows } from './ThenRows';
import { useAnswer } from './useAnswer';
import { useTaskPage } from './useTask';
import { ownersOf, sayingOf, toRecord } from './view';

/** Who has it, and how late it is. A press shows them all, with how full their weeks are. */
export function PersonRow() {
  const { c: colour, layout, scale } = useLook();
  const { w, owners, task, c, canEdit, go, lead, today } = useTaskPage();
  const names = w.names(owners.map((o) => o.name));
  const [first] = owners;
  const late = task.late && c ? pastDates(today, c.otherDue ? [c.due, c.otherDue] : [c.due], w.schedule, task.milestone) : null;
  // What was said of a day to come no longer matters once it is delivered.
  const said =
    task.delivered || lead === 'lands'
      ? []
      : owners.flatMap((o) => {
          const words = sayingOf(o, today, w);
          return words === null ? [] : [{ id: o.id, words: owners.length > 1 ? `${w.record(o.name)}: ${words}` : words }];
        });
  const large = scale >= LARGE;
  const press = owners.length ? w.fill(canEdit ? w.who.change : w.who.see, { names }) : w.who.nobody;
  // What stands under the names in the same button is read after them, as sentences of its own.
  const under = [...said.map(({ words }) => words), ...(large && late ? [late] : [])];
  const heard = heardAs([press, ...under].join('. '), under.length ? `${press}.` : press);
  const end = late ? (
    <Words weight="600" tone="lateInk" align={large ? undefined : 'end'}>
      {late}
    </Words>
  ) : null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Target to={{ onPress: () => go({ at: 'who' }) }} aria-label={heard.label} style={{ flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {({ hovered }) => (
          <>
            {heard.words}
            <FaceOf name={first?.name ?? null} side={first?.side} size={layout === 'phone' ? 'phone' : 'medium'} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View aria-hidden={heard.hidden} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Words tight style={[{ flexShrink: 1 }, hovered ? { textDecorationLine: 'underline' } : null]}>
                  {owners.length ? names : w.who.nobody}
                </Words>
                {owners.length || canEdit ? <Icon icon={CaretDownIcon} weight="bold" size={12} color={colour.mute} /> : null}
              </View>
              {said.map(({ id, words }) => (
                <Words key={id} as="note" tone="mute">
                  {words}
                </Words>
              ))}
              {large ? end : null}
            </View>
          </>
        )}
      </Target>
      {large ? null : end}
    </View>
  );
}

/** The task's own time. */
export function Time() {
  const { task, c, today } = useTaskPage();
  const [first, second] = task.deadlines;
  const done = task.status === 'done';
  const delivered = done ? undefined : task.delivered?.on;
  const lands = !done && !delivered && c?.expectedOn && c.expectedOn >= today ? c.expectedOn : undefined;
  return (
    <TaskTime
      today={today}
      from={task.actualStartOn ?? task.start}
      started={done || task.actualStartOn !== null || task.status === 'in_progress'}
      due={first?.date ?? task.due ?? task.finish}
      or={second?.date}
      off={task.off}
      to={task.finish}
      done={done ? (task.doneOn ?? undefined) : undefined}
      delivered={delivered}
      lands={lands}
      milestone={task.milestone}
    />
  );
}

/** How work that isn't late stands, where there is something to say: it should have started, it waits for another piece, it can start. */
export function Stands() {
  const { w, row, today, task, lead } = useTaskPage();
  if (task.summary || task.late || task.status === 'done') return null;
  if (task.delivered)
    return (
      <Words as="note" weight="600" style={{ marginTop: 10 }}>
        {w.schedule.delivered(task.delivered, row.party)}
      </Words>
    );
  if (lead === 'path') return null;
  const stands = standingOf(row, today, w.schedule);
  if (stands.tone === 'mute' && !row.waits.length) return null;
  const waits = w.schedule.because(row.waits, true);
  return (
    <Words as="note" style={{ marginTop: 10 }}>
      <Words weight="600">{stands.tone === 'mute' ? waits : stands.words}</Words>
      {stands.why ? <Words tone="mute">{`${w.comma}${stands.why}`}</Words> : null}
    </Words>
  );
}

type Root = Asked & { name: string; late: number };

/** The late work that holds this one up, wherever in its chain it stands. */
export function useRoots(): Root[] {
  const { c, byId, snapshot, data } = useTaskPage();
  return (c?.heldUpBy ?? []).map((h) => ({
    id: h.taskId,
    name: h.name,
    late: h.daysLate,
    owners: byId.get(h.taskId) ? ownersOf(byId.get(h.taskId)!, snapshot, data?.commitments.find((x) => x.taskId === h.taskId) ?? null) : [],
  }));
}

export function RootRows({ title: given, of: roots }: { title?: string; of: readonly Root[] }) {
  const { w, see } = useTaskPage();
  const title = given ?? (roots.length > 1 ? w.held.several : w.held.one);
  return (
    <View>
      <Heading>{title}</Heading>
      <Rows label={title}>
        {roots.map((r) => (
          <Row
            key={r.id}
            mark={<Stone state="late" />}
            name={r.name}
            plain
            note={r.owners.length ? w.names(r.owners.map((o) => o.name)) : w.who.nobody}
            end={
              <Words as="note" tone="lateInk" align="end">
                {w.late(r.late)}
              </Words>
            }
            open={{ onPress: () => see(r.id) }}
          />
        ))}
      </Rows>
    </View>
  );
}

/** The late work that holds this one: its rows, and the ask for its dates before them or after. */
export function HeldBy({ title, askFirst = false, beside }: { title?: string; askFirst?: boolean; beside?: ReactNode }) {
  const { canEdit } = useTaskPage();
  const roots = useRoots();
  const askable = roots.filter((r) => r.owners.length && !r.owners.some((o) => o.me));
  const ask = canEdit && (askable.length || beside) ? <AskForDate about={askable} record={[]} beside={beside} /> : null;
  return (
    <View>
      {askFirst ? ask : null}
      {roots.length ? (
        <View style={{ marginTop: askFirst && ask ? 26 : 0 }}>
          <RootRows title={title} of={roots} />
        </View>
      ) : null}
      {!askFirst && ask ? <Block gap={12}>{ask}</Block> : null}
    </View>
  );
}

/** The day its owner gave, against the date it is owed on, and what the day does to the pieces that wait. */
function Lands() {
  const { w, c, task, owners, mine, canEdit, today, calendar, snapshot, change, say, go, data } = useTaskPage();
  const actions = usePlanActions();
  const { given, undo } = useAnswer(mine ?? toRecord(owners, canEdit)[0] ?? null);
  const l = w.lands;
  const on = c!.expectedOn!;
  const late = pastDates(on, c!.otherDue ? [c!.due, c!.otherDue] : [c!.due], w.schedule, task.milestone);
  const by = owners.find((o) => o.expectedOn === on) ?? owners[0]!;
  const manager = data?.people.find((p) => p.id === data.managerPersonId)?.name;
  const justSaid = given?.expectedOn === on;
  const patch = canEdit && task.finish !== on && !task.sprintDated ? landingPatch(calendar, task, on) : null;
  const again = mine ?? toRecord(owners, canEdit)[0];
  const use = async () => {
    const saved = await change('lands', () => actions.updateTask(task, patch!));
    if (saved) say('lands', { tone: 'success', words: w.fill(l.used, { date: w.long(on) }), undo: saved.undo });
  };
  return (
    <View>
      <Words as="title" heading={3} balance>
        {w.fill(l.on, { date: w.long(on) })}
      </Words>
      {late ? (
        <Words weight="600" tone="lateInk">
          {late}
        </Words>
      ) : null}
      {justSaid ? (
        <View style={{ marginTop: 4 }}>
          <Done words={by.me ? (manager && data?.managerPersonId !== snapshot.myPersonId ? w.person(l.saidTo, manager) : l.said) : l.recorded} undo={undo} />
        </View>
      ) : by.checkedOn ? (
        <Words as="note" tone="mute" style={{ marginTop: 2 }}>
          {by.recordedBy ? w.person(w.who.toldLand, by.recordedBy, { date: w.day(on), on: w.day(by.checkedOn) }) : `${w.record(by.name)}${w.comma}${w.day(by.checkedOn)}`}
        </Words>
      ) : null}
      {by.note ? (
        <Words as="note" record="whole" weight="400" balance={false} style={{ marginTop: 6 }}>
          {by.note}
        </Words>
      ) : null}
      {(patch && !justSaid) || (again && !justSaid) || patch ? (
        <Block gap={14}>
          <Acts>
            {patch ? <Go onPress={() => void use()}>{w.fill(l.use, { date: w.day(on) })}</Go> : null}
            {again && !justSaid ? <Act onPress={() => go({ at: 'give', owner: again.id })}>{again.me ? l.again : w.person(w.ask.recordOf, again.name)}</Act> : null}
          </Acts>
        </Block>
      ) : null}
      <Said at="lands" />
      <Block>
        <ThenRows on={on < today ? today : on} />
      </Block>
    </View>
  );
}

/** The one thing the task was opened for, after who has it and its time. */
export function LeadPart() {
  const page = useTaskPage();
  const { w, lead, mine, owners, task, c, canEdit, go, today } = page;
  const record = toRecord(owners, canEdit);
  const roots = useRoots();
  const passed = c?.expectedOn && c.expectedOn < today && lead !== 'done' ? w.fill(w.lands.was, { date: w.long(c.expectedOn) }) : null;
  switch (lead) {
    case 'question':
      return (
        <Block>
          <Question owner={mine!} />
        </Block>
      );
    case 'give':
      return (
        <Block gap={18}>
          {passed ? (
            <Words weight="600" style={{ marginBottom: 10 }}>
              {passed}
            </Words>
          ) : null}
          <Acts>
            <Go onPress={() => go({ at: 'give', owner: mine!.id })} landing="give">
              {passed ? w.lands.again : w.lands.give}
            </Go>
          </Acts>
        </Block>
      );
    case 'ask':
      return (
        <Block gap={18}>
          {passed ? (
            <Words weight="600" style={{ marginBottom: 10 }}>
              {passed}
            </Words>
          ) : null}
          <AskForDate about={[{ id: task.id, owners }]} record={record} />
        </Block>
      );
    case 'held':
      return (
        <Block>
          <HeldBy />
        </Block>
      );
    case 'lands':
      return (
        <Block>
          <Lands />
        </Block>
      );
    case 'nobody':
      return canEdit ? (
        <Block gap={18}>
          <Acts>
            <Go onPress={() => go({ at: 'who' })}>{w.more.who}</Go>
          </Acts>
        </Block>
      ) : null;
    case 'still':
      return roots.length || record.length ? (
        <Block gap={roots.length ? 22 : 14}>
          {roots.length ? <RootRows of={roots} /> : null}
          {record.length ? (
            <View style={{ marginTop: roots.length ? 12 : 0 }}>
              <Acts>
                {record.map((o) => (
                  <Act key={o.id} onPress={() => go({ at: 'answer', owner: o.id })}>
                    {w.person(w.ask.recordOf, o.name)}
                  </Act>
                ))}
              </Acts>
            </View>
          ) : null}
        </Block>
      ) : null;
    default:
      return null;
  }
}
