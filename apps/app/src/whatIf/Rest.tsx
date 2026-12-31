import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { CommitmentDates, WhatIfBase } from '@almodeer/domain';
import { Face } from '../drawings/marks';
import { useLook } from '../kit/look';
import { Act, Lands, Row, Rows } from '../kit/parts';
import { useFold } from '../kit/parts/Fold';
import { Words } from '../kit/Words';
import { usePlan } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { sideOf } from '../tasks/FilterTools';
import { initialsOf } from '../ui';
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

/** What comes back to its date, and what else a change moves: what is owed to us and by us, the tasks, the money. */
export function Rest({ page, onLate, onTasks, onMoney }: { page: WhatIf; onLate: () => void; onTasks: () => void; onMoney: () => void }) {
  const { w, answer, result, base, settled } = page;
  const { open } = useTaskSheet();
  if (!answer || !result) return null;
  const back = answer.backOnDates[base];
  const late = stillLate(page, base);
  const { registers, duties, critical } = result.moves;
  const missed = result.tasks.filter((t) => t.deadline && t.finish > t.deadline && !(t.asIsFinish > t.deadline)).length;
  const nothing = !registers.length && !duties.length && !critical.added.length && !critical.removed.length && !answer.moved.length;
  return (
    <View aria-busy={!settled} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 44, rowGap: 28 }}>
      {back.length || late.length ? (
        <Part title={w.rest.back}>
          {back.length ? (
            <Rows>
              {back.map((c) => (
                <Row key={c.taskId} plain face={<OwnerFace page={page} taskId={c.taskId} />} name={c.name} note={w.fill(w.rest.ends, { date: w.day(landsOn(c.dates, base)), was: w.day(landsOn(c.asIs, base)) })} open={{ onPress: () => open(c.taskId) }} />
              ))}
            </Rows>
          ) : (
            <Words as="note" tone="mute">
              {w.rest.noneBack}
            </Words>
          )}
          {late.length ? (
            <View style={{ flexDirection: 'row' }}>
              <Act small onPress={onLate}>
                {w.count(w.rest.still, late.length)}
              </Act>
            </View>
          ) : null}
        </Part>
      ) : null}
      <Part title={w.rest.else}>
        {nothing ? (
          <Words as="note" tone="mute">
            {w.rest.nothing}
          </Words>
        ) : null}
        <Rows>
          {registers.map((x) => (
            <Row key={x.id} plain name={x.title} note={w.fill(w.rest.neededBy, { date: w.day(x.start), was: w.day(x.asIsStart) })} />
          ))}
          {duties.map((x) => (
            <Row key={x.id} plain name={x.label} note={w.fill(w.rest.ends, { date: w.day(x.on), was: w.day(x.asIsOn) })} />
          ))}
          {critical.added.length ? <Named key="added" of={critical.added} says={w.count(w.rest.decides, critical.added.length)} /> : null}
          {critical.removed.length ? <Named key="removed" of={critical.removed} says={w.count(w.rest.decidesNot, critical.removed.length)} /> : null}
          {answer.moved.length ? <Row key="tasks" plain name={<>{w.count(w.rest.tasks, answer.moved.length)}</>} note={missed ? w.count(w.rest.tasksNote, missed) : undefined} caret open={{ onPress: onTasks }} /> : null}
          <MoneyRow key="money" page={page} onMoney={onMoney} />
        </Rows>
      </Part>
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
  const { locale } = useLook();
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
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, paddingVertical: 8 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180 }}>
        <Words weight="500">{w.money.title}</Words>
        <Words as="note" tone="mute">
          {said.join(w.comma)}
        </Words>
      </View>
      {ask ? (
        <Act small href="/plan/contract">
          {w.money.confirm}
        </Act>
      ) : null}
      {more ? (
        <Act small onPress={onMoney}>
          {w.money.see}
        </Act>
      ) : null}
    </View>
  );
}
