/**
 * A scenario's results, in the order of docs/foresight.md section 6.3, with the plan as it is beside
 * every figure: the key date with the forecast's chances, and each contract milestone against its date
 * and clause; the commitments that land after their due dates, owed to a party first, and those back on
 * their dates; the money, each instalment whose milestone moves with when it is invoiced and falls due,
 * typed costs and the delay penalty, its terms said once and each date read both ways; and what else
 * moves. Red only for a date past its contract date or a commitment late, and always with its words:
 * the date alone is red, with "26 days after its date" beside it. Read-only, as an applied scenario
 * shows it, nothing here can be changed.
 */
import { Fragment, useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { chancesLine, clauseLabel, contractDateText, deliveredDayText, doneText, dueDayText, formatNumber, interpolate, isolate, pluralise } from '@almodeer/i18n';
import type { PenaltyReading, TwoDates, WhatIfPlan, WhatIfResult } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { DetailLine } from '../commitments/DetailLine';
import { useTRPCClient } from '../lib/trpc';
import { day } from '../plan/format';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Divider, RadioGroup, Text, useToast } from '../ui';
import { useRefreshWhatIf, whatIfErrorText } from './data';
import { amount, dateIn, lateBy, nameIn, paymentsNote, say } from './words';

/** How many lines a list shows before "Show all". */
const SHOWN = 5;

/** What the results read of the plan: its money and terms; with the penalties and the Schedule, the penalty's question can be asked. */
export type ResultsPlan = Pick<WhatIfPlan, 'money' | 'payPeriod'> & Partial<Pick<WhatIfPlan, 'penalties' | 'schedule'>>;

type Penalty = WhatIfResult['money']['penalties'][number];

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

/** "If the rest goes to plan: 26 Sep 2027, 26 days after its date": the date alone in red, with its words, when past its contract date. */
function DateWords({ label, date, deadline }: { label: (date: string) => string; date: string; deadline: string | null }) {
  const t = useTheme();
  const shown = day(t.locale, date, 'medium');
  const late = !!deadline && date > deadline;
  // The label's words on either side of the date, as its template places them.
  const [before, after] = label('\u0000').split('\u0000') as [string, string?];
  return (
    <Text variant="footnote" tabular testID={late ? 'date-late' : undefined}>
      {before}
      <Text variant="footnote" tone={late ? 'danger' : 'primary'} weight={late ? '600' : undefined} tabular>
        {shown}
      </Text>
      {after ?? ''}
      {late ? (
        <Text variant="footnote" tone="danger" tabular>
          {`${t.locale === 'ar' ? '، ' : ', '}${lateBy(t.m.whatIf, t.locale, deadline!, date)}`}
        </Text>
      ) : null}
    </Text>
  );
}

/** The two dates of a date, each in red with its words when past its contract date, and the plan as it is beside them. */
function Dates({ dates, asIs, deadline }: { dates: TwoDates; asIs: TwoDates; deadline: string | null }) {
  const t = useTheme();
  const r = t.m.whatIf.results;
  const d = (iso: string) => day(t.locale, iso, 'medium');
  return (
    <View style={{ gap: 2 }}>
      <DateWords label={(date) => interpolate(r.earliest, { date })} date={dates.earliest} deadline={deadline} />
      {dates.likely ? <DateWords label={(date) => interpolate(r.likely, { date })} date={dates.likely} deadline={deadline} /> : <Text variant="footnote">{r.noLikely}</Text>}
      <Text variant="caption" tone="muted" tabular>
        {asIs.likely ? say(t.locale, r.asIsBoth, { earliest: d(asIs.earliest), likely: d(asIs.likely) }) : interpolate(r.asIs, { date: d(asIs.earliest) })}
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
  const line = chancesLine(t.locale, chances.now, { dates: 'short' });
  if (!line) return null;
  const was = chances.asIs;
  const asIs =
    chances.now.case !== 'chances'
      ? null
      : was.m !== null && was.contract !== null
        ? interpolate(was.m === 0 ? r.chancesAsIsNone : was.m === was.k ? r.chancesAsIsAll : r.chancesAsIs, { m: formatNumber(t.locale, was.m), k: formatNumber(t.locale, was.k) })
        : interpolate(r.chancesAsIsLine, { line: chancesLine(t.locale, was, { dates: 'short' }) ?? '' });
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

/** "If the delay is ours: SAR 24,000.00 for each full week (Clause 9.1), at most SAR 480,000.00 (Clause 9.2), counted from Go-live, due 31 Aug 2027. …" */
export function penaltyTerms(t: ReturnType<typeof useTheme>, plan: Pick<WhatIfPlan, 'money'>, p: Penalty): string {
  const r = t.m.whatIf.results;
  const money = (minor: string) => amount(t.locale, plan, minor);
  const clause = (c: string | null) => (c ? clauseLabel(t.locale, c) : '');
  const params = { rate: money(p.rateMinor), clause: clause(p.rateClause), milestone: nameIn(p.anchor!.name), deadline: day(t.locale, p.anchor!.deadline, 'medium') };
  return p.capMinor ? say(t.locale, r.penaltyTerms, { ...params, cap: money(p.capMinor), capClause: clause(p.capClause) }) : say(t.locale, r.penaltyTermsNoCap, params);
}

/**
 * The delay penalty (section 6.4): its terms once, then a small table of the dates it is read at, the
 * date if the rest goes to plan first and the date at the pace so far after it, each with the plan as it
 * is under it, and each read both ways: full weeks only, and part weeks counted.
 */
function PenaltyTable({ plan, p }: { plan: ResultsPlan; p: Penalty }) {
  const t = useTheme();
  const r = t.m.whatIf.results;
  const phone = t.layout === 'phone';
  const d = (iso: string) => dateIn(t.locale, iso);
  const money = (minor: string) => amount(t.locale, plan, minor);
  const deadline = p.anchor!.deadline;
  const rows: { key: string; label: string; date: string | null; reading: PenaltyReading | null; asIs: boolean }[] = [
    { key: 'plan', label: r.penaltyPlan, date: p.readings.earliest?.at ?? null, reading: p.readings.earliest, asIs: false },
    { key: 'planAsIs', label: r.penaltyAsIs, date: p.asIs.earliest?.at ?? null, reading: p.asIs.earliest, asIs: true },
    { key: 'pace', label: r.penaltyPace, date: p.readings.likely?.at ?? null, reading: p.readings.likely, asIs: false },
    { key: 'paceAsIs', label: r.penaltyAsIs, date: p.asIs.likely?.at ?? null, reading: p.asIs.likely, asIs: true },
  ];
  // A date on or before the contract date gives no reading: its row says "No delay".
  const cell = (reading: PenaltyReading | null, minor: 'fullMinor' | 'partMinor', muted: boolean) => (
    <Text variant="footnote" tone={muted ? 'muted' : 'primary'} weight={!muted && reading ? '600' : undefined} tabular>
      {reading ? money(reading[minor]) : r.noDelay}
    </Text>
  );
  return (
    <View role="table" aria-label={r.penaltyTable} testID="penalty-table">
      {!phone ? (
        <View role="row" style={{ flexDirection: 'row', gap: space[3], paddingBottom: space[2] }}>
          <Text role="columnheader" variant="caption" weight="600" tone="muted" style={{ flex: 2 }}>
            {r.penaltyAt}
          </Text>
          <Text role="columnheader" variant="caption" weight="600" tone="muted" style={{ flex: 1 }}>
            {r.penaltyFull}
          </Text>
          <Text role="columnheader" variant="caption" weight="600" tone="muted" style={{ flex: 1 }}>
            {r.penaltyPart}
          </Text>
        </View>
      ) : null}
      {rows.map((row, i) => {
        // While the pace gives no date yet, it is said once, in the scenario's own row.
        if (!row.date && row.asIs) return null;
        const at = row.date ? interpolate(row.label, { date: d(row.date) }) : r.penaltyNoPace;
        const how = row.date
          ? row.reading
            ? say(t.locale, r.penaltyDays, { days: pluralise(t.locale, r.calendarDays, row.reading.daysLate), deadline: d(deadline) })
            : interpolate(r.penaltyOnTime, { deadline: d(deadline) })
          : null;
        const first = (
          <View role="rowheader" style={{ flex: 2, gap: 2 }}>
            <Text variant="footnote" tone={row.asIs ? 'muted' : 'primary'} weight={row.asIs ? undefined : '600'} tabular>
              {at}
            </Text>
            {how ? (
              <Text variant="caption" tone={row.reading && !row.asIs ? 'danger' : 'muted'} tabular>
                {how}
              </Text>
            ) : null}
          </View>
        );
        return (
          <View key={row.key} role="row" style={{ gap: space[1], paddingVertical: space[2], borderTopWidth: i === 0 || row.asIs ? 0 : 1, borderTopColor: t.c.line }}>
            {phone ? (
              <>
                {first}
                {row.date ? (
                  <View style={{ flexDirection: 'row', gap: space[3] }}>
                    <View role="cell" style={{ flex: 1, gap: 2 }}>
                      <Text variant="caption" tone="muted">
                        {r.penaltyFull}
                      </Text>
                      {cell(row.reading, 'fullMinor', row.asIs)}
                    </View>
                    <View role="cell" style={{ flex: 1, gap: 2 }}>
                      <Text variant="caption" tone="muted">
                        {r.penaltyPart}
                      </Text>
                      {cell(row.reading, 'partMinor', row.asIs)}
                    </View>
                  </View>
                ) : null}
              </>
            ) : (
              <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
                {first}
                <View role="cell" style={{ flex: 1 }}>
                  {row.date ? cell(row.reading, 'fullMinor', row.asIs) : null}
                </View>
                <View role="cell" style={{ flex: 1 }}>
                  {row.date ? cell(row.reading, 'partMinor', row.asIs) : null}
                </View>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

function PenaltyBlock({ plan, p, readOnly }: { plan: ResultsPlan; p: Penalty; readOnly: boolean }) {
  const t = useTheme();
  // The question needs the penalties and the Schedule; an applied scenario's record holds neither, and is read-only.
  const ask = !readOnly && !!plan.penalties && !!plan.schedule;
  if (!p.anchor) return p.ask && ask ? <PenaltyQuestion plan={plan as WhatIfPlan} p={p} /> : null;
  return (
    <View style={{ gap: space[3] }} testID="penalty">
      <Text variant="footnote">{penaltyTerms(t, plan, p)}</Text>
      <PenaltyTable plan={plan} p={p} />
      {ask ? <PenaltyQuestion plan={plan as WhatIfPlan} p={p} change /> : null}
    </View>
  );
}

/** "Which date does the delay penalty count from?", asked once with the milestones owed to the party (section 6.4). */
function PenaltyQuestion({ plan, p, change }: { plan: WhatIfPlan; p: Penalty; change?: boolean }) {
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
      toast.success(interpolate(q.kept, { milestone: nameIn(m.name), date: d(m.deadline!) }));
      setOpen(false);
      await refresh();
    },
    onError: (e) => toast.error(whatIfErrorText(t, e)),
  });
  if (!open) return <Button label={q.change} variant="quiet" size="small" onPress={() => setOpen(true)} />;
  return (
    <Card padding={space[4]}>
      {/* The question is the radio group's own label, so it is asked once. */}
      <View style={{ gap: space[3] }} testID="penalty-question">
        <RadioGroup
          label={q.title}
          value={chosen}
          options={milestones.map((m) => ({ value: m.id, label: m.name, description: interpolate(q.countsFrom, { milestone: nameIn(m.name), date: d(m.deadline!) }) }))}
          onChange={setChosen}
        />
        <Text variant="footnote" tone="muted">
          {interpolate(q.body, { clause: p.rateClause ? clauseLabel(t.locale, p.rateClause) : '', rate: amount(t.locale, plan, p.rateMinor) })}
        </Text>
        <View style={{ flexDirection: 'row' }}>
          <Button label={q.choose} variant="secondary" disabled={!chosen || save.isPending} loading={save.isPending} onPress={() => chosen && save.mutate(chosen)} />
        </View>
      </View>
    </Card>
  );
}

/** An instalment that moves: when it is invoiced (its milestone done) and when it falls due, with the plan as it is under it. */
function Payment({ plan, p }: { plan: ResultsPlan; p: WhatIfResult['money']['payments'][number] }) {
  const t = useTheme();
  const r = t.m.whatIf.results;
  // Each date held on one line, so "due by 17 Nov 2027" never breaks between its parts.
  const d = (iso: string) => dateIn(t.locale, iso);
  const terms = plan.payPeriod;
  const days = terms ? pluralise(t.locale, r.calendarDays, terms.days) : '';
  const money = amount(t.locale, plan, p.amountMinor);
  // The term's own words, set apart in an Arabic line, as the contract writes them.
  const own = (text: string) => (t.locale === 'ar' ? isolate(text) : text);
  return (
    <View style={{ gap: 2 }} testID="payment">
      <Text variant="footnote" weight="600" autoDirection>
        {p.clause ? say(t.locale, r.payment, { label: own(p.label), clause: clauseLabel(t.locale, p.clause), amount: money }) : say(t.locale, r.paymentNoClause, { label: own(p.label), amount: money })}
      </Text>
      <Text variant="footnote" tabular>
        {p.dueOn
          ? say(t.locale, r.invoiced, { milestone: nameIn(p.milestone), date: d(p.on.earliest), due: d(p.dueOn.earliest) })
          : say(t.locale, r.invoicedNoTerms, { milestone: nameIn(p.milestone), date: d(p.on.earliest) })}
      </Text>
      <Text variant="caption" tone="muted" tabular>
        {p.asIsDueOn ? interpolate(r.invoicedAsIs, { date: d(p.asIs.earliest), due: d(p.asIsDueOn.earliest) }) : interpolate(r.invoicedAsIsNoTerms, { date: d(p.asIs.earliest) })}
      </Text>
      <Text variant="caption" tone="muted">
        {terms ? (terms.clause ? say(t.locale, r.payTerms, { days, clause: clauseLabel(t.locale, terms.clause) }) : say(t.locale, r.payTermsNoClause, { days })) : r.noPayPeriod}
      </Text>
    </View>
  );
}

export function Results({ plan, result, readOnly = false }: { plan: ResultsPlan; result: WhatIfResult; readOnly?: boolean }) {
  const t = useTheme();
  const r = t.m.whatIf.results;
  const d = (iso: string) => day(t.locale, iso, 'medium');
  const money = (minor: string) => amount(t.locale, plan, minor);
  const due = (deadline: string, source: string | null) => (source ? interpolate(r.contract, { date: d(deadline), source: clauseLabel(t.locale, source) }) : interpolate(r.contractNoSource, { date: d(deadline) }));
  const k = result.key;
  const late = result.commitments.late;
  const back = result.commitments.backOnDates;
  const joined = (names: readonly string[]) => names.map(nameIn).join(t.locale === 'ar' ? '، ' : ', ');
  const commitment = (c: (typeof late)[number]) => (
    <View key={c.taskId} style={{ gap: 2 }} testID="commitment-late">
      <Text variant="footnote" weight="600" autoDirection>
        {c.name}
      </Text>
      <DetailLine
        variant="caption"
        parts={[
          interpolate(r.commitmentDue, { due: c.otherDue ? dueDayText(t.locale, c.due, c.otherDue, 'medium') : d(c.due) }),
          // Only the date it lands on is red, when after its due date.
          { text: interpolate(r.commitmentLands, { finish: d(c.finish) }), late: c.finish > c.due },
          c.owedTo ? interpolate(r.owedTo, { party: isolate(c.owedTo) }) : null,
          c.owners.length > 0 ? interpolate(r.owners, { names: c.owners.map(isolate).join(t.locale === 'ar' ? '، ' : ', ') }) : null,
        ]}
      />
    </View>
  );
  const moves = result.moves;
  const nothingElse = moves.critical.added.length === 0 && moves.critical.removed.length === 0 && moves.registers.length === 0 && moves.duties.length === 0;
  const others = result.milestones.filter((m) => m.taskId !== k.taskId);
  return (
    <View style={{ gap: space[6] }}>
      <Section title={r.dates}>
        <View style={{ gap: space[1] }} testID="key-date">
          <Text variant="body" weight="600" autoDirection>
            {k.name ?? r.key}
          </Text>
          {k.contract ? (
            <Text variant="caption" tone="muted" tabular>
              {due(k.contract, k.source)}
            </Text>
          ) : null}
          <Dates dates={k.dates} asIs={k.asIs} deadline={k.contract} />
          {result.chances ? <Chances chances={result.chances} /> : null}
        </View>
        {others.length > 0 ? (
          <View style={{ gap: space[3], marginTop: space[2] }}>
            <Text variant="footnote" weight="600" tone="muted">
              {r.milestones}
            </Text>
            {others.map((m, i) => (
              <View key={m.taskId} style={{ gap: space[1] }} testID="milestone">
                {i > 0 ? <Divider /> : null}
                <Text variant="footnote" weight="600" autoDirection>
                  {m.name}
                </Text>
                <Text variant="caption" tone="muted" tabular>
                  {m.other ? contractDateText(t.locale, { due: m.deadline, source: m.source, other: m.other }, { length: 'medium', sources: true, start: true }) : due(m.deadline, m.source)}
                </Text>
                {m.done ? <Text variant="footnote">{doneText(t.locale, m.doneOn ?? null, 'medium')}</Text> : m.deliveredOn ? <Text variant="footnote">{deliveredDayText(t.locale, m.deliveredOn, 'medium')}</Text> : <Dates dates={m.dates} asIs={m.asIs} deadline={m.deadline} />}
              </View>
            ))}
          </View>
        ) : null}
      </Section>

      <Section title={r.commitments}>
        <Text variant="footnote" weight="600">
          {`${r.lateHeading} (${formatNumber(t.locale, late.length)})`}
        </Text>
        <Text variant="caption" tone="muted" tabular>
          {interpolate(r.asIsLate, { count: formatNumber(t.locale, result.commitments.asIsLate) })}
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
              {`${r.backHeading} (${formatNumber(t.locale, back.length)})`}
            </Text>
            <Listed items={back} render={commitment} />
          </View>
        ) : null}
      </Section>

      <Section title={r.money}>
        <Text variant="footnote" weight="600">
          {r.payments}
        </Text>
        {result.money.payments.map((p, i) => (
          <Fragment key={p.id}>
            {i > 0 ? <Divider /> : null}
            <Payment plan={plan} p={p} />
          </Fragment>
        ))}
        {/* What does not move, only as far as it was compared, and what could not be. */}
        {paymentsNote(t.m.whatIf, t.locale, result.money).map((line) => (
          <Text key={line} variant="footnote" tone="muted" autoDirection testID="payments-note">
            {line}
          </Text>
        ))}
        {result.money.costs.length > 0 ? (
          <View style={{ gap: space[1], marginTop: space[2] }}>
            <Text variant="footnote" weight="600">
              {r.costs}
            </Text>
            {result.money.costs.map((c) => (
              <Text key={c.lineId} variant="footnote" autoDirection>
                {say(t.locale, r.costLine, { line: nameIn(c.name), amount: money(c.amountMinor) })}
              </Text>
            ))}
            {result.money.forecastMinor && result.money.withCostsMinor ? (
              <Text variant="caption" tone="muted" tabular>
                {say(t.locale, r.forecast, { before: money(result.money.forecastMinor), after: money(result.money.withCostsMinor) })}
              </Text>
            ) : null}
          </View>
        ) : null}
        {result.money.penalties.map((p) =>
          p.anchor || (p.ask && !readOnly) ? (
            <View key={p.penaltyId} style={{ gap: space[2], marginTop: space[2] }}>
              <Text variant="footnote" weight="600">
                {r.penalty}
              </Text>
              <PenaltyBlock plan={plan} p={p} readOnly={readOnly} />
            </View>
          ) : null,
        )}
      </Section>

      <Section title={r.moves}>
        {nothingElse ? (
          <Text variant="footnote" tone="muted">
            {r.nothingElse}
          </Text>
        ) : null}
        {moves.critical.added.length > 0 ? <Text variant="footnote">{say(t.locale, r.criticalOn, { names: joined(moves.critical.added.map((x) => x.name)) })}</Text> : null}
        {moves.critical.removed.length > 0 ? <Text variant="footnote">{say(t.locale, r.criticalOff, { names: joined(moves.critical.removed.map((x) => x.name)) })}</Text> : null}
        {moves.registers.map((x) => (
          <Text key={x.id} variant="footnote" autoDirection>
            {say(t.locale, r.register, { title: nameIn(x.title), task: nameIn(x.taskName), date: d(x.start), asIs: d(x.asIsStart) })}
          </Text>
        ))}
        {moves.duties.map((x) => (
          <Text key={x.id} variant="footnote" autoDirection>
            {x.clause
              ? say(t.locale, r.duty, { label: nameIn(x.label), clause: clauseLabel(t.locale, x.clause), date: d(x.on), asIs: d(x.asIsOn) })
              : say(t.locale, r.dutyNoClause, { label: nameIn(x.label), date: d(x.on), asIs: d(x.asIsOn) })}
          </Text>
        ))}
      </Section>
    </View>
  );
}
