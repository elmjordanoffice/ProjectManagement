/**
 * What new days for a piece of work do to the rest of the plan, before they are kept and after: where go-live then stands,
 * which dates of the contract are missed by them, and who has to be told. It compares the plan as it is with the plan that has
 * them (`withDates`), so it holds for a start, a length or a day to end on alike, and asks nothing of the server.
 */
import type { GanttReading } from '@almodeer/charts';
import type { NewDay, NewDaysOf, NewDaysPerson } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { shownDays } from './work';

/** The day or the two days that the contract holds for a milestone of its own. */
const dueOf = ({ deadlines: [on, or] }: Pick<PlanTask, 'deadlines'>) => (on ? { on: on.date, or: or?.date ?? null } : null);

/** The day the contract sets for the project, or the two it holds while they aren't settled. */
export function contractOf(snapshot: Pick<PlanSnapshot, 'keyDate' | 'tasks' | 'contractFinish'>): { on: string; or: string | null } | null {
  const own = snapshot.tasks.find((x) => x.id === snapshot.keyDate?.taskId);
  const on = snapshot.keyDate?.deadline ?? snapshot.contractFinish;
  return (own && dueOf(own)) ?? (on ? { on, or: null } : null);
}

/** Whether nothing moves it any more: it is done, or was delivered and waits for its party. */
const stands = (task: Pick<PlanTask, 'status' | 'delivered'>) => task.status === 'done' || !!task.delivered;

/** Go-live by one reading. Where no milestone carries it, it is the last day of the work, which no milestone that nothing leads to can be; while no work leads to it, no day follows from what is moved. */
function liveIn({ tasks, keyDate }: PlanSnapshot, reading: GanttReading): string | null {
  const endOf = (task: PlanTask) => (reading === 'today' ? task.expected : task.finish);
  if (keyDate?.unlinked) return null;
  if (keyDate) {
    const key = tasks.find((task) => task.id === keyDate.taskId);
    return !key || stands(key) ? null : endOf(key);
  }
  return tasks.reduce<string | null>((last, task) => (task.summary || stands(task) || task.unlinked || (endOf(task) ?? '') <= (last ?? '') ? last : endOf(task)), null);
}

export function newDays({ was, now, taskId, reading, calendar }: { was: PlanSnapshot; now: PlanSnapshot; taskId: string; reading: GanttReading; calendar: Pick<Calendar, 'addWorkdays'> }): NewDaysOf {
  const { today, keyDate } = was;
  const before = new Map(was.tasks.map((task) => [task.id, task]));
  const live = (by: GanttReading) => {
    const [from, to] = [liveIn(was, by), liveIn(now, by)];
    return from && to ? { was: from, now: to } : null;
  };
  const moved = now.tasks.flatMap((task) => {
    const old = before.get(task.id);
    if (!old || old === task || task.summary || stands(task)) return [];
    const [from, to] = [shownDays(old, reading, today, calendar), shownDays(task, reading, today, calendar)];
    return from.join() === to.join() ? [] : [{ task, day: { taskId: task.id, name: task.name, milestone: task.milestone, was: from, now: to } satisfies NewDay }];
  });
  const dates = moved
    .flatMap(({ task, day }) => {
      const due = task.contractDate && task.id !== keyDate?.taskId ? dueOf(task) : null;
      return due ? [{ ...day, due, was: day.was[1], now: day.now[1] }] : [];
    })
    .sort((a, b) => a.now.localeCompare(b.now));
  const missed = dates.filter((date) => date.now > date.due.on && date.now > date.was);
  const people = new Map<string, NewDaysPerson>();
  for (const { task, day } of [...moved].sort((a, b) => a.day.now[0].localeCompare(b.day.now[0]))) {
    for (const { personId } of task.assignees) {
      const person = was.people.find((x) => x.id === personId);
      if (!person || person.id === was.myPersonId || !person.onProject) continue;
      const known = people.get(person.id);
      if (known) known.days.push(day);
      else people.set(person.id, { id: person.id, name: person.name, company: person.partyKind === 'internal' ? null : person.partyName, side: person.partyKind === 'client' || person.partyKind === 'vendor' ? person.partyKind : 'us', days: [day] });
    }
  }
  const everyone = [...people.values()];
  const here = live(reading);
  const other = reading === 'plan' ? live('today') : null;
  return {
    reading,
    others: moved.filter(({ task }) => task.id !== taskId).length,
    live: here && { ...here, milestone: !!keyDate, due: contractOf(was) },
    fromToday: here && other && other.now !== here.now ? other : null,
    // Those that are missed by it and weren't stand first; then those it had missed already and misses by more.
    missed: [...missed.filter((date) => date.was <= date.due.on), ...missed.filter((date) => date.was > date.due.on)],
    met: dates.filter((date) => date.was > date.due.on && date.now <= date.due.on),
    // Someone has to call those of another company: they don't see this plan.
    people: [...everyone.filter((person) => person.company), ...everyone.filter((person) => !person.company)],
  };
}
