/**
 * Exporting and importing the Project plan, and exporting commitments (UX-41): the signed links,
 * the PDF and Excel files, reading Microsoft Project XML and Excel files into an import plan, the
 * preview, the import as one change and its undo, and who may do each, over the demo project on a
 * pinned date. The import files are written for these tests (test/fixtures/import).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { parseDocument, readXlsx, writeXlsx } from '@almodeer/documents';
import { finishOf, placeOf, type Finish } from '@almodeer/domain';
import { finishLine, messages } from '@almodeer/i18n';
import { createCalendar } from '@almodeer/schedule';
import { OTHER, prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp, ORG_HEADER } from '../src/app';
import { loadEnv } from '../src/env';
import type { PlanSnapshot } from '../src/plan/snapshot';
import { signLink, verifyLink } from '../src/transfer/links';
import { renderPlanPdfHtml, rowsInRange, timelineSpan } from '../src/transfer/planExport';
import { cellDate, durationDays, peopleIn, predecessorLinks, readPlanFile, type ImportPlan } from '../src/transfer/planImport';
import { planExportPath, PLAN_EXPORT_PARAMS } from '../src/transfer/routes';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const fixture = (name: string) => new Uint8Array(readFileSync(path.join(fixtures, name)));
const WEEK = createCalendar({ workingWeekdays: [0, 1, 2, 3, 4], holidays: [] });
const units = { minutesPerDay: 480, daysPerWeek: 5, daysPerMonth: 20 };

let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami'] as const;
type Who = (typeof WHO)[number] | 'other';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who], who === 'other' ? OTHER.org : DEMO.org);
const download = (url: string) => built.app.fetch(new Request(`http://localhost:8787${url}`));

/** Sends a file to the import route as the app does. */
async function upload(who: Who, name: string, bytes: Uint8Array, projectId = P) {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)]), name);
  const res = await built.app.fetch(
    new Request(`http://localhost:8787/api/projects/${projectId}/plan/import`, {
      method: 'POST',
      body: form,
      headers: { cookie: cookies[who], [ORG_HEADER]: who === 'other' ? OTHER.org : DEMO.org, origin: baseEnv.APP_ORIGIN },
    }),
  );
  return { status: res.status, body: (await res.json()) as { error?: string; fileName?: string; source?: string; plan?: ImportPlan } };
}

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools);
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  cookies.other = await signIn(built.app, OTHER.pm.email);
}, 90_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('download links', () => {
  const grant = { userId: DEMO.users.layla.id, orgId: DEMO.org };
  const params = { f: 'pdf', l: 'ar', from: '', to: '', z: 'months', c: '1', b: '0' };

  it('are signed for one person, one path and the exact options, for five minutes', () => {
    const path = planExportPath(P);
    const url = new URL(`http://x${signLink(baseEnv.FILE_SIGNING_SECRET, path, params, grant, 1000)}`);
    const query = Object.fromEntries(url.searchParams);
    expect(verifyLink(baseEnv.FILE_SIGNING_SECRET, path, query, PLAN_EXPORT_PARAMS, 1000)).toEqual({ grant, params });
    // Any option changed, another path, an option the route does not take, or too late: refused.
    expect(verifyLink(baseEnv.FILE_SIGNING_SECRET, path, { ...query, b: '1' }, PLAN_EXPORT_PARAMS, 1000)).toBeNull();
    expect(verifyLink(baseEnv.FILE_SIGNING_SECRET, planExportPath(OTHER.project), query, PLAN_EXPORT_PARAMS, 1000)).toBeNull();
    expect(verifyLink(baseEnv.FILE_SIGNING_SECRET, path, { ...query, extra: '1' }, PLAN_EXPORT_PARAMS, 1000)).toBeNull();
    expect(verifyLink(baseEnv.FILE_SIGNING_SECRET, path, query, PLAN_EXPORT_PARAMS, 1000 + 5 * 60 * 1000 + 1)).toBeNull();
  });
});

describe('the plan as a PDF', () => {
  let snapshot: PlanSnapshot;
  let finish: Finish;
  const source = () => ({ snapshot, project: { name: 'Qamar patient portal', code: 'QPP', client: 'Qamar Health Cluster' }, lateWork: 0, finish });
  const options = { language: 'en' as const, from: null, to: null, zoom: 'months' as const, critical: true, baseline: true };

  beforeAll(async () => {
    snapshot = (await api('layla').plan.get.query({ projectId: P })) as unknown as PlanSnapshot;
    finish = finishOf((await api('layla').status.read.query({ projectId: P })).forecast!);
  });

  it('says when it will finish as the Schedule does, each date with what it rests on, and its end on the same basis', () => {
    const en = renderPlanPdfHtml(source(), options);
    expect(en).toContain(`Contract finish 31 Aug 2027 · ${finishLine('en', finish, 'medium')}`);
    expect(en).toContain('26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far');
    expect(en).toContain('Plan ends with Warranty and handover, 31 Oct 2027 if the rest goes to plan');
    const head = en.slice(0, en.indexOf('<table'));
    expect(head).not.toContain('22 Aug');
    const ar = renderPlanPdfHtml(source(), { ...options, language: 'ar' });
    expect(ar).toContain(finishLine('ar', finish, 'medium'));
    expect(ar.slice(0, ar.indexOf('<table'))).not.toContain('22 أغسطس');
    // Someone who may not read the forecast gets the contract's date alone.
    expect(renderPlanPdfHtml({ ...source(), finish: null }, options)).toContain('Contract finish 31 Aug 2027');
  });

  it('shows every task beside the timeline, in English left to right and in Arabic right to left', () => {
    const en = renderPlanPdfHtml(source(), options);
    expect(en).toContain('<html lang="en" dir="ltr">');
    expect(en).toContain(messages('en').transfer.docTitle);
    for (const t of snapshot.tasks) expect(en).toContain(t.name.replace(/&/g, '&amp;').replace(/</g, '&lt;'));
    const ar = renderPlanPdfHtml(source(), { ...options, language: 'ar' });
    expect(ar).toContain('<html lang="ar" dir="rtl">');
    expect(ar).toContain(messages('ar').transfer.docTitle);
    expect(ar).toContain(messages('ar').plan.colName);
    // Task names keep their own direction inside the Arabic page.
    const named = snapshot.tasks.find((t) => !t.summary && /^[A-Za-z]/.test(t.name))!;
    expect(ar).toContain(`dir="ltr" style="padding-inline-start:${(1 + (named.level - 1) * 2.6).toFixed(1)}mm"><span>${named.name}</span>`);
  });

  it('sets a name too long for one line on two, smaller, rather than cutting it off', () => {
    const html = renderPlanPdfHtml(source(), options);
    const long = snapshot.tasks.find((t) => t.name === 'Confirm the sponsor and single point of contact')!;
    const short = snapshot.tasks.find((t) => t.name === 'Go-live')!;
    expect(html).toContain(`<td class="name long" dir="ltr" style="padding-inline-start:${(1 + (long.level - 1) * 2.6).toFixed(1)}mm"><span>${long.name}</span>`);
    expect(html).toContain(`<td class="name" dir="ltr" style="padding-inline-start:${(1 + (short.level - 1) * 2.6).toFixed(1)}mm"><span>Go-live</span>`);
  });

  it('draws the critical path and the baseline only when asked', () => {
    const on = renderPlanPdfHtml(source(), options);
    const off = renderPlanPdfHtml(source(), { ...options, critical: false, baseline: false });
    expect(snapshot.tasks.some((t) => t.critical && !t.summary)).toBe(true);
    expect(on).toContain(messages('en').transfer.legendCritical);
    // Critical work is outlined in ink while it is shown; red is kept for late work, which is drawn either way (docs/design-system.md section 14.2).
    expect(on).toContain('class="critical"');
    expect(off).not.toContain(messages('en').transfer.legendCritical);
    expect(off).not.toContain('class="critical"');
    expect(snapshot.tasks.some((t) => t.status !== 'done' && t.progress === 'late')).toBe(true);
    expect(on).toContain('#DB1F45');
    expect(off).toContain('#DB1F45');
    expect(snapshot.baseline).not.toBeNull();
    expect(on).toContain(messages('en').transfer.legendBaseline);
    expect(on).toContain(messages('en').plan.baselineInfo.split(' {date}')[0]!);
    expect(off).not.toContain(messages('en').transfer.legendBaseline);
    // Without a saved baseline there is none to draw, even when asked.
    expect(renderPlanPdfHtml({ ...source(), snapshot: { ...snapshot, baseline: null } }, options)).not.toContain(messages('en').transfer.legendBaseline);
  });

  it('keeps to the dates chosen, widened to whole months on the timeline', () => {
    const within = rowsInRange(snapshot.tasks, '2027-02-01', '2027-02-28');
    expect(within.length).toBeGreaterThan(0);
    expect(within.length).toBeLessThan(snapshot.tasks.length);
    expect(within.every((t) => t.start <= '2027-02-28' && t.finish >= '2027-02-01')).toBe(true);
    const html = renderPlanPdfHtml(source(), { ...options, from: '2027-02-01', to: '2027-02-28' });
    expect(html).toContain('Dates shown: 1 Feb 2027 to 28 Feb 2027');
    const outside = snapshot.tasks.find((t) => t.start > '2027-03-31' && !t.summary)!;
    expect(html).not.toContain(`>${outside.name}<`);
    expect(renderPlanPdfHtml(source(), { ...options, from: '2035-01-01', to: '2035-01-31' })).toContain(messages('en').transfer.nothingInDates);
    expect(timelineSpan('2027-02-10', '2027-03-05', 'months', 0)).toEqual({ first: Date.UTC(2027, 1, 1) / 86_400_000, days: 59 });
    expect(timelineSpan('2027-02-10', '2027-02-10', 'weeks', 0).days).toBe(7);
  });

  it('writes each short month with three letters, as the app does: "Sep" beside "Aug"', () => {
    for (const zoom of ['weeks', 'months', 'quarters'] as const) {
      const html = renderPlanPdfHtml(source(), { ...options, zoom, from: '2027-08-01', to: '2027-10-31' });
      expect(html, zoom).toMatch(/\bSep\b/);
      expect(html, zoom).not.toMatch(/\bSept\b/);
    }
  });

  it('carries the warning while late work sits before today', () => {
    const html = renderPlanPdfHtml({ ...source(), lateWork: 2 }, options);
    expect(html).toContain(messages('en').plans.lateWarning);
    expect(html).toContain('2 unfinished tasks are still planned before today.');
  });
});

describe('exporting the plan', () => {
  it('prints a PDF across the page for anyone who sees the plan, in English and Arabic', async () => {
    const first = (await api('yousef').plan.get.query({ projectId: P })).tasks.find((t) => !t.summary)!;
    for (const language of ['en', 'ar'] as const) {
      const { url } = await api('yousef').transfer.planExportLink.mutate({ projectId: P, format: 'pdf', language, from: null, to: null, zoom: 'months', critical: true, baseline: false });
      const res = await download(url);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('application/pdf');
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect(res.headers.get('content-disposition')).toContain("filename*=UTF-8''QPP%20");
      const bytes = new Uint8Array(await res.arrayBuffer());
      const text = Buffer.from(bytes).toString('latin1');
      expect(text).toContain('IBMPlexSansArabic');
      const box = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(text)!;
      expect(Number(box[1])).toBeGreaterThan(Number(box[2]));
      const parsed = await parseDocument(bytes);
      if (!parsed.ok) throw new Error(parsed.refused);
      expect(parsed.text).toContain(messages(language).transfer.docTitle);
      // A long name is set on two lines, so the words are compared without the line break.
      expect(parsed.text.replace(/\s+/g, ' ')).toContain(first.name);
    }
  }, 90_000);

  it('writes an Excel file of every row, with dates as dates and Arabic sheets right to left', async () => {
    const plan = await api('layla').plan.get.query({ projectId: P });
    for (const language of ['en', 'ar'] as const) {
      const { url } = await api('omar').transfer.planExportLink.mutate({ projectId: P, format: 'xlsx', language, from: null, to: null, zoom: 'months', critical: false, baseline: false });
      const res = await download(url);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('spreadsheetml');
      const read = readXlsx(new Uint8Array(await res.arrayBuffer()));
      if (!read.ok) throw new Error(read.reason);
      const rows = read.sheets[0]!.rows.map((r) => r.map((c) => c.value));
      const c = messages(language).transfer.columns;
      expect(rows[0]!.slice(0, 4)).toEqual([c.row, c.wbs, c.level, c.name]);
      expect(rows.length).toBe(plan.tasks.length + 1);
      const first = plan.tasks[0]!;
      expect(rows[1]!.slice(0, 7)).toEqual([first.row, first.wbs, first.level, first.name, first.duration, { date: first.start }, { date: first.finish }]);
      const linked = plan.tasks.find((t) => t.predecessors)!;
      expect(rows[linked.row]![7]).toBe(linked.predecessors);
    }
  });

  it('refuses people who do not see the plan, links used by someone else, and changed links', async () => {
    const input = { projectId: P, format: 'pdf' as const, language: 'en' as const, from: null, to: null, zoom: 'weeks' as const, critical: false, baseline: false };
    await expect(api('salma').transfer.planExportLink.mutate(input)).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('other').transfer.planExportLink.mutate(input)).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('layla').transfer.planExportLink.mutate({ ...input, from: '2027-03-01', to: '2027-02-01' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    // A link signed for a guest, or for someone in another organisation, finds nothing when used.
    const params = { f: 'pdf', l: 'en', from: '', to: '', z: 'weeks', c: '0', b: '0' };
    expect((await download(signLink(baseEnv.FILE_SIGNING_SECRET, planExportPath(P), params, { userId: DEMO.users.salma.id, orgId: DEMO.org }))).status).toBe(404);
    expect((await download(signLink(baseEnv.FILE_SIGNING_SECRET, planExportPath(P), params, { userId: OTHER.pm.id, orgId: OTHER.org }))).status).toBe(404);
    const { url } = await api('layla').transfer.planExportLink.mutate(input);
    expect((await download(url.replace('z=weeks', 'z=months'))).status).toBe(403);
  });
});

describe('reading files to import', () => {
  it('reads durations, links and people written as Project writes them in Excel', () => {
    expect(durationDays('5 days', units)).toBe(5);
    expect(durationDays('2 wks', units)).toBe(10);
    expect(durationDays('3.5 days?', units)).toBe(3.5);
    expect(durationDays('4 hrs', units)).toBe(0.5);
    expect(durationDays('1 mon', units)).toBe(20);
    expect(durationDays('٣ أيام', units)).toBe(3);
    expect(durationDays(0, units)).toBe(0);
    expect(durationDays('soon', units)).toBeNull();
    expect(predecessorLinks('6SS+5 days, 7FF-1d,9SF+50%;3', units)).toEqual([
      { ref: '6', type: 'SS', lag: 5, lagUnit: 'd' },
      { ref: '7', type: 'FF', lag: -1, lagUnit: 'd' },
      { ref: '9', type: 'SF', lag: 50, lagUnit: '%' },
      { ref: '3', type: 'FS', lag: 0, lagUnit: 'd' },
    ]);
    expect(predecessorLinks('4FS+2 wks', units)).toEqual([{ ref: '4', type: 'FS', lag: 10, lagUnit: 'd' }]);
    expect(predecessorLinks('after design', units)).toEqual([{ unreadable: true }]);
    expect(peopleIn('Tariq Habib,Sami Odeh[50%] ، ليلى حداد')).toEqual([
      { name: 'Tariq Habib', allocation: 100 },
      { name: 'Sami Odeh', allocation: 50 },
      { name: 'ليلى حداد', allocation: 100 },
    ]);
    expect(peopleIn(' Sami   Odeh [ ٥٠ ٪ ] ')).toEqual([{ name: 'Sami Odeh', allocation: 50 }]);
    expect(cellDate({ date: '2027-02-01' })).toBe('2027-02-01');
    expect(cellDate('2027-02-01T08:00:00')).toBe('2027-02-01');
    expect(cellDate('Mon 1 February 2027')).toBe('2027-02-01');
    expect(cellDate('2/1/27')).toBeNull();
    // Nor is a day that no calendar has, or one that only stands for "no end".
    for (const none of ['2027-02-30', '9999-12-31', '0000-01-01']) expect(cellDate(none)).toBeNull();
    expect(cellDate({ date: '9999-12-31' })).toBeNull();
  });

  it('reads a cell of people in one go, however many spaces it holds', () => {
    // Gone through again from each of its spaces, this cell would keep the server to itself for half an hour.
    const spent = process.cpuUsage();
    expect(peopleIn(`Tariq${' '.repeat(2_000_000)}Habib`)).toEqual([{ name: 'Tariq Habib', allocation: 100 }]);
    expect(process.cpuUsage(spent).user / 1_000_000).toBeLessThan(5);
  });

  it('reads a Microsoft Project XML file: outline, durations, links, constraints, progress and people', () => {
    const read = readPlanFile(fixture('import/bid-schedule.xml'), WEEK);
    if (!read.ok) throw new Error(read.error);
    expect(read.source).toBe('project');
    const { tasks, links, warnings } = read.plan;
    // The project's own summary row (task 0) is not a task.
    expect(tasks.map((t) => [t.name, t.level, t.duration])).toEqual([
      ['Discovery', 1, 1],
      ['Stakeholder interviews', 2, 5],
      ['Current-state review', 2, 3],
      ['Discovery report agreed', 2, 0],
      ['Delivery', 1, 1],
      ['Build the patient app', 2, 20],
      ['Security testing', 2, 8],
      ['Training plan', 2, 2],
      ['Handover to the client', 2, 0],
    ]);
    expect(tasks[1]).toMatchObject({ percent: 100, start: '2027-02-01', people: [{ name: 'Dana Yassin', allocation: 100 }] });
    expect(tasks[3]!.deadline).toBe('2027-02-15');
    expect(tasks[5]!.people).toEqual([
      { name: 'Tariq Habib', allocation: 100 },
      { name: 'Sami Odeh', allocation: 50 },
    ]);
    // A material resource is not a person; an unassigned row is no one.
    expect(tasks[6]!.people).toEqual([{ name: 'Nadia Kareem', allocation: 100 }]);
    expect(tasks[7]).toMatchObject({ manual: true, start: '2027-03-01', notes: "Draft with the client's trainers & nurses.", people: [{ name: 'لينا فاروق', allocation: 100 }] });
    expect(tasks[8]!.constraint).toEqual({ type: 'FNLT', date: '2027-04-30' });
    expect(links).toEqual([
      { from: 1, to: 2, type: 'FS', lag: 0, lagUnit: 'd' },
      { from: 2, to: 3, type: 'FS', lag: 0, lagUnit: 'd' },
      { from: 3, to: 5, type: 'FS', lag: 0, lagUnit: 'd' },
      { from: 5, to: 6, type: 'SS', lag: 5, lagUnit: 'd' },
      { from: 5, to: 8, type: 'FS', lag: 0, lagUnit: 'd' },
      { from: 6, to: 8, type: 'FF', lag: 10, lagUnit: 'd' },
    ]);
    expect(warnings).toMatchObject({ summaryLinks: 1, unknownLinks: 1, durationsRounded: 1, loopLinks: 0, levelsFixed: 0 });
  });

  it('reads an Excel file saved from Project, with its outline levels, links and shares of time', () => {
    const read = readPlanFile(fixture('import/bid-schedule.xlsx'), WEEK);
    if (!read.ok) throw new Error(read.error);
    expect(read.source).toBe('excel');
    const { tasks, links, warnings } = read.plan;
    expect(tasks.map((t) => [t.name, t.level])).toEqual([
      ['Discovery', 1],
      ['Stakeholder interviews', 2],
      ['Current-state review', 2],
      ['Discovery report agreed', 2],
      ['Delivery', 1],
      ['Build the patient app', 2],
      ['Security testing', 2],
      ['Handover to the client', 2],
    ]);
    expect(tasks[5]!.people).toEqual([
      { name: 'Tariq Habib', allocation: 100 },
      { name: 'Sami Odeh', allocation: 50 },
    ]);
    expect(links).toContainEqual({ from: 5, to: 6, type: 'SS', lag: 5, lagUnit: 'd' });
    expect(links).toContainEqual({ from: 6, to: 7, type: 'FF', lag: 10, lagUnit: 'd' });
    expect(warnings.unknownLinks + warnings.unreadableLinks).toBe(0);
  });

  it('places a task indented too far one level below the task above, and leaves out loops and repeats', () => {
    const bytes = writeXlsx(
      [
        {
          name: 'Plan',
          rows: [
            ['Name', 'Duration', 'Predecessors', 'Outline Level'],
            ['Phase', null, null, 1],
            ['Deep task', '2d', '3', 3],
            ['Next task', '1 day', '2, 2', 2],
            [null, '4 days', null, 2],
          ],
        },
      ],
      {},
    );
    const read = readPlanFile(bytes, WEEK);
    if (!read.ok) throw new Error(read.error);
    expect(read.plan.tasks.map((t) => t.level)).toEqual([1, 2, 2]);
    expect(read.plan.warnings).toMatchObject({ levelsFixed: 1, skippedRows: 1, loopLinks: 1, duplicateLinks: 1 });
    expect(read.plan.links).toEqual([{ from: 2, to: 1, type: 'FS', lag: 0, lagUnit: 'd' }]);
  });

  it('reads «السابق» as what comes before, and names a column that holds something and isn’t read', () => {
    const rows = [
      ['المهمة', 'المدة', 'السابق', 'المنطقة', 'الملاحظات', 'فارغ'],
      ['كتابة التصميم', 5, null, 'الرياض', 'مسودة أولى', null],
      ['مراجعة التصميم', 3, 1, 'جدة', null, null],
    ];
    const read = readPlanFile(writeXlsx([{ name: 'Plan', rows }], {}), WEEK);
    if (!read.ok) throw new Error(read.error);
    expect(read.plan.links).toEqual([{ from: 0, to: 1, type: 'FS', lag: 0, lagUnit: 'd' }]);
    expect(read.plan.unread).toEqual(['المنطقة']);
  });

  it('says plainly why a file cannot be imported', () => {
    expect(readPlanFile(new TextEncoder().encode('hello'), WEEK)).toEqual({ ok: false, error: 'unsupported' });
    // A Project .mpp file (or an old .xls) is an OLE file, which must first be saved as XML.
    expect(readPlanFile(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), WEEK)).toEqual({ ok: false, error: 'unsupported' });
    expect(readPlanFile(writeXlsx([{ name: 'Costs', rows: [['Item', 'Amount'], ['Servers', 4]] }], {}), WEEK)).toEqual({ ok: false, error: 'noTaskColumn' });
    expect(readPlanFile(writeXlsx([{ name: 'Plan', rows: [['Task', 'Duration']] }], {}), WEEK)).toEqual({ ok: false, error: 'noTasks' });
  });
});

describe('importing into the plan', () => {
  it('is for managers: the file is not read for anyone else', async () => {
    const bytes = fixture('import/bid-schedule.xml');
    expect((await upload('yousef', 'bid-schedule.xml', bytes)).status).toBe(403);
    expect((await upload('salma', 'bid-schedule.xml', bytes)).status).toBe(403);
    expect((await upload('other', 'bid-schedule.xml', bytes)).status).toBe(403);
    expect((await upload('layla', 'notes.txt', new TextEncoder().encode('hello'))).body.error).toBe('unsupported');
    const read = await upload('layla', 'bid-schedule.xml', bytes);
    expect(read.status).toBe(200);
    await expect(api('yousef').transfer.previewImport.mutate({ projectId: P, plan: read.body.plan! })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('yousef').transfer.applyImport.mutate({ projectId: P, plan: read.body.plan! })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('other').transfer.applyImport.mutate({ projectId: P, plan: read.body.plan! })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('previews what was found against the team and the plan before anything is written', async () => {
    const before = await api('layla').plan.get.query({ projectId: P });
    const read = await upload('hana', 'bid-schedule.xml', fixture('import/bid-schedule.xml'));
    expect(read.body).toMatchObject({ fileName: 'bid-schedule.xml', source: 'project' });
    const preview = await api('hana').transfer.previewImport.mutate({ projectId: P, plan: read.body.plan! });
    expect(preview.counts).toEqual({ tasks: 9, summaries: 2, milestones: 2, links: 6, people: 7 });
    expect(preview.fileDates).toEqual({ start: '2027-02-01', finish: '2027-04-30' });
    expect(preview.people.inTeam.sort()).toEqual(['Dana Yassin', 'Layla Haddad', 'Sami Odeh', 'Tariq Habib', 'Yousef Karim']);
    expect(preview.people.notInTeam.sort()).toEqual(['Nadia Kareem', 'لينا فاروق'].sort());
    // Stakeholder interviews wait for nothing, so they keep the file's start rather than starting with the project.
    expect(preview.keptStarts).toBe(1);
    expect(preview.tasks[1]).toMatchObject({ name: 'Stakeholder interviews', start: '2027-02-01', people: ['Dana Yassin'] });
    expect(preview.progress).toBe(2);
    expect(preview.finish.before).toBe(before.projectFinish);
    expect(preview.warnings.summaryLinks).toBe(1);
    // Nothing was written.
    expect((await api('layla').plan.get.query({ projectId: P })).tasks.length).toBe(before.tasks.length);
  });

  it('starts work that has no date and nothing before it from today, where the project is under way, and says so first', async () => {
    const text = 'Task\tDuration\tPredecessors\tStart\t% complete\nWrite the menus\t3\t\t\t\nTranslate the menus\t2\t1\t\t\nPrint the menus\t1\t\t2027-04-04\t\nCollect the old menus\t2\t\t\t50%\n';
    const read = await api('layla').transfer.readPaste.mutate({ projectId: P, text, afterTaskId: null });
    if (!read.ok) throw new Error(read.error);
    expect(read.preview).toMatchObject({ fromToday: 1, keptStarts: 1, unread: [] });
    expect(read.preview.tasks.map((t) => t.start)).toEqual([TODAY, '2027-03-15', '2027-04-04', expect.any(String)]);
    const before = await api('layla').plan.get.query({ projectId: P });
    const done = await api('layla').transfer.applyImport.mutate({ projectId: P, plan: read.plan });
    const added = (await api('layla').plan.get.query({ projectId: P })).tasks.slice(before.tasks.length);
    expect(added.map((t) => t.constraint)).toEqual([{ type: 'SNET', date: TODAY }, { type: 'ASAP', date: null }, { type: 'SNET', date: '2027-04-04' }, { type: 'ASAP', date: null }]);
    await api('layla').transfer.undoImport.mutate({ projectId: P, tasks: done.tasks });
  });

  it('adds the tasks after the plan’s last task in one change, and undoes it whole', async () => {
    const before = await api('layla').plan.get.query({ projectId: P });
    const read = await upload('layla', 'bid-schedule.xml', fixture('import/bid-schedule.xml'));
    const done = await api('layla').transfer.applyImport.mutate({ projectId: P, plan: read.body.plan! });
    expect(done.imported).toBe(9);
    const after = await api('layla').plan.get.query({ projectId: P });
    expect(after.tasks.length).toBe(before.tasks.length + 9);
    const added = after.tasks.slice(before.tasks.length);
    expect(added.map((t) => t.name)).toEqual(read.body.plan!.tasks.map((t) => t.name));
    expect(added[0]).toMatchObject({ level: 1, summary: true });
    expect(added[1]).toMatchObject({ level: 2, status: 'done', percentComplete: 100, constraint: { type: 'SNET', date: '2027-02-01' } });
    expect(added[7]).toMatchObject({ mode: 'manual', manualStart: '2027-03-01' });
    expect(added[8]).toMatchObject({ milestone: true, constraint: { type: 'FNLT', date: '2027-04-30' } });
    const tariq = after.people.find((p) => p.name === 'Tariq Habib')!.id;
    const sami = after.people.find((p) => p.name === 'Sami Odeh')!.id;
    expect(added[5]!.assignees).toEqual(expect.arrayContaining([{ personId: tariq, allocation: 100 }, { personId: sami, allocation: 50 }]));
    expect(added[6]!.assignees).toEqual([]);
    expect(added[6]!.predecessors).toBe(`${added[5]!.row}SS+5d`);
    expect(after.links.length).toBe(before.links.length + 6);

    await api('layla').transfer.undoImport.mutate({ projectId: P, tasks: done.tasks });
    const undone = await api('layla').plan.get.query({ projectId: P });
    expect(undone.tasks.map((t) => t.id)).toEqual(before.tasks.map((t) => t.id));
    expect(undone.links.length).toBe(before.links.length);
  });

  it('does not undo over someone else’s change since, and refuses a plan the editor would refuse', async () => {
    const read = await upload('layla', 'bid-schedule.xlsx', fixture('import/bid-schedule.xlsx'));
    expect(read.body.source).toBe('excel');
    const done = await api('layla').transfer.applyImport.mutate({ projectId: P, plan: read.body.plan! });
    const changed = done.tasks[2]!;
    await api('hana').plan.updateTask.mutate({ taskId: changed.taskId, version: changed.version, name: 'Current-state review, revised' });
    await expect(api('layla').transfer.undoImport.mutate({ projectId: P, tasks: done.tasks })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    await expect(api('yousef').transfer.undoImport.mutate({ projectId: P, tasks: done.tasks })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');

    const plan = read.body.plan!;
    const loop = { ...plan, links: [...plan.links, { from: 7, to: 1, type: 'FS' as const, lag: 0, lagUnit: 'd' as const }] };
    await expect(api('layla').transfer.applyImport.mutate({ projectId: P, plan: loop })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const toSummary = { ...plan, links: [{ from: 0, to: 2, type: 'FS' as const, lag: 0, lagUnit: 'd' as const }] };
    await expect(api('layla').transfer.applyImport.mutate({ projectId: P, plan: toSummary })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const orphan = { ...plan, tasks: [{ ...plan.tasks[1]!, level: 3 }, ...plan.tasks.slice(1)], links: [] };
    await expect(api('layla').transfer.applyImport.mutate({ projectId: P, plan: orphan })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });
});

describe('exporting commitments', () => {
  const rowsOf = async (who: Who, language: 'en' | 'ar' = 'en') => {
    const { url } = await api(who).transfer.commitmentsExportLink.mutate({ projectId: P, language });
    const res = await download(url);
    expect(res.status).toBe(200);
    const read = readXlsx(new Uint8Array(await res.arrayBuffer()));
    if (!read.ok) throw new Error(read.reason);
    return read.sheets[0]!.rows.map((r) => r.map((c) => c.value));
  };

  it('gives the team every commitment they see on Commitments', async () => {
    const list = await api('yousef').commitments.list.query({ projectId: P });
    const rows = await rowsOf('yousef');
    const c = messages('en').transfer.commitmentColumns;
    expect(rows[0]).toEqual([c.row, c.name, c.owners, c.owedTo, c.due, c.dueFrom, c.planned, c.percent, c.state, c.doneOn, c.says, c.saidOn, c.expected, c.reason, c.waiting]);
    expect(rows.slice(1).map((r) => r[1]).sort()).toEqual(list.commitments.map((x) => x.name).sort());
    // Each sits in the one place the pages count it in, and a held-up row names what holds it up.
    const today = (await api('yousef').plan.get.query({ projectId: P })).today;
    const words = { done: 'Done', late: 'Late', at_risk: 'At risk', on_track: 'On track', later: 'Starts later' };
    for (const x of list.commitments) expect(rows.find((r) => r[0] === x.row)![8]).toBe(words[placeOf(x, today)]);
    // Work that is done says the day, whether or not it was on time.
    const kickoff = list.commitments.find((x) => x.name === 'Project kick-off')!;
    expect([kickoff.due, kickoff.doneOn, rows.find((r) => r[0] === kickoff.row)![9]]).toEqual(['2027-01-17', '2027-01-21', { date: '2027-01-21' }]);
    for (const x of list.commitments) expect(rows.find((r) => r[0] === x.row)![9] ?? null).toEqual(x.doneOn && { date: x.doneOn });
    expect(rows.slice(1).filter((r) => r[8] === 'Late')).toHaveLength(list.commitments.filter((x) => x.overdue).length);
    // The release's contract date is not settled: the list holds both days, and the sheet says so beside the earlier one.
    const release = list.commitments.find((x) => x.name === 'Release for user acceptance testing')!;
    expect([release.due, release.otherDue]).toEqual(['2027-06-15', '2027-06-22']);
    expect(rows.find((r) => r[1] === release.name)![5]).toBe('Due 15 or 22 June 2027; the contract gives two dates');
    const review = rows.find((r) => r[1] === 'Client review of the design')!;
    expect(review[13]).toMatch(/^Held up by two late pieces: Write the solution design document \(Yousef Karim, \d+ days\) and UX design and clickable prototype \(Dana Yassin, \d+ days\)$/);
    const ar = await rowsOf('yousef', 'ar');
    expect(ar[0]![1]).toBe(messages('ar').transfer.commitmentColumns.name);
  });

  it('gives a client’s or vendor’s representative their own side only', async () => {
    for (const who of ['salma', 'rami'] as const) {
      const party = await api(who).commitments.party.query({ projectId: P });
      const rows = await rowsOf(who);
      expect(rows[0]![1]).toBe(messages('en').transfer.commitmentColumns.group);
      // In the order of their page: what they can act on first.
      expect(rows.slice(1).map((r) => r[0])).toEqual(party.commitments.map((x) => x.name));
      // Their own work that cannot start yet waits, and is never told as late.
      for (const x of party.commitments) {
        const row = rows.find((r) => r[0] === x.name)!;
        // Annex B gives the hosting's own day, a Saturday; the client can read the clause of each of their dates.
        const source = x.name === 'Production environment ready' ? 'Due 15 May 2027 (a Saturday, so by 13 May)' : 'the date in the contract';
        expect([x.name, row[4] ?? '']).toEqual([x.name, x.due === null ? '' : x.agreed ? 'the date first agreed' : source]);
        const own = x.relation === 'owes' ? x : null;
        expect(row[6]).toBe(x.kept ? 'Done' : own?.overdue ? 'Late' : own?.waitsToStart ? 'Waiting' : 'Open');
        expect(row[7] ?? null).toEqual(x.doneOn && { date: x.doneOn });
        expect(row[11] ?? '').toMatch(own?.waitsToStart ? /^Waits for / : /^$/);
        // What is owed to them comes from the project team, by no name of ours and with no measure of how far it is.
        if (!own) expect([row[2], row[5] ?? '']).toEqual(['The project team', '']);
      }
    }
    // The testing release has two dates in the contract, and the client's page and file hold both.
    const release = (await api('salma').commitments.party.query({ projectId: P })).commitments.find((x) => x.name === 'Release for user acceptance testing')!;
    expect([release.due, release.otherDue]).toEqual(['2027-06-15', '2027-06-22']);
    expect((await rowsOf('salma')).find((r) => r[0] === release.name)![3]).toBe('Due 15 or 22 June 2027; the contract gives two dates');
    const review = (await rowsOf('salma')).find((r) => r[0] === 'Client review of the design')!;
    // Who waits on it is the project team, and not which of our people (E165).
    expect(review.slice(6, 7).concat(review.slice(11, 13))).toEqual(['Waiting', 'Waits for the project team', 'The project team']);
    // What we owe them is never said to be late: its date is there to read.
    const accepted = (await rowsOf('salma')).find((r) => r[0] === 'Solution design accepted')!;
    expect([accepted[3], accepted[6]]).toEqual([{ date: '2027-03-07' }, 'Open']);
    const team = await api('layla').commitments.list.query({ projectId: P });
    const salma = (await rowsOf('salma')).slice(1).map((r) => r[0]);
    expect(salma.length).toBeLessThan(team.commitments.length);
  });

  it('refuses anyone outside the project', async () => {
    await expect(api('other').transfer.commitmentsExportLink.mutate({ projectId: P, language: 'en' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });
});
