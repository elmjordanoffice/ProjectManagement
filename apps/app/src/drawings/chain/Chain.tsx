import { dayNumber } from '@almodeer/charts';
import { deliveryWords, personName } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Facts, Lines } from '../../kit/parts/Rows';
import type { ChainListProps, DrawnList, LateWork } from './contract';
import { DateEnd, useChainWords, useNames } from './shared';

const daysSince = (day: string, today: string) => dayNumber(today) - dayNumber(day);

/** Who has a late task and how far it is. With very large letters each takes a line of its own, and no dot is left at the end of one. */
function Doing({ task: { who, done, doneOn, said }, today }: { task: LateWork; today: string }) {
  const { locale } = useLook();
  const say = useChainWords(today);
  if (said) return said;
  return <Facts of={[personName(locale, who.name), !doneOn && done !== null && done !== undefined ? say.done(done) : null]} />;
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
