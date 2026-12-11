/**
 * Readiness's "Reports going out on schedule" (docs/reports-and-sponsor.md section 17): the report
 * rules' dates, worked out by packages/domain as the calendar works them out, against the project's
 * own today. The database leaves this key to the server because only the server dates a rule
 * (docs/architecture.md section 3.9.1).
 *
 * Everyone who sees readiness reads the same counts: the rules and their marks come from the status
 * evidence (`readEvidenceRecords` in ../status/evidence.ts), which gives every reader
 * `app.sees_readiness` admits the same records, and which never leaves the server. Marking a report sent marks its rule's date done, so a date is
 * handled once its report is sent. Whether the latest report went out after its date needs the day
 * it was marked sent, which only the managers read; for everyone else the counts stand without it.
 */
import { reportsOnTime, type DueContext, type DueRule, type ReportScheduleEvidence, type SentReport } from '@almodeer/domain';
import { createCalendar } from '@almodeer/schedule';
import { sql, type Tx } from '@almodeer/db';
import { readEvidenceRecords } from '../status/evidence';

/** The report rules' evidence for readiness, read the same for every reader readiness admits. Undefined when the reader sees no readiness. */
export async function reportReadiness(tx: Tx, projectId: string, today: string): Promise<ReportScheduleEvidence | undefined> {
  const evidence = (await readEvidenceRecords(tx, projectId, today))?.evidence;
  if (!evidence) return undefined;
  const rules: DueRule[] = evidence.duties
    .filter((r) => r.kind === 'report')
    .map((r) => {
      const fact = r.factKey ? evidence.facts.find((f) => f.id === r.factId || f.key === r.factKey) : undefined;
      return {
        id: r.id,
        kind: r.kind,
        mode: r.mode,
        label: '',
        owedBy: r.owedBy,
        source: r.source,
        fact: r.factKey ? { id: r.factId ?? '', key: r.factKey, hash: fact?.hash ?? '', label: '' } : null,
        anchor: r.anchor === 'date' && r.anchorOn ? { kind: 'date', on: r.anchorOn } : null,
        offset: r.offsetN !== null && r.offsetUnit && r.offsetDirection ? { n: r.offsetN, unit: r.offsetUnit as never, direction: r.offsetDirection } : null,
        every: r.everyN !== null && r.everyUnit ? { n: r.everyN, unit: r.everyUnit } : null,
        firstOn: r.firstOn,
        untilOn: r.untilOn,
        event: null,
        onSilence: 'nothing',
        silence: null,
        remindDays: r.remindDays,
        status: 'active',
        confirmedOn: r.confirmedOn,
        confirmedByName: '',
        clause: null,
      };
    });
  const calendar = createCalendar({ workingWeekdays: evidence.project.workingWeekdays, holidays: evidence.project.holidays });
  const ctx: DueContext = {
    today,
    calendar,
    projectFinish: evidence.project.finishesOn ?? today,
    facts: evidence.facts.map((f) => ({ ...f, date: null, spans: [] })),
    tasks: new Map(),
    issues: [],
    events: [],
    marks: evidence.duties.flatMap((r) => r.marks.map((m) => ({ ruleId: r.id, occursOn: m.on, status: m.status, note: null }))),
    extra: [],
  };
  // The day each report was marked sent: the managers read it; row-level security gives everyone else none.
  const sent: SentReport[] = (
    await tx.execute<{ rule_id: string; occurs_on: string; sent_on: string }>(
      sql`select rule_id, occurs_on::text, sent_on::text from outgoing where project_id = ${projectId} and kind = 'report' and status = 'sent' and rule_id is not null`,
    )
  ).rows.map((r) => ({ ruleId: r.rule_id, on: r.occurs_on, sentOn: r.sent_on }));
  return reportsOnTime(rules, ctx, sent);
}
