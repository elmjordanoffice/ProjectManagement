/**
 * A scenario's results, in the order of docs/foresight.md section 6.3, with the plan as it is beside
 * every figure: the key date with the forecast's chances, and each contract milestone against its date
 * and clause; the commitments
 * that land after their due dates, owed to a party first, and those back on their dates; the money,
 * each instalment whose milestone moves with when it falls due, typed costs and the delay penalty read
 * both ways; and what else moves. Red only for a date past its contract date or a commitment late.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { chancesLine, formatNumber, interpolate, isolate, pluralise } from '@almodeer/i18n';
import type { PenaltyReading, TwoDates, WhatIfPlan, WhatIfResult } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { DetailLine } from '../commitments/DetailLine';
import { useTRPCClient } from '../lib/trpc';
import { day } from '../plan/format';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Divider, RadioGroup, Text, useToast } from '../ui';
import { useRefreshWhatIf, whatIfErrorText } from './data';
import { amount } from './words';

/** How many lines a list shows before "Show all". */
const SHOWN = 5;

function Heading({ children }: { children: string }) {
  return (
    <Text variant="headline" level={3}>
      {children}
    </Text>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <Heading>{title}</Heading>
      {children}
    </View>
  );
}

/** The two dates of a date, each marked late when past its contract date, and the plan as it is beside them. */
function Dates({ dates, asIs, deadline }: { dates: TwoDates; asIs: TwoDates; deadline: string | null }) {
  const t = useTheme();
  const r = t.m.whatIf.results;
  const d = (iso: string) => day(t.locale, iso, 'medium');
  const late = (iso: string | null) => !!deadline && !!iso && iso > deadline;
  return (
    <View style={{ gap: 2 }}>
      <DetailLine
        parts={[
          { text: interpolate(r.earliest, { date: d(dates.earliest) }), late: late(dates.earliest) },
          dates.likely ? { text: interpolate(r.likely, { date: d(dates.likely) }), late: late(dates.likely) } : r.noLikely,
        ]}
      />
      <Text variant="caption" tone="muted" tabular>
        {asIs.likely ? interpolate(r.asIsBoth, { earliest: d(asIs.earliest), likely: d(asIs.likely) }) : interpolate(r.asIs, { date: d(asIs.earliest) })}
      </Text>
    </View>
  );
}

/**
 * The finish forecast's chances for the scenario (docs/foresight.md section 6.3): its Schedule replayed at
 * each of the project's own four-week stretches, in the forecast's own sentence, with the plan as it is
 * beside it; or why it is too early.
 */
function Chances({ chances }: { chances: NonNullable<WhatIfResult['chances']> }) {
  const t = useTheme();
  const r = t.m.whatIf.results;
  const line = chancesLine(t.locale, chances.now);
  if (!line) return null;
  const was = chances.asIs;
  const asIs =
    chances.now.case !== 'chances'
      ? null
      : was.m !== null && was.contract !== null
        ? interpolate(was.m === 0 ? r.chancesAsIsNone : was.m === was.k ? r.chancesAsIsAll : r.chancesAsIs, { m: formatNumber(t.locale, was.m), k: formatNumber(t.locale, was.k) })
        : interpolate(r.chancesAsIsLine, { line: chancesLine(t.locale, was) ?? '' });
  return (
    <View style={{ gap: 2, marginTop: space[1] }} testID="scenario-chances">
      <Text variant="footnote">{line}</Text>
      {asIs ? (
        <Text variant="caption" tone="muted" tabular>
          {asIs}
        </Text>
      ) : null}
    </View>
  );
}

function Listed<T>({ items, render }: { items: readonly T[]; render: (item: T, i: number) => React.ReactNode }) {
  const t = useTheme();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, SHOWN);
  return (
    <View style={{ gap: space[2] }}>
      {shown.map(render)}
      {items.length > SHOWN && !all ? <Button label={interpolate(t.m.whatIf.results.showAll, { count: items.length })} variant="quiet" size="small" onPress={() => setAll(true)} /> : null}
    </View>
  );
}

/** "If the delay is ours: SAR 24,000.00 for each full week (clause 9.1), at most SAR 480,000.00 (clause 9.2). …" */
export function penaltyWords(t: ReturnType<typeof useTheme>, plan: Pick<WhatIfPlan, 'money'>, p: WhatIfResult['money']['penalties'][number], reading: PenaltyReading): string {
  const r = t.m.whatIf.results;
  const money = (minor: string) => amount(t.locale, plan, minor);
  const clause = (c: string | null) => (c ? interpolate(r.clause, { clause: c }) : '');
  const params = { rate: money(p.rateMinor), clause: clause(p.rateClause), full: money(reading.fullMinor), part: money(reading.partMinor) };
  return p.capMinor ? interpolate(r.penaltyWords, { ...params, cap: money(p.capMinor), capClause: clause(p.capClause) }) : interpolate(r.penaltyWordsNoCap, params);
}

function Penalty({ plan, p }: { plan: WhatIfPlan; p: WhatIfResult['money']['penalties'][number] }) {
  const t = useTheme();
  const r = t.m.whatIf.results;
  const d = (iso: string) => day(t.locale, iso, 'medium');
  if (!p.anchor) return p.ask ? <PenaltyQuestion plan={plan} p={p} /> : null;
  const readings = [
    { reading: p.readings.likely, base: 'pace' as const },
    { reading: p.readings.earliest, base: 'plan' as const },
  ].filter((x): x is { reading: PenaltyReading; base: 'plan' | 'pace' } => !!x.reading);
  return (
    <View style={{ gap: space[2] }} testID="penalty">
      {readings.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {interpolate(r.penaltyNone, { milestone: isolate(p.anchor.name), deadline: d(p.anchor.deadline) })}
        </Text>
      ) : (
        readings.map(({ reading }) => (
          <View key={reading.at} style={{ gap: 2 }}>
            <Text variant="footnote" weight="600" tabular>
              {interpolate(r.penaltyAt, { date: d(reading.at), days: pluralise(t.locale, r.calendarDays, reading.daysLate), deadline: d(p.anchor!.deadline) })}
            </Text>
            <Text variant="footnote">{penaltyWords(t, plan, p, reading)}</Text>
          </View>
        ))
      )}
      {p.asIs.likely || p.asIs.earliest ? (
        <Text variant="caption" tone="muted" tabular>
          {interpolate(r.penaltyAsIs, { full: amount(t.locale, plan, (p.asIs.likely ?? p.asIs.earliest)!.fullMinor), part: amount(t.locale, plan, (p.asIs.likely ?? p.asIs.earliest)!.partMinor) })}
        </Text>
      ) : null}
      <PenaltyQuestion plan={plan} p={p} change />
    </View>
  );
}

/** "Which date does the delay penalty count from?", asked once with the milestones owed to the party (section 6.4). */
function PenaltyQuestion({ plan, p, change }: { plan: WhatIfPlan; p: WhatIfResult['money']['penalties'][number]; change?: boolean }) {
  const t = useTheme();
  const q = t.m.whatIf.question;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshWhatIf();
  const { project } = useSession();
  const [open, setOpen] = useState(!change);
  const penalty = plan.penalties.find((x) => x.id === p.penaltyId)!;
  const milestones = penalty.milestoneIds.map((id) => plan.schedule.tasks.find((x) => x.id === id)!).filter(Boolean);
  const [chosen, setChosen] = useState<string | null>(p.anchor?.taskId ?? null);
  const d = (iso: string) => day(t.locale, iso, 'medium');
  const save = useMutation({
    mutationFn: (taskId: string) => client.whatIf.setPenaltyAnchor.mutate({ projectId: project!.id, penaltyId: p.penaltyId, taskId }),
    onSuccess: async (_r, taskId) => {
      const m = milestones.find((x) => x.id === taskId)!;
      toast.success(interpolate(q.kept, { milestone: isolate(m.name), date: d(m.deadline!) }));
      setOpen(false);
      await refresh();
    },
    onError: (e) => toast.error(whatIfErrorText(t, e)),
  });
  if (!open) return <Button label={q.change} variant="quiet" size="small" onPress={() => setOpen(true)} />;
  return (
    <Card padding={space[4]}>
      <View style={{ gap: space[3] }} testID="penalty-question">
        <Text variant="headline" level={4}>
          {q.title}
        </Text>
        <Text variant="footnote" tone="muted">
          {interpolate(q.body, { clause: p.rateClause ?? '', rate: amount(t.locale, plan, p.rateMinor) })}
        </Text>
        <RadioGroup
          label={q.title}
          value={chosen}
          options={milestones.map((m) => ({ value: m.id, label: m.name, description: interpolate(q.countsFrom, { milestone: isolate(m.name), date: d(m.deadline!) }) }))}
          onChange={setChosen}
        />
        <View style={{ flexDirection: 'row' }}>
          <Button label={q.keep} variant="secondary" disabled={!chosen || save.isPending} loading={save.isPending} onPress={() => chosen && save.mutate(chosen)} />
        </View>
      </View>
    </Card>
  );
}

export function Results({ plan, result }: { plan: WhatIfPlan; result: WhatIfResult }) {
  const t = useTheme();
  const r = t.m.whatIf.results;
  const d = (iso: string) => day(t.locale, iso, 'medium');
  const money = (minor: string) => amount(t.locale, plan, minor);
  const clause = (c: string | null) => (c ? interpolate(r.clause, { clause: c }) : null);
  const k = result.key;
  const late = result.commitments.late;
  const back = result.commitments.backOnDates;
  const commitment = (c: (typeof late)[number]) => (
    <View key={c.taskId} style={{ gap: 2 }} testID="commitment-late">
      <Text variant="footnote" weight="600" autoDirection>
        {c.name}
      </Text>
      <DetailLine
        variant="caption"
        parts={[
          { text: interpolate(r.commitmentLine, { due: d(c.due), finish: d(c.finish) }), late: c.finish > c.due },
          c.owedTo ? interpolate(r.owedTo, { party: isolate(c.owedTo) }) : null,
          c.owners.length > 0 ? interpolate(r.owners, { names: c.owners.map(isolate).join(t.locale === 'ar' ? '، ' : ', ') }) : null,
        ]}
      />
    </View>
  );
  const moves = result.moves;
  const nothingElse = moves.critical.added.length === 0 && moves.critical.removed.length === 0 && moves.registers.length === 0 && moves.duties.length === 0;
  return (
    <View style={{ gap: space[6] }}>
      <Section title={r.dates}>
        <View style={{ gap: space[1] }} testID="key-date">
          <Text variant="body" weight="600" autoDirection>
            {k.name ?? r.key}
          </Text>
          {k.contract ? (
            <Text variant="caption" tone="muted" tabular>
              {k.source ? interpolate(r.contract, { date: d(k.contract), source: k.source }) : interpolate(r.contractNoSource, { date: d(k.contract) })}
            </Text>
          ) : null}
          <Dates dates={k.dates} asIs={k.asIs} deadline={k.contract} />
          {result.chances ? <Chances chances={result.chances} /> : null}
        </View>
        {result.milestones.filter((m) => m.taskId !== k.taskId).length > 0 ? (
          <View style={{ gap: space[3], marginTop: space[2] }}>
            <Text variant="footnote" weight="600" tone="muted">
              {r.milestones}
            </Text>
            {result.milestones
              .filter((m) => m.taskId !== k.taskId)
              .map((m, i) => (
                <View key={m.taskId} style={{ gap: space[1] }} testID="milestone">
                  {i > 0 ? <Divider /> : null}
                  <Text variant="footnote" weight="600" autoDirection>
                    {m.name}
                  </Text>
                  <Text variant="caption" tone="muted" tabular>
                    {m.source ? interpolate(r.contract, { date: d(m.deadline), source: m.source }) : interpolate(r.contractNoSource, { date: d(m.deadline) })}
                  </Text>
                  <Dates dates={m.dates} asIs={m.asIs} deadline={m.deadline} />
                </View>
              ))}
          </View>
        ) : null}
      </Section>

      <Section title={r.commitments}>
        <Text variant="footnote" weight="600">
          {r.lateHeading} ({late.length})
        </Text>
        <Text variant="caption" tone="muted" tabular>
          {interpolate(r.asIsLate, { count: result.commitments.asIsLate })}
        </Text>
        {late.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {r.noneLate}
          </Text>
        ) : (
          <Listed items={late} render={commitment} />
        )}
        {back.length > 0 ? (
          <View style={{ gap: space[2], marginTop: space[2] }}>
            <Text variant="footnote" weight="600">
              {r.backHeading} ({back.length})
            </Text>
            <Listed items={back} render={commitment} />
          </View>
        ) : null}
      </Section>

      <Section title={r.money}>
        <Text variant="footnote" weight="600">
          {r.payments}
        </Text>
        {result.money.payments.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {r.noPayment}
          </Text>
        ) : (
          result.money.payments.map((p) => (
            <View key={p.id} style={{ gap: 2 }} testID="payment">
              <Text variant="footnote" weight="600" autoDirection>
                {p.clause ? interpolate(r.payment, { label: p.label, clause: clause(p.clause)!, amount: money(p.amountMinor) }) : interpolate(r.paymentNoClause, { label: p.label, amount: money(p.amountMinor) })}
              </Text>
              <Text variant="caption" tone="muted" tabular>
                {interpolate(r.paidOn, { milestone: isolate(p.milestone), date: d(p.on.earliest) })}
              </Text>
              {p.dueOn && plan.payPeriod ? (
                <Text variant="caption" tone="muted" tabular>
                  {plan.payPeriod.clause
                    ? interpolate(r.dueBy, { date: d(p.dueOn.earliest), days: pluralise(t.locale, r.calendarDays, plan.payPeriod.days), clause: clause(plan.payPeriod.clause)! })
                    : interpolate(r.dueByNoClause, { date: d(p.dueOn.earliest), days: pluralise(t.locale, r.calendarDays, plan.payPeriod.days) })}
                </Text>
              ) : (
                <Text variant="caption" tone="muted">
                  {r.noPayPeriod}
                </Text>
              )}
              <Text variant="caption" tone="muted" tabular>
                {interpolate(r.asIs, { date: d(p.asIs.earliest) })}
              </Text>
            </View>
          ))
        )}
        {result.money.costs.length > 0 ? (
          <View style={{ gap: space[1], marginTop: space[2] }}>
            <Text variant="footnote" weight="600">
              {r.costs}
            </Text>
            {result.money.costs.map((c) => (
              <Text key={c.lineId} variant="footnote" autoDirection>
                {interpolate(r.costLine, { line: isolate(c.name), amount: money(c.amountMinor) })}
              </Text>
            ))}
            {result.money.forecastMinor && result.money.withCostsMinor ? (
              <Text variant="caption" tone="muted" tabular>
                {interpolate(r.forecast, { before: money(result.money.forecastMinor), after: money(result.money.withCostsMinor) })}
              </Text>
            ) : null}
          </View>
        ) : null}
        {result.money.penalties.map((p) => (
          <View key={p.penaltyId} style={{ gap: space[2], marginTop: space[2] }}>
            <Text variant="footnote" weight="600">
              {r.penalty}
            </Text>
            <Penalty plan={plan} p={p} />
          </View>
        ))}
      </Section>

      <Section title={r.moves}>
        {nothingElse ? (
          <Text variant="footnote" tone="muted">
            {r.nothingElse}
          </Text>
        ) : null}
        {moves.critical.added.length > 0 ? <Text variant="footnote">{interpolate(r.criticalOn, { names: moves.critical.added.map((x) => isolate(x.name)).join(t.locale === 'ar' ? '، ' : ', ') })}</Text> : null}
        {moves.critical.removed.length > 0 ? <Text variant="footnote">{interpolate(r.criticalOff, { names: moves.critical.removed.map((x) => isolate(x.name)).join(t.locale === 'ar' ? '، ' : ', ') })}</Text> : null}
        {moves.registers.map((x) => (
          <Text key={x.id} variant="footnote" autoDirection>
            {interpolate(r.register, { title: isolate(x.title), task: isolate(x.taskName), date: d(x.start), asIs: d(x.asIsStart) })}
          </Text>
        ))}
        {moves.duties.map((x) => (
          <Text key={x.id} variant="footnote" autoDirection>
            {x.clause ? interpolate(r.duty, { label: isolate(x.label), clause: x.clause, date: d(x.on), asIs: d(x.asIsOn) }) : interpolate(r.dutyNoClause, { label: isolate(x.label), date: d(x.on), asIs: d(x.asIsOn) })}
          </Text>
        ))}
      </Section>
    </View>
  );
}
