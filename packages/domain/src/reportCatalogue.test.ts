import { moveUnfinishedWork } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { calendarFor, moveInputOf } from './forecast';
import {
  accepts,
  CATALOGUE_VERSION,
  DIMENSIONS,
  FILTERS,
  finishingLate,
  MEASURE_INFO,
  MEASURES,
  periodNamedIn,
  periodRange,
  ReportQueryDraftSchema,
  resultChart,
  validateQuery,
  type Measure,
  type ReportQueryDraft,
} from './reportCatalogue';
import {
  allowedFigures,
  BLOCK_RULES,
  entryInclusion,
  flagReason,
  offeredBlocks,
  REPORT_BLOCKS,
  REPORT_KIND_INFO,
  REPORT_KINDS,
  reportAudience,
  customBlockRule,
  reportHolds,
  shareRefusals,
} from './reports';
import { dueOf } from './trouble';
import { planId, SEED_IDS, seedProject } from './test/seedProject';

const draft = (over: Partial<ReportQueryDraft>): ReportQueryDraft => ({ measures: ['tasks'], dimensions: [], filters: [], period: { kind: 'year', year: 2027 }, sort: null, ...over });

/**
 * The table "Which measure accepts which dimension and filter" (section 12.11), row by row: time,
 * party and party kind, phase, budget line, state, attention, document kind; and from version 2
 * (docs/delivery-and-agile.md section 17.5) sprint, release, epic and kind of item.
 */
const TABLE: Record<Measure, string> = {
  tasks: 'YYY-Y---',
  tasks_overdue: 'YYY-Y---',
  tasks_late: 'YYY-Y---',
  working_days_late: 'YYY-Y---',
  milestones_due: 'YYY-Y---',
  milestones_overdue: 'YYY-Y---',
  milestones_missed: 'YYY-Y---',
  work_done_days: '-YY-----',
  commitments: 'YYY-Y---',
  commitments_overdue: 'YYY-----',
  commitments_at_risk: 'YYY-----',
  risks_open: 'Y----Y--',
  issues_open: 'Y----Y--',
  risks_attention: 'Y-------',
  risks_past_review: 'Y-------',
  decisions: 'Y-------',
  decisions_overdue: 'Y-------',
  change_requests: 'Y---Y---',
  client_requests: 'Y---Y---',
  deliveries: 'YY--Y---',
  amount_requested: 'Y-------',
  amount_paid: 'Y-------',
  amount_overdue: 'Y-------',
  budget: '---Y----',
  work_done_value: '---Y----',
  spent: 'Y--Y----',
  documents_sent: 'YY----Y-',
  items_done: 'Y------Y',
  points_done: 'Y------Y',
};
const COLUMNS = [['week', 'month', 'quarter'], ['party', 'party_kind'], ['phase'], ['budget_line'], ['state'], ['attention'], ['document_kind'], ['sprint', 'release', 'epic', 'item_kind']] as const;

describe('the catalogue, version 3', () => {
  it('has 29 measures, 13 dimensions and 11 filters, and no person among them', () => {
    expect(CATALOGUE_VERSION).toBe(3);
    expect(MEASURES).toHaveLength(29);
    expect(DIMENSIONS).toEqual(['week', 'month', 'quarter', 'party', 'phase', 'budget_line', 'state', 'attention', 'document_kind', 'sprint', 'release', 'epic', 'item_kind']);
    expect(FILTERS).toEqual(['party', 'party_kind', 'phase', 'budget_line', 'state', 'attention', 'document_kind', 'sprint', 'release', 'epic', 'item_kind']);
    expect(JSON.stringify([MEASURES, DIMENSIONS, FILTERS])).not.toMatch(/person|owner|people|user/);
  });

  it('accepts and refuses every pair of measure and dimension or filter as the table sets', () => {
    for (const m of MEASURES) {
      const row = TABLE[m];
      COLUMNS.forEach((names, i) => {
        for (const by of names) expect([m, by, accepts(m, by)]).toEqual([m, by, row[i] === 'Y']);
      });
    }
  });

  it('dates every measure that the time dimensions accept, and only those', () => {
    for (const m of MEASURES) expect([m, MEASURE_INFO[m].date !== null]).toEqual([m, TABLE[m][0] === 'Y']);
    expect(MEASURE_INFO.tasks_late).toMatchObject({ date: 'due', needsBaseline: true, unit: 'count' });
    expect(MEASURE_INFO.working_days_late.unit).toBe('calendar_days');
    expect(MEASURE_INFO.commitments_at_risk.readers).toBe('commitments_not_sponsor');
    expect(MEASURE_INFO.budget.readers).toBe('managers_sponsor_total');
    expect(MEASURE_INFO.points_done).toMatchObject({ date: 'item_done', unit: 'points', readers: 'schedule' });
  });

  it('refuses the measures and dimensions of work in sprints on a project without sprints', () => {
    expect(validateQuery(draft({ measures: ['points_done'], dimensions: ['sprint'] }), { baselineSaved: true, sprints: true })).toMatchObject({ ok: true });
    expect(validateQuery(draft({ measures: ['points_done'], dimensions: ['sprint'] }), { baselineSaved: true })).toEqual({ ok: false, refusals: [{ kind: 'no_sprints' }] });
    expect(validateQuery(draft({ measures: ['tasks'], filters: [{ name: 'release', values: ['r1'] }] }), { baselineSaved: true, sprints: false })).toMatchObject({ ok: false });
  });

  it('counts late without a baseline, as every page does, and what finishes late only against one', () => {
    expect(MEASURE_INFO.tasks_overdue).toMatchObject({ date: 'due', needsBaseline: false, unit: 'count', readers: 'schedule' });
    expect(MEASURE_INFO.milestones_overdue).toMatchObject({ date: 'due', needsBaseline: false, unit: 'count', readers: 'schedule' });
    expect(validateQuery(draft({ measures: ['tasks_overdue'] }), { baselineSaved: false }).ok).toBe(true);
    expect(validateQuery(draft({ measures: ['tasks_late'] }), { baselineSaved: false })).toEqual({ ok: false, refusals: [{ kind: 'no_baseline' }] });
  });

  it('runs a report saved under version 1 as it did: every name of version 1 keeps its meaning', () => {
    expect(validateQuery(draft({ measures: ['tasks_late'], dimensions: ['party'] }), { baselineSaved: true })).toMatchObject({ ok: true });
    expect(MEASURE_INFO.tasks_late.accepts).toEqual(['party', 'party_kind', 'phase', 'state']);
  });
});

describe('validating a query description', () => {
  it('runs tasks_late by party, and refuses risks_open by party (section 1, item 8)', () => {
    expect(validateQuery(draft({ measures: ['tasks_late'], dimensions: ['party'] }), { baselineSaved: true })).toMatchObject({ ok: true, query: { measures: ['tasks_late'], dimensions: ['party'] } });
    expect(validateQuery(draft({ measures: ['risks_open'], dimensions: ['party'] }), { baselineSaved: true })).toEqual({ ok: false, refusals: [{ kind: 'pair', measure: 'risks_open', by: 'party' }] });
  });

  it('refuses a filter the measure does not accept, as it refuses the dimension', () => {
    expect(validateQuery(draft({ measures: ['decisions'], filters: [{ name: 'party_kind', values: ['vendor'] }] }), { baselineSaved: true })).toEqual({ ok: false, refusals: [{ kind: 'pair', measure: 'decisions', by: 'party_kind' }] });
  });

  it('refuses a time dimension for a measure with no date, lateness with no baseline, and a dated measure with no period', () => {
    expect(validateQuery(draft({ measures: ['work_done_days'], dimensions: ['month'] }), { baselineSaved: true })).toEqual({ ok: false, refusals: [{ kind: 'pair', measure: 'work_done_days', by: 'month' }] });
    expect(validateQuery(draft({ measures: ['working_days_late'] }), { baselineSaved: false })).toEqual({ ok: false, refusals: [{ kind: 'no_baseline' }] });
    expect(validateQuery(draft({ measures: ['risks_open'], period: null }), { baselineSaved: true })).toEqual({ ok: false, refusals: [{ kind: 'no_period' }] });
    // A measure with no date needs no period.
    expect(validateQuery(draft({ measures: ['budget'], dimensions: ['budget_line'], period: null }), { baselineSaved: false }).ok).toBe(true);
  });

  it('refuses a name outside the catalogue, and more than a report holds', () => {
    expect(validateQuery(draft({ measures: ['overtime'], dimensions: ['person'] }), { baselineSaved: true })).toEqual({ ok: false, refusals: [{ kind: 'unknown', name: 'overtime' }, { kind: 'unknown', name: 'person' }] });
    expect(validateQuery(draft({ measures: ['tasks', 'tasks_late', 'milestones_due', 'commitments'] }), { baselineSaved: true })).toMatchObject({ ok: false, refusals: [{ kind: 'too_many', what: 'measures' }] });
    expect(ReportQueryDraftSchema.safeParse(draft({ measures: [] })).success).toBe(false);
  });

  it('draws bars over time for a time dimension, sorted bars for one other, and a table for two', () => {
    expect(resultChart({ dimensions: ['month'] })).toBe('time_bars');
    expect(resultChart({ dimensions: ['party'] })).toBe('sorted_bars');
    expect(resultChart({ dimensions: ['party', 'month'] })).toBe('table');
    expect(resultChart({ dimensions: [] })).toBe('table');
  });
});

describe('periods', () => {
  const today = '2027-03-10';
  it('reads this and last week, month, quarter and year, and named ones', () => {
    expect(periodRange({ kind: 'relative', which: 'this', unit: 'quarter' }, today, 0)).toEqual({ from: '2027-01-01', to: '2027-03-31' });
    expect(periodRange({ kind: 'relative', which: 'last', unit: 'quarter' }, today, 0)).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(periodRange({ kind: 'relative', which: 'this', unit: 'year' }, today, 0)).toEqual({ from: '2027-01-01', to: '2027-12-31' });
    expect(periodRange({ kind: 'relative', which: 'this', unit: 'month' }, today, 0)).toEqual({ from: '2027-03-01', to: '2027-03-31' });
    expect(periodRange({ kind: 'relative', which: 'last', unit: 'month' }, today, 0)).toEqual({ from: '2027-02-01', to: '2027-02-28' });
    expect(periodRange({ kind: 'relative', which: 'this', unit: 'week' }, today, 0)).toEqual({ from: '2027-03-07', to: '2027-03-13' });
    expect(periodRange({ kind: 'relative', which: 'last', unit: 'week' }, today, 0)).toEqual({ from: '2027-02-28', to: '2027-03-06' });
    expect(periodRange({ kind: 'month', year: 2027, month: 3 }, today, 0)).toEqual({ from: '2027-03-01', to: '2027-03-31' });
    expect(periodRange({ kind: 'quarter', year: 2027, quarter: 1 }, today, 0)).toEqual({ from: '2027-01-01', to: '2027-03-31' });
    expect(periodRange({ kind: 'range', from: '2027-02-01', to: '2027-02-14' }, today, 0)).toEqual({ from: '2027-02-01', to: '2027-02-14' });
  });

  it('counts a named month or year only when the request writes it', () => {
    expect(periodNamedIn({ kind: 'month', year: 2027, month: 3 }, 'What did we tell Qamar in March 2027?')).toBe(true);
    expect(periodNamedIn({ kind: 'month', year: 2027, month: 3 }, 'ماذا أبلغنا قمر في مارس ٢٠٢٧؟')).toBe(true);
    expect(periodNamedIn({ kind: 'year', year: 2027 }, 'show delays by vendor this year')).toBe(false);
    expect(periodNamedIn({ kind: 'relative', which: 'this', unit: 'year' }, 'show delays by vendor this year')).toBe(true);
  });
});

describe('the demo (section 12.11)', () => {
  it('"show delays by vendor": nothing this quarter; this year, Bayan Hosting with 1 task late by 17 days', async () => {
    const seed = await seedProject();
    const after = moveUnfinishedWork(moveInputOf(seed.schedule, seed.plan.today, calendarFor(seed.schedule))).after.tasks;
    const task = new Map(seed.plan.tasks.map((t) => [t.id, t]));
    const late = finishingLate(
      seed.schedule.tasks.map((t) => ({ ...t, doneOn: null, summary: seed.plan.tasks.some((x) => x.parentId === t.id), ...dueOf({ deadline: task.get(t.id)!.deadline ?? null, baselineFinish: seed.plan.baseline.tasks[t.id]?.finish ?? null, finish: '2027-01-01' }) })),
      new Map(after.map((t) => [t.id, t.finish])),
    );
    // Of the tasks a vendor owns: Rami Aoun, of Bayan Hosting, owns Production environment ready.
    const vendorOwned = new Set(seed.plan.assignments.filter((a) => a.personId === SEED_IDS.people.rami).map((a) => a.taskId));
    const byVendor = late.filter((t) => vendorOwned.has(t.taskId));
    const inPeriod = (from: string, to: string) => byVendor.filter((t) => t.due >= from && t.due <= to);
    const quarter = periodRange({ kind: 'relative', which: 'this', unit: 'quarter' }, seed.plan.today, 0);
    expect(inPeriod(quarter.from, quarter.to)).toEqual([]);
    const year = periodRange({ kind: 'relative', which: 'this', unit: 'year' }, seed.plan.today, 0);
    expect(inPeriod(year.from, year.to)).toEqual([{ taskId: planId('hosting'), due: '2027-05-13', finish: '2027-05-30', daysLate: 17 }]);
  });

  it('a task finishes late against its due date: a done one by the day it was done, never its planned day, and an open one by its moved finish', () => {
    const task = (id: string, over: Partial<Parameters<typeof finishingLate>[0][number]>) => ({ id, summary: false, status: 'not_started' as const, doneOn: null, due: '2027-03-02', dueSource: 'baseline' as const, ...over });
    const moved = new Map(['open', 'done', 'undated', 'added', 'phase', 'undue'].map((id) => [id, '2027-03-15']));
    expect(
      finishingLate([task('open', { due: '2027-03-10', dueSource: 'deadline' }), task('done', { status: 'done', doneOn: '2027-03-07' }), task('undated', { status: 'done' }), task('added', { dueSource: 'plan' }), task('phase', { summary: true }), task('undue', { due: null, dueSource: null })], moved),
    ).toEqual([
      { taskId: 'open', due: '2027-03-10', finish: '2027-03-15', daysLate: 5 },
      { taskId: 'done', due: '2027-03-02', finish: '2027-03-07', daysLate: 5 },
    ]);
    // A milestone delivered and waiting for its party finished late, or did not, on the day it was delivered (E168).
    expect(finishingLate([task('open', { deliveredOn: '2027-03-04' })], moved)).toEqual([{ taskId: 'open', due: '2027-03-02', finish: '2027-03-04', daysLate: 2 }]);
    expect(finishingLate([task('open', { deliveredOn: '2027-03-02' })], moved)).toEqual([]);
  });
});

describe('the six ready-made reports', () => {
  it('are offered to the audiences of section 12.2, each by default to its own', () => {
    expect(REPORT_KINDS).toEqual(['weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'client_progress', 'milestone_closure']);
    expect(Object.fromEntries(REPORT_KINDS.map((k) => [k, [REPORT_KIND_INFO[k].defaultAudience, ...REPORT_KIND_INFO[k].audiences]]))).toEqual({
      weekly_status: ['team', 'team', 'sponsor'],
      monthly: ['sponsor', 'sponsor', 'team'],
      steering_pack: ['sponsor', 'sponsor', 'client'],
      sponsor_summary: ['sponsor', 'sponsor'],
      client_progress: ['client', 'client'],
      milestone_closure: ['sponsor', 'client', 'sponsor'],
    });
    expect(reportAudience('steering_pack', { ruleAudiencePartyIsClient: true })).toBe('client');
    expect(reportAudience('milestone_closure', { milestoneOwedToParty: true })).toBe('client');
    expect(reportAudience('milestone_closure')).toBe('sponsor');
    expect(offeredBlocks('client_progress', 'team')).toEqual([]);
  });

  it('give each audience each block as section 12.3 sets: client, sponsor, team', () => {
    expect(Object.fromEntries(REPORT_BLOCKS.slice(0, 16).map((b) => [b, [BLOCK_RULES[b].client, BLOCK_RULES[b].sponsor, BLOCK_RULES[b].team].join(' ')]))).toEqual({
      heading: 'yes yes yes',
      summary: 'yes yes yes',
      status_forecast: 'flagged yes yes',
      milestones: 'yes yes yes',
      milestones_expected: 'flagged yes yes',
      work: 'flagged yes yes',
      budget: 'flagged yes never',
      risks_issues: 'safe_only yes safe_only',
      decisions: 'minutes_party yes flagged',
      change_requests: 'sent_to_party yes never',
      owe_need: 'own_party yes yes',
      deliveries: 'own_party yes yes',
      payments: 'own_party yes flagged',
      coming_up: 'own_party yes yes',
      pm_needs: 'never yes never',
      what_changed: 'never yes yes',
    });
  });

  it('draw no health ring in any block, for any audience', () => {
    const words = REPORT_BLOCKS.flatMap((b) => b.split('_'));
    for (const word of ['ring', 'rings', 'health', 'confidence', 'prompt', 'private']) expect(words).not.toContain(word);
    expect(Object.values(REPORT_KIND_INFO).flatMap((k) => k.blocks).every((b) => REPORT_BLOCKS.includes(b))).toBe(true);
  });

  it('hold what the project manager needs in a weekly status for the sponsor only, and never the budget for the team', () => {
    expect(offeredBlocks('weekly_status', 'sponsor').map((b) => b.block)).toContain('pm_needs');
    expect(offeredBlocks('weekly_status', 'team').map((b) => b.block)).not.toContain('pm_needs');
    expect(offeredBlocks('monthly', 'team').map((b) => b.block)).not.toContain('budget');
    expect(offeredBlocks('monthly', 'sponsor').map((b) => b.block)).toContain('budget');
    // The client progress report offers no expected date (journey C1).
    expect(offeredBlocks('client_progress', 'client').map((b) => b.block)).not.toContain('milestones_expected');
  });

  it('carries figures each audience may read; budget figures never reach the team, even on purpose', () => {
    expect(allowedFigures('monthly', 'sponsor')).toContain('budget.forecast');
    expect(allowedFigures('monthly', 'team', ['budget'])).not.toContain('budget.forecast');
    // A pack for the client leaves out the status, forecast and budget unless included on purpose.
    expect(allowedFigures('steering_pack', 'client')).not.toContain('status.word');
    expect(allowedFigures('steering_pack', 'client', ['status_forecast', 'budget'])).toEqual(expect.arrayContaining(['status.word', 'budget.forecast']));
  });

  it('flags entries for the audience: risks safe to share, decisions from minutes with the party, their own dates', () => {
    expect(entryInclusion('risks_issues', 'client', { safe: true }, 'qamar')).toBe('in');
    expect(entryInclusion('risks_issues', 'client', { safe: false }, 'qamar')).toBe('flagged');
    expect(entryInclusion('risks_issues', 'team', { safe: false }, null)).toBe('flagged');
    expect(entryInclusion('risks_issues', 'sponsor', { safe: false }, null)).toBe('in');
    expect(entryInclusion('decisions', 'client', { fromMinutesWith: ['qamar'] }, 'qamar')).toBe('in');
    expect(entryInclusion('decisions', 'client', {}, 'qamar')).toBe('flagged');
    expect(entryInclusion('change_requests', 'client', { partyId: 'bayan' }, 'qamar')).toBe('never');
    expect(entryInclusion('coming_up', 'client', { partyId: 'qamar' }, 'qamar')).toBe('in');
    expect(entryInclusion('pm_needs', 'client', {}, 'qamar')).toBe('never');
    expect([flagReason('client'), flagReason('team'), flagReason('sponsor')]).toEqual(['internal', 'not_whole_team', null]);
  });

  it('refuses the team and observer ticks while the monthly report holds budget figures or change requests (section 1, item 3)', () => {
    const blocks = offeredBlocks('monthly', 'sponsor').map((b) => b.block);
    const holds = reportHolds(blocks, { internalEntries: false, statusAmounts: false });
    expect(shareRefusals('team', holds)).toEqual(['budget', 'decisions', 'payments', 'changes']);
    expect(shareRefusals('observer', holds)).toEqual(['budget', 'changes']);
    expect(shareRefusals('sponsor', holds)).toEqual([]);
    const plain = { internalEntries: false, statusAmounts: false };
    expect(shareRefusals('team', reportHolds(['heading', 'summary', 'milestones', 'work', 'coming_up'], plain))).toEqual([]);
    expect(shareRefusals('observer', reportHolds(['risks_issues', 'pm_needs'], { internalEntries: true, statusAmounts: false }))).toEqual(['internal_entries', 'pm_needs']);
  });

  it('gives a saved custom report added as a block the strictest rule of its measures’ blocks (section 12.3)', () => {
    for (const m of ['tasks_late', 'tasks_overdue'] as const) expect(['client', 'sponsor', 'team'].map((a) => customBlockRule([m], a as 'client'))).toEqual(['flagged', 'in', 'in']);
    for (const m of ['milestones_missed', 'milestones_overdue'] as const) expect(['client', 'sponsor', 'team'].map((a) => customBlockRule([m], a as 'client'))).toEqual(['in', 'in', 'in']);
    expect(['client', 'sponsor', 'team'].map((a) => customBlockRule(['risks_open'], a as 'client'))).toEqual(['flagged', 'in', 'flagged']);
    expect(['client', 'sponsor', 'team'].map((a) => customBlockRule(['spent'], a as 'client'))).toEqual(['flagged', 'in', 'never']);
    expect(['client', 'sponsor', 'team'].map((a) => customBlockRule(['deliveries'], a as 'client'))).toEqual(['never', 'in', 'in']);
    expect(['client', 'sponsor', 'team'].map((a) => customBlockRule(['commitments_at_risk'], a as 'client'))).toEqual(['never', 'never', 'never']);
    expect(customBlockRule(['milestones_missed', 'risks_open'], 'team')).toBe('flagged');
    expect(customBlockRule(['milestones_missed', 'change_requests'], 'team')).toBe('never');
    // What it counts keeps the team and observers from reading it, as the block of the same records would.
    const holds = reportHolds(['heading'], { internalEntries: false, statusAmounts: false, customMeasures: ['risks_open', 'amount_paid', 'change_requests'] });
    expect(shareRefusals('team', holds)).toEqual(['budget', 'internal_entries', 'payments', 'changes']);
    expect(shareRefusals('observer', holds)).toEqual(['budget', 'internal_entries', 'changes']);
  });

  it('counts any amount a report holds as budget figures: the amounts its status names, and a payment’s', () => {
    const status = reportHolds(['heading', 'status_forecast', 'milestones'], { internalEntries: false, statusAmounts: true });
    expect(shareRefusals('team', status)).toEqual(['budget']);
    expect(shareRefusals('observer', status)).toEqual(['budget']);
    expect(shareRefusals('team', reportHolds(['heading', 'status_forecast'], { internalEntries: false, statusAmounts: false }))).toEqual([]);
    expect(shareRefusals('observer', reportHolds(['heading', 'payments'], { internalEntries: false, statusAmounts: false }))).toEqual(['budget']);
    expect(shareRefusals('observer', reportHolds(['heading', 'change_requests'], { internalEntries: false, statusAmounts: false }))).toEqual(['changes']);
  });
});
