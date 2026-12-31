import { View } from 'react-native';
import { deliveryWords, landedLateness, slipBasis, slipDated, slipDay, slipDue, slipNoDay, slipRoom, slipText, slipWords, interpolate } from '@almodeer/i18n';
import { dayNumber } from '@almodeer/charts';
import type { ListPanelProps } from '../../kit/parts/contract';
import { Lines } from '../../kit/parts/Rows';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import type { Milestone, SlipListProps } from './contract';
import { landingOf, useSlip } from './facts';

/** The day it was delivered and how long after its date that was, neither of them late. */
function DeliveredEnd({ on, after }: { on: string; after: string | null }) {
  return (
    <View style={{ alignItems: 'flex-end' }}>
      <Words as="note" weight="600" align="end" piece>
        {on}
      </Words>
      {after ? (
        <Words as="note" weight="400" align="end" tone="mute">
          {after}
        </Words>
      ) : null}
    </View>
  );
}

type Item = ListPanelProps['groups'][number]['items'][number];

/**
 * The drawing as a list: every date it holds, in its order, with all that the drawing says of each. It is the drawing's
 * other form, for whoever reads better in rows, and it names the dates a drawing with many of them has no room to name.
 */
export function useSlipList(props: SlipListProps): Pick<ListPanelProps, 'title' | 'note' | 'groups'> {
  const { locale } = useLook();
  const { at, open, apart, met, goLive, plans, shown } = useSlip(props);
  const w = slipWords(locale);
  const { lands, change } = plans[shown]!;
  const [plans_, paced] = [open.some((one) => landingOf(lands, one).plan), open.some((one) => landingOf(lands, one).pace)];
  /** What the list's first line says they all rest on: the pace, unless some of them have no date at that pace. A row that rests on the other says so. */
  const rests = paced && !open.some((one) => landingOf(lands, one).plan && !landingOf(lands, one).pace) ? 'pace' : 'plan';
  const due = (one: Milestone) => interpolate(w.dueRow, { date: slipDue(at, one.due, true) });
  const goes = landingOf(lands, goLive);

  /** Where it lands, how late that is, and what it rests on where that isn't what the list's first line says. */
  const end = (one: Milestone, on: string, basis: 'plan' | 'pace' | null) => {
    const late = on > one.due.on;
    return (
      <View style={{ alignItems: 'flex-end' }}>
        <Words as="note" weight="600" align="end" piece>
          {slipDay(at, on, true)}
        </Words>
        <Words as="note" weight="400" align="end" tone={late ? 'lateInk' : 'mute'} piece>
          {landedLateness(locale, on, one.due)}
        </Words>
        {basis && basis !== rests ? (
          <Words as="note" weight="400" align="end" tone="mute">
            {slipBasis(locale, [basis], true)}
          </Words>
        ) : null}
      </View>
    );
  };
  /** Where the plan has it, beside a day at the pace so far. */
  const inPlan = (plan: string | null, pace: string | null) => (plan && pace ? slipText(slipDated(at, plan, ['plan'], { brief: true })) : null);
  const row = (one: Milestone): Item => {
    const { id, name } = one;
    const { plan, pace, unlinked } = landingOf(lands, one);
    const on = pace ?? plan;
    if (one.metOn) return { id, name, note: due(one), end: end(one, one.metOn, null), state: 'done' };
    if (one.delivered) {
      const said = deliveryWords(locale, at.today, one.delivered);
      return { id, name, note: <Lines of={[due(one), said.waits]} />, end: <DeliveredEnd on={said.on} after={said.after} /> };
    }
    if (!on) return { id, name, note: unlinked ? slipNoDay(locale, { unlinked }) : null, end: <Words as="note" weight="600" align="end" piece>{slipDue(at, one.due, true)}</Words> };
    return { id, name, note: <Lines of={[due(one), inPlan(plan, pace)]} />, end: end(one, on, pace ? 'pace' : 'plan') };
  };
  /** The room before go-live, counted between two landings that rest on one thing: the pace so far, or the plan where it has no date at that pace. */
  const roomOf = (one: Milestone) => {
    const { plan, pace } = landingOf(lands, one);
    const [on, live] = pace ? [pace, goes.pace] : [plan, goes.plan];
    return on && live ? dayNumber(live) - dayNumber(on) : null;
  };
  const roomy = (one: Milestone): Item => {
    const { plan, pace } = landingOf(lands, one);
    const count = roomOf(one);
    const words = count === null ? null : slipRoom(locale, count);
    const room = words && paced && !pace ? interpolate(w.list.ifPlan, { room: words }) : words;
    return { ...row(one), note: <Lines of={[due(one), room && room.charAt(0).toUpperCase() + room.slice(1), !pace && paced ? w.list.noPace : inPlan(plan, pace)]} /> };
  };
  /** Go-live waits for all of them; those with room before it stand first and say so. */
  const hasRoom = (one: Milestone) => (roomOf(one) ?? 0) > 0;
  const [free, tight] = [apart.filter(hasRoom), apart.filter((one) => !hasRoom(one))];
  const note = paced && rests === 'pace' ? (change ? w.list.paceChange : w.list.pace) : plans_ ? (change ? w.list.planChange : w.list.plan) : w.list.contract;
  return {
    title: w.list.title,
    note,
    groups: [
      { id: 'open', items: open.map(row) },
      ...(free.length ? [{ id: 'room', title: w.list.room, items: free.map(roomy) }] : []),
      ...(tight.length ? [{ id: 'waits', title: w.list.noRoom, items: tight.map(roomy) }] : []),
      ...(met.length ? [{ id: 'met', title: w.list.met, items: met.map((one): Item => ({ id: one.id, name: one.name, state: 'done', end: <Words as="note" weight="600" align="end" piece>{slipDay(at, one.metOn!, true)}</Words> })) }] : []),
    ],
  };
}
