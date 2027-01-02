/**
 * The portfolio (docs/closure-and-portfolio.md section 6; gate items 24 to 26 and 29 to 31), on the demo
 * as `pnpm db:seed` leaves it on Wednesday 10 March 2027: the Qamar patient portal, Wadi Ghaim refill
 * app and Qamar lab results app with its benefits. Who reads it, the list worst first with each project's
 * finish against its contract date, a project's page in counts, closure and benefits among them (Phase
 * 5's join), the filters, the figures kept under what they were worked out from, the export, and the
 * Archived view's benefits once QLR is archived. The privacy proofs are in portfolio-privacy.test.ts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readPdf, readXlsx } from '@almodeer/documents';
import { datedCommitments, portfolioStatus, SHOWN_STATUSES, stateCounts } from '@almodeer/domain';
import { closureLines, portfolioBenefitsLine } from '@almodeer/i18n';
import { DEMO } from '@almodeer/db';
import { refusal } from './new-project-setup';
import { playedPortfolio, type PlayedPortfolio, type Who } from './portfolio-setup';

let p: PlayedPortfolio;

beforeAll(async () => {
  p = await playedPortfolio();
}, 600_000);

afterAll(async () => {
  await p?.close();
});

const LEADERS: Who[] = ['faris', 'maha', 'noura'];
const NOT_LEADERS: Who[] = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'lina'];

describe('who reads the portfolio (gate item 24)', () => {
  it('the owner, the admin and the portfolio lead read it; Layla, Hana, Yousef, Omar, Salma, Rami and Lina are refused every route', async () => {
    for (const who of LEADERS) expect([who, (await p.api(who).portfolio.list.query()).rows.length]).toEqual([who, 3]);
    for (const who of NOT_LEADERS) {
      expect([who, await refusal(p.api(who).portfolio.list.query())]).toEqual([who, { code: 'FORBIDDEN', message: 'notAllowed' }]);
      expect([who, (await refusal(p.api(who).portfolio.project.query({ projectId: p.ids.qpp }))).code]).toEqual([who, 'FORBIDDEN']);
      expect([who, (await refusal(p.api(who).portfolio.exportLink.mutate({ format: 'xlsx', language: 'en' }))).code]).toEqual([who, 'FORBIDDEN']);
    }
  });
});

describe('the list, worst first, and each finish against its contract date (gate item 25)', () => {
  it('orders the projects as the sponsor’s list does, with their status, likely finish or done day, and contract date', async () => {
    const { rows, total, today } = await p.api('noura').portfolio.list.query();
    expect(today).toBe('2027-03-10');
    expect(total).toBe(3);
    expect(rows.map((r) => [r.code, r.status, r.since, r.likely, r.doneOn, r.contract, r.needsManager])).toEqual([
      ['QPP', 'at_risk', '2027-03-08', '2027-12-08', null, '2027-08-31', false],
      // Qamar lab results app is on track, and its contract date is the nearest, so it comes before Wadi Ghaim refill app. Its key
      // date's milestone, Go-live, was done on 28 October 2026, the day it was delivered, and its finish is that day: not the day Qamar
      // accepted it, and never the 30 April 2026 the Schedule planned (E144 and E164). It reads Finished. A finish after the contract
      // date stopped counting on the day it was delivered (E168), so 5 working days later, on 4 November, it was on track.
      ['QLR', 'on_track', '2026-11-04', '2026-10-28', '2026-10-28', '2026-09-30', false],
      ['WGR', 'on_track', '2026-12-31', '2027-07-15', null, '2027-07-29', false],
    ]);
  });

  it('carries each row’s counts for the desktop’s columns, and no budget', async () => {
    const { rows } = await p.api('faris').portfolio.list.query();
    const qpp = rows.find((r) => r.code === 'QPP')!;
    expect(qpp.counts).toMatchObject({ commitmentsOverdue: 5, commitmentsLandLate: 1, decisionsOpen: 2 });
    // No risk is confirmed on the seed alone, so none is counted as needing attention or not.
    expect('risksNeedAttention' in qpp.counts!).toBe(false);
    for (const r of rows) expect(Object.keys(r.counts!).some((k) => k.startsWith('budget'))).toBe(false);
  });
});

describe('each project’s finish in the project menu, for those who lead the organisation', () => {
  it('has the word and since when for a project they have no role in, and never where it is likely to finish', async () => {
    for (const who of LEADERS) {
      const finishes = await p.api(who).status.finishes.query();
      expect([who, finishes.length]).toEqual([who, 3]);
      expect([who, finishes.find((f) => f.projectId === p.ids.qpp)]).toEqual([who, { projectId: p.ids.qpp, contract: '2027-08-31', status: 'at_risk', since: '2027-03-08', finish: null, live: { done: false, on: null }, inContract: true }]);
      // They read no forecast, and still read that a project went live, and the day.
      expect([who, finishes.find((f) => f.projectId === p.ids.qlr)]).toMatchObject([who, { contract: '2026-09-30', finish: null, live: { done: true, on: '2026-10-28' } }]);
    }
  });
});

describe('a finished project in the portfolio (E144)', () => {
  it('QLR reads its done day against its contract date, Finished, updated when its status last changed', async () => {
    const qlr = await p.api('noura').portfolio.project.query({ projectId: p.ids.qlr });
    // The status rule's finish is the done day, never the Schedule's planned 30 April 2026; the row and the word agree.
    expect(qlr.row).toMatchObject({ status: 'on_track', since: '2026-11-04', likely: '2026-10-28', doneOn: '2026-10-28', contract: '2026-09-30' });
    expect(portfolioStatus(qlr.row)).toBe('finished');
    expect(qlr.today).toBe('2027-03-10');
    // "Last changed" is when its status, finish or reasons last changed: the snapshot of 10 November 2026, which already holds the
    // done day as its finish, read on 10 March 2027 with nothing changed since.
    expect(qlr.row.updated?.on).toBe('2026-11-10');
  });
});

describe('a project in the portfolio, in counts (gate item 26)', () => {
  it('QPP: its status, finish, commitments by their dates, entries, decisions, stage and readiness, budget, and who to ask', async () => {
    const qpp = await p.api('noura').portfolio.project.query({ projectId: p.ids.qpp });
    expect(qpp.row).toMatchObject({ name: 'Qamar patient portal', status: 'at_risk', since: '2027-03-08', likely: '2027-12-08', contract: '2027-08-31', stage: 'initiating' });
    expect(qpp.row.updated?.on).toBe('2027-03-10');
    // By their dates alone: 5 late, past their due date, 3 of them only waiting, and 3 at risk (1 the plan lands late, 2 behind) of 24 open, 4 done. The
    // commitment planned to land late is due on a day still to come, so it is not among the late, as on Commitments.
    expect(datedCommitments(qpp.row.counts!)).toEqual({ done: 4, onTime: 16, atRisk: 3, late: 5, lateWaiting: 3, unlinked: 0, open: 24 });
    const own = await p.api('layla').commitments.list.query({ projectId: p.ids.qpp });
    expect(own.commitments.filter((c) => !c.kept && c.overdue)).toHaveLength(5);
    // Three of the five only wait for the two that are late by themselves, as Run tells its manager.
    expect(own.commitments.filter((c) => !c.kept && c.overdue && c.heldUp)).toHaveLength(3);
    // The two decisions asked of the sponsor, due 15 and 24 March 2027.
    expect([qpp.row.counts!.decisionsOpen, qpp.row.counts!.decisionsPastDecideBy]).toEqual([2, 0]);
    // On the seed alone no register entry is confirmed.
    expect(qpp.row.counts!.entriesConfirmed).toBe(0);
    expect([qpp.row.counts!.readyNow, qpp.row.counts!.readyTotal]).toEqual([1, 5]);
    // The three totals the sponsor reads, in halalas.
    expect(qpp.budget).toEqual({ currency: 'SAR', digits: 2, spentMinor: 40_650_000n, workDoneMinor: 37_440_000n, forecastMinor: 390_865_385n });
    expect(qpp.manager).toBe('Layla Haddad');
    // Phase 5's join: in Starting up with no pack, and on the seed alone no benefit confirmed.
    expect(closureLines('en', qpp.row.counts!)).toEqual({ work: '0 of 4 done', packs: 'None given yet' });
    expect([qpp.row.benefits, portfolioBenefitsLine('en', qpp.row.benefits)]).toEqual([[], 'No benefit confirmed yet.']);
  });

  it('QLR: done after its contract date, its lessons confirmed, closing readiness, no budget; WGR: nothing late', async () => {
    const qlr = await p.api('maha').portfolio.project.query({ projectId: p.ids.qlr });
    expect(qlr.row).toMatchObject({ stage: 'closing', doneOn: '2026-10-28', contract: '2026-09-30' });
    expect(qlr.row.counts).toMatchObject({ commitmentsOpen: 0, commitmentsDone: 5, lessonsConfirmed: 4, entriesConfirmed: 4, readyNow: 2, readyTotal: 4, decisionsOpen: 0 });
    expect([qlr.budget, qlr.manager]).toEqual([null, 'Hana Aziz']);
    // Phase 5's join: closure work is Closing's readiness, 2 of 4 before any pack, and its benefits by state, as the Benefits page counts them.
    expect(qlr.row.counts).toMatchObject({ closureDone: 2, closureTotal: 4, packsSent: 0, packsAnswered: 0, packsAccepted: 0 });
    expect(closureLines('en', qlr.row.counts!)).toEqual({ work: '2 of 4 done', packs: 'None given yet' });
    expect(portfolioBenefitsLine('en', qlr.row.benefits)).toBe('3 benefits: 1 met, 1 short of its target, 1 too early to say.');
    const page = await p.api('hana').benefits.list.query({ projectId: p.ids.qlr });
    expect(qlr.row.benefits).toEqual(stateCounts(page.benefits.map((b) => b.state)));
    const wgr = await p.api('faris').portfolio.project.query({ projectId: p.ids.wgr });
    expect(datedCommitments(wgr.row.counts!)).toEqual({ done: 19, onTime: 5, atRisk: 0, late: 0, lateWaiting: 0, unlinked: 0, open: 5 });
    expect([wgr.row.counts!.readyNow, wgr.row.counts!.readyTotal, wgr.manager]).toEqual([2, 6, 'Layla Haddad']);
    expect(wgr.row.benefits).toEqual([]);
  });

  it('refuses a project of another organisation, and an unknown one, as not found', async () => {
    expect((await refusal(p.api('noura').portfolio.project.query({ projectId: '01a2309f-0000-7000-8000-000000000002' }))).code).toBe('NOT_FOUND');
  });
});

describe('the filters: stage, status, client and how the work runs, and none by person (gate item 29)', () => {
  it('filters and offers only what the projects hold', async () => {
    const api = p.api('noura');
    const codes = async (input: Parameters<typeof api.portfolio.list.query>[0]) => (await api.portfolio.list.query(input)).rows.map((r) => r.code);
    expect(await codes({ stage: 'closing' })).toEqual(['QLR']);
    expect(await codes({ status: 'at_risk' })).toEqual(['QPP']);
    // A finished project is filtered as it shows, finished, never as on track (E144).
    expect(await codes({ status: 'finished' })).toEqual(['QLR']);
    expect(await codes({ status: 'on_track' })).toEqual(['WGR']);
    expect(await codes({ status: 'none' })).toEqual([]);
    expect(await codes({ client: 'Qamar Health Cluster' })).toEqual(['QPP', 'QLR']);
    expect(await codes({ approach: 'mixed' })).toEqual(['WGR']);
    const { options } = await api.portfolio.list.query();
    // A status is offered only where a project holds it (Phase 5's screen review): no project is off track.
    expect(options).toEqual({ stages: ['initiating', 'closing'], clients: ['Qamar Health Cluster', 'Wadi Ghaim Pharmacies'], approaches: ['step_by_step', 'mixed'], statuses: ['on_track', 'at_risk', 'finished'] });
    // The input knows no filter by person: one is refused before anything is read.
    expect((await refusal(api.portfolio.list.query({ manager: 'Layla Haddad' } as never))).code).toBe('BAD_REQUEST');
  });
});

describe('how the figures are kept (section 6.4)', () => {
  it('a second read with nothing changed works nothing out again; a new day works them out afresh', async () => {
    const kept = async () => (await p.owner.query<{ code: string; at: Date; on: string }>('select p.code, f.worked_out_at as at, f.computed_on::text as on from portfolio_figures f join project p on p.id = f.project_id where p.org_id = $1 order by p.code', [DEMO.org])).rows;
    await p.api('noura').portfolio.list.query();
    const before = await kept();
    expect(before.map((r) => [r.code, r.on])).toEqual([['QLR', '2027-03-10'], ['QPP', '2027-03-10'], ['WGR', '2027-03-10']]);
    await p.api('faris').portfolio.list.query();
    expect(await kept()).toEqual(before);
    p.day('2027-03-11');
    try {
      await p.api('noura').portfolio.list.query();
      const after = await kept();
      expect(after.map((r) => r.on)).toEqual(['2027-03-11', '2027-03-11', '2027-03-11']);
      expect(after.every((r, i) => r.at > before[i]!.at)).toBe(true);
    } finally {
      p.day('2027-03-10');
    }
  });
});

describe('the export (gate item 31)', () => {
  async function download(format: 'xlsx' | 'pdf', language: 'en' | 'ar'): Promise<Uint8Array> {
    const { url } = await p.api('noura').portfolio.exportLink.mutate({ format, language });
    const res = await p.built.app.fetch(new Request(`http://localhost:8787${url}`));
    expect([format, language, res.status]).toEqual([format, language, 200]);
    return new Uint8Array(await res.arrayBuffer());
  }

  it('in Excel, one row per project with its counts, headed “Internal”, in English and Arabic', async () => {
    for (const language of ['en', 'ar'] as const) {
      const read = readXlsx(await download('xlsx', language));
      if (!read.ok) throw new Error('unreadable');
      const text = (v: (typeof read.sheets)[number]['rows'][number][number]['value']) => (v === null ? '' : typeof v === 'object' ? v.date : String(v));
      const rows = read.sheets[0]!.rows.map((r) => r.map((c) => text(c.value)));
      expect(rows[0]![0]).toBe(language === 'en' ? 'Internal' : 'داخلي');
      expect(rows[1]![0]).toContain('Sarab Systems');
      const header = rows[3]!;
      const body = rows.slice(4).filter((r) => r.some((c) => c !== ''));
      expect(body.map((r) => r[1])).toEqual(['QPP', 'QLR', 'WGR']);
      const qpp = Object.fromEntries(header.map((h, i) => [h, body[0]![i]]));
      const late = language === 'en' ? 'Late by their dates' : 'فات موعدها';
      expect(qpp[late]).toBe('5');
      expect(qpp[language === 'en' ? 'At risk by their dates' : 'معرّضة للخطر بحسب مواعيدها']).toBe('3');
      // Phase 5's join: closure work, the packs and the benefits by state, as counts.
      const qlr = Object.fromEntries(header.map((h, i) => [h, body[1]![i]]));
      const h = language === 'en' ? { work: 'Closure work done', sent: 'Closure packs given', benefits: 'Benefits', realised: 'Met', short: 'Short of their target' } : { work: 'أعمال إغلاق منجزة', sent: 'حزم إغلاق مُسلَّمة', benefits: 'المنافع', realised: 'تحققت', short: 'دون المستهدف' };
      expect([qlr[h.work], qlr[h.sent], qlr[h.benefits], qlr[h.realised], qlr[h.short]]).toEqual(['2', '0', '3', '1', '1']);
    }
  });

  it('in PDF, headed “Internal”, in English and Arabic', async () => {
    for (const language of ['en', 'ar'] as const) {
      const read = await readPdf(await download('pdf', language));
      if (!('paragraphs' in read)) throw new Error('unreadable');
      const text = read.paragraphs.map((x) => x.text).join('\n');
      expect(text).toContain(language === 'en' ? 'Internal' : 'داخلي');
      for (const code of ['QPP', 'QLR', 'WGR']) expect([language, code, text.includes(code)]).toEqual([language, code, true]);
    }
  });

  it('refuses a link signed for someone who no longer leads the organisation', async () => {
    const { url } = await p.api('noura').portfolio.exportLink.mutate({ format: 'xlsx', language: 'en' });
    await p.owner.query("update membership set role = 'member' where user_id = (select id from app_user where email = 'noura@sarab.example')");
    try {
      expect((await p.built.app.fetch(new Request(`http://localhost:8787${url}`))).status).toBe(403);
    } finally {
      await p.owner.query("update membership set role = 'portfolio_lead' where user_id = (select id from app_user where email = 'noura@sarab.example')");
    }
  });
});

describe('benefits across the organisation, in the Archived view (gate item 30)', () => {
  it('lists QLR, once archived, with its benefits counted by state, and the count moves once Omar records a value on the archived project', async () => {
    p.day('2027-04-02');
    try {
      await p.api('hana').archive.archive.mutate({ projectId: p.ids.qlr, note: 'Handed over; closing the project.' });
      const archived = async () => (await p.api('noura').retention.archived.query()).projects.find((x) => x.id === p.ids.qlr)!;
      expect(portfolioBenefitsLine('en', (await archived()).benefits)).toBe('3 benefits: 1 met, 1 short of its target, 1 too early to say.');
      expect(portfolioBenefitsLine('ar', (await archived()).benefits).replace(/[\u2066-\u2069]/g, '')).toBe('3 منافع: منفعة واحدة تحققت، ومنفعة واحدة دون المستهدف، ومنفعة واحدة من السابق لأوانه الحكم عليها.');
      // QLR leaves the active portfolio.
      expect((await p.api('noura').portfolio.list.query()).rows.map((r) => r.code)).toEqual(['QPP', 'WGR']);
      // Omar records B1's March value, below its target of 1,500: B1 meets it.
      await p.api('omar').benefits.recordValue.mutate({ id: p.benefits.B1, kind: 'value', for: '2027-03-31', value: '1450', fromWords: 'Qamar’s call centre report for March 2027' });
      expect(portfolioBenefitsLine('en', (await archived()).benefits)).toBe('3 benefits: 1 met, 1 reached its target, 1 too early to say.');
      // The owner and the admin read the same; the archived project's own Benefits page agrees.
      for (const who of ['faris', 'maha'] as const) expect([who, (await p.api(who).retention.archived.query()).projects.find((x) => x.id === p.ids.qlr)!.benefits]).toEqual([who, (await archived()).benefits]);
      const page = await p.api('hana').benefits.list.query({ projectId: p.ids.qlr });
      expect((await archived()).benefits).toEqual(stateCounts(page.benefits.map((b) => b.state)));
    } finally {
      p.day('2027-03-10');
    }
  });
});

describe('a project with no plan', () => {
  it('has no status yet, in the portfolio and in the project menu, however long ago its contract date passed', async () => {
    const { projectId } = await p.api('layla').newProject.create.mutate({ name: 'Clinic signs', code: 'CLS', client: null, ourParty: null, startsOn: '2026-10-01', finishesOn: '2026-12-16', template: 'blank', approach: 'step_by_step', managerId: null, clientPart: 'our_side', people: [], language: 'en' });
    const { row } = await p.api('noura').portfolio.project.query({ projectId });
    expect(row).toMatchObject({ status: null, since: null, planned: false, contract: '2026-12-16', likely: null, doneOn: null, needsManager: false, figuresFailed: false });
    expect(row.counts).toMatchObject({ commitmentsOpen: 0, commitmentsDone: 0 });
    const { rows, options } = await p.api('noura').portfolio.list.query({ status: 'none' });
    // The filter offers the words that the projects have, and after them that there is none yet.
    const words = (await p.api('noura').portfolio.list.query()).rows.map((r) => r.status && portfolioStatus(r));
    expect([rows.map((r) => r.code), options.statuses]).toEqual([['CLS'], [...SHOWN_STATUSES.filter((s) => words.includes(s)), 'none']]);
    expect((await p.api('noura').portfolio.list.query({ status: 'on_track' })).rows.map((r) => [r.code, r.planned])).toEqual([['WGR', true]]);
    // Nothing is recorded, so no area of its health is in order: each says that too little is known.
    const { rings } = await p.api('layla').status.health.query({ projectId });
    expect(rings.map((r) => [r.domain, r.tooLittleData])).toEqual(['governance', 'scope', 'schedule', 'finance', 'stakeholders', 'resources', 'risk'].map((d) => [d, true]));
    // The manager's own menu and the leaders' say the same of it.
    for (const who of ['layla', 'noura'] as const) expect([who, (await p.api(who).status.finishes.query()).find((f) => f.projectId === projectId)]).toMatchObject([who, { contract: '2026-12-16', status: null, since: null }]);
  });
});
