/**
 * Custom reports in words and the history question (docs/reports-and-sponsor.md sections 1 items 7
 * and 8, 12.10, 12.11 and 14; decision E19), through the server's routes and Deputy's
 * custom_report_query job. Deputy answers from the HAND-WRITTEN end-to-end fixtures
 * (apps/e2e/fixtures/demo-reports.ts), never from a model. The registers are the database harness's
 * confirmed fixture, and the reports marked sent for the history question are written straight into
 * the database in the content shape of docs/architecture.md section 3.9, as the report screens would
 * leave them, through the same functions the app calls.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FIXTURE_MODEL, FixtureProvider, type AiProvider, type AiRequest, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { accepts, CATALOGUE_VERSION, DIMENSIONS, FILTERS, MEASURE_INFO, MEASURES, SPRINT_DIMENSIONS, SPRINT_MEASURES, stateValues, type Dimension, type FilterName, type Measure, type ReportQueryDraft } from '@almodeer/domain';
import { refusalLines } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { OBSERVER, TITLES, addObserver, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { draftReport } from '../../../packages/db/test/reports-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import type { RunOutcome } from '../src/customReports/run';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris'] as const;
type Who = (typeof WHO)[number] | 'observer';
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);

/** Deputy's answers, from the hand-written fixtures unless a test puts its own answer here. */
const answers = new FixtureProvider(fixtures);
let override: ((request: AiRequest<unknown>) => unknown) | null = null;
/** Everything sent to Deputy, to show what it was given. */
const sent: AiRequest<unknown>[] = [];
const provider: AiProvider = {
  name: 'fixture',
  model: FIXTURE_MODEL,
  complete: (request) => {
    sent.push(request);
    if (override) {
      const out = request.schema.parse(override(request));
      return Promise.resolve({ output: out as never, model: FIXTURE_MODEL, usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }, replayed: true });
    }
    return answers.complete(request);
  },
};
let ai: AiSetup = { available: true, provider, effort: 'high' };
const DEPUTY_OFF: AiSetup = { available: false, reason: 'off', effort: 'high' };

const draft = (over: Partial<ReportQueryDraft>): ReportQueryDraft => ({ measures: ['tasks'], dimensions: [], filters: [], period: { kind: 'relative', which: 'this', unit: 'year' }, sort: null, ...over });
const run = async (who: Who, query: ReportQueryDraft): Promise<RunOutcome> => (await api(who).customReports.run.query({ projectId: P, query })) as RunOutcome;
const ok = (outcome: RunOutcome) => {
  if (!outcome.ok) throw new Error(`refused: ${JSON.stringify(outcome.refusals)}`);
  return outcome;
};

/** Asks Deputy as Layla, runs the job, and reads the checked answer. */
async function ask(request: string, who: Who = 'layla') {
  const { askId } = await api(who).customReports.ask.mutate({ projectId: P, request });
  expect(await api(who).customReports.answer.query({ projectId: P, askId })).toEqual({ state: 'working' });
  await built.worker.drain();
  return { askId, answer: await api(who).customReports.answer.query({ projectId: P, askId }) };
}

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ai });
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  cookies.observer = await signIn(built.app, OBSERVER.email);
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('who may ask, run and save', () => {
  it('is our side of the project: the managers ask and save, team members and the sponsor run, and nobody else', async () => {
    const catalogue = await api('layla').customReports.catalogue.query({ projectId: P });
    expect(catalogue).toMatchObject({ canManage: true, deputy: true, today: TODAY });
    expect(catalogue.parties.map((p) => [p.name, p.kind])).toEqual([
      ['Sarab Systems', 'ours'],
      ['Qamar Health Cluster', 'client'],
      ['Bayan Hosting', 'vendor'],
    ]);
    expect(catalogue.phases.length).toBeGreaterThan(0);
    for (const who of ['yousef', 'omar'] as const) expect(await api(who).customReports.catalogue.query({ projectId: P })).toMatchObject({ canManage: false, deputy: false, budgetLines: [] });
    for (const who of ['salma', 'rami', 'observer', 'faris'] as const) {
      await expect(api(who).customReports.run.query({ projectId: P, query: draft({}) })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
      await expect(api(who).customReports.saved.query({ projectId: P })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
    for (const who of ['yousef', 'omar'] as const) {
      await expect(api(who).customReports.ask.mutate({ projectId: P, request: 'Open risks by attention' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
      await expect(api(who).customReports.save.mutate({ projectId: P, name: 'Mine', request: null, query: draft({}), actionId: null })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
  });
});

describe('every pair of the catalogue, through the route', () => {
  it('runs each measure by each dimension and filter it accepts, and refuses each it does not with the pair', async () => {
    const catalogue = await api('layla').customReports.catalogue.query({ projectId: P });
    const lines = (await owner.query('select id from budget_line where project_id = $1 order by created_at limit 1', [P])).rows;
    const value = (m: Measure, by: FilterName): string => {
      if (by === 'party') return 'ours';
      if (by === 'party_kind') return 'vendor';
      if (by === 'phase') return catalogue.phases[0]!.id;
      if (by === 'budget_line') return lines[0]?.id ?? '00000000-0000-7000-8000-000000000000';
      if (by === 'state') return stateValues(m)[0]!;
      if (by === 'attention') return 'yes';
      return 'monthly';
    };
    const period = (m: Measure) => (MEASURE_INFO[m].date ? draft({}).period : null);
    const seen = { accepted: 0, refused: 0 };
    // The Qamar patient portal's work does not run in sprints: version 2's measures and groupings of work in sprints are refused on it whole (agile-status.test.ts runs them on Wadi Ghaim).
    const ofSprints = (name: string) => (SPRINT_MEASURES as readonly string[]).includes(name) || (SPRINT_DIMENSIONS as readonly string[]).includes(name);
    for (const m of MEASURES.filter((x) => !ofSprints(x))) {
      for (const by of [...DIMENSIONS.filter((d) => !ofSprints(d)), 'party_kind'] as (Dimension | FilterName)[]) {
        const asFilter = by === 'party_kind';
        const q = asFilter ? draft({ measures: [m], filters: [{ name: by as FilterName, values: [value(m, by as FilterName)] }], period: period(m) }) : draft({ measures: [m], dimensions: [by as Dimension], period: period(m) });
        const outcome = await run('layla', q);
        if (accepts(m, by)) {
          expect([m, by, outcome.ok]).toEqual([m, by, true]);
          seen.accepted++;
        } else {
          expect([m, by, outcome]).toEqual([m, by, { ok: false, refusals: [{ kind: 'pair', measure: m, by }], outdated: false }]);
          seen.refused++;
        }
      }
      // Every filter that is also a dimension, as a filter.
      for (const by of FILTERS.filter((f) => (DIMENSIONS as readonly string[]).includes(f) && !ofSprints(f))) {
        const outcome = await run('layla', draft({ measures: [m], filters: [{ name: by, values: [value(m, by)] }], period: period(m) }));
        expect([m, by, 'filter', outcome.ok]).toEqual([m, by, 'filter', accepts(m, by)]);
      }
    }
    expect(seen.accepted + seen.refused).toBe((MEASURES.length - SPRINT_MEASURES.length) * (DIMENSIONS.length - SPRINT_DIMENSIONS.length + 1));
    for (const q of [draft({ measures: ['items_done'] }), draft({ measures: ['tasks'], dimensions: ['sprint'] })]) {
      expect(await run('layla', q)).toMatchObject({ ok: false, refusals: expect.arrayContaining([{ kind: 'no_sprints' }]) });
    }
  }, 180_000);

  it('runs tasks_late by party, and refuses risks_open by party with "Open risks cannot be grouped by party."', async () => {
    const late = ok(await run('layla', draft({ measures: ['tasks_late'], dimensions: ['party'] })));
    expect(late.result.chart).toBe('sorted_bars');
    const refused = await run('layla', draft({ measures: ['risks_open'], dimensions: ['party'] }));
    expect(refused).toEqual({ ok: false, refusals: [{ kind: 'pair', measure: 'risks_open', by: 'party' }], outdated: false });
    expect(refusalLines('en', refused.ok ? [] : refused.refusals)).toEqual(['Open risks cannot be grouped by party.']);
  });

  it('refuses a value a filter cannot hold, a name outside the catalogue and a person, and has no person dimension', async () => {
    expect(await run('layla', draft({ filters: [{ name: 'party_kind', values: ['partner'] }] }))).toEqual({ ok: false, refusals: [{ kind: 'unknown', name: 'partner' }], outdated: false });
    expect(await run('layla', draft({ measures: ['overtime'], dimensions: ['person'] }))).toEqual({
      ok: false,
      refusals: [{ kind: 'unknown', name: 'overtime' }, { kind: 'unknown', name: 'person' }],
      outdated: false,
    });
    expect(DIMENSIONS.join(' ')).not.toMatch(/person|owner|people/);
  });
});

describe('the demo figures (sections 12.11 and 18.4)', () => {
  const delays = (unit: 'quarter' | 'year') =>
    draft({ measures: ['tasks_late', 'working_days_late'], dimensions: ['party'], filters: [{ name: 'party_kind', values: ['vendor'] }], period: { kind: 'relative', which: 'this', unit } });

  it('"show delays by vendor this quarter" has nothing to show; this year, Bayan Hosting has 1 task late by 17 days', async () => {
    const quarter = ok(await run('layla', delays('quarter')));
    expect(quarter.result).toMatchObject({ empty: true, rows: [], totals: [0, 0], period: { from: '2027-01-01', to: '2027-03-31' } });
    const year = ok(await run('layla', delays('year')));
    expect(year.result.rows.map((r) => [year.names[r.keys[0]!], ...r.values])).toEqual([['Bayan Hosting', 1, 17]]);
    expect(year.result.rows[0]!.items[0]).toEqual([{ type: 'task', id: planId('hosting'), label: 'Production environment ready' }]);
    expect(year.result.period).toEqual({ from: '2027-01-01', to: '2027-12-31' });
  });

  it('a team member and the sponsor read the same Schedule, so they see the same late task', async () => {
    for (const who of ['yousef', 'omar'] as const) {
      const year = ok(await run(who, delays('year')));
      expect([who, year.partial, year.result.rows.map((r) => r.values)]).toEqual([who, true, [[1, 17]]]);
    }
  });
});

describe('running under each reader’s own access', () => {
  const risks = draft({ measures: ['risks_open'], dimensions: ['attention'] });
  const titles = (o: RunOutcome) => ok(o).result.totalItems[0]!.map((i) => i.label.replace(/^R\d+ /, ''));

  it('open risks by attention: the managers and the sponsor count every open risk; Yousef only those they own or are named in', async () => {
    const layla = ok(await run('layla', risks));
    expect(layla.partial).toBe(false);
    expect(titles(layla).sort()).toEqual([TITLES.annexA, TITLES.hosting, TITLES.integration, TITLES.penalty, TITLES.testingDate].sort());
    expect(Object.fromEntries(layla.result.rows.map((r) => [r.keys[0], r.values[0]]))).toEqual({ yes: 3, no: 2 });
    expect(titles(await run('omar', risks)).sort()).toEqual(titles(layla).sort());
    const yousef = ok(await run('yousef', risks));
    expect(yousef.partial).toBe(true);
    expect(titles(yousef)).toEqual([TITLES.hosting]);
    expect(JSON.stringify(yousef)).not.toContain(TITLES.annexA);
  });

  it('withholds a measure meant for the managers as a whole, so a nought never stands for "not yours to see"', async () => {
    for (const who of ['yousef', 'omar'] as const) {
      const outcome = ok(await run(who, draft({ measures: ['amount_requested', 'change_requests'] })));
      expect(outcome.result.measures.map((m) => m.withheld)).toEqual([true, true]);
      expect(outcome.result.totals).toEqual([null, null]);
    }
    // The sponsor reads the budget's total only, with no dimension; the team never.
    const omar = ok(await run('omar', draft({ measures: ['budget'], period: null })));
    expect(omar.result.totals).toEqual([360000000]);
    expect(ok(await run('omar', draft({ measures: ['budget'], dimensions: ['budget_line'], period: null }))).result.measures[0]!.withheld).toBe(true);
    expect(ok(await run('yousef', draft({ measures: ['budget'], period: null }))).result.measures[0]!.withheld).toBe(true);
    expect(ok(await run('layla', draft({ measures: ['budget'], period: null }))).result.totals).toEqual([360000000]);
    // Commitments at risk read owners' check-ins, which the sponsor never reads.
    expect(ok(await run('omar', draft({ measures: ['commitments_at_risk'] }))).result.measures[0]!.withheld).toBe(true);
  });
});

describe('Deputy’s custom_report_query job', () => {
  it('turns the questions of section 12.11 into descriptions, which code validates and runs', async () => {
    const quarter = await ask('show delays by vendor this quarter');
    expect(quarter.answer).toMatchObject({
      state: 'answered',
      answer: 'query',
      handWritten: true,
      kept: 1,
      dropped: 0,
      draft: { measures: ['tasks_late', 'working_days_late'], dimensions: ['party'], filters: [{ name: 'party_kind', values: ['vendor'] }], period: { kind: 'relative', which: 'this', unit: 'quarter' } },
    });
    const year = await ask('show delays by vendor this year');
    if (year.answer.state !== 'answered' || !year.answer.draft) throw new Error('no answer');
    const result = ok(await run('layla', year.answer.draft));
    expect(result.result.rows.map((r) => [result.names[r.keys[0]!], ...r.values])).toEqual([['Bayan Hosting', 1, 17]]);
    expect((await ask('Open risks by attention')).answer).toMatchObject({ answer: 'query', draft: { measures: ['risks_open'], dimensions: ['attention'] } });
  });

  it('refuses in code’s words: open risks by party, and each person’s overtime', async () => {
    const party = await ask('Open risks by party');
    expect(party.answer).toMatchObject({ state: 'answered', answer: 'refused', refusals: [{ kind: 'pair', measure: 'risks_open', by: 'party' }] });
    const overtime = await ask('Show each person’s overtime');
    expect(overtime.answer).toMatchObject({ state: 'answered', answer: 'refused', draft: null, refusals: [{ kind: 'person' }, { kind: 'not_held', thing: 'overtime' }] });
    if (overtime.answer.state !== 'answered') throw new Error('no answer');
    expect(refusalLines('en', overtime.answer.refusals)).toEqual(['Almodeer does not report on individual people, and holds no overtime.']);
    expect(refusalLines('ar', overtime.answer.refusals)).toEqual(['لا يُعِدّ التطبيق تقارير عن أفراد بأعينهم، ولا يحتفظ بالعمل الإضافي.']);
  });

  it('gives Deputy the catalogue in both languages and the parties by short number, fenced from the question', async () => {
    const last = sent.at(-1)!;
    expect(last.task).toBe('custom_report_query');
    expect(last.documents).toContain('- tasks_overdue: "Late tasks" / «المهام التي فات موعدها»');
    expect(last.documents).toContain('P1: Sarab Systems (ours)');
    expect(last.documents).toContain('P3: Bayan Hosting (vendor)');
    expect(last.documents).toMatch(/<<<QUESTION\nShow each person’s overtime\nQUESTION>>>/);
    expect(last.documents).not.toContain(P);
  });

  it('keeps the question only until Deputy answers, and keeps no words of it in the job or the log', async () => {
    const question = 'show delays by vendor this year';
    const { askId } = await ask(question);
    expect((await owner.query('select count(*)::int as n from report_question where project_id = $1', [P])).rows[0].n).toBe(0);
    const job = (await owner.query('select payload, status from job where id = $1', [askId])).rows[0];
    expect(job).toEqual({ payload: { projectId: P }, status: 'done' });
    const action = (await owner.query('select task, subject_type, subject_id, proposal, model from assistant_action where job_id = $1', [askId])).rows[0];
    expect(action).toMatchObject({ task: 'custom_report_query', subject_type: 'project', subject_id: P, model: FIXTURE_MODEL });
    expect(JSON.stringify(action.proposal)).not.toMatch(/delays|vendor this/);
    // What Deputy did names the task in its own words.
    const log = await api('layla').deputy.actions.query({ projectId: P });
    expect(log.actions[0]).toMatchObject({ task: 'custom_report_query', subject: { type: 'project', id: P }, handWritten: true });
  });

  it('only the manager who asked reads the question, or the answer', async () => {
    const { askId } = await api('layla').customReports.ask.mutate({ projectId: P, request: 'Open risks by attention' });
    const asHana = await withUser(DEMO.users.hana.id, (c) => c.query('select request from report_question'));
    expect(asHana.rows).toEqual([]);
    const asLayla = await withUser(DEMO.users.layla.id, (c) => c.query('select request from report_question'));
    expect(asLayla.rows).toEqual([{ request: 'Open risks by attention' }]);
    await expect(api('hana').customReports.answer.query({ projectId: P, askId })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await built.worker.drain();
  });

  it('counts a named month or year only when the question writes it, and drops a reference it was not given', async () => {
    override = () => ({ query: { measures: ['documents_sent'], dimensions: [], filters: [], period: { kind: 'month', year: 2027, month: 3 }, sort: null }, refusals: [] });
    const unnamed = await ask('What did we tell the client last spring?');
    expect(unnamed.answer).toMatchObject({ answer: 'refused', refusals: [{ kind: 'no_period' }] });
    override = () => ({ query: { measures: ['documents_sent'], dimensions: [], filters: [{ name: 'party', values: ['P9'] }], period: { kind: 'relative', which: 'this', unit: 'year' }, sort: null }, refusals: [] });
    expect((await ask('What did we tell P9 this year?')).answer).toEqual({ state: 'failed', error: 'unknown_reference' });
    override = () => ({ query: null, refusals: [{ kind: 'person', thing: null, words: 'each engineer' }] });
    expect((await ask('Which tasks are late?')).answer).toEqual({ state: 'failed', error: 'empty' });
    override = null;
  });

  it('with Deputy off, the question is not taken, and the same report is built from the form', async () => {
    ai = DEPUTY_OFF;
    expect((await api('layla').customReports.catalogue.query({ projectId: P })).deputy).toBe(false);
    await expect(api('layla').customReports.ask.mutate({ projectId: P, request: 'Open risks by attention' })).rejects.toThrow('deputyOff');
    expect(ok(await run('layla', draft({ measures: ['risks_open'], dimensions: ['attention'] }))).result.totals).toEqual([5]);
    ai = { available: true, provider, effort: 'high' };
  });
});

describe('saved custom reports', () => {
  let saved = '';

  it('saves "Open risks by attention" with the action it came from, and records that action as approved', async () => {
    const { answer } = await ask('Open risks by attention');
    if (answer.state !== 'answered' || !answer.draft) throw new Error('no answer');
    saved = (await api('layla').customReports.save.mutate({ projectId: P, name: 'Open risks by attention', request: 'Open risks by attention', query: answer.draft, actionId: answer.actionId })).id;
    const row = (await owner.query('select name, request, query, catalogue_version, action_id, owner_id from saved_report where id = $1', [saved])).rows[0];
    expect(row).toMatchObject({ name: 'Open risks by attention', request: 'Open risks by attention', catalogue_version: CATALOGUE_VERSION, action_id: answer.actionId, owner_id: DEMO.users.layla.id });
    const events = (await owner.query('select event from assistant_action_event where action_id = $1', [answer.actionId])).rows;
    expect(events).toEqual([{ event: 'approved' }]);
    // A description the catalogue refuses is not saved.
    await expect(api('layla').customReports.save.mutate({ projectId: P, name: 'By party', request: null, query: draft({ measures: ['risks_open'], dimensions: ['party'] }), actionId: null })).rejects.toThrow('cannotBeMade');
  });

  it('runs again when opened, under each reader’s access: Yousef sees only the risks they own or are named in', async () => {
    const list = await api('yousef').customReports.saved.query({ projectId: P });
    expect(list.canManage).toBe(false);
    expect(list.reports.map((r) => r.name)).toContain('Open risks by attention');
    const layla = await api('layla').customReports.open.query({ projectId: P, id: saved });
    const yousef = await api('yousef').customReports.open.query({ projectId: P, id: saved });
    expect(ok(layla.run as RunOutcome).result.totals).toEqual([5]);
    const own = ok(yousef.run as RunOutcome);
    expect([own.partial, own.result.totals, own.result.totalItems[0]!.map((i) => i.label.replace(/^R\d+ /, ''))]).toEqual([true, [1], [TITLES.hosting]]);
    expect(yousef.canManage).toBe(false);
    await expect(api('salma').customReports.open.query({ projectId: P, id: saved })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('is renamed and removed by the managers only, at the version they saw', async () => {
    const before = (await api('layla').customReports.open.query({ projectId: P, id: saved })).report;
    await expect(api('yousef').customReports.rename.mutate({ projectId: P, id: saved, name: 'Mine', version: before.version })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    const renamed = await api('hana').customReports.rename.mutate({ projectId: P, id: saved, name: 'Risks needing attention', version: before.version });
    expect(renamed.version).toBe(before.version + 1);
    await expect(api('layla').customReports.rename.mutate({ projectId: P, id: saved, name: 'Late', version: before.version })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    await expect(api('omar').customReports.remove.mutate({ projectId: P, id: saved })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await api('layla').customReports.remove.mutate({ projectId: P, id: saved });
    expect((await api('layla').customReports.saved.query({ projectId: P })).reports.map((r) => r.id)).not.toContain(saved);
    await expect(api('layla').customReports.open.query({ projectId: P, id: saved })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });

  it('says a saved description the catalogue can no longer read is out of date, rather than running it', async () => {
    const old = (
      await owner.query(
        `insert into saved_report (id, org_id, project_id, owner_id, name, query, catalogue_version) values (app.uuidv7(), $1, $2, $3, 'Old', $4, 1) returning id`,
        [DEMO.org, P, DEMO.users.layla.id, { measures: ['risks_open'], dimensions: ['attention'], filters: [], period: { kind: 'this_year' } }],
      )
    ).rows[0].id;
    expect((await api('layla').customReports.open.query({ projectId: P, id: old })).run).toEqual({ ok: false, refusals: [], outdated: true });
    await owner.query('delete from saved_report where id = $1', [old]);
  });
});

/** Runs statements as a signed-in person, as the app's connection would, in a transaction rolled back after. */
async function withUser<T>(userId: string, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
  await c.connect();
  try {
    await c.query('begin');
    await c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [userId, DEMO.org]);
    return await fn(c);
  } finally {
    await c.query('rollback');
    await c.end();
  }
}

describe('the history question: "What did we tell Qamar in March 2027?" (section 1, item 7)', () => {
  const U = DEMO.users;
  const id = (n: number) => `01a2309f-c6c6-7000-8000-${String(n).padStart(12, '0')}`;
  const REPORT = { progress: id(1), weekly: id(2), february: id(3), linked: id(4), payment: id(5), instalment: id(6) };
  const act = (user: string) => owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [user, DEMO.org]);
  const run_ = (text: string, params?: readonly unknown[]) => owner.query(text, params as unknown[]);
  const send = async (outgoing: string, on: string, roles: string[], recipients: { name: string; party: string }[] | null) => {
    await owner.query('select app.approve_outgoing($1, 1)', [outgoing]);
    await owner.query('select app.mark_outgoing_sent($1, 2, $2, $3::project_role[], null, null, $4)', [outgoing, on, roles, recipients ? JSON.stringify(recipients) : null]);
  };

  beforeAll(async () => {
    await owner.query('begin');
    await act(U.layla.id);
    // The 11 March client progress report, sent on 10 March 2027 to Salma Rahman and Khalid Mansour.
    await draftReport(run_, { id: REPORT.progress, kind: 'client_progress', audience: 'client', title: 'Progress report, 11 March 2027', toParty: DEMO.partyClient, blocks: ['heading', 'milestones', 'we_owe', 'you_owe'], by: U.layla.id });
    await send(REPORT.progress, '2027-03-10', [], [
      { name: 'Salma Rahman', party: 'Qamar Health Cluster' },
      { name: 'Khalid Mansour', party: 'Qamar Health Cluster' },
    ]);
    // A weekly status to the team, the same day.
    await draftReport(run_, { id: REPORT.weekly, kind: 'weekly_status', audience: 'team', title: 'Weekly status, 10 March 2027', blocks: ['heading', 'milestones', 'work'], by: U.layla.id });
    await send(REPORT.weekly, '2027-03-10', ['team'], [{ name: 'Yousef Karim', party: 'Sarab Systems' }]);
    // A progress report Qamar received in February.
    await draftReport(run_, { id: REPORT.february, kind: 'client_progress', audience: 'client', title: 'Progress report, 25 February 2027', toParty: DEMO.partyClient, blocks: ['heading', 'milestones'], by: U.layla.id });
    await send(REPORT.february, '2027-02-25', [], [{ name: 'Salma Rahman', party: 'Qamar Health Cluster' }]);
    // A report approved and shared with Qamar by a live link that was opened, never marked sent.
    await draftReport(run_, { id: REPORT.linked, kind: 'steering_pack', audience: 'client', title: 'Steering committee pack, March 2027', toParty: DEMO.partyClient, blocks: ['heading', 'milestones'], by: U.layla.id });
    await owner.query('select app.approve_outgoing($1, 1)', [REPORT.linked]);
    const token = 'A'.repeat(43);
    await owner.query('select * from app.make_report_link($1, $2, 7)', [REPORT.linked, token]);
    await owner.query('commit');
    await owner.query('select * from app.report_by_link($1)', [token]);
  });

  const history = draft({ measures: ['documents_sent'], filters: [{ name: 'party', values: [DEMO.partyClient] }], period: { kind: 'month', year: 2027, month: 3 } });
  const listed = (o: RunOutcome) => ok(o).result.totalItems[0]!.map((i) => ({ title: i.label, kind: i.document!.kind, on: i.document!.on, to: i.document!.recipients.map((r) => r.name), byLink: i.document!.byLink }));
  const numbered = (o: RunOutcome) => ok(o).result.totalItems[0]!.map((i) => [i.document!.kind, i.document!.sequence]);

  it('lists each report sent to Qamar Health Cluster that month with its recipients, and the one shared by link, not marked sent', async () => {
    const { answer } = await ask('What did we tell Qamar in March 2027?');
    expect(answer).toMatchObject({ state: 'answered', answer: 'query', draft: history });
    expect(listed(await run('layla', history))).toEqual([
      { title: 'Progress report, 11 March 2027', kind: 'client_progress', on: '2027-03-10', to: ['Salma Rahman', 'Khalid Mansour'], byLink: false },
      { title: 'Steering committee pack, March 2027', kind: 'steering_pack', on: TODAY, to: [], byLink: true },
    ]);
  });

  it('lists Payment request 1 under the other documents once it has been sent; the weekly status to the team is never listed', async () => {
    await owner.query('begin');
    // Step 3a's payment request, approved as its own checks allow (written here past them), then marked sent as the app marks it.
    await owner.query(
      `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, trigger_fact_id, trigger_fact_key, trigger_fact_hash, trigger_fact_label, trigger_on, content,
         status, approved_by, approved_at, created_by)
       values ($1, $2, $3, 'payment_request', 'Payment request 1', 'en', $4, $5, 'instalment:design', repeat('a', 64), 'Solution design accepted', '2027-03-08', $6, 'approved', $7, now(), $7)`,
      [REPORT.payment, DEMO.org, P, DEMO.partyClient, REPORT.instalment, { kind: 'payment_request', amountMinor: '96000000' }, U.layla.id],
    );
    await owner.query('insert into outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by) select app.uuidv7(), org_id, project_id, id, content_hash, $1 from outgoing where id = $2', [
      U.layla.id,
      REPORT.payment,
    ]);
    await act(U.layla.id);
    await owner.query("select app.mark_outgoing_sent($1, 1, '2027-03-10', '{}'::project_role[], null, null, null)", [REPORT.payment]);
    await owner.query('commit');
    const rows = listed(await run('layla', history));
    expect(rows.map((r) => [r.title, r.kind])).toEqual([
      ['Payment request 1', 'payment_request'],
      ['Progress report, 11 March 2027', 'client_progress'],
      ['Steering committee pack, March 2027', 'steering_pack'],
    ]);
    expect(numbered(await run('layla', history))[0]).toEqual(['payment_request', 1]);
    expect(rows.map((r) => r.title)).not.toContain('Weekly status, 10 March 2027');
    expect(rows.map((r) => r.title)).not.toContain('Progress report, 25 February 2027');
  });

  it('gives each reader only the documents sent or shared to them: the team its weekly status, and nothing of Qamar’s', async () => {
    expect(listed(await run('yousef', history))).toEqual([]);
    const all = draft({ measures: ['documents_sent'], period: { kind: 'month', year: 2027, month: 3 } });
    expect(listed(await run('yousef', all)).map((r) => r.title)).toEqual(['Weekly status, 10 March 2027']);
    expect(listed(await run('omar', all))).toEqual([]);
  });
});

describe('once the client has accepted the design', () => {
  it('what waited for it counts from that day, so the hosting is ready before its date and no vendor is late any more', async () => {
    const late = () => run('layla', draft({ measures: ['tasks_late', 'working_days_late'], dimensions: ['party'], filters: [{ name: 'party_kind', values: ['vendor'] }] }));
    const hosting = async () => (await api('layla').plan.get.query({ projectId: P }))!.tasks.find((t) => t.id === planId('hosting'))!;
    expect(ok(await late()).result.totals).toEqual([1, 17]);
    expect(await hosting()).toMatchObject({ due: '2027-05-13', expected: '2027-05-30' });
    const given = await api('layla').acceptance.deliver.mutate({ taskId: planId('m2'), deliveredOn: TODAY, reviewRuleId: null, payFactId: null });
    await api('layla').acceptance.share.mutate({ id: given.id, version: given.version });
    const [asked] = await api('salma').acceptance.waiting.query({ projectId: P });
    await api('salma').acceptance.answer.mutate({ id: asked!.id, version: asked!.version, projectId: P, accept: true, note: null });
    expect(await hosting()).toMatchObject({ due: '2027-05-13', expected: '2027-05-05' });
    expect(ok(await late()).result).toMatchObject({ empty: true, rows: [], totals: [0, 0] });
  });
});
