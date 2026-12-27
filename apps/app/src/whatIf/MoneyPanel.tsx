import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { deadlinesOf, type PenaltyReading, type WhatIfPenaltyResult, type WhatIfPlan, type WhatIfResult } from '@almodeer/domain';
import { clauseLabel, pluralise, slipDue } from '@almodeer/i18n';
import { styleOf } from '@almodeer/tokens';
import { useLook } from '../kit/look';
import { Act, Choices, NotSaved, Panel, Rows, Second, useTell } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { amountOf } from './changes';
import { useRefreshWhatIf, whatIfErrorText } from './data';
import { dateIn, nameIn, paymentsNote, say } from './words';
import type { WhatIf } from './useWhatIf';

type Penalty = WhatIfPenaltyResult;
type MoneyPlan = Pick<WhatIfPlan, 'money' | 'payPeriod'> & Partial<Pick<WhatIfPlan, 'penalties' | 'schedule'>>;

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ gap: 6 }}>
    <Words as="name" heading={3}>
      {title}
    </Words>
    {children}
  </View>
);

/** The money a change moves: every payment with its two dates, the penalty at each date read both ways, and what is added. */
export function MoneyPanel({ page, onClose }: { page: WhatIf; onClose: () => void }) {
  const { w, result, plan, frozen, chosen } = page;
  const { locale, m } = useLook();
  if (!result) return null;
  const { money } = result;
  const of: MoneyPlan = frozen ? { money: frozen.money, payPeriod: frozen.payPeriod } : plan;
  const readOnly = chosen?.state === 'moved';
  const sum = (minor: string) => amountOf(locale, of, minor);
  const r = m.whatIf.results;
  /** The day of a milestone that the penalty counts from, or both the contract holds for it. */
  const dayOf = (taskId: string, deadline: string) => dueIn(locale, result.today, plan.schedule.tasks.find((t) => t.id === taskId) ?? { deadline });
  return (
    <Panel open onClose={onClose} title={w.money.title}>
      <View style={{ gap: 26 }}>
        <Part title={r.payments}>
          {money.payments.length ? (
            <Rows>
              {money.payments.map((p) => (
                <Payment key={p.id} plan={of} p={p} />
              ))}
            </Rows>
          ) : null}
          {paymentsNote(m.whatIf, locale, money).map((line) => (
            <Words key={line} as="note" tone="mute">
              {line}
            </Words>
          ))}
        </Part>
        {money.costs.length ? (
          <Part title={r.costs}>
            {money.costs.map((c) => (
              <Words key={c.lineId} as="note">
                {say(locale, r.costLine, { line: nameIn(c.name), amount: sum(c.amountMinor) })}
              </Words>
            ))}
            {money.forecastMinor && money.withCostsMinor ? (
              <Words as="note" tone="mute">
                {say(locale, r.forecast, { before: sum(money.forecastMinor), after: sum(money.withCostsMinor) })}
              </Words>
            ) : null}
          </Part>
        ) : null}
        {money.penalties.map((p) =>
          p.anchor || (p.ask && !readOnly) ? (
            <Part key={p.penaltyId} title={r.penalty}>
              {p.anchor ? (
                <>
                  <Words as="note">{penaltyTerms(locale, r, of, p, dayOf(p.anchor.taskId, p.anchor.deadline).words)}</Words>
                  {dayOf(p.anchor.taskId, p.anchor.deadline).two ? <Words as="note">{r.penaltyEarlier}</Words> : null}
                  <PenaltyTable plan={of} p={p} result={result} />
                </>
              ) : null}
              {readOnly ? null : <PenaltyQuestion plan={plan} p={p} page={page} />}
            </Part>
          ) : null,
        )}
      </View>
    </Panel>
  );
}

type Results = ReturnType<typeof useLook>['m']['whatIf']['results'];

/** The day the contract sets, or both while it gives two and neither is settled. */
function dueIn(locale: ReturnType<typeof useLook>['locale'], today: string, { deadline, altDeadline = null }: { deadline: string | null; altDeadline?: string | null }): { words: string; two: boolean } {
  const [first, second] = deadlinesOf({ deadline, altDeadline: altDeadline ? { date: altDeadline, source: null } : null });
  return { words: slipDue({ locale, today }, { on: first!.date, or: second?.date }), two: second !== undefined };
}

/** What a week of delay costs, by which clauses, and the date it is counted from. */
function penaltyTerms(locale: ReturnType<typeof useLook>['locale'], r: Results, plan: MoneyPlan, p: Penalty, deadline: string): string {
  const clause = (c: string | null) => (c ? clauseLabel(locale, c) : '');
  const params = { rate: amountOf(locale, plan, p.rateMinor), clause: clause(p.rateClause), milestone: nameIn(p.anchor!.name), deadline };
  return p.capMinor ? say(locale, r.penaltyTerms, { ...params, cap: amountOf(locale, plan, p.capMinor), capClause: clause(p.capClause) }) : say(locale, r.penaltyTermsNoCap, params);
}

/** A panel's room between its edges, on a screen that has one beside the page. */
const INNER = 380;

/** The delay penalty at each date it is read at, counted in full weeks only and with part weeks, beside the plan as it is. */
function PenaltyTable({ plan, p, result }: { plan: MoneyPlan; p: Penalty; result: WhatIfResult }) {
  const { c, locale, m, layout, scale, window } = useLook();
  const r = m.whatIf.results;
  const deadline = p.anchor!.deadline;
  const lands = result.milestones.find((x) => x.taskId === p.anchor!.taskId);
  const rows: { key: string; label: string; reading: PenaltyReading | null; at: string | null; asIs: boolean }[] = [
    { key: 'plan', label: r.penaltyPlan, reading: p.readings.earliest, at: p.readings.earliest?.at ?? lands?.dates.earliest ?? null, asIs: false },
    { key: 'planAsIs', label: r.penaltyAsIs, reading: p.asIs.earliest, at: p.asIs.earliest?.at ?? lands?.asIs.earliest ?? null, asIs: true },
    { key: 'pace', label: r.penaltyPace, reading: p.readings.likely, at: p.readings.likely?.at ?? lands?.dates.likely ?? null, asIs: false },
    { key: 'paceAsIs', label: r.penaltyAsIs, reading: p.asIs.likely, at: p.asIs.likely?.at ?? lands?.asIs.likely ?? null, asIs: true },
  ];
  const how = (reading: PenaltyReading | null) =>
    reading ? say(locale, r.penaltyDays, { days: pluralise(locale, r.calendarDays, reading.daysLate), deadline: dateIn(locale, deadline) }) : say(locale, r.penaltyOnTime, { deadline: dateIn(locale, deadline) });
  const sums = ([row, minor]: [(typeof rows)[number], 'fullMinor' | 'partMinor']) => (row.reading ? amountOf(locale, plan, row.reading[minor]) : row.at ? r.noDelay : '');
  // An amount stays on one line. Where two columns of them leave the dates no room, each date has its two under it.
  const longest = Math.max(...rows.flatMap((row) => [sums([row, 'fullMinor']).length, sums([row, 'partMinor']).length]));
  const column = Math.ceil(longest * styleOf('small', locale, layout).size * scale * 0.6);
  const stacked = (layout === 'phone' ? window.width - 40 : INNER) - 2 * (column + 12) < 104 * scale;
  return (
    <View role="table" aria-label={r.penaltyTable}>
      <View role="row" style={{ flexDirection: 'row', gap: 12, paddingBottom: 6, display: stacked ? 'none' : 'flex' }}>
        {[r.penaltyAt, r.penaltyFull, r.penaltyPart].map((words, i) => (
          <View key={words} role="columnheader" style={i ? { width: column } : { flex: 1, minWidth: 0 }}>
            <Words as="small" tone="mute">
              {words}
            </Words>
          </View>
        ))}
      </View>
      {rows.map((row, i) =>
        // While the pace gives no date, that is said once, in the change's own row.
        !row.at && row.asIs ? null : (
          <View key={row.key} role="row" style={{ flexDirection: stacked ? 'column' : 'row', gap: stacked ? 4 : 12, paddingVertical: 8, borderTopWidth: i === 0 || row.asIs ? 0 : 1, borderColor: c.hair }}>
            <View role="rowheader" style={stacked ? null : { flex: 1, minWidth: 0 }}>
              <Words as="small" weight={row.asIs ? '400' : '600'} tone={row.asIs ? 'mute' : 'ink'}>
                {row.at ? say(locale, row.label, { date: dateIn(locale, row.at) }) : r.penaltyNoPace}
              </Words>
              {row.at ? (
                <Words as="small" tone={row.reading && !row.asIs ? 'lateInk' : 'mute'}>
                  {how(row.reading)}
                </Words>
              ) : null}
            </View>
            {(['fullMinor', 'partMinor'] as const).map((minor) => (
              <View key={minor} role="cell" style={stacked ? { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 } : { width: column }}>
                {stacked && row.at ? (
                  <Words as="small" tone="mute">
                    {minor === 'fullMinor' ? r.penaltyFull : r.penaltyPart}
                  </Words>
                ) : null}
                <Words as="small" weight={row.asIs || !row.reading ? '400' : '600'} tone={row.asIs ? 'mute' : 'ink'}>
                  {sums([row, minor])}
                </Words>
              </View>
            ))}
          </View>
        ),
      )}
    </View>
  );
}

/** Which contract date the penalty counts from: asked once, with what each would mean, and open to change. */
function PenaltyQuestion({ plan, p, page: { w, result } }: { plan: WhatIfPlan; p: Penalty; page: WhatIf }) {
  const { locale, m } = useLook();
  const q = m.whatIf.question;
  const r = m.whatIf.results;
  const client = useTRPCClient();
  const refresh = useRefreshWhatIf();
  const tell = useTell();
  const { project } = useSession();
  const [open, setOpen] = useState(!p.anchor);
  const [chosen, setChosen] = useState<string | null>(p.anchor?.taskId ?? null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const dayOf = (t: Parameters<typeof dueIn>[2]) => dueIn(locale, result!.today, t);
  const milestones = (plan.penalties.find((x) => x.id === p.penaltyId)?.milestoneIds ?? []).map((id) => plan.schedule.tasks.find((t) => t.id === id)).filter((t) => t !== undefined);
  if (!open)
    return (
      <View style={{ flexDirection: 'row' }}>
        <Act small onPress={() => setOpen(true)}>
          {q.change}
        </Act>
      </View>
    );
  const save = async () => {
    const milestone = milestones.find((t) => t.id === chosen);
    if (!milestone) return;
    setBusy(true);
    setWrong(null);
    try {
      await client.whatIf.setPenaltyAnchor.mutate({ projectId: project!.id, penaltyId: p.penaltyId, taskId: milestone.id });
      await refresh();
      tell(say(locale, q.kept, { milestone: nameIn(milestone.name), date: dayOf(milestone).words }));
      setOpen(false);
    } catch (error) {
      setWrong(whatIfErrorText(m, w, error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 12 }}>
      <Words weight="600">{q.title}</Words>
      <Words as="note" tone="mute">
        {say(locale, q.body, { clause: p.rateClause ? clauseLabel(locale, p.rateClause) : '', rate: amountOf(locale, plan, p.rateMinor) })}
      </Words>
      <Choices
        whole
        label={q.title}
        chosen={chosen}
        onChoose={setChosen}
        choices={milestones.map((t) => {
          const { words, two } = dayOf(t);
          const due = say(locale, q.due, { date: words });
          return { id: t.id, words: t.name, note: two ? `${due}. ${r.penaltyEarlier}` : due };
        })}
      />
      {wrong ? <NotSaved why={wrong} /> : null}
      <View style={{ flexDirection: 'row' }}>
        <Second onPress={() => void save()} waiting={busy}>
          {q.choose}
        </Second>
      </View>
    </View>
  );
}

/** An instalment that moves: when it is invoiced and falls due, over the same in the plan as it is. */
function Payment({ plan, p }: { plan: MoneyPlan; p: WhatIfResult['money']['payments'][number] }) {
  const { locale, m } = useLook();
  const r = m.whatIf.results;
  const d = (iso: string) => dateIn(locale, iso);
  const terms = plan.payPeriod;
  const days = terms ? pluralise(locale, r.calendarDays, terms.days) : '';
  const sum = amountOf(locale, plan, p.amountMinor);
  return (
    <View style={{ gap: 2, paddingVertical: 10 }}>
      <Words weight="600">{p.clause ? say(locale, r.payment, { label: nameIn(p.label), clause: clauseLabel(locale, p.clause), amount: sum }) : say(locale, r.paymentNoClause, { label: nameIn(p.label), amount: sum })}</Words>
      <Words as="note">
        {p.dueOn ? say(locale, r.invoiced, { milestone: nameIn(p.milestone), date: d(p.on.earliest), due: d(p.dueOn.earliest) }) : say(locale, r.invoicedNoTerms, { milestone: nameIn(p.milestone), date: d(p.on.earliest) })}
      </Words>
      <Words as="note" tone="mute">
        {p.asIsDueOn ? say(locale, r.invoicedAsIs, { date: d(p.asIs.earliest), due: d(p.asIsDueOn.earliest) }) : say(locale, r.invoicedAsIsNoTerms, { date: d(p.asIs.earliest) })}
      </Words>
      <Words as="note" tone="mute">
        {terms ? (terms.clause ? say(locale, r.payTerms, { days, clause: clauseLabel(locale, terms.clause) }) : say(locale, r.payTermsNoClause, { days })) : r.noPayPeriod}
      </Words>
    </View>
  );
}
