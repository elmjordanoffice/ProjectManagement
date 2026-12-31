import { View } from 'react-native';
import { Stone } from '../drawings/marks';
import { Act, Acts, Listed, Row, Rows } from '../kit/parts';
import { Words } from '../kit/Words';
import { Fold, Heading } from './parts';
import { useTaskPage } from './useTask';
import { after, alsoHolding, waiterOf, type Waiter } from './view';

/** Everything that waits on the task, the nearest first. */
function useWaiters(): { next: Waiter[]; later: Waiter[]; others: number } {
  const { data, task, w, snapshot } = useTaskPage();
  if (!data) return { next: [], later: [], others: 0 };
  const byId = new Map(data.commitments.map((c) => [c.taskId, c]));
  const found = after(task.id, data.commitments).map(({ id, step }) => ({ c: byId.get(id)!, step }));
  const next = found.filter((x) => x.step === 1);
  const off = new Map(snapshot.tasks.map((t) => [t.id, t.off]));
  const waiter = ({ c }: (typeof found)[number]) => waiterOf(c, data, w, snapshot.myPersonId, off.get(c.taskId));
  return {
    next: next.map(waiter),
    later: found.filter((x) => x.step > 1).map(waiter),
    others: alsoHolding(task.id, next.map((x) => x.c)),
  };
}

const End = ({ of }: { of: Waiter }) => (
  <View>
    <Words as="note" tone={of.late ? 'lateInk' : 'mute'} align="end">
      {of.end}
    </Words>
    {of.waits ? (
      <Words as="note" tone="mute" align="end">
        {of.waits}
      </Words>
    ) : null}
  </View>
);

/** The first pieces that wait on it, and the way to them all. */
function Nearest({ next, all }: { next: readonly Waiter[]; all: number }) {
  const { w, see, go } = useTaskPage();
  const shown = next.slice(0, 2);
  return (
    <>
      <Rows label={w.count(w.waits.title, all)}>
        {shown.map((x) => (
          <Row key={x.id} mark={<Stone state={x.state} />} name={x.name} plain note={x.owners.length ? w.names(x.owners) : w.who.nobody} end={<End of={x} />} open={{ onPress: () => see(x.id) }} />
        ))}
      </Rows>
      {all > shown.length ? (
        <Acts>
          <Act small onPress={() => go({ at: 'list' })}>
            {w.fill(w.waits.all, { count: w.number(all) })}
          </Act>
        </Acts>
      ) : null}
    </>
  );
}

/** What waits on late work, in sight. */
export function WaitsOn() {
  const { w } = useTaskPage();
  const { next, later, others } = useWaiters();
  const all = next.length + later.length;
  if (!all) return null;
  return (
    <View style={{ marginTop: 26 }}>
      <Heading>{w.waitOn(all, others)}</Heading>
      <Nearest next={next} all={all} />
    </View>
  );
}

/** The same, folded, for work that isn't late. */
export function WaitsFold({ first = false }: { first?: boolean }) {
  const { w } = useTaskPage();
  const { next, later } = useWaiters();
  const all = next.length + later.length;
  if (!all) return null;
  return (
    <Fold id="waits" title={w.waits.fold} note={w.count(w.waits.count, all)} first={first}>
      <Nearest next={next} all={all} />
    </Fold>
  );
}

/** All of them, by name. */
export function WaitsList() {
  const { w, see } = useTaskPage();
  const { next, later } = useWaiters();
  const items = (list: readonly Waiter[]) =>
    list.map((x) => ({ id: x.id, name: x.name, state: x.state, note: x.owners.length ? w.names(x.owners) : w.who.nobody, end: <End of={x} />, open: { onPress: () => see(x.id) } }));
  return (
    <Listed
      groups={[
        { id: 'next', title: w.waits.next, items: items(next) },
        { id: 'later', title: w.waits.later, items: items(later) },
      ].filter((g) => g.items.length)}
    />
  );
}
