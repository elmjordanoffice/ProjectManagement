/**
 * One status for everyone (docs/reports-and-sponsor.md sections 1, 9, 10 and 18.3; docs/architecture.md
 * sections 3.9 and 4.1). The server reads `app.status_evidence`, maps it to what the rule reads, runs
 * the rule and records through `app.record_status`. These tests read the status as Layla Haddad and
 * as Omar Saleh with the pinned date moved one working day at a time, on the seed, on the cost fixture
 * with and without its correction, and on Jabal Sahr clinics booking; prove that no route takes a
 * status, a reason or a finish, or returns the evidence; and that the rings and the confidence trend
 * answer the managers alone.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO, withContext } from '@almodeer/db';
import { strFromU8, unzipSync } from 'fflate';
import { evidenceText, FrozenReportContent, projectStatus, REPORT_KIND_INFO, REPORT_KINDS } from '@almodeer/domain';
import { aheadSaid, ar, en, updatedLine, type ReasonForWords } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { addObserver, OBSERVER } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { seedEvidence, seedProject } from '../../../packages/domain/src/test/seedProject';
import { buildSchedule, insertShells, JABAL_SAHR, type Call } from '../../e2e/fixtures/second-project';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { reportDocument } from '../src/delivery/document';
import { readReport, reportFacts } from '../src/delivery/load';
import { renderReport } from '../src/exports/report';
import { appRouter } from '../src/router';
import { readStatusEvidence } from '../src/status/evidence';
import { recordSeededStatus } from '../src/status/seed';
import { COST_HOLD, insertCostHold } from './fixtures/cost-hold';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const P = DEMO.project;
const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
type Who = 'layla' | 'hana' | 'yousef' | 'omar' | 'salma' | 'rami' | 'observer' | 'maha' | 'faris' | 'noura';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);

/** The same fixture again, corrected on Tuesday 23 March 2027, so the uncorrected one keeps its own days. */
const CORRECTED = {
  ...COST_HOLD,
  project: '01a2309e-9c00-7000-8000-00000000d001',
  partyUs: '01a2309e-9c00-7000-8000-00000000d002',
  personLayla: '01a2309e-9c00-7000-8000-00000000d004',
  personOmar: '01a2309e-9c00-7000-8000-00000000d005',
  build: '01a2309e-9c00-7000-8000-00000000d010',
  live: '01a2309e-9c00-7000-8000-00000000d011',
  line: '01a2309e-9c00-7000-8000-00000000d020',
  cost: '01a2309e-9c00-7000-8000-00000000d030',
  code: 'CHKC',
} as const;

/** A tRPC call by its path, as the e2e fixture makes them. */
function caller(who: Who): Call {
  return async <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
    const [space, name] = procedure.split('.') as [string, string];
    const node = (api(who) as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[space]![name]!;
    return kind === 'query' ? node.query(input) : node.mutate(input);
  };
}

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertCostHold(owner);
  await insertCostHold(owner, CORRECTED);
  await insertShells((text, params) => owner.query(text, params as unknown[]));
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const [who, email] of [
    ['layla', DEMO.users.layla.email],
    ['hana', DEMO.users.hana.email],
    ['yousef', DEMO.users.yousef.email],
    ['omar', DEMO.users.omar.email],
    ['salma', DEMO.users.salma.email],
    ['rami', DEMO.users.rami.email],
    ['observer', OBSERVER.email],
    ['maha', DEMO.users.maha.email],
    ['faris', DEMO.users.faris.email],
    ['noura', DEMO.users.noura.email],
  ] as const) {
    cookies[who] = await signIn(built.app, email);
  }
  await buildSchedule(caller('layla'));
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const read = (who: Who, projectId: string = P) => api(who).status.read.query({ projectId });
const keys = (rs: readonly { key: string }[]) => rs.map((r) => r.key);
/** The time of day in Riyadh, as screens show it. */
const riyadhTime = (at: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(at));

describe('the seeded first snapshot and the evidence', () => {
  it('on the seed, Layla and Omar read At risk since 8 March 2027, updated at 09:00 on 10 March 2027', async () => {
    const layla = await read('layla');
    const omar = await read('omar');
    for (const v of [layla, omar]) {
      expect(v).toMatchObject({ status: 'at_risk', since: '2027-03-08', updated: { on: '2027-03-10' }, timeZone: 'Asia/Riyadh' });
      expect(riyadhTime(v.updated.at)).toBe('09:00');
      expect(updatedLine('en', v.updated.at, v.timeZone, v.updated.on)).toBe('Last changed 10 March 2027, 09:00');
    }
    expect(omar.updated).toEqual(layla.updated);
    expect(omar.snapshotId).toBe(layla.snapshotId);
    expect(keys(layla.reasons)).toEqual(['contract_date_missed']);
    expect(keys(layla.building)).toEqual(['likely_after_contract', 'cost_forecast_over']);
    expect(layla.building.every((r) => r.countsFrom === '2027-03-24')).toBe(true);
    // The sponsor reads the reasons that count, never those still building up.
    expect(keys(omar.reasons)).toEqual(['contract_date_missed']);
    expect([omar.building, omar.first, layla.first]).toEqual([[], [], []]);
    expect(omar.forecast).toMatchObject({ earliest: '2027-09-26', likely: '2027-12-08', contract: { date: '2027-08-31', source: 'Clause 4.4' } });
    // Exactly one snapshot: the seed's, which the first reads found unchanged.
    expect((await owner.query('select count(*)::int as n from status_snapshot where project_id = $1', [P])).rows[0].n).toBe(1);
  });

  it('gives the organisation’s leaders without a part in the project its status and the day it was set, and no reason, forecast, note or name', async () => {
    for (const who of ['maha', 'faris', 'noura'] as const) {
      const said = await read(who);
      expect([who, said]).toMatchObject([
        who,
        { reader: 'leader', status: 'at_risk', shown: 'at_risk', since: '2027-03-08', snapshotId: null, reasons: [], building: [], first: [], owedNames: [], forecast: null, note: null, sponsorName: null, rule: { key: null } },
      ]);
      // Neither the work that counts against it nor a day it may land on is anywhere in what they are sent.
      expect(JSON.stringify(said, (_, value: unknown) => (typeof value === 'bigint' ? String(value) : value))).not.toMatch(/Solution design|2027-03-07|2027-09-26|2027-12-08|Go-live|contract_date_missed|likely_after_contract/);
    }
  });

  it('maps app.status_evidence to what the rule reads, with the seed’s own figures, and the domain writes its text as Postgres does', async () => {
    const db = createDb(pools.app);
    const got = await withContext(db, { userId: DEMO.users.layla.id, orgId: DEMO.org }, (tx) => readStatusEvidence(tx, P, '2027-03-10', DEMO.users.layla.id, '2027-03-10'));
    expect(got).not.toBeNull();
    // The fingerprint is the SHA-256 of the evidence's text, which evidenceText writes as Postgres writes jsonb.
    expect(createHash('sha256').update(evidenceText(got!.raw)).digest('hex')).toBe(got!.fingerprint);
    const seed = seedEvidence(await seedProject());
    const e = got!.evidence;
    expect(e.budget).toEqual(seed.budget);
    expect(e.confidence).toEqual(seed.confidence);
    expect(e.accepted).toEqual([]);
    expect(e.payments).toEqual([]);
    expect(e.duties).toEqual([]);
    const byId = (ts: readonly { id: string }[]) => new Map(ts.map((t) => [t.id, t]));
    const theirs = byId(seed.schedule.tasks);
    expect(e.schedule.tasks.length).toBe(seed.schedule.tasks.length);
    // Each done task carries the day it was done, read beside the evidence from its actual finish (Phase 4's progress
    // history); it moves no reason, and the domain's seed, which has no progress history, has none.
    const finished = new Map(
      (await owner.query('select id, actual_finish_on::text as on from plan_task where project_id = $1 and status = $2', [P, 'done'])).rows.map((r) => [r.id as string, r.on as string]),
    );
    expect(finished.size).toBeGreaterThan(0);
    // And the day its work began, from its actual start, which says for how long it has been under way (E180).
    const begun = new Map(
      (await owner.query('select id, actual_start_on::text as on from plan_task where project_id = $1 and actual_start_on is not null', [P])).rows.map((r) => [r.id as string, r.on as string]),
    );
    expect(begun.size).toBeGreaterThan(finished.size);
    for (const t of e.schedule.tasks) {
      const { finishedOn, startedOn, ...rest } = t;
      expect([t.name, startedOn]).toEqual([t.name, begun.get(t.id)]);
      expect('acceptedOn' in t, t.name).toBe(false);
      expect([t.name, finishedOn]).toEqual([t.name, finished.has(t.id) ? finished.get(t.id) : undefined]);
      expect(rest, t.name).toEqual(theirs.get(t.id));
    }
    expect(e.schedule.baseline?.savedOn).toBe(seed.schedule.baseline?.savedOn);
    const server = projectStatus({ day: '2027-03-10', evidence: e, previous: null });
    const domain = projectStatus({ day: '2027-03-10', evidence: seed, previous: null });
    expect(server.stored).toEqual(domain.stored);
    expect(server.forecast).toEqual(domain.forecast);
    expect(server.forecast).toMatchObject({ pace: { doneDays: 36.5, plannedDays: 50, value: 0.73 }, remaining: 142, needed: 195 });
    expect(server.budget).toMatchObject({ atRateMinor: 390_865_385n, asBudgetedMinor: 363_210_000n, earnedMinor: 37_440_000n });
  });
});

/** A reason the warning names, in the shape its words read. */
function toWords(r: { key: string } & Record<string, unknown>): ReasonForWords {
  if (r.key === 'likely_after_contract') return { key: r.key, firstOn: r.firstOn as string, likely: r.likely as string | null, contract: r.contract as string, back: null };
  if (r.key === 'contract_date_missed') return { key: r.key, items: r.items as { name: string; due: string; source: string | null; owedToParty: boolean }[] };
  throw new Error(`No words here for ${r.key}`);
}

/** What the managers read of the change ahead, beside what the sponsor sees. */
const warned = (day: string, w: NonNullable<Awaited<ReturnType<ReturnType<typeof api>['status']['warning']['query']>>>) =>
  aheadSaid({ locale: 'en', today: day }, { worse: { ...w.worse!, reasons: w.worse!.reasons.map(toWords) }, better: null }, { money: w.money })!.replaceAll('\u00a0', ' ');

describe('Jabal Sahr clinics booking, on 10 March 2027', () => {
  it('is On track for Omar, while Layla is warned of At risk from Monday 15 March 2027', async () => {
    const omar = await read('omar', JABAL_SAHR.project);
    expect({ status: omar.status, reasons: omar.reasons }).toEqual({ status: 'on_track', reasons: [] });
    const w = (await api('layla').status.warning.query({ projectId: JABAL_SAHR.project }))!;
    expect(w.worse).toMatchObject({ on: '2027-03-15', status: 'at_risk' });
    expect(warned('2027-03-10', w)).toBe('At risk from 15 March, unless Clinic list loaded is done.');
    // The sponsor is never warned: the warning is the managers'.
    await expect(api('omar').status.warning.query({ projectId: JABAL_SAHR.project })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });
});

describe('no route takes or returns the status’s makings', () => {
  /** Every key an input schema accepts, at any depth. */
  function inputKeys(schema: unknown, out = new Set<string>()): Set<string> {
    const def = (schema as { _zod?: { def?: Record<string, unknown> } } | undefined)?._zod?.def;
    if (!def) return out;
    if (def.type === 'object') {
      for (const [k, v] of Object.entries(def.shape as Record<string, unknown>)) {
        out.add(k);
        inputKeys(v, out);
      }
    }
    for (const part of ['in', 'out', 'innerType', 'element', 'left', 'right', 'schema']) if (def[part]) inputKeys(def[part], out);
    for (const option of (def.options as unknown[] | undefined) ?? []) inputKeys(option, out);
    return out;
  }
  const procedures = (appRouter as unknown as { _def: { procedures: Record<string, { _def: { inputs: unknown[] } }> } })._def.procedures;

  it('no route’s input accepts a status, a reason, a day it holds since, a finish or a fingerprint', () => {
    const forbidden = /^(projectStatus|reasons|since|sinceOn|likely|likelyOn|earliest|earliestOn|latest|latestOn|finish|ruleVersion|fingerprint|evidenceKey|snapshot|snapshotId|computedOn|computedAt)$/;
    const found: string[] = [];
    for (const [name, p] of Object.entries(procedures)) {
      for (const input of p._def.inputs) for (const k of inputKeys(input)) if (forbidden.test(k)) found.push(`${name}: ${k}`);
    }
    // A plan file brought in holds each task's own finish, which the Schedule reads like any other task date; it is not the project's finish.
    expect(found).toEqual(['transfer.previewImport: finish', 'transfer.applyImport: finish']);
    // The status's own routes take the project, and the note its words: nothing else.
    for (const name of ['status.read', 'status.warning', 'status.health', 'status.trend', 'status.notes', 'sponsor.home']) {
      expect([name, [...inputKeys(procedures[name]!._def.inputs[0])]]).toEqual([name, ['projectId']]);
    }
    expect([...inputKeys(procedures['status.writeNote']!._def.inputs[0])].sort()).toEqual(['body', 'projectId']);
  });

  it('a request carrying a status changes nothing', async () => {
    const before = await read('layla');
    const sneaky = { projectId: P, status: 'on_track', reasons: [], since: '2027-03-01', likely: '2027-08-01' } as unknown as { projectId: string };
    await api('layla').status.read.query(sneaky);
    await api('omar').sponsor.home.query(sneaky);
    const after = await read('layla');
    expect({ status: after.status, since: after.since, reasons: keys(after.reasons), snapshot: after.snapshotId }).toEqual({
      status: before.status,
      since: before.since,
      reasons: keys(before.reasons),
      snapshot: before.snapshotId,
    });
  });

  it('only the status module reads app.status_evidence, and no route’s answer holds its fingerprint or its records', async () => {
    const src = path.resolve(__dirname, '../src');
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(path.join(dir, f)).isDirectory() ? files(path.join(dir, f)) : [path.join(dir, f)]));
    const readers = files(src).filter((f) => f.endsWith('.ts') && readFileSync(f, 'utf8').includes('app.status_evidence('));
    expect(readers.map((f) => path.relative(src, f))).toEqual(['status/evidence.ts']);
    await owner.query('begin');
    await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
    const fingerprint = (await owner.query('select fingerprint from app.status_evidence($1, $2)', [P, '2027-03-10'])).rows[0].fingerprint as string;
    await owner.query('commit');
    for (const who of ['layla', 'omar'] as const) {
      const a = api(who);
      const answers: unknown[] = [await a.status.read.query({ projectId: P }), await a.status.notes.query({ projectId: P }), await a.sponsor.home.query({ projectId: P }), await a.sponsor.projects.query(), await a.status.reportHome.query({ projectId: P })];
      if (who === 'layla') answers.push(await a.status.warning.query({ projectId: P }), await a.status.health.query({ projectId: P }), await a.status.trend.query({ projectId: P }), await a.budget.forecast.query({ projectId: P }));
      const text = JSON.stringify(answers, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
      expect(text, who).not.toContain(fingerprint);
      // The evidence's own parts, which only it holds together.
      expect(text, who).not.toMatch(/"owedToPartyId"|"anchorFactKey"|"invoiceReceivedOn"|"reviewRuleId"/);
    }
  });
});

describe('each project’s finish, for the project switcher', () => {
  it('gives those who read the status its word and when it lands, on each basis, and a guest the contract’s date, and that it is not live where their page says it', async () => {
    const qamar = async (who: Who) => (await api(who).status.finishes.query()).find((f) => f.projectId === P);
    for (const who of ['layla', 'hana', 'yousef', 'omar', 'observer'] as const) {
      expect([who, await qamar(who)]).toMatchObject([
        who,
        {
          contract: '2027-08-31', status: 'at_risk', since: '2027-03-08',
          finish: { contract: { date: '2027-08-31' }, finished: null, restToPlan: { on: '2027-09-26', days: 26 }, atPace: { on: '2027-12-08', days: 99 }, noDate: null },
        },
      ]);
    }
    // The contract is shared with the client. The vendor reads one annex of it, where the day of go-live doesn't stand.
    for (const [who, live, inContract] of [['salma', { done: false, on: null }, true], ['rami', null, false]] as const) {
      expect([who, await api(who).status.finishes.query()]).toEqual([who, [{ projectId: P, contract: '2027-08-31', status: null, since: null, finish: null, live, inContract }]]);
    }
  });
});

describe('the rings and the confidence trend stay with the managers', () => {
  it('the rings’ route answers Layla and Hana, and refuses Omar, Yousef, Salma, Rami and an observer', async () => {
    for (const who of ['layla', 'hana'] as const) expect((await api(who).status.health.query({ projectId: P })).rings.length).toBe(7);
    for (const who of ['omar', 'yousef', 'salma', 'rami', 'observer'] as const) {
      await expect(api(who).status.health.query({ projectId: P }), who).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
  });

  it('the rings the server assembles from the database read as section 5.4 says on 10 March 2027, before the journeys confirm anything', async () => {
    const { rings } = await api('layla').status.health.query({ projectId: P });
    const by = Object.fromEntries(rings.map((r) => [r.domain, r]));
    const states = (domain: string) => Object.fromEntries(by[domain]!.checks.map((c) => [c.key, c.state]));
    expect(rings.map((r) => r.domain)).toEqual(['governance', 'scope', 'schedule', 'finance', 'stakeholders', 'resources', 'risk']);
    expect({ attention: by.governance!.attention, noData: by.governance!.noData }).toEqual({ attention: 0, noData: 1 });
    expect({ attention: by.scope!.attention, noData: by.scope!.noData }).toEqual({ attention: 0, noData: 3 });
    expect({ attention: by.schedule!.attention, noData: by.schedule!.noData }).toEqual({ attention: 4, noData: 2 });
    // Annex B says 15 May, a Saturday: the date counts by the working day before it, and says both.
    const dates = by.schedule!.checks.find((c) => c.key === 'dates_expected_missed')!.items;
    expect(dates.flatMap((d) => (d.off ? [[d.name, d.date, d.off]] : []))).toEqual([['Production environment ready', '2027-05-13', { on: '2027-05-15', by: '2027-05-13', holiday: false }]]);
    expect(states('schedule')).toEqual({
      dates_missed: 'late',
      dates_expected_missed: 'attention',
      dates_unlinked: 'fine',
      critical_at_risk: 'late',
      finish_after_contract: 'late',
      dependencies_late: 'no_data',
      duties_late: 'no_data',
    });
    const expected = by.schedule!.checks.find((c) => c.key === 'dates_expected_missed')!;
    expect(expected.items.map((i) => [i.name, i.expected, i.date])).toEqual([
      ['Integration complete', '2027-05-30', '2027-04-30'],
      ['Production environment ready', '2027-05-30', '2027-05-13'],
      ['Release for user acceptance testing', '2027-07-11', '2027-06-15'],
      ['User acceptance testing complete', '2027-08-29', '2027-08-03'],
      ['Go-live', '2027-09-26', '2027-08-31'],
    ]);
    expect(by.finance!.attention).toBe(1);
    expect(states('finance')).toMatchObject({ forecast_over: 'late', lines_over: 'fine' });
    // Qamar Health Cluster has been silent since 17 February 2027, but the review it owes waits for our two late designs, so it has not gone quiet (docs/foresight.md section 8.2).
    expect(by.stakeholders!.attention).toBe(1);
    expect(states('stakeholders')).toMatchObject({ owed_to_client_at_risk: 'late', parties_quiet: 'fine' });
    // All of them are among the five late everywhere else, so none is told as at risk.
    const told = (['schedule', 'stakeholders'] as const).flatMap((d) => by[d]!.checks.filter((c) => /at_risk$/.test(c.key)).map((c) => [c.key, c.items.map((i) => !!i.late)]));
    expect(told).toEqual([
      ['critical_at_risk', [true, true, true, true]],
      ['owed_to_client_at_risk', [true]],
    ]);
    expect(by.stakeholders!.noData).toBe(3);
    expect(states('resources')).toMatchObject({ unassigned: 'fine', accountability: 'no_data' });
    // Sami and Tariq on the planned days, and Yousef, whose late design document still needs four days on top of the integration work.
    expect(by.resources!.checks.find((c) => c.key === 'over_capacity')!.count).toBe(3);
    expect(by.risk!.tooLittleData).toBe(true);
  });

  it('no report composed for any audience it allows, and no export of one in any format, holds a ring (section 1, item 17)', { timeout: 240_000 }, async () => {
    // What only Project health says, in both languages: its name and headings, and what it says of an area's state.
    const ringWords = [en, ar].flatMap((m) => {
      const h = m.healthPage;
      // `also` only adds "2 to watch" to what `missed` says, too few words to be told apart from a report's own.
      const measured = Object.entries(h.measured).flatMap(([key, of]) => (key === 'also' ? [] : typeof of === 'string' ? [of] : Object.values(of)));
      return [m.sponsor.report.pages.health, h.others, h.checked, ...measured, ...Object.values(h.inOrder)].map((w) => w.split(/\{\w+\}/).map((piece) => piece.trim()).sort((a, b) => b.length - a.length)[0]!).filter((w) => w.length > 3);
    });
    const held = (text: string) => ringWords.filter((w) => text.includes(w));
    const cases = REPORT_KINDS.flatMap((kind) => REPORT_KIND_INFO[kind].audiences.map((audience) => ({ kind, audience })));
    for (const { kind, audience } of cases) {
      const milestoneTaskId = kind === 'milestone_closure' && audience === 'client' ? planId('m2') : null;
      const { id } = await api('layla').reports.create.mutate({ projectId: P, kind, audience, language: 'both', milestoneTaskId });
      const docs = await withContext(createDb(pools.app), { userId: DEMO.users.layla.id, orgId: DEMO.org }, async (tx) => {
        const row = (await readReport(tx, id))!;
        const content = FrozenReportContent.parse(row.content);
        // No chart but the forecast, the budget, the milestones and the risk map: the rings have no drawing in a report.
        for (const part of content.blocks.flatMap((b) => b.parts)) if (part.type === 'chart') expect(['forecast', 'budget', 'milestones', 'risk_map'], `${kind} for ${audience}`).toContain(part.chart.en?.kind ?? part.chart.ar?.kind);
        expect(held(JSON.stringify(content)), `${kind} for ${audience}`).toEqual([]);
        const facts = await reportFacts(tx, row, '2027-03-10');
        return (['en', 'ar', 'both'] as const).map((language) => ({ language, doc: reportDocument(content, facts, language, null) }));
      });
      for (const { language, doc } of docs) {
        for (const format of ['pdf', 'docx', 'pptx'] as const) {
          const file = await renderReport(doc, format, built.pdf);
          // A PDF is printed from the page Chromium laid out; a Word or PowerPoint file is its package's parts.
          const text = format === 'pdf' ? file.html! : Object.values(unzipSync(file.bytes)).map((part) => strFromU8(part)).join('\n');
          expect(held(text), `${kind} for ${audience}, ${format}, ${language}`).toEqual([]);
        }
      }
    }
  });

  it('the trend’s route answers Layla and Hana, and refuses Yousef, Omar, Salma and an observer', async () => {
    for (const who of ['layla', 'hana'] as const) expect(await api(who).status.trend.query({ projectId: P })).toMatchObject({ checkins: 5, weeks: 2, enough: false, points: [] });
    for (const who of ['yousef', 'omar', 'salma', 'observer'] as const) {
      await expect(api(who).status.trend.query({ projectId: P }), who).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
  });

  it('the warning answers the managers alone, and guests read no status', async () => {
    for (const who of ['omar', 'yousef', 'observer'] as const) await expect(api(who).status.warning.query({ projectId: P }), who).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    for (const who of ['salma', 'rami'] as const) await expect(read(who), who).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });
});

describe('the pinned date moved one working day at a time', () => {
  const DAYS = ['2027-03-10', '2027-03-11', '2027-03-14', '2027-03-15', '2027-03-16', '2027-03-17', '2027-03-18', '2027-03-21', '2027-03-22', '2027-03-23', '2027-03-24'];
  const seen: Record<string, { day: string; status: string; shown: string | null; since: string; first: string[]; omarReasons: string[]; laylaBuilding: string[]; laylaReasons: string[] }[]> = { seed: [], cost: [], corrected: [] };
  const warnings: Record<string, string | null> = {};

  it('reads every project as Layla and as Omar on each day, the two always the same', async () => {
    const correctedCost = async () => {
      const page = await api('layla').budget.page.query({ projectId: CORRECTED.project });
      const cost = page.costs.find((c) => c.id === CORRECTED.cost)!;
      await api('layla').budget.updateCost.mutate({
        id: cost.id,
        version: cost.version,
        cost: { lineId: CORRECTED.line, amountMinor: String(CORRECTED.correctedMinor), incurredOn: '2027-02-28', description: 'Booking pages, February, corrected', reference: null },
      });
    };
    for (const day of DAYS) {
      env.ALMODEER_TODAY = day;
      // The correction is made through the server on Tuesday 23 March 2027, after 9 working days.
      if (day === '2027-03-23') await correctedCost();
      for (const [name, projectId] of [
        ['seed', P],
        ['cost', COST_HOLD.project],
        ['corrected', CORRECTED.project],
      ] as const) {
        const layla = await read('layla', projectId);
        const omar = await read('omar', projectId);
        const first = (v: typeof omar) => v.first.flatMap((of) => keys(of.reasons));
        expect({ day, name, status: omar.status, shown: omar.shown, since: omar.since, updated: omar.updated, first: first(omar) }).toEqual({ day, name, status: layla.status, shown: layla.shown, since: layla.since, updated: layla.updated, first: first(layla) });
        expect(omar.building, `${day} ${name}`).toEqual([]);
        seen[name]!.push({ day, status: layla.status, shown: layla.shown, since: layla.since, first: first(layla), omarReasons: keys(omar.reasons), laylaBuilding: keys(layla.building), laylaReasons: keys(layla.reasons) });
      }
      const w = await api('layla').status.warning.query({ projectId: P });
      warnings[day] = w?.worse ? warned(day, w) : null;
      if (day === '2027-03-15') {
        // Jabal Sahr, last read on 10 March: Clinic list loaded, due Sunday 14 March, counts from the day after it, and the warning is gone.
        const jsb = await read('omar', JABAL_SAHR.project);
        expect({ status: jsb.status, since: jsb.since, reasons: keys(jsb.reasons) }).toEqual({ status: 'at_risk', since: '2027-03-15', reasons: ['contract_date_missed'] });
        expect((await read('layla', JABAL_SAHR.project)).status).toBe('at_risk');
        expect((await api('layla').status.warning.query({ projectId: JABAL_SAHR.project }))?.worse ?? null).toBeNull();
      }
    }
  }, 240_000);

  it('on the seed, both read At risk through Tuesday 23 March, the likely finish under the managers’ “Not counting yet” only, and Off track on Wednesday 24 March', () => {
    for (const s of seen.seed!.slice(0, -1)) {
      expect({ day: s.day, status: s.status, since: s.since, omar: s.omarReasons }).toEqual({ day: s.day, status: 'at_risk', since: '2027-03-08', omar: ['contract_date_missed'] });
      expect(s.laylaBuilding, s.day).toEqual(['likely_after_contract', 'cost_forecast_over']);
    }
    const last = seen.seed!.at(-1)!;
    expect(last).toMatchObject({ day: '2027-03-24', status: 'off_track', since: '2027-03-24', laylaBuilding: [] });
    // The cost reason applies the same day.
    expect(last.omarReasons).toEqual(['likely_after_contract', 'contract_date_missed', 'cost_forecast_over']);
  });

  it('warns Layla from Wednesday 17 March of Off track on 24 March, and not before', () => {
    expect(warnings['2027-03-10']).toBeNull();
    expect(warnings['2027-03-16']).toBeNull();
    expect(warnings['2027-03-17']).toBe('Off track from 24 March, unless the likely finish comes back to 31 August or earlier.');
  });

  it('on the cost fixture, which had no status before the cost built up, both read none through 23 March, with that reason, and At risk from Wednesday 24 March', () => {
    for (const s of seen.cost!.slice(0, -1)) expect({ day: s.day, shown: s.shown, first: s.first, building: s.laylaBuilding }).toEqual({ day: s.day, shown: null, first: ['cost_forecast_over'], building: [] });
    expect(seen.cost!.at(-1)).toMatchObject({ status: 'at_risk', since: '2027-03-24', omarReasons: ['cost_forecast_over'] });
  });

  it('corrected on 23 March after 9 working days, the cost fixture reads On track at once on both screens, and never At risk', () => {
    for (const s of seen.corrected!) expect({ day: s.day, status: s.status, shown: s.shown, first: s.first }).toEqual({ day: s.day, status: 'on_track', ...(s.day < '2027-03-23' ? { shown: null, first: ['cost_forecast_over'] } : { shown: 'on_track', first: [] }) });
    expect(seen.corrected!.filter((s) => s.shown).map((s) => s.since)).toEqual(['2027-03-23', '2027-03-23']);
    expect(seen.corrected!.find((s) => s.day === '2027-03-23')!.laylaBuilding).toEqual([]);
  });

  it('recording Salma Rahman’s acceptance of Solution design accepted clears its reason at once, recorded by the change itself', async () => {
    const layla = api('layla');
    const delivery = await layla.acceptance.deliver.mutate({ taskId: planId('m2'), deliveredOn: '2027-03-24', reviewRuleId: null, payFactId: null });
    const shared = await layla.acceptance.share.mutate({ id: delivery.id, version: delivery.version });
    await api('salma').acceptance.answer.mutate({ id: delivery.id, version: shared.version, projectId: P, accept: true, note: null });
    // Nobody has read the status since: the change itself ran the rule and recorded what it found.
    const latest = (await owner.query('select status, reasons from status_snapshot where project_id = $1 order by computed_at desc, id desc limit 1', [P])).rows[0];
    expect(keys(latest.reasons)).not.toContain('contract_date_missed');
    const omar = await read('omar');
    expect(keys(omar.reasons)).toEqual(['likely_after_contract', 'cost_forecast_over']);
    expect(omar.status).toBe('off_track');
  });
});


describe('the project’s confidence trend, once a third week holds a check-in', () => {
  it('Layla records Dana Yassin’s answer on 10 March 2027, still at risk, and the line reads 0, 0, 1 and 1', async () => {
    const before = env.ALMODEER_TODAY;
    env.ALMODEER_TODAY = '2027-03-10';
    try {
      const layla = api('layla');
      await layla.commitments.checkIn.mutate({ projectId: P, taskId: planId('ux'), personId: DEMO.people.dana, confidence: 'at_risk' });
      const trend = await layla.status.trend.query({ projectId: P });
      expect({ checkins: trend.checkins, weeks: trend.weeks, enough: trend.enough }).toEqual({ checkins: 6, weeks: 3, enough: true });
      expect(trend.points.map((p) => p.count)).toEqual([0, 0, 1, 1]);
      // Counts only: no task, person or check-in behind a point.
      expect(Object.keys(trend.points[0]!).sort()).toEqual(['count', 'weekOf']);
      // Done today, ahead of the finish the plan gives it, it leaves the count today.
      const plan = await layla.plan.get.query({ projectId: P });
      const ahead = plan.tasks.find((t) => t.name === 'Integrate with the hospital information system')!;
      expect(ahead.finish > '2027-03-10').toBe(true);
      await layla.commitments.checkIn.mutate({ projectId: P, taskId: ahead.id, personId: DEMO.people.sami, confidence: 'will_miss' });
      expect((await layla.status.trend.query({ projectId: P })).points.at(-1)!.count).toBe(2);
      const { version } = (await layla.plan.get.query({ projectId: P })).tasks.find((t) => t.id === ahead.id)!;
      await layla.tasks.updateProgress.mutate({ taskId: ahead.id, version, status: 'done' });
      expect((await layla.status.trend.query({ projectId: P })).points.at(-1)!.count).toBe(1);
    } finally {
      env.ALMODEER_TODAY = before;
    }
  });
});
