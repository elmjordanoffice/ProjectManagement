/** A decision that was made: what was chosen and why, what has passed since, and how it turned out. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { DECISION_OUTCOMES, type DecisionOutcome } from '@almodeer/domain';
import { formatPercent, interpolate, type DecisionPageWords } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, Answers, Field, Go, Row, Rows, useBringUp, useLook, useTell, Words } from '../kit';
import { Stone } from '../drawings';
import { optionLabel } from '../money/decisionWords';
import { useTaskSheet } from '../plan/TaskSheet';
import { inSchedule } from '../today/due';
import { changesSaid, heldBy, lateBy } from './changed';
import { Chosen, InTime, Part, Refused } from './parts';
import type { DecisionActs, DecisionRead } from './useDecision';
import { workLeft } from './view';

interface Props {
  read: DecisionRead;
  acts: DecisionActs;
  w: DecisionPageWords;
}

/** What was chosen, what wasn't, what has passed since, and who decided. */
export function WhatWasChosen({ read, acts, w, dated }: Props & { /** The page has said already when it was decided. */ dated: boolean }) {
  const { locale, m } = useLook();
  const { decision, options, ask, risks, canManage } = read.of;
  const chosen = decision.chosen;
  const others = options.filter((o) => o.id !== chosen?.id);
  return (
    <View>
      {chosen ? <Chosen words={optionLabel(locale, chosen)} own={chosen.coded} note={dated ? null : w.chosenOnOf(decision.decidedOn!)} reason={decision.reason} /> : null}
      {others.length ? (
        <View style={{ marginTop: 14, gap: 2 }}>
          <Words as="note" tone="mute">
            {w.notChosenOf(others.length)}
          </Words>
          {others.map((o) => (
            <Words key={o.id} as="note" tone="mute" {...(o.coded ? null : { record: 'whole' as const })}>
              {optionLabel(locale, o)}
            </Words>
          ))}
        </View>
      ) : null}
      <Since read={read} w={w} />
      {decision.newDueOn ? (
        <Words as="note" style={{ marginTop: 12 }}>
          {interpolate(m.money.decisions.newDueAgainst, { date: w.day(decision.newDueOn) })}
        </Words>
      ) : null}
      {canManage ? <WorkNow read={read} w={w} /> : null}
      {risks.length ? <Raised read={read} acts={acts} w={w} /> : null}
      {decision.decidedBy ? (
        <Words as="note" tone="mute" style={{ marginTop: 28 }}>
          {ask?.askedAt ? w.answeredOf(decision.decidedBy) : w.decidedOf(decision.decidedBy, decision.agreed.map((p) => p.name))}
        </Words>
      ) : null}
      {canManage && acts.confirm.error ? (
        <View style={{ marginTop: 10 }}>
          <Refused error={acts.confirm.error} />
        </View>
      ) : null}
    </View>
  );
}

/** What the decision asks for in the Schedule, which it doesn't change by itself, and the way there. */
function WorkNow({ read, w }: Pick<Props, 'read' | 'w'>) {
  const { layout } = useLook();
  const sheet = useTaskSheet();
  const task = read.plan?.canEdit ? read.plan.tasks.find((t) => t.id === read.of.task?.id) : undefined;
  const left = workLeft(read.of.decision, task ? { ...task, byDate: !task.summary && !task.sprintDated && !task.inSprints } : null, read.calendar);
  if (!task || !left) return null;
  return (
    <View style={{ marginTop: left.is === 'moved' ? 2 : 12, gap: 10 }}>
      {left.is === 'plan' ? null : <Words as="note">{left.is === 'moved' ? w.work.has : w.stillOn(left.from)}</Words>}
      {left.is === 'moved' ? null : (
        <Acts>
          {left.is === 'move' ? (
            <Go wide={layout === 'phone'} onPress={() => sheet.open(task.id, undefined, { day: left.to })}>
              {w.moveTo(left.to)}
            </Go>
          ) : (
            <Act href={inSchedule(task.id)}>{w.work.plan}</Act>
          )}
        </Acts>
      )}
    </View>
  );
}

const opening = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Its task from then to now, and for the managers whatever else it rested on that has moved. */
function Since({ read, w }: Pick<Props, 'read' | 'w'>) {
  const { locale, m } = useLook();
  const { rests, task, changed, today, decision } = read.of;
  const said = changed ? changesSaid(m, locale, changed, rests && task ? task.id : null) : [];
  const still = changed !== null && !changed.length && !rests && decision.decidedOn !== today;
  if (!rests && !said.length && !still) return null;
  const late = rests ? lateBy(rests, today) : 0;
  const held = changed && task ? heldBy(locale, changed, task.id) : null;
  const and = locale === 'ar' ? '، ' : ', ';
  const at = !rests || !task ? null : rests.doneOn ? interpolate(w.task.done, { date: w.day(rests.doneOn) }) : task.percent > 0 ? interpolate(w.task.underWay, { percent: formatPercent(locale, task.percent / 100) }) : w.task.notStarted;
  return (
    <Part title={w.after}>
      {rests ? (
        <>
          <Words weight="500" record="whole">
            {rests.name}
          </Words>
          <View style={{ marginTop: 8, maxWidth: 480 }}>
            <InTime of={rests} today={today} />
          </View>
          <Words balance style={{ marginTop: 8 }}>
            {late ? (
              <>
                <Words weight="600" tone="lateInk">
                  {interpolate(w.task.late, { days: w.daysOf(late) })}
                </Words>
                {`${and}${at}.`}
              </>
            ) : (
              `${opening([at, rests.doneOn || !rests.due ? null : interpolate(w.task.onTime, { date: w.day(rests.due) })].filter(Boolean).join(and))}.`
            )}
            {held ? ` ${held}.` : ''}
          </Words>
        </>
      ) : null}
      {said.map((line) => (
        <Words key={line} as="note">
          {line}
        </Words>
      ))}
      {still ? (
        <Words as="note" tone="mute">
          {m.money.decisions.noChange}
        </Words>
      ) : null}
    </Part>
  );
}

/** The risks raised from it: one that waits is confirmed here, or read first. */
function Raised({ read, acts, w }: Props) {
  const tell = useTell();
  const { confirm } = acts;
  return (
    <Part title={w.risks.title}>
      <Rows label={w.risks.title}>
        {read.of.risks.map((r) => {
          const waits = r.state === 'draft';
          return (
            <Row
              key={r.id}
              mark={<Stone state={waits ? 'forecast' : 'open'} />}
              name={r.title}
              note={waits ? w.risks.waits : r.label}
              open={{ href: `/plan/risks?entry=${r.id}` }}
              {...(waits
                ? {
                    end: (
                      <Act small waiting={confirm.isPending && confirm.variables?.id === r.id} said={`${w.risks.confirm}: ${r.title}`} onPress={() => confirm.mutate({ id: r.id, version: r.version }, { onSuccess: () => tell(w.risks.confirmed) })}>
                        {w.risks.confirm}
                      </Act>
                    ),
                  }
                : null)}
            />
          );
        })}
      </Rows>
    </Part>
  );
}

/** How it turned out: asked on its day, said sooner by whoever wants to, and read once it is recorded. */
export function HowItTurned({ read, acts, w, asks, onDay, onSettle }: Props & { /** Its day has come. */ asks: boolean; onDay: () => void; onSettle: () => void }) {
  const { decision, canManage } = read.of;
  const [now, setNow] = useState(false);
  if (decision.outcome) return <Turned read={read} acts={acts} w={w} onSettle={onSettle} />;
  const day = (
    <Act small onPress={onDay} landing="look-back">
      {decision.lookBackOn ? w.otherDay : w.setDay}
    </Act>
  );
  return (
    <View>
      {canManage && (asks || now) ? (
        <Asking id={decision.id} acts={acts} w={w} day={asks ? day : null} />
      ) : (
        <>
          <Words tone={decision.lookBackOn ? 'ink' : 'mute'}>{decision.lookBackOn ? w.lookOnOf(decision.lookBackOn) : w.noDay}</Words>
          {canManage ? (
            <View style={{ marginTop: 6 }}>
              <Acts>
                {day}
                <Act small onPress={() => setNow(true)}>
                  {w.sayNow}
                </Act>
              </Acts>
            </View>
          ) : null}
        </>
      )}
      <Settling read={read} w={w} onSettle={onSettle} />
    </View>
  );
}

const NOTHING_SAID: { how: DecisionOutcome | null; what: string } = { how: null, what: '' };

function Asking({ id, acts, w, day }: Pick<Props, 'acts' | 'w'> & { id: string; day: ReactNode }) {
  const { layout } = useLook();
  const tell = useTell();
  const form = useForm('decisionOutcome', id, NOTHING_SAID);
  const { how, what } = form.written;
  const opened = useBringUp(how);
  const { outcome } = acts;
  const record = () => how && !outcome.isPending && void outcome.mutateAsync({ outcome: how, note: what.trim() || null }, { onSuccess: () => tell(w.recorded) }).then(form.letGo, () => undefined);
  return (
    <View>
      <Words as="title" heading={2} style={{ marginBottom: 14 }}>
        {w.how}
      </Words>
      <Answers label={w.how} answers={DECISION_OUTCOMES.map((id) => ({ id, words: w.outcomes[id] }))} chosen={how} onAnswer={(next) => form.set({ how: next })} />
      <Brought of={form} />
      {how ? (
        <View ref={opened} style={{ marginTop: 20, gap: 16 }}>
          <Field kind="lines" label={w.what} help={how === 'as_expected' ? w.optional : w.lessonHelp} value={what} onChange={(typed) => form.set({ what: typed.slice(0, 2000) })} />
          <Acts>
            <Go onPress={record} waiting={outcome.isPending} wide={layout === 'phone'}>
              {w.saveOutcome}
            </Go>
          </Acts>
          <Words as="note" tone="mute">
            {w.outcomeStays}
          </Words>
          <Refused error={outcome.error} />
        </View>
      ) : (
        <Words as="note" tone="mute" style={{ marginTop: 10 }}>
          {w.drafts}
        </Words>
      )}
      {day ? (
        <View style={{ marginTop: 8 }}>
          <Acts>{day}</Acts>
        </View>
      ) : null}
    </View>
  );
}

function Turned({ read, acts, w, onSettle }: Props & { onSettle: () => void }) {
  const tell = useTell();
  const { decision, lesson, canManage } = read.of;
  const { confirm } = acts;
  const waits = lesson?.state === 'draft';
  const by = [decision.outcomeBy ? w.person(decision.outcomeBy) : null, decision.outcomeOn ? w.day(decision.outcomeOn) : null].filter(Boolean).join(' · ');
  return (
    <View>
      {decision.outcomeNote ? <Words record="whole">{decision.outcomeNote}</Words> : null}
      {by ? (
        <Words as="note" tone="mute" style={{ marginTop: 6 }}>
          {by}
        </Words>
      ) : null}
      {lesson ? (
        <Part title={w.lesson.title}>
          <Words weight="500" record="whole">
            {lesson.title}
          </Words>
          {waits ? (
            <Words as="note" tone="mute">
              {w.lesson.waits}
            </Words>
          ) : null}
          <View style={{ marginTop: 6 }}>
            <Acts>
              {waits && canManage ? (
                <Go waiting={confirm.isPending} landing="lesson" onPress={() => confirm.mutate({ id: lesson.id, version: lesson.version }, { onSuccess: () => tell(w.lesson.confirmed) })}>
                  {w.lesson.confirm}
                </Go>
              ) : null}
              <Act href={`/run/lessons?entry=${lesson.id}`} landing="lesson">
                {waits ? w.lesson.open : w.lesson.read}
              </Act>
            </Acts>
          </View>
        </Part>
      ) : null}
      <Settling read={read} w={w} onSettle={onSettle} />
    </View>
  );
}

/** The reading's issue it was asked for: code never settles one, so a person does, with this decision. */
function Settling({ read, w, onSettle }: Pick<Props, 'read' | 'w'> & { onSettle: () => void }) {
  const { issue, canManage } = read.of;
  if (!canManage || issue?.kind !== 'finding' || !issue.open) return null;
  return (
    <View style={{ marginTop: 28 }}>
      <Words>{w.settle.lead}</Words>
      <Acts>
        <Act onPress={onSettle} landing="settle">
          {w.settle.act}
        </Act>
      </Acts>
    </View>
  );
}
