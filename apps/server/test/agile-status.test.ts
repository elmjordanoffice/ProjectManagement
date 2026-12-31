/**
 * How work in sprints joins the rest (docs/delivery-and-agile.md section 17; section 1.1, items 10 and
 * 16 to 20): Wadi Ghaim refill app and its slow fixture, played day by day through the server's routes,
 * which run the status rule after each change on the day played, and Wadi Ghaim's ceremonies played
 * through the routes. The status is read as Layla Haddad and as Omar Saleh with the pinned date moved
 * one working day at a time, always the same; the rule for work in sprints applies to a project whose work
 * runs in sprints, and the Qamar patient portal keeps the other. Then the five ring checks, the three
 * report blocks, "Since you last looked", the four readiness keys and the custom reports' version 2.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, DEMO, sql, withContext, type Db } from '@almodeer/db';
import { STATUS_RULE, STATUS_RULE_SPRINTS } from '@almodeer/domain';
import { agileSinceLineText, aheadSaid, sinceLineText, type ReasonForWords } from '@almodeer/i18n';
import { burndownSvg, burnupSvg, velocitySvg } from '@almodeer/charts';
import { readDocxLayout } from '@almodeer/documents';
import { FrozenReportContent } from '@almodeer/domain';
import { burndownWordsOf, velocityWordsOf } from '@almodeer/i18n';
import { reportDocument } from '../src/delivery/document';
import { readReport, reportFacts } from '../src/delivery/load';
import { renderReport } from '../src/exports/report';
import { CHART_WIDTH } from '../src/exports/reportCharts';
import type { WadiGhaimIds } from '../scripts/wadi-ghaim';
import { playedWadiGhaim, type Played, type Who } from './wadi-ghaim-setup';

let t: Played;
const api = (who: Who) => t.api(who);
let wg: WadiGhaimIds;
let slow: WadiGhaimIds;
let db: Db;
beforeAll(async () => {
  // Wadi Ghaim and its slow fixture, played through the routes, with Wadi Ghaim's ceremonies: the reviews and retrospectives of Sprints 1 to 3 and the stand-up of 9 March.
  t = await playedWadiGhaim({ ceremonies: true, slow: true, seededStatus: true });
  wg = t.wg;
  slow = t.slow!;
  db = createDb(t.pools.app);
}, 600_000);

afterAll(async () => {
  await t?.close();
});

const read = (who: Who, projectId: string) => api(who).status.read.query({ projectId });
const keys = (rs: readonly { key: string }[]) => rs.map((r) => r.key);

describe('Wadi Ghaim refill app on 10 March 2027', () => {
  it('reads On track for Layla and for Omar, the same, at the version of the rule for work in sprints', async () => {
    t.day('2027-03-10');
    const layla = await read('layla', wg.project);
    const omar = await read('omar', wg.project);
    for (const v of [layla, omar]) {
      expect(v).toMatchObject({ status: 'on_track', reasons: [], rule: { version: STATUS_RULE_SPRINTS.version, since: STATUS_RULE_SPRINTS.since } });
    }
    expect(omar.since).toBe(layla.since);
    expect(layla.building).toEqual([]);
  });

  it('is likely to finish on 15 July 2027, 10 working days before the contract date, 29 July 2027 (Clause 3.4)', async () => {
    const layla = await read('layla', wg.project);
    expect(layla.forecast).toMatchObject({ case: 'range', likely: '2027-07-15', contract: { date: '2027-07-29', source: 'Clause 3.4' }, against: { side: 'before', workingDays: 10 } });
    expect(layla.forecast!.agile).toMatchObject({ method: 'mixed', tooEarly: [] });
    expect(layla.forecast!.agile!.releases.map((r) => [r.number, r.done, r.scope, r.likely])).toEqual([
      [1, 60, 96, '2027-04-22'],
      [2, 0, 60, '2027-06-03'],
    ]);
    expect(layla.forecast!.agile!.releases[0]!.perSprint).toBe(16);
  });

  it('keeps the Qamar patient portal at the version for work step by step, its status unchanged', async () => {
    const qamar = await read('layla', DEMO.project);
    expect(qamar).toMatchObject({ status: 'at_risk', since: '2027-03-08', rule: { version: STATUS_RULE.version } });
    expect(qamar.forecast!.agile).toBeNull();
  });
});

describe('the slow fixture, read day by day', () => {
  const DAYS = ['2027-02-25', '2027-02-28', '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-07', '2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-03-14', '2027-03-15'];
  const seen: { day: string; status: string; shown: string | null; since: string; building: string[]; reasons: string[]; likely: string | null; warning: string | null }[] = [];

  it('reads the same for Layla and Omar on each working day from 25 February to 15 March', async () => {
    for (const day of DAYS) {
      t.day(day);
      const layla = await read('layla', slow.project);
      const omar = await read('omar', slow.project);
      const same = (v: typeof omar) => ({ day, status: v.status, shown: v.shown, since: v.since, updated: v.updated, reasons: keys(v.reasons) });
      expect(same(omar)).toEqual(same(layla));
      expect([omar.building, omar.first, layla.first], day).toEqual([[], [], []]);
      const w = await api('layla').status.warning.query({ projectId: slow.project });
      const toWords = (r: (typeof layla.reasons)[number]) => r as unknown as ReasonForWords;
      seen.push({
        day,
        status: layla.status,
        shown: layla.shown,
        since: layla.since,
        building: keys(layla.building),
        reasons: keys(layla.reasons),
        likely: layla.forecast?.likely ?? null,
        warning: w?.worse ? aheadSaid({ locale: 'en', today: day }, { worse: { ...w.worse, reasons: w.worse.reasons.map(toWords) }, better: null }, { money: w.money })!.replaceAll('\u00a0', ' ') : null,
      });
    }
  }, 240_000);

  it('records the reason on 25 February, when Sprint 3 closed, and counts it from 11 March 2027', () => {
    const on = (day: string) => seen.find((s) => s.day === day)!;
    // On track had stood for more than ten working days by then, so the reason changes nothing before it counts (E24, E185).
    expect(on('2027-02-25')).toMatchObject({ shown: 'on_track', building: ['likely_after_contract'] });
    expect(on('2027-03-10')).toMatchObject({ shown: 'on_track', building: ['likely_after_contract'], likely: '2027-12-02' });
  });

  it('warns Layla on 10 March of Off track from Thursday 11 March 2027', () => {
    expect(seen.find((s) => s.day === '2027-03-10')!.warning).toBe('Off track from 11 March, unless the likely finish comes back to 29 July or earlier.');
  });

  it('reads Off track on both screens from 11 March', () => {
    for (const s of seen.filter((x) => x.day >= '2027-03-11')) expect({ day: s.day, status: s.status, since: s.since, reasons: s.reasons }).toEqual({ day: s.day, status: 'off_track', since: '2027-03-11', reasons: ['likely_after_contract'] });
  });
});

type Health = Awaited<ReturnType<ReturnType<typeof api>['status']['health']['query']>>;
const checksOf = (h: Health) => Object.fromEntries(h.rings.flatMap((r) => r.checks.map((c) => [c.key, { state: c.state, count: c.count, names: c.items.map((i) => i.name) }])));

describe('the health rings on a project with sprints (section 17.4)', () => {
  it('on Wadi Ghaim, every new check reads fine but the one item in the sprint with no acceptance criteria', async () => {
    t.day('2027-03-10');
    const checks = checksOf(await api('layla').status.health.query({ projectId: wg.project }));
    expect(checks.releases_after_due).toMatchObject({ state: 'fine' });
    expect(checks.items_unanswered).toMatchObject({ state: 'fine' });
    expect(checks.items_without_criteria).toEqual({ state: 'attention', count: 1, names: ['Pay on pick-up or online'] });
    expect(checks.columns_over_limit).toMatchObject({ state: 'fine' });
    expect(checks.sprints_unrecorded).toMatchObject({ state: 'fine' });
  });

  it('on the slow fixture, with no ceremonies kept, fire for the late releases, the unanswered items and the unrecorded sprints', async () => {
    const checks = checksOf(await api('layla').status.health.query({ projectId: slow.project }));
    expect(checks.releases_after_due).toMatchObject({ state: 'late', count: 2 });
    expect(checks.items_unanswered).toMatchObject({ state: 'attention' });
    expect(checks.sprints_unrecorded).toMatchObject({ state: 'attention', count: 3 });
  });

  it('fires for a column over its limit, as the board\u2019s and never against a person', async () => {
    const inReview = slow.columns.in_review;
    await withContext(db, { userId: DEMO.users.yousef.id, orgId: DEMO.org }, async (tx) => {
      await tx.execute(sql`select set_config('app.today', '2027-03-10', true)`);
      for (const key of ['s1a', 's2a', 's3c', 's3f']) {
        const v = (await tx.execute<{ version: number }>(sql`select version from plan_task where id = ${slow.items[key]}`)).rows[0]!.version;
        await tx.execute(sql`select * from app.move_item(${slow.items[key]}, ${inReview}, ${v})`);
      }
    });
    const checks = checksOf(await api('layla').status.health.query({ projectId: slow.project }));
    expect(checks.columns_over_limit).toEqual({ state: 'attention', count: 1, names: ['in_review'] });
  });

  it('leaves the Qamar patient portal\u2019s rings with step 3c\u2019s checks only, and Report \u2192 Health with no release card', async () => {
    const h = await api('layla').status.health.query({ projectId: DEMO.project });
    expect(Object.keys(checksOf(h))).not.toContain('items_without_criteria');
    expect(h.releases).toEqual([]);
    const w = await api('layla').status.health.query({ projectId: wg.project });
    expect(w.releases.map((r) => [r.number, r.forecast.likely, r.milestone?.due])).toEqual([
      [1, '2027-04-22', '2027-04-29'],
      [2, '2027-06-03', '2027-07-01'],
    ]);
  });

  it('answers the managers alone: Omar and Yousef are refused', async () => {
    for (const who of ['omar', 'yousef'] as const) await expect(api(who).status.health.query({ projectId: wg.project })).rejects.toThrow();
  });
});

describe('the report blocks of work in sprints (section 17.5)', () => {
  const blocksOf = async (kind: 'weekly_status' | 'monthly' | 'client_progress' | 'steering_pack', audience?: 'team' | 'sponsor' | 'client', partyId?: string) => {
    const made = await api('layla').reports.create.mutate({ projectId: wg.project, kind, audience, partyId, language: 'en' });
    const page = await api('layla').reports.get.query({ projectId: wg.project, id: made.id, locale: 'en' });
    if (page.view !== 'manager') throw new Error('Layla manages the project');
    return { id: made.id, page, keys: page.laid[0]!.blocks.map((b) => b.key) };
  };

  it('holds the sprint block in the weekly status, and the releases and done per sprint in the monthly report', async () => {
    const weekly = await blocksOf('weekly_status');
    expect(weekly.keys).toContain('sprints');
    const sprints = weekly.page.laid[0]!.blocks.find((b) => b.key === 'sprints')!;
    expect(sprints.chart?.title).toBe('9 points left with 2 working days to go.');
    const monthly = await blocksOf('monthly');
    expect(monthly.keys).toEqual(expect.arrayContaining(['releases', 'velocity']));
    const releases = monthly.page.laid[0]!.blocks.find((b) => b.key === 'releases')!;
    expect(releases.lines.map((l) => l.text)).toEqual([
      'Release 1: 60 of 96 points done. Planned for 8 April 2027. Its milestone is due on 29 April 2027. Likely done by 22 April 2027 at the pace so far.',
      'Release 2: 0 of 60 points done. Planned for 3 June 2027. Its milestone is due on 1 July 2027. Likely done by 3 June 2027 at the pace so far.',
    ]);
    expect(monthly.page.laid[0]!.blocks.find((b) => b.key === 'velocity')!.lines[0]!.text).toBe('The last three sprints finished 13, 18 and 17 points: 16 on average.');
  });

  it('gives a Step by step project none of them', async () => {
    const made = await api('layla').reports.create.mutate({ projectId: DEMO.project, kind: 'monthly', language: 'en' });
    const page = await api('layla').reports.get.query({ projectId: DEMO.project, id: made.id, locale: 'en' });
    if (page.view !== 'manager') throw new Error('Layla manages the project');
    expect(page.laid[0]!.blocks.map((b) => b.key)).not.toEqual(expect.arrayContaining(['releases']));
    expect(page.addable.map((b) => b.key)).not.toContain('velocity');
  });

  it('gives the client their party\u2019s releases with no likely date until added, flagged, and approved only when included on purpose', async () => {
    const report = await blocksOf('client_progress', 'client', wg.partyClient);
    const releases = report.page.laid[0]!.blocks.find((b) => b.key === 'releases')!;
    // The client reads how many of the items are done: points are the team's own measure.
    expect(releases.lines[0]!.text).toBe('Release 1: 17 of 26 items done. Planned for 8 April 2027. Its milestone is due on 29 April 2027.');
    expect(releases.chart).toBeNull();
    expect(report.page.flagged.blocks).not.toContain('releases');
    // The sprint that ended in the period, Sprint 3, with only the items shared with Wadi Ghaim Pharmacies, and no burndown.
    const sprints = report.page.laid[0]!.blocks.find((b) => b.key === 'sprints')!;
    expect(sprints.lines[0]!.text).toBe('Sprint 3, 14 Feb to 25 Feb 2027, closed with 5 of 6 items done.');
    expect(sprints.lines.some((l) => l.text === 'Choose a branch for pick-up: not done, carried over.')).toBe(true);
    expect(sprints.chart).toBeNull();
    expect(JSON.stringify(report.page.laid)).not.toMatch(/\d points?\b/);
    const added = await api('layla').reports.setParts.mutate({ id: report.id, version: report.page.version, add: ['forecast'], remove: [] });
    const flagged = await api('layla').reports.get.query({ projectId: wg.project, id: report.id, locale: 'en' });
    if (flagged.view !== 'manager') throw new Error('Layla manages the project');
    expect(flagged.flagged.blocks).toContain('releases');
    // Counted in items, and still the one likely date that the project's own pages give.
    const drawn = flagged.laid[0]!.blocks.find((b) => b.key === 'releases')!.chart!;
    expect(drawn.title).toBe('Release 1 is likely done by 22 April 2027 at the pace so far, before its due date, 29 April 2027.');
    expect(JSON.stringify(drawn)).not.toMatch(/\d points?\b/);
    await expect(api('layla').reports.approve.mutate({ id: report.id, version: added.version, includeOnPurpose: false })).rejects.toThrow();
    await expect(api('layla').reports.approve.mutate({ id: report.id, version: added.version, includeOnPurpose: true })).resolves.toMatchObject({ version: expect.any(Number) });
  });

  it('gives a client report no item of the sprints while the client stays out of them, as approving it would refuse them', async () => {
    const reem = (await t.owner.query('select product_owner_id from agile_setup where project_id = $1', [wg.project])).rows[0].product_owner_id as string;
    const clientPart = async (part: 'our_side' | 'with_client', productOwner: string) => {
      await t.owner.query('begin');
      await t.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await t.owner.query('update agile_setup set client_part = $2, product_owner_id = $3 where project_id = $1', [wg.project, part, productOwner]);
      await t.owner.query('commit');
    };
    // Layla keeps the client out of the sprints, with Hana Aziz as the product owner on our side; Release 1 stays shared.
    await clientPart('our_side', wg.people['Hana Aziz']!);
    try {
      const report = await blocksOf('client_progress', 'client', wg.partyClient);
      const sprints = report.page.laid[0]!.blocks.find((b) => b.key === 'sprints');
      expect(JSON.stringify(sprints?.lines ?? [])).not.toContain('Choose a branch for pick-up');
      expect(JSON.stringify(sprints?.lines ?? [])).not.toContain('Search the prescription history');
    } finally {
      await clientPart('with_client', reem);
    }
  });

  it('puts in an exported report the SVG packages/charts draws from the report\u2019s own data, for the burndown, done per sprint and each release', async () => {
    const weekly = await blocksOf('weekly_status');
    const monthly = await blocksOf('monthly');
    for (const id of [weekly.id, monthly.id]) {
      const doc = await withContext(db, { userId: DEMO.users.layla.id, orgId: DEMO.org }, async (tx) => {
        const row = (await readReport(tx, id))!;
        return reportDocument(FrozenReportContent.parse(row.content), await reportFacts(tx, row, '2027-03-10'), 'en', null);
      });
      const agile = doc.versions[0].blocks.flatMap((b) => (b.type === 'chart' && ['burndown', 'velocity', 'burnup'].includes(b.chart.kind) ? [b.chart] : []));
      const byHand = agile.map((c) => {
        switch (c.kind) {
          case 'burndown':
            return burndownSvg({ days: c.days, after: c.after, start: c.start, left: c.left, now: c.now, today: c.today, added: c.added, late: c.late, width: CHART_WIDTH.page, words: burndownWordsOf(c.words), title: c.title, dir: 'ltr' }).svg;
          case 'velocity':
            return velocitySvg({ sprints: c.sprints, average: c.average, width: CHART_WIDTH.page, words: velocityWordsOf(c.words), title: c.title, dir: 'ltr' }).svg;
          default:
            return burnupSvg({ points: (c as Extract<typeof c, { kind: 'burnup' }>).points, likely: (c as Extract<typeof c, { kind: 'burnup' }>).likely, planned: (c as Extract<typeof c, { kind: 'burnup' }>).planned, due: (c as Extract<typeof c, { kind: 'burnup' }>).due, sprints: (c as Extract<typeof c, { kind: 'burnup' }>).sprints, width: CHART_WIDTH.page, words: (c as Extract<typeof c, { kind: 'burnup' }>).words, title: c.title, dir: 'ltr' }).svg;
        }
      });
      const file = await renderReport(doc, 'docx', t.built.pdf);
      const pictures = readDocxLayout(file.bytes).pictures.map((p) => p.svg);
      for (const svg of byHand) expect(pictures).toContain(svg);
      expect(agile.map((c) => c.kind)).toEqual(id === weekly.id ? ['burndown'] : ['burnup', 'burnup', 'velocity']);
    }
  });
});

describe('"Since you last looked" on a project with sprints (section 17.6)', () => {
  it('lists the stuck item and the item Reem accepted for Layla, and the stuck item neither for Reem nor for Omar', async () => {
    // Each reader's first visit starts their list; what happens after it is listed.
    for (const who of ['layla', 'omar', 'reem', 'yousef'] as const) await api(who).since.list.query({ projectId: wg.project, space: who === 'omar' ? 'sponsor_home' : 'today' });
    t.day('2027-03-10');
    const answer = await api('yousef').standup.team.query({ projectId: wg.project });
    const sami = answer.people.find((p) => p.name === 'Sami Odeh')!;
    expect(sami.items.map((i) => i.name)).toEqual(['Pharmacist approves or queries a refill', 'Show each branch\u2019s opening hours']);
    const hours = sami.items.find((i) => i.name === 'Show each branch\u2019s opening hours')!;
    await api('yousef').standup.answer.mutate({ projectId: wg.project, sprintId: answer.sprint!.id, personId: sami.id, todayLine: null, stuck: [{ taskId: hours.id, line: 'Waiting for the branch hours from Wadi Ghaim.' }], version: null });
    const accepted = (await api('reem').sprintReview.waiting.query({ projectId: wg.project }))[0]!;
    // What it had to do comes with it, the same as in the backlog that is shared with her.
    expect(accepted.criteria).toEqual((await api('reem').backlog.shared.query({ projectId: wg.project })).items.find((i) => i.id === accepted.id)!.criteria);
    expect(accepted.criteria.length).toBeGreaterThan(0);
    await api('reem').sprintReview.answer.mutate({ projectId: wg.project, taskId: accepted.id, outcome: 'accepted', reason: null });
    const layla = await api('layla').since.list.query({ projectId: wg.project, space: 'today' });
    const texts = layla.lines.map((l) => sinceLineText('en', l));
    expect(texts).toEqual(expect.arrayContaining(['Stuck on the stand-up: Show each branch\u2019s opening hours.', `Accepted: ${accepted.name}.`]));
    const reem = await api('reem').since.list.query({ projectId: wg.project, space: 'today' });
    expect(reem.lines.map((l) => l.kind)).not.toContain('item_stuck');
    const omar = await api('omar').since.list.query({ projectId: wg.project, space: 'sponsor_home' });
    expect(omar.lines.map((l) => l.kind)).not.toEqual(expect.arrayContaining(['item_stuck']));
    // A release with no name of its own is named by its number in the reader's language.
    expect(agileSinceLineText('ar', { kind: 'release_delivered', release: '1' })).toBe('سُلِّم «\u2068الإصدار 1\u2069».');
    expect(agileSinceLineText('en', { kind: 'release_delivered', release: '1' })).toBe('Release 1 was delivered.');
  });
});

describe('readiness on a project with sprints (section 17.7)', () => {
  it('checks the four keys from the records on Wadi Ghaim, and leaves the Qamar patient portal\u2019s readiness as it was', async () => {
    const r = await api('layla').readiness.get.query({ projectId: wg.project });
    if (!r.visible) throw new Error('Layla sees readiness');
    const items = r.lists.flatMap((l) => l.items.map((i) => ({ stage: l.stage, key: i.key, status: i.status, reason: i.reason, count: i.count, release: i.release ?? null })));
    expect(items.filter((i) => ['productOwnerNamed', 'doneDefined', 'firstReleaseEstimated', 'sprintsReviewed'].includes(i.key))).toEqual([
      { stage: 'initiating', key: 'productOwnerNamed', status: 'ready', reason: 'product_owner_named', count: null, release: null },
      { stage: 'planning', key: 'doneDefined', status: 'ready', reason: 'done_defined', count: 2, release: null },
      { stage: 'planning', key: 'firstReleaseEstimated', status: 'ready', reason: 'release_estimated', count: null, release: '1' },
      { stage: 'executing', key: 'sprintsReviewed', status: 'ready', reason: 'sprints_reviewed', count: 3, release: null },
    ]);
    const s = await api('layla').readiness.get.query({ projectId: slow.project });
    if (!s.visible) throw new Error('Layla sees readiness');
    expect(s.lists.flatMap((l) => l.items).find((i) => i.key === 'sprintsReviewed')).toMatchObject({ status: 'missing', reason: 'sprints_unreviewed', count: 3 });
    const q = await api('layla').readiness.get.query({ projectId: DEMO.project });
    if (!q.visible) throw new Error('Layla sees readiness');
    expect(q.lists.flatMap((l) => l.items.map((i) => i.key))).not.toContain('sprintsReviewed');
  });
});

describe('the custom reports\u2019 catalogue, version 2 (section 17.5)', () => {
  const draft = (over: object) => ({ measures: ['items_done'], dimensions: [], filters: [], period: { kind: 'year', year: 2027 }, sort: null, ...over });

  it('counts items and points done by sprint, release, epic and kind of item, never by person', async () => {
    const catalogue = await api('layla').customReports.catalogue.query({ projectId: wg.project });
    expect(catalogue).toMatchObject({ worksInSprints: true });
    expect(catalogue.sprints.map((x) => x.name).slice(0, 4)).toEqual(['1', '2', '3', '4']);
    const bySprint = await api('layla').customReports.run.query({ projectId: wg.project, query: draft({ measures: ['points_done'], dimensions: ['sprint'] }) });
    if (!bySprint.ok) throw new Error('refused');
    const points = Object.fromEntries(bySprint.result.rows.map((r) => [bySprint.names[r.keys[0]!], r.values[0]]));
    expect(points).toEqual({ '1': 13, '2': 18, '3': 17, '4': 12 });
    const byKind = await api('yousef').customReports.run.query({ projectId: wg.project, query: draft({ dimensions: ['item_kind'] }) });
    if (!byKind.ok) throw new Error('refused');
    expect(Object.fromEntries(byKind.result.rows.map((r) => [r.keys[0], r.values[0]]))).toEqual({ story: 16, bug: 1 });
  });

  it('still runs a report saved under version 1, as it did', async () => {
    await t.owner.query(
      `insert into saved_report (id, org_id, project_id, owner_id, name, request, query, catalogue_version)
       values (app.uuidv7(), $1, $2, $3, 'Late tasks by party', null, $4, 1)`,
      [DEMO.org, wg.project, DEMO.users.layla.id, JSON.stringify(draft({ measures: ['tasks_late'], dimensions: ['party'] }))],
    );
    const saved = (await api('layla').customReports.saved.query({ projectId: wg.project })).reports.find((x) => x.name === 'Late tasks by party')!;
    expect(saved.catalogueVersion).toBe(1);
    const run = await api('layla').customReports.run.query({ projectId: wg.project, query: saved.query });
    expect(run.ok).toBe(true);
  });
});

describe('the budget joins work in sprints (section 17.9)', () => {
  it('earns a line counting the Build phase at its points done of its scope, the same on the budget page and in the status evidence', async () => {
    const releases = await api('layla').agileCharts.releases.query({ projectId: wg.project });
    const done = releases.releases.reduce((a, r) => a + r.forecast.done, 0);
    const scope = releases.releases.reduce((a, r) => a + r.forecast.scope, 0);
    // Release 1's 60 of 96 points and Release 2's none of 60, all in the Build phase.
    expect([done, scope]).toEqual([60, 156]);
    await api('layla').budget.addLine.mutate({ projectId: wg.project, line: { name: 'Build team', category: null, role: null, plannedMinor: '1000000', taskId: wg.tasks.build } });
    const page = await api('layla').budget.page.query({ projectId: wg.project });
    const line = page.lines.find((l) => l.name === 'Build team')!;
    // "Set up the build pipeline" has no estimate, so the phase counts items, as its progress on the likely Schedule does: 17 of 37, 46%.
    expect(line).toMatchObject({ percent: 46, earnedMinor: '460000' });
    const totals = await t.owner.query('select earned_minor::text as earned from app.budget_totals($1)', [wg.project]);
    expect(totals.rows[0].earned).toBe('460000');
    // Once it is estimated, the phase counts points: 60 of 159, 38%.
    const pipeline = (await t.owner.query("select id from plan_task where project_id = $1 and name = 'Set up the build pipeline'", [wg.project])).rows[0] as { id: string };
    await t.owner.query('update plan_task set estimate = 3 where id = $1', [pipeline.id]);
    expect((await api('layla').budget.page.query({ projectId: wg.project })).lines.find((l) => l.name === 'Build team')).toMatchObject({ percent: 38, earnedMinor: '380000' });
    expect((await t.owner.query('select earned_minor::text as earned from app.budget_totals($1)', [wg.project])).rows[0].earned).toBe('380000');
    await t.owner.query('update plan_task set estimate = null where id = $1', [pipeline.id]);
    // Qamar's budget, step by step, reads as before on both.
    const qamar = await api('layla').budget.page.query({ projectId: DEMO.project });
    const qamarTotals = await t.owner.query('select earned_minor::text as earned from app.budget_totals($1)', [DEMO.project]);
    expect(qamar.earnedMinor).toBe(qamarTotals.rows[0].earned);
  });
});

describe('a report composed again holds the items it shows now (section 17.5)', () => {
  const draftOf = async (id: string) => (await t.owner.query<{ version: number; content: { items: string[]; releases: string[]; blocks: { key: string; rows?: { id: string; name: string }[] }[] } }>('select version, content from outgoing where id = $1', [id])).rows[0]!;
  const again = async (id: string) => {
    await api('layla').reports.composeAgain.mutate({ id, version: (await draftOf(id)).version });
    const { version, content } = await draftOf(id);
    return { version, items: content.items, shown: content.blocks.find((b) => b.key === 'sprints')?.rows ?? [] };
  };
  const approve = async (id: string) => api('layla').reports.approve.mutate({ id, version: (await draftOf(id)).version, includeOnPurpose: false });

  it('so that one no longer shared with the client is refused, though it was shared when the report was composed again', async () => {
    const share = (await api('layla').backlog.page.query({ projectId: wg.project })).shares.find((s) => s.partyId === wg.partyClient && s.subject === 'release')!;
    const giveBack = () => api('layla').backlog.share.mutate({ projectId: wg.project, partyId: share.partyId, subject: 'release', id: share.subjectId });
    await api('layla').backlog.unshare.mutate({ projectId: wg.project, shareId: share.id });
    const { id } = await api('layla').reports.create.mutate({ projectId: wg.project, kind: 'client_progress', partyId: wg.partyClient, language: 'en' });
    const without = (await draftOf(id)).content.items;
    const shared = await giveBack();
    try {
      const { items, shown } = await again(id);
      expect(shown.length).toBeGreaterThan(without.length);
      expect([...items].sort()).toEqual(shown.map((r) => r.id).sort());
      await api('layla').backlog.unshare.mutate({ projectId: wg.project, shareId: shared.id });
      await expect(approve(id)).rejects.toThrow('notForAudience');
      expect((await again(id)).items).toEqual(without);
      await expect(approve(id)).resolves.toMatchObject({ version: expect.any(Number) });
    } finally {
      if (!(await api('layla').backlog.page.query({ projectId: wg.project })).shares.some((s) => s.partyId === share.partyId && s.subjectId === share.subjectId)) await giveBack();
    }
  });

  it('so that one deleted since is refused by name until it is composed again, and approved after', async () => {
    const { id } = await api('layla').reports.create.mutate({ projectId: wg.project, kind: 'weekly_status', language: 'en' });
    const item = (await t.owner.query<{ id: string; version: number }>("select id, version from plan_task where id = any($1::uuid[]) and status <> 'done' order by name limit 1", [(await draftOf(id)).content.items])).rows[0]!;
    const { trashId } = await api('layla').plan.deleteTasks.mutate({ projectId: wg.project, tasks: [{ taskId: item.id, version: item.version }] });
    try {
      await expect(approve(id)).rejects.toThrow('unknownItem');
      expect((await again(id)).items).not.toContain(item.id);
      await expect(approve(id)).resolves.toMatchObject({ version: expect.any(Number) });
    } finally {
      await api('layla').plan.restoreTasks.mutate({ trashId });
    }
  });
});
