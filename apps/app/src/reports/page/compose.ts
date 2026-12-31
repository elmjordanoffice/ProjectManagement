/** What the page of the project's reports shows first, and in which order: the report that is late, then the ones that wait for a person, then the next day (docs/design-system.md section 15). */
import { dayNumber } from '@almodeer/charts';
import type { ReportListRow, ReportRule } from '../data';

export type Lead =
  | { is: 'late'; days: number; on: string; report: ReportListRow | null; rule: ReportRule | null }
  | { is: 'approve' | 'give'; report: ReportListRow }
  | { is: 'next'; days: number; on: string; rule: ReportRule }
  /** Nothing waits and nothing is on a day. `another`: some have gone out before. */
  | { is: 'first'; another: boolean };

/** By the day it is due, then the client's before our own, then the oldest period first. */
const inTurn = (a: ReportListRow, b: ReportListRow) => (a.occursOn ?? '9999').localeCompare(b.occursOn ?? '9999') || Number(b.audience === 'client') - Number(a.audience === 'client') || a.period.to.localeCompare(b.period.to);

export interface Reports {
  today: string;
  /** Drafts, and approved ones that nobody has. */
  waiting: readonly ReportListRow[];
  sent: readonly ReportListRow[];
  rules: readonly ReportRule[];
}

/** The days of a rule that went by with nothing prepared for them. A prepared one is late by itself. */
const missed = (of: Reports) => of.rules.flatMap((rule) => rule.late.filter((on) => !of.waiting.some((r) => r.ruleId === rule.id && r.occursOn === on)).map((on) => ({ rule, on })));

export function lateOnes(of: Reports): { on: string; report: ReportListRow | null; rule: ReportRule | null }[] {
  const prepared = of.waiting.filter((r) => r.late).map((report) => ({ on: report.occursOn!, report, rule: null }));
  return [...prepared, ...missed(of).map(({ rule, on }) => ({ on, report: null, rule }))].sort((a, b) => a.on.localeCompare(b.on));
}

const drafts = (of: Reports) => of.waiting.filter((r) => r.status === 'draft').sort(inTurn);
const ready = (of: Reports) => of.waiting.filter((r) => r.status === 'approved').sort(inTurn);

/** The next day that a report is due, and the rule it belongs to. */
export function nextOf(of: Reports): { on: string; rule: ReportRule } | null {
  const coming = of.rules.filter((r) => r.next !== null && !r.skipped).sort((a, b) => a.next!.localeCompare(b.next!));
  return coming[0] ? { on: coming[0].next!, rule: coming[0] } : null;
}

export function leadOf(of: Reports): Lead {
  const late = lateOnes(of)[0];
  if (late) return { is: 'late', days: dayNumber(of.today) - dayNumber(late.on), ...late };
  const draft = drafts(of)[0];
  if (draft) return { is: 'approve', report: draft };
  const approved = ready(of)[0];
  if (approved) return { is: 'give', report: approved };
  const next = nextOf(of);
  if (next) return { is: 'next', days: dayNumber(next.on) - dayNumber(of.today), ...next };
  return { is: 'first', another: of.sent.length > 0 };
}

/** Every other report that waits for a person: the late ones first, then those to approve, then those to give. */
export function othersWaiting(of: Reports, lead: Lead): ReportListRow[] {
  const first = 'report' in lead ? lead.report?.id : null;
  return [...drafts(of), ...ready(of)].sort((a, b) => Number(b.late) - Number(a.late)).filter((r) => r.id !== first);
}

export interface ReportDay {
  id: string;
  on: string;
  is: 'sent' | 'late' | 'waits' | 'ready' | 'next';
  kind: ReportListRow['kind'];
  party: string | null;
  audience: ReportListRow['audience'] | null;
  /** Its page, where there is one. */
  report: string | null;
}

/** The days of reports as they lie: the last one that went, the late ones, the ones that wait, and each rule's next. At the most `most`. */
export function daysOf(of: Reports, most: number): ReportDay[] {
  const asDay = (r: ReportListRow, is: ReportDay['is'], on: string): ReportDay => ({ id: r.id, on, is, kind: r.kind, party: r.party, audience: r.audience, report: r.id });
  const late = lateOnes(of).map((l): ReportDay => (l.report ? asDay(l.report, 'late', l.on) : { id: `${l.rule!.id}:${l.on}`, on: l.on, is: 'late', kind: l.rule!.kind, party: l.rule!.party, audience: null, report: null }));
  const waits = of.waiting.filter((r) => r.occursOn !== null && !r.late).map((r) => asDay(r, r.status === 'draft' ? 'waits' : 'ready', r.occursOn!));
  const next = of.rules.filter((r) => r.next && !r.skipped && !of.waiting.some((w) => w.ruleId === r.id && w.occursOn === r.next)).map((r): ReportDay => ({ id: `${r.id}:${r.next}`, on: r.next!, is: 'next', kind: r.kind, party: r.party, audience: null, report: null }));
  const asked = [...late, ...waits, ...next].sort((a, b) => a.on.localeCompare(b.on)).slice(0, most);
  const last = [...of.sent].filter((r) => r.sentOn).sort((a, b) => b.sentOn!.localeCompare(a.sentOn!)).slice(0, Math.max(0, most - asked.length));
  return [...last.map((r) => asDay(r, 'sent', r.sentOn!)), ...asked].sort((a, b) => a.on.localeCompare(b.on));
}

/** What a tile of the managers' reports lists: every report that waits, or else the days they lie on. */
export interface ToShow {
  lead: Lead;
  waiting: readonly ReportListRow[];
  days: readonly ReportDay[];
}

/** Null while no report waits and none has its day, so that no tile stands with only its name. At the most `most` days. */
export function toShow(of: Reports, most: number): ToShow | null {
  const lead = leadOf(of);
  const waiting = [...('report' in lead && lead.report ? [lead.report] : []), ...othersWaiting(of, lead)];
  // A day that went by with nothing prepared has no report to open, so the days themselves are shown.
  if (waiting.length > 0 && !(lead.is === 'late' && !lead.report)) return { lead, waiting, days: [] };
  const days = daysOf(of, most);
  return days.length > 0 ? { lead, waiting: [], days } : null;
}
