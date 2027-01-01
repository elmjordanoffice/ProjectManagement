import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { CommitmentDates, WhatIfBase } from '@almodeer/domain';
import { Face } from '../drawings/marks';
import { useLook } from '../kit/look';
import { Act, Lands, Row, Rows, Unfolds } from '../kit/parts';
import { useFold } from '../kit/parts/Fold';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { usePlan } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { sideOf } from '../tasks/FilterTools';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, CaretUpIcon } from '../ui/icons';
import { domProps } from '../ui/web';
import { ContractDates, countsOf } from './Answer';
import { amountOf } from './changes';
import type { WhatIf } from './useWhatIf';

/** The commitments that still land after their day, the soonest due first. */
export const stillLate = (page: Pick<WhatIf, 'result'>, base: WhatIfBase): CommitmentDates[] =>
  (page.result?.commitments.dates ?? []).filter((c) => landsOn(c.dates, base) > c.due).sort((a, b) => a.due.localeCompare(b.due));
export const landsOn = (dates: CommitmentDates['dates'], base: WhatIfBase): string => (base === 'pace' ? (dates.likely ?? dates.earliest) : dates.earliest);

/** A task's own people's face, the reader's own in ink. */
export function OwnerFace({ page, taskId }: { page: WhatIf; taskId: string }) {
  const people = usePlan().data;
  const name = page.plan.people[taskId]?.owners[0];
  const person = people?.people.find((p) => p.name === name);
  return <Face {...(name ? { initials: initialsOf(name), side: sideOf(person, people?.myPersonId ?? null) } : {})} size="small" />;
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  const { layout, scale } = useLook();
  return (
    <View style={layout === 'phone' || scale >= 1.6 ? { width: '100%' } : { flex: 1, minWidth: 280 }}>
      <Words as="name" heading={2}>
        {title}
      </Words>
      <View style={{ marginTop: 4 }}>{children}</View>
    </View>
  );
}

/**
 * What a change does to the rest, one line for each: the contract's dates, which unfold on their axis, the commitments, the
 * tasks and the money, each with what it was and the way to all of it. Under them, by name, what comes back to its date, and
 * what others would be asked for on another day.
 */
export function Rest({ page, onLate, onTasks, onMoney }: { page: WhatIf; onLate: () => void; onTasks: () => void; onMoney: () => void }) {
  const { w, answer, result, base, settled } = page;
  const { layout } = useLook();
  const { open } = useTaskSheet();
  if (!answer || !result) return null;
  const phone = layout === 'phone';
  const { dates, late } = countsOf(page);
  /** What it was stands at the line's end, and under it on a phone. */
  const was = (words: string) => (phone ? { note: words } : { end: words });
  const back = answer.backOnDates[base];
  const { registers, duties, critical } = result.moves;
  const missed = result.tasks.filter((t) => t.deadline && t.finish > t.deadline && !(t.asIsFinish > t.deadline)).length;
  const else_ = registers.length + duties.length + critical.added.length + critical.removed.length > 0;
  return (
    <View aria-busy={!settled} style={{ gap: 24 }}>
      <Rows>
        {dates ? (
          <Opens key="dates" name={dates.words} was={dates.was}>
            <ContractDates page={page} />
          </Opens>
        ) : null}
        {late ? <Row key="late" plain name={<>{late.words}</>} {...was(late.was)} {...(stillLate(page, base).length ? { caret: true, open: { onPress: onLate } } : null)} /> : null}
        {answer.moved.length ? <Row key="tasks" plain name={<>{w.count(w.rest.tasks, answer.moved.length)}</>} note={missed ? w.count(w.rest.tasksNote, missed) : undefined} caret open={{ onPress: onTasks }} /> : null}
        <MoneyRow key="money" page={page} onMoney={onMoney} />
      </Rows>
      {back.length || else_ ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 44, rowGap: 24 }}>
          {back.length ? (
            <Part title={w.rest.back}>
              <Rows>
                {back.map((c) => (
                  <Row key={c.taskId} plain face={<OwnerFace page={page} taskId={c.taskId} />} name={c.name} note={w.fill(w.rest.ends, { date: w.day(landsOn(c.dates, base)), was: w.day(landsOn(c.asIs, base)) })} open={{ onPress: () => open(c.taskId) }} />
                ))}
              </Rows>
            </Part>
          ) : null}
          {else_ ? (
            <Part title={w.rest.else}>
              <Rows>
                {registers.map((x) => (
                  <Row key={x.id} plain name={x.title} note={w.fill(w.rest.neededBy, { date: w.day(x.start), was: w.day(x.asIsStart) })} />
                ))}
                {duties.map((x) => (
                  <Row key={x.id} plain name={x.label} note={w.fill(w.rest.ends, { date: w.day(x.on), was: w.day(x.asIsOn) })} />
                ))}
                {critical.added.length ? <Named key="added" of={critical.added} says={w.count(w.rest.decides, critical.added.length)} /> : null}
                {critical.removed.length ? <Named key="removed" of={critical.removed} says={w.count(w.rest.decidesNot, critical.removed.length)} /> : null}
              </Rows>
            </Part>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** A line of the list that shows all of it in its own place, so that it goes on moving while the change is held. */
function Opens({ name, was, children }: { name: string; was: string; children: ReactNode }) {
  const { c, layout } = useLook();
  const phone = layout === 'phone';
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <View>
      <Target to={{ onPress: () => setOpen(!open) }} aria-expanded={open} {...domProps({ 'aria-controls': open ? id : undefined })} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: phone ? 52 : 50, paddingVertical: 10 }}>
        {({ hovered }) => (
          <>
            <View style={[{ flex: 1, minWidth: 0 }, phone ? null : { flexDirection: 'row', alignItems: 'baseline', gap: 16 }]}>
              <Words weight="500" style={[phone ? null : { flex: 1 }, { textDecorationLine: hovered ? 'underline' : 'none' }]}>
                {name}
              </Words>
              <Words as="note" tone="mute">
                {was}
              </Words>
            </View>
            <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={14} color={c.mute} />
          </>
        )}
      </Target>
      <Unfolds open={open} id={id} style={{ paddingTop: 4, paddingBottom: 14 }}>
        {children}
      </Unfolds>
    </View>
  );
}

/** What is said of several tasks, and then each by its name on a line of its own: a name run into a sentence can't be told from the next. */
function Named({ of, says }: { of: readonly { taskId: string; name: string }[]; says: string }) {
  const { shown, more } = useFold(
    of.map(({ taskId, name }) => ({ id: taskId, name })),
    false,
    (id) => id,
  );
  return (
    <View style={{ paddingVertical: 10, gap: 4 }}>
      <Words weight="500">{says}</Words>
      <View role="list" aria-label={says} style={{ gap: 2 }}>
        {shown.map(({ id, name }) => (
          <Lands key={id} at={id} role="listitem">
            <Words as="note" tone="mute">
              {name}
            </Words>
          </Lands>
        ))}
      </View>
      {more}
    </View>
  );
}

/** The money in one line, or what has to be confirmed before it can be worked out. */
function MoneyRow({ page, onMoney }: { page: WhatIf; onMoney: () => void }) {
  const { w, result, plan } = page;
  const { locale, layout } = useLook();
  const { money } = result!;
  const ask = money.unread?.payments === 'fee' || money.unread?.penalties === 'fee';
  const said = (() => {
    const penalty = money.penalties.find((p) => p.anchor);
    const reading = penalty?.readings.earliest;
    return [
      ask ? w.money.fee : money.payments.length ? w.count(w.money.payments, money.payments.length) : money.unread?.payments === 'terms' ? w.money.terms : money.unread?.instalments.length ? w.money.paymentsNoneCompared : w.money.paymentsNone,
      ask || !penalty ? null : reading ? w.fill(w.money.penalty, { amount: amountOf(locale, plan, reading.fullMinor) }) : w.money.noPenalty,
      money.unread?.penalties === 'unlinked' ? w.money.penaltyUnlinked : null,
      money.penalties.some((p) => p.ask && !p.anchor) ? w.money.ask : null,
      money.costs.length ? w.fill(w.money.costs, { amount: amountOf(locale, plan, String(money.costs.reduce((sum, c) => sum + BigInt(c.amountMinor), 0n))) }) : null,
    ].filter((x) => x !== null);
  })();
  const more = money.payments.length > 0 || money.penalties.length > 0 || money.costs.length > 0 || !!money.unread?.instalments.length;
  return (
    <Row
      plain
      name={<>{w.money.title}</>}
      {...(layout === 'phone' || said.length > 1 || ask ? { note: said.join(w.comma) } : { end: said[0] })}
      acts={
        ask ? (
          <Act small href="/plan/contract">
            {w.money.confirm}
          </Act>
        ) : undefined
      }
      {...(more ? { caret: true, open: { onPress: onMoney } } : null)}
    />
  );
}
