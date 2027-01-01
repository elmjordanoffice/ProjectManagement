/**
 * Reports prepared on schedule (docs/reports-and-sponsor.md sections 12.9 and 17): which dates of a
 * report rule are prepared now, and whether reports go out on schedule. The worker's sweep, the job
 * it queues and preparing on open all ask `reportDatesDue` against the project's own today, so each
 * date is prepared once whoever runs it; readiness asks `reportsOnTime`. Dates come from the rule as
 * the calendar computes them (dueDates.ts), never from the queue's clock.
 */
import { ALL_DATES, occurrences, type DueContext, type DueRule } from './dueDates';
import type { ReportAudience, ReportKind } from './reports';

/**
 * The dates of an active report rule to prepare now: each date whose reminder has started and has
 * not passed, and the latest date that passed unmarked, so a date the sweep could not reach is still
 * prepared once. A date before the rule was confirmed is "Earlier" and never prepared, and a date
 * marked done or not needed needs nothing. Oldest first.
 */
export function reportDatesDue(rule: DueRule, ctx: DueContext): string[] {
  if (rule.kind !== 'report' || rule.status !== 'active') return [];
  const dated = occurrences(rule, ctx, ALL_DATES).filter((o) => o.on !== null);
  const window = dated.filter((o) => o.state === 'window').map((o) => o.on!);
  const passed = dated.filter((o) => o.state === 'passed').map((o) => o.on!);
  const latestPassed = passed.length > 0 ? [passed[passed.length - 1]!] : [];
  return [...latestPassed, ...window];
}

/** What a report is and whom it is for, as a rule asks for it or as it was made. */
export interface ReportFor {
  kind: ReportKind;
  audience: ReportAudience;
  partyId: string | null;
}

/** A report that a manager made by hand answers the day a rule had set for one of its kind, for the same readers, when it covers that day. */
export function answersDay(made: ReportFor & { period: { from: string; to: string } }, asked: ReportFor, on: string): boolean {
  return made.kind === asked.kind && made.audience === asked.audience && made.partyId === asked.partyId && made.period.from <= on && on <= made.period.to;
}

/** A report sent for a rule's date, and the day it was marked sent. */
export interface SentReport {
  ruleId: string;
  on: string;
  sentOn: string;
}

/** What readiness reads about reports going out on schedule: counts only. */
export interface ReportScheduleEvidence {
  /** Active report rules. */
  rules: number;
  /** Dates since each rule was confirmed whose day has passed. */
  due: number;
  /** Of those, how many have no report marked sent and no mark on the calendar. */
  unsent: number;
  /** The latest of them was sent after its date. */
  latestLate: boolean;
}

/**
 * Whether reports go out on schedule (section 17). A report counts as late from the day after its
 * date, whether or not it was prepared, so a missed week still shows. A date the manager marked done
 * or not needed on the calendar counts as handled; a date whose report was marked sent counts as
 * sent on that day.
 */
export function reportsOnTime(rules: readonly DueRule[], ctx: DueContext, sent: readonly SentReport[]): ReportScheduleEvidence {
  const active = rules.filter((r) => r.kind === 'report' && r.status === 'active');
  const due: { on: string; sentOn: string | null; handled: boolean }[] = [];
  for (const rule of active) {
    for (const o of occurrences(rule, ctx, ALL_DATES)) {
      if (o.on === null || o.state === 'earlier' || o.on >= ctx.today) continue;
      const report = sent.find((s) => s.ruleId === rule.id && s.on === o.on);
      due.push({ on: o.on, sentOn: report?.sentOn ?? null, handled: report !== undefined || o.state === 'marked' });
    }
  }
  due.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0));
  const latest = due[due.length - 1];
  return {
    rules: active.length,
    due: due.length,
    unsent: due.filter((d) => !d.handled).length,
    latestLate: latest !== undefined && latest.sentOn !== null && latest.sentOn > latest.on,
  };
}
