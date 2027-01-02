/**
 * The contract's dates, every one of them: the drawing as a list, with the shares of the fee, the rules that run from an
 * event and those that hold always, and each date's own panel, where it is marked, changed or taken off the calendar.
 */
import { Fragment, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { DueMarkStatus } from '@almodeer/domain';
import { clauseLabel, contractPageWords, formatDate, interpolate, isolate, ofHundred, opening, pluralise, slipDay, slipDue, slipLateness, slipSoBy } from '@almodeer/i18n';
import { Act, Acts, Done, Field, Go, Lines, ListPanel, NotSaved, Panel, Second, useLanding, useLook, useTell, Words, type ListPanelProps } from '../kit';
import { useTRPCClient } from '../lib/trpc';
import { useDeliveries, type CalendarRowView, type DatesView } from '../living/data';
import { Unrequested } from '../living/outgoing/Unrequested';
import { useProjectManager } from '../living/outgoing/useOutgoingPage';
import { markTarget } from '../living/rules';
import { monthWords, occurrenceWords, rowTitle, ruleWords, stateWords, workingDaysWords } from '../living/words';
import { useTaskSheet } from '../plan/TaskSheet';
import type { Waits } from '../plan/waits';
import { WaitsAct } from '../plan/WaitsAct';
import { PAGE_HREF } from '../shell/nav';
import { Clause } from './clauses';
import { Pairs } from './Pairs';
import { useRefusal } from './RulePanel';
import { milestoneOf, type KeptDate } from './terms';
import { useRefreshContract, type ContractShare, type FactClauses } from './useContract';
import type { provenBy } from './written';

type Item = ListPanelProps['groups'][number]['items'][number];

/** A row of the calendar by a key that no other has: a rule repeats, and each of its dates is a row. */
export const rowKey = (row: CalendarRowView): string => [row.rule?.id ?? row.fact?.id ?? row.occurrence?.subject?.id ?? row.label, row.occurrence?.on ?? '', row.occurrence?.subject?.id ?? ''].join('~');

/** Every row that stands in the list, so that a date's panel finds its own after something changed. */
export const rowsOf = (view: DatesView): CalendarRowView[] => (['passed', 'coming_up', 'later', 'earlier', 'when_it_happens', 'always'] as const).flatMap((group) => view.groups[group]);

/** A calendar row's date: "15 or 22 June" while the contract gives two, and its own day where that is a day off. */
function dueWords(locale: 'en' | 'ar', today: string, row: CalendarRowView, brief = true): string | null {
  const o = row.occurrence;
  if (!o?.on) return null;
  const other = o.candidates && o.candidates.length > 1 ? (o.candidates.find((c) => c.date !== o.on)?.date ?? null) : null;
  return slipDue({ locale, today }, { on: o.off?.on ?? o.on, or: other }, brief);
}

/** How many days ago a date passed that nothing is recorded against. The server gives the state; this only words it. */
const daysPast = (row: CalendarRowView, today: string): number => (row.occurrence?.state === 'passed' && row.occurrence.on ? Math.round((Date.parse(today) - Date.parse(row.occurrence.on)) / 86_400_000) : 0);

export function DatesList({ view, waits, kept, shares, readOnly, onRow, onShare, onPut, onClose }: { view: DatesView; /** Those that no milestone of the Schedule stands for yet. */ kept: readonly KeptDate[]; /** The milestones that no work leads to yet. */ waits: readonly Waits[]; readOnly: boolean; shares: readonly ContractShare[]; onRow: (key: string) => void; onShare: (id: string) => void; onPut: (rule: DatesView['offCalendar'][number]) => void; onClose: () => void }) {
  const { m, locale } = useLook();
  const words = contractPageWords(locale);
  const w = words.list;
  const row = (r: CalendarRowView): Item => {
    const o = r.occurrence;
    const late = daysPast(r, view.today);
    // Marked, or delivered and waiting for its party: nothing more is asked of its day.
    const settled = !!o?.mark || !!o?.delivered;
    const notes = [
      o?.off && !settled ? opening(slipSoBy({ locale, today: view.today }, o.off)) : null,
      o ? stateWords(locale, m, o) : null,
      r.owedBy ? words.undated.owes[r.owedBy] : null,
      r.linkState === 'changed' ? m.dates.checkAgain : null,
      waits.find(({ taskId }) => taskId === milestoneOf(r)?.id)?.title ?? null,
      !settled && o?.state === 'earlier' ? w.past : null,
      !settled && !late && o?.remindFrom && (!r.rule || r.rule.remindDays > 0) ? (o.remindFrom <= view.today ? w.began : interpolate(w.from, { date: slipDay({ locale, today: view.today }, o.remindFrom, true) })) : null,
      !o?.on && r.rule ? ruleWords(locale, m, r.rule) : null,
    ];
    return {
      id: rowKey(r),
      name: rowTitle(m, r),
      note: <Lines of={notes} />,
      end: o?.on ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Words as="note" weight="600" align="end">
            {dueWords(locale, view.today, r)}
          </Words>
          {late > 0 ? (
            <Words as="note" tone="lateInk" align="end" piece>
              {slipLateness(locale, late)}
            </Words>
          ) : null}
        </View>
      ) : undefined,
      ...(o?.on ? { state: o.mark?.status === 'done' ? ('done' as const) : late > 0 ? ('late' as const) : ('open' as const) } : {}),
      open: { onPress: () => onRow(rowKey(r)) },
    };
  };
  const months = [...new Set(view.groups.later.map((r) => r.month ?? ''))];
  const groups: ListPanelProps['groups'] = [
    { id: 'passed', title: m.dates.groups.passed, items: view.groups.passed.map(row) },
    { id: 'coming_up', title: m.dates.groups.coming_up, items: view.groups.coming_up.map(row) },
    // A long calendar is split by month, so a date in it is found.
    ...(view.groups.later.length > 12
      ? months.map((month) => ({ id: `later:${month}`, title: monthWords(locale, month), counted: true, items: view.groups.later.filter((r) => (r.month ?? '') === month).map(row) }))
      : [{ id: 'later', title: m.dates.groups.later, items: view.groups.later.map(row) }]),
    { id: 'earlier', title: m.dates.groups.earlier, items: view.groups.earlier.map(row) },
    {
      id: 'kept',
      title: w.notPlaced,
      items: kept.filter((k) => !rowsOf(view).some((r) => r.fact?.id === k.factId)).map((k) => ({ id: k.factId, name: k.name, end: slipDay({ locale, today: view.today }, k.date) })),
    },
    {
      id: 'fee',
      title: w.fee,
      items: shares.map((s) => ({
        id: s.id,
        name: s.trigger,
        note: s.request ? (s.request.paid ? words.dates.paid : s.request.status === 'sent' ? words.dates.requested : interpolate(m.common.rowAction, { action: m.outgoing.statuses[s.request.status], label: words.day.request })) : words.dates.notRequested,
        end: s.percentage === null ? undefined : (
          <Words as="note" weight="600" figures piece>
            {ofHundred(locale, s.percentage)}
          </Words>
        ),
        open: { onPress: () => onShare(s.id) },
      })),
    },
    { id: 'events', title: w.events, items: view.groups.when_it_happens.map(row) },
    { id: 'always', title: w.always, items: view.groups.always.map(row) },
    { id: 'off', title: w.off, items: view.offCalendar.map((o) => ({ id: o.id, name: o.label, note: o.note, ...(view.isProjectManager && !readOnly && o.factId ? { open: { onPress: () => onPut(o) } } : {}) })) },
  ].filter((group) => group.items.length);
  const note = interpolate(w.calendar, { days: workingDaysWords(locale, m, view.workingWeekdays), holidays: view.holidays ? pluralise(locale, w.holidays, view.holidays) : w.noHoliday });
  return <ListPanel open title={w.title} note={note} groups={groups} onClose={onClose} />;
}

/** One date: what is known of it, and what can be done with it. */
export function DatePanel({ row, waits, view, clauses, proofs, readOnly, onEdit, onClose }: { row: CalendarRowView; /** Its milestone while no work leads to it. */ waits?: Waits; view: DatesView; clauses: FactClauses; /** Where the contract itself writes its day, or both of them. */ proofs: ReturnType<typeof provenBy>; readOnly: boolean; onEdit: () => void; onClose: (taken?: boolean) => void }) {
  const { m, locale } = useLook();
  const words = contractPageWords(locale);
  const w = words.day;
  const router = useRouter();
  const sheet = useTaskSheet();
  const deliveries = useDeliveries();
  const client = useTRPCClient();
  const refresh = useRefreshContract();
  const refusal = useRefusal();
  const tell = useTell();
  const [note, setNote] = useState('');
  const [stopping, setStopping] = useState(false);
  const o = row.occurrence;
  // A finished project's dates are read and no more.
  const target = readOnly || o?.delivered ? null : markTarget(row);
  const rule = !readOnly && (row.source === 'fact' || row.source === 'rule') ? row.rule : null;
  const version = rule ? view.versions[rule.id] : undefined;
  // A review window leads to the milestone it follows; a delivery's id is not a task's.
  const review = o?.subject?.kind === 'acceptance' ? deliveries.data?.deliveries.find((d) => d.id === o.subject!.id)?.task.id : undefined;
  const task = row.planTask?.id ?? (o?.subject?.kind === 'task' ? o.subject.id : undefined) ?? review;
  const request = o?.subject?.kind === 'payment' ? o.subject.id : undefined;
  const late = daysPast(row, view.today);

  const act = useMutation({
    mutationFn: (what: { is: DueMarkStatus | 'unmark' | 'stop'; said: string }): Promise<unknown> => {
      if (what.is === 'stop') return client.dates.stop.mutate({ id: rule!.id, version: version! });
      if (what.is === 'unmark') return client.dates.unmark.mutate({ ruleId: target!.rule.id, occursOn: target!.on });
      return client.dates.mark.mutate({ ruleId: target!.rule.id, occursOn: target!.on, status: what.is, note: note.trim() || null });
    },
    onSuccess: async (_done, what) => {
      await refresh();
      tell(what.said);
      if (what.is === 'stop') onClose();
    },
  });
  const source: ReactNode =
    proofs.length && row.source === 'plan' ? (
      proofs.map(({ on, at: place }, i) => (
        <Fragment key={on}>
          {i ? ', ' : null}
          {proofs.length > 1 ? formatDate(locale, on, 'medium') : null}
          <Clause at={place} first={proofs.length < 2} />
        </Fragment>
      ))
    ) : row.sourceLabel.kind === 'written' ? (
      clauseLabel(locale, row.sourceLabel.source)
    ) : row.sourceLabel.kind === 'manager' ? (
      interpolate(m.dates.source.manager, { name: isolate(row.sourceLabel.personName) })
    ) : row.sourceLabel.kind === 'plan' ? null : row.fact ? (
      <Clause at={clauses(row.fact.id, row.sourceLabel.clause)} />
    ) : row.sourceLabel.clause ? (
      clauseLabel(locale, row.sourceLabel.clause)
    ) : null;
  const pairs = [
    o?.on
      ? {
          label: w.dueOn,
          value: (
            <>
              {o.candidates && o.candidates.length > 1 ? dueWords(locale, view.today, row, false) : occurrenceWords(locale, m, o)}
              {late > 0 ? <Words tone="lateInk">{` · ${slipLateness(locale, late)}`}</Words> : null}
            </>
          ),
        }
      : null,
    row.rule && row.source !== 'plan' ? { label: w.rule, value: ruleWords(locale, m, row.rule, new Map(row.planTask ? [[row.planTask.id, row.planTask.name]] : [])) } : null,
    source ? { label: w.inContract, value: source } : null,
    row.owedBy ? { label: w.owes, value: m.dates.rule.sides[row.owedBy] } : null,
    o?.remindFrom && !o.mark && !o.delivered && o.state !== 'earlier' && !late && (!row.rule || row.rule.remindDays > 0) ? { label: w.reminder, value: o.remindFrom <= view.today ? w.began : interpolate(w.from, { date: slipDay({ locale, today: view.today }, o.remindFrom, true) }) } : null,
    row.planTask && row.planTask.name !== rowTitle(m, row) ? { label: w.plan, value: isolate(row.planTask.name) } : null,
    o?.mark?.note ? { label: w.note, value: isolate(o.mark.note) } : null,
  ].filter((pair) => pair !== null);
  const acts =
    target && !o?.mark ? (
      <Acts>
        <Go waiting={act.isPending} onPress={() => act.mutate({ is: 'done', said: m.dates.markSaved })}>
          {m.dates.markDone}
        </Go>
        <Act onPress={() => act.mutate({ is: 'not_needed', said: m.dates.markSaved })}>{m.dates.markNotNeeded}</Act>
      </Acts>
    ) : request ? (
      <Go onPress={() => router.push(`${PAGE_HREF.documents}/outgoing/${request}` as Href)}>{w.openRequest}</Go>
    ) : null;

  return (
    <Panel
      open
      onClose={onClose}
      title={rowTitle(m, row)}
      foot={
        // An undo and a stop further up fail here too, where it is in sight wherever the panel was scrolled to.
        act.error || acts ? (
          <>
            {act.error ? <NotSaved error={act.error} why={refusal(act.error)} /> : null}
            {acts}
          </>
        ) : undefined
      }
    >
      <View style={{ gap: 18 }}>
        {o?.delivered ? <Words weight="600">{stateWords(locale, m, o)}</Words> : null}
        {o?.mark ? <Done words={stateWords(locale, m, o)!} undo={target ? () => act.mutate({ is: 'unmark', said: m.dates.unmarked }) : undefined} landing="mark" /> : null}
        {row.linkState === 'changed' ? <Words>{m.dates.checkAgainHint}</Words> : null}
        <Pairs of={pairs} />
        {waits ? (
          <View style={{ gap: 6 }}>
            <Words>{`${waits.title}.`}</Words>
            <WaitsAct waits={waits} />
          </View>
        ) : null}
        {target && !o?.mark ? <Field label={m.dates.markNote} kind="lines" value={note} onChange={(text) => setNote(text.slice(0, 500))} /> : null}
        <Acts>
          {task ? <Act onPress={() => sheet.open(task)}>{w.openTask}</Act> : null}
          {rule && version !== undefined ? <Act onPress={onEdit}>{m.dates.changeRule}</Act> : null}
          {rule && version !== undefined && !stopping ? <Act onPress={() => setStopping(true)}>{m.dates.stopRule}</Act> : null}
        </Acts>
        {stopping ? (
          <View style={{ gap: 10 }}>
            <Words>{w.stopHint}</Words>
            <Acts>
              <Second waiting={act.isPending} onPress={() => act.mutate({ is: 'stop', said: m.dates.stopped })}>
                {m.dates.stopRule}
              </Second>
              <Act onPress={() => setStopping(false)}>{m.common.cancel}</Act>
            </Acts>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

/** One share of the fee: what releases it, what became of it, and the request for it where no delivery makes one. */
export function SharePanel({ share, view, clauses, readOnly, onPrepare, onClose }: { share: ContractShare; view: DatesView; clauses: FactClauses; readOnly: boolean; onPrepare: () => void; onClose: (taken?: boolean) => void }) {
  const { m, locale } = useLook();
  const words = contractPageWords(locale);
  const w = words.day;
  const instalment = view.instalments.find((i) => i.fact.id === share.id);
  const asked = instalment?.requests ?? [];
  const requests = asked.filter((r) => r.status !== 'cancelled');
  // With none that stands, the last one that was cancelled is what became of it.
  const shown = requests.length ? requests : [...asked].sort((a, b) => b.sequence - a.sequence).slice(0, 1);
  const task = rowsOf(view).find((r) => milestoneOf(r)?.id === share.taskId);
  const manager = useProjectManager();
  const land = useLanding();
  return (
    <Panel
      open
      onClose={onClose}
      title={share.trigger}
      foot={
        requests[0] ? (
          <Go landing="request" href={`${PAGE_HREF.documents}/outgoing/${requests[0].id}`}>
            {w.openRequest}
          </Go>
        ) : view.isProjectManager && !readOnly && !share.delivery ? (
          <Go notYet={view.setupConfirmed ? null : w.needsSetup} onPress={onPrepare}>
            {w.prepare}
          </Go>
        ) : undefined
      }
    >
      <View style={{ gap: 14 }}>
        <Pairs
          of={[
            ...(share.percentage === null
              ? []
              : [
                  {
                    label: words.before.fee,
                    value: (
                      <>
                        {ofHundred(locale, share.percentage)}
                        <Clause at={clauses(share.id, share.clause)} />
                      </>
                    ),
                  },
                ]),
            { label: w.dueOn, value: task ? (dueWords(locale, view.today, task, false) ?? words.dates.noDate) : share.happenedOn ? formatDate(locale, share.happenedOn, 'long') : words.dates.noDate },
            ...(shown.length
              ? shown.map((r) => ({
                  label: w.request,
                  value: `${interpolate(m.dates.requestLine, { number: String(r.sequence), status: m.outgoing.statuses[r.status as keyof typeof m.outgoing.statuses] ?? '' })}${r.fromDelivery ? ` · ${m.dates.fromDelivery}` : ''}`,
                }))
              : [{ label: w.request, value: share.delivery && !share.delivery.unrequested ? w.onceAccepted : words.dates.notRequested }]),
          ]}
        />
        {share.delivery?.unrequested ? <Unrequested of={share.delivery.unrequested} isManager={view.isProjectManager} manager={manager} onDrafted={() => land('request')} /> : null}
      </View>
    </Panel>
  );
}
