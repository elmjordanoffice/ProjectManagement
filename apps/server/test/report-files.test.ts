/**
 * Delivering approved reports through the routes (docs/reports-and-sponsor.md section 1, items 2 to
 * 5; journeys C2 to C5 at the server's level): the nine files of the client progress report, read
 * back and holding no ring; export refused before approval and after a change; Maha Qasim's template
 * and logo uploads, the refused fixtures, and both templates filled through the route; the live link
 * made, opened, counted, refused once the clock moves eight days and once revoked; the team's and
 * observers' ticks refused when marking the monthly report sent; and Organisation settings refused to
 * everyone but the organisation's owners and admins. The reports are the hand-written approved
 * reports of packages/db/test/report-files-fixture.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDb, createPool, DEMO, withContext } from '@almodeer/db';
import { readDocxLayout, readPdf, readPptx } from '@almodeer/documents';
import { FrozenReportContent, type ReportFormat, type ReportLanguage } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { FIXTURE, OBSERVER, addObserver, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { REPORT_FILES, TODAY, approveReport, clientProgress, draftReport, monthly, steering, type LogoRef } from '../../../packages/db/test/report-files-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { reportDocument } from '../src/delivery/document';
import { frozenLogo, readReport, reportFacts } from '../src/delivery/load';
import { LocalEncryptedStore } from '../src/files';
import { expectedCharts, expectedTexts, isDrawing, readBackDocx, readBackPdf, readBackPptx, readBackTemplate, timesSaid } from '../src/exports/readBack';
import { renderReport, type ReportDocument } from '../src/exports/report';
import { fillReportTemplate, templateBranding } from '../src/exports/reportTemplates';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';
import { namedUnknown } from './namedFiles';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) => new Uint8Array(readFileSync(path.join(here, '../../e2e/fixtures/templates', name)));

const PEOPLE = ['layla', 'hana', 'yousef', 'omar', 'maha', 'faris', 'observer', 'salma', 'rami'] as const;
type Who = (typeof PEOPLE)[number];

let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const cookies = {} as Record<Who, string>;
const api = (who: Who | null) => clientFor(built.app, who ? cookies[who] : null);
const files = new LocalEncryptedStore(baseEnv.FILE_STORAGE_DIR, baseEnv.FILE_ENCRYPTION_KEY);
let logo: LogoRef;
const templates = { word: '', deck: '' };

const run = (text: string, params?: readonly unknown[]) => owner.query(text, params as unknown[]);
const asOwner = async (fn: () => Promise<unknown>) => {
  await owner.query('begin');
  try {
    await fn();
    await owner.query('commit');
  } catch (e) {
    await owner.query('rollback');
    throw e;
  }
};

/** Sends a file to an upload route as a signed-in person, as the app does. */
async function upload(who: Who, route: string, name: string, bytes: Uint8Array, fields: Record<string, string> = {}) {
  const form = new FormData();
  form.append('file', new File([new Uint8Array(bytes)], name));
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  const res = await built.app.fetch(new Request(`http://localhost:8787${route}`, { method: 'POST', body: form, headers: { cookie: cookies[who], 'x-almodeer-org': DEMO.org, origin: baseEnv.APP_ORIGIN } }));
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

const download = async (url: string, { app } = built) => {
  const res = await app.fetch(new Request(`http://localhost:8787${url}`));
  return { status: res.status, bytes: new Uint8Array(await res.arrayBuffer()), type: res.headers.get('content-type') };
};

/** The document a report's files are made from, read as Layla, as the export route reads it. */
async function documentOf(id: string, language: ReportLanguage): Promise<ReportDocument> {
  return withContext(createDb(pools.app), { userId: DEMO.users.layla.id, orgId: DEMO.org }, async (tx) => {
    const row = (await readReport(tx, id))!;
    const content = FrozenReportContent.parse(row.content);
    return reportDocument(content, await reportFacts(tx, row, TODAY), language, await frozenLogo(files, content.logo, 'Sarab Systems'));
  });
}

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of PEOPLE) cookies[who] = await signIn(built.app, who === 'observer' ? OBSERVER.email : DEMO.users[who].email);
  // Maha Qasim, the admin, uploads the logo, so the reports carry it as approved with it.
  const uploaded = await upload('maha', '/api/organisation/logo', 'sarab-logo.png', fixture('sarab-logo.png'));
  expect(uploaded).toEqual({ status: 201, body: { width: 600, height: 200 } });
  const org = (await run('select logo_key, logo_sha256, logo_type from organisation where id = $1', [DEMO.org])).rows[0];
  logo = { key: org.logo_key, sha256: org.logo_sha256, type: org.logo_type };
  await asOwner(async () => {
    for (const spec of [clientProgress([FIXTURE.risk('annex')]), monthly([FIXTURE.risk('testing'), FIXTURE.risk('annex'), FIXTURE.risk('hosting')]), steering([FIXTURE.risk('annex')])]) {
      await draftReport(run, spec, logo);
      await approveReport(run, spec.id);
    }
    await draftReport(run, { ...monthly([]), id: REPORT_FILES.draft, title: 'Monthly report, April 2027' }, logo);
  });
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const LANGUAGES: ReportLanguage[] = ['en', 'ar', 'both'];
const FORMATS: ReportFormat[] = ['pdf', 'docx', 'pptx'];
const linkFor = (id: string, format: ReportFormat, language: ReportLanguage, template: string | null = null) =>
  api('layla').reportDelivery.exportLink.mutate({ id, format, language, template });

describe('the nine files of the approved client progress report (C2)', { timeout: 240_000 }, () => {
  for (const language of LANGUAGES) {
    for (const format of FORMATS) {
      it(`${format.toUpperCase()} in ${language === 'both' ? 'both languages side by side' : language === 'en' ? 'English' : 'Arabic'} reads back whole, in its directions, with no braces and no ring`, async () => {
        const { url } = await linkFor(REPORT_FILES.client, format, language);
        const file = await download(url);
        expect(file.status).toBe(200);
        const doc = await documentOf(REPORT_FILES.client, language);
        const texts = expectedTexts(doc, format);
        const charts = await expectedCharts(doc, format, built.pdf);
        // The client's file carries what a client report may: no internal risk, no sources, no hand-edit notes.
        expect(texts.map((t) => t.text)).toContain(language === 'ar' ? 'خلافات على النطاق لأن الملحق أ مفقود.' : 'Scope disputes because Annex A is missing.');
        expect(texts.map((t) => t.text).join(' ')).not.toMatch(/testing release|Sources|المصادر/);
        let problems;
        let drawings: { svg: string | null; png: Uint8Array | null }[];
        if (format === 'pdf') {
          // The page Chromium printed is the same for the same report; the PDF itself must hold every text.
          const html = (await renderReport(doc, 'pdf', built.pdf)).html!;
          problems = await readBackPdf(file.bytes, html, texts, charts, { pair: language === 'both' });
          drawings = [...html.matchAll(/<svg[\s\S]*?<\/svg>/g)].map((m) => ({ svg: m[0], png: null }));
        } else if (format === 'docx') {
          problems = readBackDocx(file.bytes, texts, charts);
          drawings = readDocxLayout(file.bytes).pictures;
        } else {
          problems = readBackPptx(file.bytes, texts, charts);
          drawings = readPptx(file.bytes).flatMap((s) => s.pictures);
        }
        expect(problems).toEqual([]);
        // Every drawing in the file is one of the report's own charts: the milestone track, never a ring.
        const { logo } = doc;
        const drawn = drawings.filter((d) => !logo || !isDrawing(d, { svg: null, png: logo.data }));
        expect(drawn).toHaveLength(charts.length);
        for (const c of charts) expect(drawn.some((d) => isDrawing(d, c))).toBe(true);
        expect(charts.length).toBe(language === 'both' ? 2 : 1);
      });
    }
  }

  it('gives our own side’s monthly report the hand-edit note and the sources the client’s leaves out', async () => {
    const { url } = await linkFor(REPORT_FILES.monthly, 'docx', 'en');
    const layout = readDocxLayout((await download(url)).bytes);
    const text = layout.paragraphs.map((p) => p.text).join('\n');
    expect(text).toContain('Edited by hand by Hana Aziz. Almodeer computed SAR\u00a0374,400.');
    // Every source once, in one sentence at the foot of the paper.
    expect(text.match(/The figures come from: /g)).toHaveLength(1);
    expect(text).toContain(
      'The figures come from: the status snapshot of 10 March 2027, the Schedule and its contract dates, budget lines, costs entered up to 28 February 2027, budget lines and the Schedule’s progress, spent and work done.',
    );
    // The logo heads it; its drawings are the forecast, the milestone track and the budget: no ring.
    expect(layout.pictures.map((p) => p.alt)).toEqual([
      'Sarab Systems',
      'Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (clause 4.4).',
      'Project kick-off done on 17 January 2027; Solution design accepted late, due 7 March 2027; Integration complete due 30 April 2027; Go-live due 31 August 2027.',
      'SAR\u00a0406,500 spent for work worth SAR\u00a0374,400. If costs carry on as they have so far, the work will cost SAR\u00a03,908,653.85, against a budget of SAR\u00a03,600,000.',
    ]);
  });

  it('refuses a language the report is not in', async () => {
    await expect(linkFor(REPORT_FILES.steering, 'pdf', 'ar')).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });
});

describe('a section with nothing its readers may read', { timeout: 120_000 }, () => {
  it('is in no copy of a client’s report, heading and all: only the manager’s draft says that no risk is marked safe', async () => {
    // Two risks on the project, neither marked safe to share outside.
    await run("update register_entry set sharing = 'internal' where project_id = $1 and kind = 'risk'", [DEMO.project]);
    try {
      expect((await run("select count(*)::int as n from register_entry where project_id = $1 and kind = 'risk' and state = 'confirmed' and status = 'open'", [DEMO.project])).rows[0].n).toBeGreaterThanOrEqual(2);
      const { id } = await api('layla').reports.create.mutate({ projectId: DEMO.project, kind: 'client_progress', language: 'both', milestoneTaskId: null });
      const draft = await api('layla').reports.get.query({ projectId: DEMO.project, id, locale: 'en' });
      if (draft.view !== 'manager') throw new Error('Layla manages the portal');
      expect(draft.notes.blocks.find((n) => n.block === 'risks')!.notes).toEqual([{ is: 'left_out', text: 'No risk is marked safe to share outside, so this section is not in the report.' }]);
      await api('layla').reports.approve.mutate({ id, version: draft.version, includeOnPurpose: true });
      const said: string[] = [];
      const { url } = await api('layla').reportDelivery.makeLink.mutate({ id, days: 7 });
      const page = await api(null).liveLink.open.mutate({ token: url.split('/').at(-1)! });
      said.push(JSON.stringify(page.available ? page.versions : null));
      said.push(readDocxLayout((await download((await linkFor(id, 'docx', 'both')).url)).bytes).paragraphs.map((x) => x.text).join('\n'));
      said.push(JSON.stringify(await readPdf((await download((await linkFor(id, 'pdf', 'en')).url)).bytes)));
      const approved = await api('layla').reports.get.query({ projectId: DEMO.project, id, locale: 'en' });
      said.push(JSON.stringify([approved.laid, approved.papers]));
      for (const text of said) {
        expect(text).toContain('Integration complete');
        expect(text).not.toMatch(/\brisks?\b|المخاطر|لا خطر/i);
      }
      await api('layla').reports.reopen.mutate({ id, version: approved.view === 'manager' ? approved.version : 0 });
    } finally {
      await run("update register_entry set sharing = 'external_safe' where id = $1", [FIXTURE.risk('annex')]);
    }
  });
});

describe('export needs the latest approval to match', { timeout: 120_000 }, () => {
  it('refuses a draft, and nobody but the managers signs a link', async () => {
    await expect(linkFor(REPORT_FILES.draft, 'pdf', 'en')).rejects.toSatisfy((e) => message(e) === 'notApproved');
    await expect(api('yousef').reportDelivery.exportLink.mutate({ id: REPORT_FILES.client, format: 'pdf', language: 'en', template: null })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await expect(api('omar').reportDelivery.exportOptions.query({ id: REPORT_FILES.client })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });

  it('refuses after a change: a link signed before it no longer downloads, until it is approved again', async () => {
    const { url } = await linkFor(REPORT_FILES.steering, 'docx', 'en');
    await asOwner(async () => {
      await run("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await run('select app.reopen_outgoing($1, (select version from outgoing where id = $1))', [REPORT_FILES.steering]);
      await run("update outgoing set title = 'Steering committee pack, March 2027 (revised)', content = jsonb_set(content, '{blocks,1,parts,0,text,en}', $2::jsonb) where id = $1", [
        REPORT_FILES.steering,
        JSON.stringify('Project kick-off was completed on 17 January 2027.'),
      ]);
    });
    expect((await download(url)).status).toBe(409);
    await expect(linkFor(REPORT_FILES.steering, 'docx', 'en')).rejects.toSatisfy((e) => message(e) === 'notApproved');
    await asOwner(() => approveReport(run, REPORT_FILES.steering));
    const again = await download((await linkFor(REPORT_FILES.steering, 'docx', 'en')).url);
    expect(again.status).toBe(200);
    expect(readDocxLayout(again.bytes).paragraphs.map((p) => p.text)).toContain('Project kick-off was completed on 17 January 2027.');
  });

  it('refuses an altered link', async () => {
    const { url } = await linkFor(REPORT_FILES.client, 'pdf', 'en');
    expect((await download(url.replace('f=pdf', 'f=pptx'))).status).toBe(403);
  });
});

describe('organisation templates and the logo (C4)', { timeout: 180_000 }, () => {
  it('accepts the Word and PowerPoint fixtures from Maha Qasim, listing their fields', async () => {
    const word = await upload('maha', '/api/organisation/templates', 'sarab-report.docx', fixture('sarab-report.docx'), { language: 'en' });
    expect(word.status).toBe(201);
    expect((word.body.fields as string[]).sort()).toEqual(['chart.forecast', 'milestones.next', 'org.logo', 'project.name', 'report.period', 'report.title', 'risks.top', 'status.sentence', 'summary']);
    const deck = await upload('maha', '/api/organisation/templates', 'sarab-steering.pptx', fixture('sarab-steering.pptx'), { language: 'en' });
    expect(deck.status).toBe(201);
    templates.word = word.body.id as string;
    templates.deck = deck.body.id as string;
    const settings = await api('maha').organisation.settings.query();
    expect(settings.templates.map((t) => [t.name, t.type, t.language])).toEqual([
      ['sarab-steering', 'pptx', 'en'],
      ['sarab-report', 'docx', 'en'],
    ]);
    expect(settings.templates[1]).toMatchObject({ uploadedBy: 'Maha Qasim', uploadedOn: TODAY });
    expect(settings.logo).toMatchObject({ width: 600, height: 200 });
    const image = await download(settings.logo!.uri);
    expect(image).toMatchObject({ status: 200, type: 'image/png' });
  });

  it('refuses the PDF and the unknown-field fixtures with their reasons in words', async () => {
    const pdfFile = await upload('maha', '/api/organisation/templates', 'sarab-report.pdf', fixture('sarab-report.pdf'));
    expect(pdfFile.status).toBe(422);
    expect(pdfFile.body.reasons).toEqual({
      en: ['A PDF can’t be filled in. Upload the Word or PowerPoint file it was made from.'],
      ar: ['لا يمكن ملء حقول ملف PDF. ارفع ملف Word أو PowerPoint الذي صُنع منه.'],
    });
    const unknown = await upload('maha', '/api/organisation/templates', 'sarab-unknown.docx', fixture('sarab-unknown.docx'));
    expect(unknown.status).toBe(422);
    expect((unknown.body.reasons as { en: string[] }).en).toEqual(['{{project.margin}} is not a field Almodeer fills.']);
    const notLogo = await upload('maha', '/api/organisation/logo', 'sarab-report.pdf', fixture('sarab-report.pdf'));
    expect(notLogo).toEqual({ status: 422, body: { error: 'refused', reasons: { en: ['The logo must be a PNG or JPEG image.'], ar: ['يجب أن يكون الشعار صورة بصيغة PNG أو JPEG.'] } } });
  });

  it('offers each template for its format, language and audience', async () => {
    const options = await api('layla').reportDelivery.exportOptions.query({ id: REPORT_FILES.monthly });
    expect(options).toMatchObject({ approved: true, languages: ['en', 'ar', 'both'], audience: 'sponsor' });
    expect(options.templates.map((t) => t.id).sort()).toEqual([templates.word, templates.deck].sort());
    await expect(linkFor(REPORT_FILES.monthly, 'pptx', 'en', templates.word)).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await expect(linkFor(REPORT_FILES.monthly, 'docx', 'ar', templates.word)).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });

  it('fills the Word template from the monthly report, with every field filled and the header kept', async () => {
    const file = await download((await linkFor(REPORT_FILES.monthly, 'docx', 'en', templates.word)).url);
    expect(file.status).toBe(200);
    const doc = await documentOf(REPORT_FILES.monthly, 'en');
    const { values } = await fillReportTemplate(fixture('sarab-report.docx'), doc, built.pdf);
    expect(Object.entries(values).filter(([, v]) => v.kind === 'omit')).toEqual([]);
    expect(readBackTemplate({ format: 'docx', bytes: file.bytes }, values, 'en')).toEqual([]);
    const layout = readDocxLayout(file.bytes);
    expect(layout.headers.flat().map((p) => p.text)).toEqual(['Sarab Systems: Monthly report, March 2027']);
    expect(layout.pictures.map((p) => p.alt)[0]).toBe('Sarab Systems');
  });

  it('prints the PDF with the Word template chosen in Almodeer’s layout, carrying the logo and the header text', async () => {
    const file = await download((await linkFor(REPORT_FILES.monthly, 'pdf', 'en', templates.word)).url);
    expect(file.status).toBe(200);
    const read = await readPdf(file.bytes, { runningLines: true });
    if ('refused' in read) throw new Error('refused');
    expect(timesSaid(read.paragraphs, 'Sarab Systems: Monthly report, March 2027')).toBe(read.pageCount);
    const doc = await documentOf(REPORT_FILES.monthly, 'en');
    const branding = await templateBranding(fixture('sarab-report.docx'), doc, built.pdf);
    expect(branding).toMatchObject({ accent: '0F6E6E', header: 'Sarab Systems: Monthly report, March 2027' });
    expect(branding!.logo?.data).toEqual(fixture('sarab-logo.png'));
  });

  it('fills the PowerPoint template for the client’s steering pack and drops the budget forecast slide', async () => {
    const options = await api('layla').reportDelivery.exportOptions.query({ id: REPORT_FILES.steering });
    expect(options.templates.map((t) => t.id).sort()).toEqual([templates.word, templates.deck].sort());
    const file = await download((await linkFor(REPORT_FILES.steering, 'pptx', 'en', templates.deck)).url);
    expect(file.status).toBe(200);
    const slides = readPptx(file.bytes);
    expect(slides.map((s) => s.title)).toEqual(['Qamar patient portal', 'Milestones', 'Top risks', 'Decisions for the committee']);
    expect(slides[0]!.paragraphs.map((p) => p.text)).toContain('Steering committee, 10 March 2027');
    expect(slides.flatMap((s) => s.paragraphs.map((p) => p.text)).join(' ')).not.toMatch(/\{\{|\}\}|3,908,653\.85/);
  });

  it('replaces and removes a template, which is then offered no more', async () => {
    const replaced = await upload('maha', '/api/organisation/templates', 'sarab-report.docx', fixture('sarab-report.docx'), { language: 'en', replaces: templates.word });
    expect(replaced.status).toBe(201);
    await expect(linkFor(REPORT_FILES.monthly, 'docx', 'en', templates.word)).rejects.toSatisfy((e) => message(e) === 'templateRetired');
    const settings = await api('maha').organisation.settings.query();
    const now = settings.templates.find((t) => t.id === replaced.body.id)!;
    await api('maha').organisation.removeTemplate.mutate({ id: now.id, version: now.version });
    expect((await api('maha').organisation.settings.query()).templates.map((t) => t.id)).toEqual([templates.deck]);
  });

  it('replaces no template retired meanwhile, and keeps nothing of that upload, so uploading again leaves no copy', async () => {
    const rows = async () => Number((await owner.query('select count(*) as n from report_template where org_id = $1', [DEMO.org])).rows[0].n);
    const before = await rows();
    for (let attempt = 0; attempt < 2; attempt++) {
      const again = await upload('maha', '/api/organisation/templates', 'sarab-report.docx', fixture('sarab-report.docx'), { language: 'en', replaces: templates.word });
      expect([again.status, again.body.error]).toEqual([409, 'changed_elsewhere']);
    }
    expect(await rows()).toBe(before);
    expect((await api('maha').organisation.settings.query()).templates.map((t) => t.id)).toEqual([templates.deck]);
  });
});

describe('Organisation settings belong to the organisation’s owners and admins', () => {
  it('answers Maha Qasim and Faris Nasser, who hold no project role, and refuses everyone else', async () => {
    expect((await api('maha').organisation.settings.query()).organisation).toBe('Sarab Systems');
    expect((await api('faris').organisation.settings.query()).organisation).toBe('Sarab Systems');
    for (const who of ['layla', 'hana', 'yousef', 'omar', 'observer'] as const) {
      await expect(api(who).organisation.settings.query()).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
      await expect(api(who).organisation.removeLogo.mutate()).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
      expect((await upload(who, '/api/organisation/templates', 'sarab-report.docx', fixture('sarab-report.docx'))).status).toBe(403);
      expect((await upload(who, '/api/organisation/logo', 'sarab-logo.png', fixture('sarab-logo.png'))).status).toBe(403);
    }
    const t = (await api('maha').organisation.settings.query()).templates[0]!;
    await expect(api('layla').organisation.removeTemplate.mutate({ id: t.id, version: t.version })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });
});

describe('the live link (C5)', { timeout: 60_000 }, () => {
  const tokenOf = (url: string) => url.split('/r/')[1]!;
  const file: { en?: string; ar?: string } = {};
  let token = '';

  it('is made by the project manager alone, for 1 to 90 days, and shown once', async () => {
    const made = await api('layla').reportDelivery.makeLink.mutate({ id: REPORT_FILES.client, days: 7 });
    expect(made.url).toMatch(new RegExp(`^${baseEnv.APP_ORIGIN}/r/[A-Za-z0-9_-]{43}$`));
    token = tokenOf(made.url);
    await expect(api('hana').reportDelivery.makeLink.mutate({ id: REPORT_FILES.client, days: 7 })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('layla').reportDelivery.makeLink.mutate({ id: REPORT_FILES.client, days: 91 })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await expect(api('layla').reportDelivery.makeLink.mutate({ id: REPORT_FILES.draft, days: 7 })).rejects.toSatisfy((e) => message(e) === 'notApproved');
    // Only its hash is kept.
    expect((await run('select count(*)::int as n from report_link where token_hash = encode(sha256(convert_to($1, $2)), $3)', [token, 'UTF8', 'hex'])).rows[0].n).toBe(1);
    expect(JSON.stringify((await run('select * from report_link')).rows)).not.toContain(token);
  });

  it('opens with no session to the frozen version, counting each open in the report’s history', async () => {
    const page = await api(null).liveLink.open.mutate({ token });
    if (!page.available) throw new Error('unavailable');
    expect(page).toMatchObject({ organisation: 'Sarab Systems', project: 'Qamar patient portal', party: 'Qamar Health Cluster', approvedBy: 'Layla Haddad', language: 'both' });
    expect(page.approvedOn).toBe(TODAY);
    expect(page.versions.map((v) => v.paper.title)).toEqual(['Progress report 1', 'تقرير التقدّم 1']);
    expect(JSON.stringify(page.versions)).toContain('Scope disputes because Annex A is missing.');
    expect(page.logo).toMatchObject({ width: 600, height: 200 });
    expect(page.logo!.uri.startsWith('data:image/png;base64,')).toBe(true);
    await api(null).liveLink.open.mutate({ token });
    const history = await api('hana').reportDelivery.links.query({ id: REPORT_FILES.client });
    expect(history.canManage).toBe(false);
    expect(history.links[0]).toMatchObject({ madeBy: 'Layla Haddad', madeOn: TODAY, expiresOn: '2027-03-17', state: 'live', opens: 2, lastOpenedOn: TODAY });
    // Opens are audited with ids only, among them the approval that was shown.
    const audits = (await run("select details from audit_event where action = 'report_link.open' order by at, cmin::text::bigint")).rows.map((r) => r.details);
    const approval = (await run('select id from outgoing_approval where outgoing_id = $1 order by approved_at desc, id desc limit 1', [REPORT_FILES.client])).rows[0].id;
    expect(audits.at(-1)).toEqual({ report: REPORT_FILES.client, approval });
  });

  it('gives the report as a PDF in the language it is read in, which is no opening of the page', async () => {
    const page = await api(null).liveLink.open.mutate({ token });
    if (!page.available) throw new Error('unavailable');
    const opens = async () => (await api('layla').reportDelivery.links.query({ id: REPORT_FILES.client })).links[0]!.opens;
    const before = await opens();
    for (const { language, paper: { title } } of page.versions) {
      const { url } = (await api(null).liveLink.file.mutate({ token, language }))!;
      file[language] = url;
      const taken = await download(url);
      expect([taken.status, taken.type]).toEqual([200, 'application/pdf']);
      const pages = JSON.stringify(await readPdf(taken.bytes));
      if (language === 'en') expect(pages).toContain(title);
      // As its page, the file names nobody of ours but whoever approved it.
      expect(pages).toContain('Layla');
      expect(pages).not.toContain('Omar');
    }
    expect(await opens()).toBe(before);
    // The link is for this report, in this language, and nothing else.
    expect((await download(file.en!.replace('l=en', 'l=ar'))).status).toBe(403);
    expect((await download(`/api/r/${token}/file`)).status).toBe(403);
    expect((await download(file.en!.replace(token, 'A'.repeat(43)))).status).toBe(403);
    expect(await api(null).liveLink.file.mutate({ token: 'A'.repeat(43), language: 'en' })).toBeNull();
    expect(await api(null).liveLink.file.mutate({ token: 'not a token', language: 'en' })).toBeNull();
  });

  it('is refused once the clock moves eight days, with the organisation to ask', async () => {
    await run("update report_link set created_at = created_at - interval '8 days', expires_at = expires_at - interval '8 days' where token_hash = encode(sha256(convert_to($1, 'UTF8')), 'hex')", [token]);
    expect(await api(null).liveLink.open.mutate({ token })).toEqual({ available: false, organisation: 'Sarab Systems' });
    // A file whose link was signed while it was live is not given either.
    expect((await download(file.en!)).status).toBe(404);
    expect(await api(null).liveLink.file.mutate({ token, language: 'en' })).toBeNull();
    const history = await api('layla').reportDelivery.links.query({ id: REPORT_FILES.client });
    expect(history.links[0]).toMatchObject({ state: 'expired', opens: 3 });
  });

  it('is refused once revoked, and an unknown token names no one', async () => {
    const made = await api('layla').reportDelivery.makeLink.mutate({ id: REPORT_FILES.client, days: 30 });
    const fresh = tokenOf(made.url);
    expect((await api(null).liveLink.open.mutate({ token: fresh })).available).toBe(true);
    await expect(api('hana').reportDelivery.revokeLink.mutate({ linkId: made.linkId })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await api('layla').reportDelivery.revokeLink.mutate({ linkId: made.linkId });
    expect(await api(null).liveLink.open.mutate({ token: fresh })).toEqual({ available: false, organisation: 'Sarab Systems' });
    expect((await api('layla').reportDelivery.links.query({ id: REPORT_FILES.client })).links[0]).toMatchObject({ state: 'revoked', revokedOn: TODAY, opens: 1 });
    expect(await api(null).liveLink.open.mutate({ token: 'A'.repeat(43) })).toEqual({ available: false, organisation: null });
    expect(await api(null).liveLink.open.mutate({ token: 'not a token' })).toEqual({ available: false, organisation: null });
  });

  it('shows what was approved last: while the report is open again the version before, never the draft, and once the new one is approved that, which says which it replaces', async () => {
    const id = REPORT_FILES.steering;
    const made = await api('layla').reportDelivery.makeLink.mutate({ id, days: 30 });
    const links = () => api('layla').reportDelivery.links.query({ id });
    const stateOf = async (linkId: string) => (await links()).links.find((l) => l.id === linkId)!.state;
    const opened = async (url = made.url) => {
      const page = await api(null).liveLink.open.mutate({ token: tokenOf(url) });
      return page.available ? { words: JSON.stringify(page), corrected: page.versions[0]!.paper.corrected ?? null } : page;
    };
    const [before, after] = ['Project kick-off was completed on 17 January 2027.', 'Project kick-off was completed on 18 January 2027.'];
    const risk = 'Scope disputes because Annex A is missing.';
    expect(await stateOf(made.linkId)).toBe('live');
    const first = await opened();
    expect(first).toMatchObject({ words: expect.stringContaining(before) });
    expect(first).toMatchObject({ words: expect.stringContaining(risk) });

    // Opened again and corrected, with a part left out that is for us alone.
    await asOwner(async () => {
      await run("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await run('select app.reopen_outgoing($1, (select version from outgoing where id = $1))', [id]);
      await run(
        `update outgoing set content = jsonb_set(jsonb_set(content, '{blocks,1,parts,0,text,en}', $2::jsonb), '{blocks}',
           (select jsonb_agg(b order by n) from jsonb_array_elements(jsonb_set(content, '{blocks,1,parts,0,text,en}', $2::jsonb)->'blocks') with ordinality x(b, n) where b->>'key' <> 'risks')) where id = $1`,
        [id, JSON.stringify(after)],
      );
    });
    expect(await stateOf(made.linkId)).toBe('live');
    expect(await links()).toMatchObject({ party: 'Qamar Health Cluster', approved: false, showing: TODAY });
    expect(await opened()).toEqual(first);
    /** The words of the PDF that the link gives, a sentence that breaks over two lines whole. */
    const inFile = async () => {
      const read = await readPdf((await download((await api(null).liveLink.file.mutate({ token: tokenOf(made.url), language: 'en' }))!.url)).bytes);
      if ('refused' in read) throw new Error(read.refused);
      return read.paragraphs.map((p) => p.text).join(' ');
    };
    expect(await inFile()).toContain(before);

    await asOwner(() => approveReport(run, id));
    expect(await stateOf(made.linkId)).toBe('live');
    const second = await opened();
    expect(second).toMatchObject({ words: expect.stringContaining(after), corrected: 'Corrected on 10 March 2027. This version replaces the one given earlier that day.' });
    expect(second).not.toMatchObject({ words: expect.stringContaining(risk) });
    expect(JSON.stringify(second)).not.toContain(before);
    const corrected = await inFile();
    expect(corrected).toContain(after);
    expect(corrected).toContain('This version replaces the one');
    expect(corrected).not.toContain(risk);

    // Stopped, it opens neither; one made now opens what stands.
    await api('layla').reportDelivery.revokeLink.mutate({ linkId: made.linkId });
    expect(await opened()).toEqual({ available: false, organisation: 'Sarab Systems' });
    const fresh = await api('layla').reportDelivery.makeLink.mutate({ id, days: 30 });
    expect(await stateOf(fresh.linkId)).toBe('live');
    expect(await opened(fresh.url)).toMatchObject({ words: expect.stringContaining(after) });
  });
});

describe('the day a report was approved, for whoever opens its live link', { timeout: 60_000 }, () => {
  // On the real calendar: the day comes from the project's time zone alone, and not from the date the other tests are pinned to.
  let real: ReturnType<typeof createApp>;
  beforeAll(() => {
    real = createApp(loadEnv(baseEnv), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  });
  afterAll(async () => {
    await real?.pdf.stop();
  });

  it.each([
    { place: 'Riyadh, already the next day', zone: 'Asia/Riyadh', at: '2027-03-08T23:30:00Z', day: '2027-03-09', said: '9 March 2027' },
    { place: 'New York, still the day before', zone: 'America/New_York', at: '2027-03-09T02:30:00Z', day: '2027-03-08', said: '8 March 2027' },
  ])('is the day it was in $place, on its page and in its PDF', async ({ zone, at, day, said }) => {
    const id = REPORT_FILES.client;
    const approval = (await run('select id, approved_at from outgoing_approval where outgoing_id = $1 order by approved_at desc, id desc limit 1', [id])).rows[0];
    const was = (await run('select time_zone from project where id = $1', [DEMO.project])).rows[0].time_zone as string;
    const setTo = async (timeZone: string, approvedAt: Date | string) => {
      await run('update project set time_zone = $2 where id = $1', [DEMO.project, timeZone]);
      await run('update outgoing_approval set approved_at = $2 where id = $1', [approval.id, approvedAt]);
      // A file made of the approval is kept, and would go on saying the day it said.
      await run('delete from report_file where report_id = $1', [id]);
    };
    const { url } = await api('layla').reportDelivery.makeLink.mutate({ id, days: 7 });
    const token = url.split('/r/')[1]!;
    const anyone = clientFor(real.app, null);
    await setTo(zone, at);
    try {
      const page = await anyone.liveLink.open.mutate({ token });
      const file = await download((await anyone.liveLink.file.mutate({ token, language: 'en' }))!.url, real);
      const read = await readPdf(file.bytes);
      if (!page.available || 'refused' in read) throw new Error('unavailable');
      const words = read.paragraphs.map((p) => p.text).join(' ').replace(/\s+/g, ' ');
      expect({ page: page.approvedOn, file: /Approved by Layla Haddad,? (?:on )?(\d+ \w+ \d{4})/.exec(words)?.[1] ?? words }).toEqual({ page: day, file: said });
    } finally {
      await setTo(was, approval.approved_at);
    }
  });
});

describe('a file that was made of an approval (decision E184)', { timeout: 120_000 }, () => {
  const taken = async (id: string, format: ReportFormat, language: ReportLanguage = 'en') => (await download((await linkFor(id, format, language)).url)).bytes;
  const stored = async (id: string) => (await run('select format, language, for_link, file_key from report_file where report_id = $1 order by made_at, id', [id])).rows as { format: string; language: string; for_link: boolean; file_key: string }[];

  it('is given again as it was, whatever changed since, and by the link as by the manager', async () => {
    const id = REPORT_FILES.client;
    const first = { pdf: await taken(id, 'pdf'), docx: await taken(id, 'docx') };
    await run("update organisation set name = 'Sarab Systems Holding' where id = $1", [DEMO.org]);
    try {
      expect(await taken(id, 'pdf')).toEqual(first.pdf);
      expect(await taken(id, 'docx')).toEqual(first.docx);
      const made = await api('layla').reportDelivery.makeLink.mutate({ id, days: 7 });
      const byLink = async (language: 'en' | 'ar') => (await download((await api(null).liveLink.file.mutate({ token: made.url.split('/r/')[1]!, language }))!.url)).bytes;
      expect(await byLink('en')).toEqual(first.pdf);
      // The other way round too: what the link gave first is what the manager gives.
      await run("delete from report_file where report_id = $1 and language = 'ar' and format = 'pdf'", [id]);
      expect(await taken(id, 'pdf', 'ar')).toEqual(await byLink('ar'));
      expect((await stored(id)).filter((f) => f.format === 'pdf' && f.language === 'ar')).toHaveLength(1);
    } finally {
      await run("update organisation set name = 'Sarab Systems' where id = $1", [DEMO.org]);
    }
  });

  it('is one file where two ask at once, and the other leaves storage', async () => {
    const id = REPORT_FILES.monthly;
    await run('delete from report_file where report_id = $1', [id]);
    const [a, b] = await Promise.all([taken(id, 'pptx'), taken(id, 'pptx')]);
    expect(a).toEqual(b);
    expect(await stored(id)).toHaveLength(1);
    expect(await namedUnknown(owner)).toEqual([]);
  });

  it('is never the earlier version’s where the next is approved while the link’s PDF is being printed', async () => {
    const id = 'd1000000-0000-4000-8000-0000000000f4';
    const [before, after] = ['The pilot starts on 1 March 2027.', 'The pilot starts on 20 March 2027.'];
    const opening = (words: string) =>
      run("update outgoing set content = jsonb_set(content, '{blocks,1,parts,0,text,en}', $2::jsonb) where id = $1", [id, JSON.stringify(words)]);
    await asOwner(async () => {
      await draftReport(run, { ...steering([FIXTURE.risk('annex')]), id, title: 'Steering committee pack, pilot' }, logo);
      await opening(before);
      await approveReport(run, id);
    });
    const token = (await api('layla').reportDelivery.makeLink.mutate({ id, days: 7 })).url.split('/r/')[1]!;
    await asOwner(async () => {
      await run("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await run('select app.reopen_outgoing($1, (select version from outgoing where id = $1))', [id]);
      await opening(after);
    });
    const words = async (bytes: Uint8Array) => {
      const read = await readPdf(bytes);
      if ('refused' in read) throw new Error(read.refused);
      return read.paragraphs.map((p) => p.text).join(' ');
    };
    const byLink = async () => words((await download((await api(null).liveLink.file.mutate({ token, language: 'en' }))!.url)).bytes);

    // The client asks for the PDF while the first version is shown; before it is printed, the manager approves the second.
    const print = built.pdf.paper.bind(built.pdf);
    const printing = vi.spyOn(built.pdf, 'paper').mockImplementationOnce(async (html, scale) => {
      const bytes = await print(html, scale);
      await asOwner(() => approveReport(run, id));
      return bytes;
    });
    expect(await byLink()).toContain(before);
    printing.mockRestore();
    // What was printed is kept under neither, and leaves storage.
    expect(await stored(id)).toEqual([]);
    expect((await run('select count(*)::int as n from conversation_file_removed where removed_at > now() - interval \'1 minute\' and file_key not in (select file_key from report_file)')).rows[0].n).toBeGreaterThan(0);

    const second = await byLink();
    expect(second).toContain(after);
    expect(second).not.toContain(before);
    // Whoever took the first along is told so, though they never opened the page.
    expect(second).toContain('This version replaces the one');
    const ours = await words(await taken(id, 'pdf'));
    expect(ours).toContain(after);
    expect(ours).not.toContain(before);
  });

  it('goes when another version is approved in its place', async () => {
    const id = REPORT_FILES.steering;
    await taken(id, 'pdf');
    const old = await stored(id);
    expect(old.length).toBeGreaterThan(0);
    await asOwner(async () => {
      await run("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await run('select app.reopen_outgoing($1, (select version from outgoing where id = $1))', [id]);
      await run("update outgoing set title = 'Steering committee pack, March 2027 (third)' where id = $1", [id]);
    });
    // While it is open again the version before is still there for its link.
    expect(await stored(id)).toEqual(old);
    await asOwner(() => approveReport(run, id));
    expect(await stored(id)).toEqual([]);
    expect((await run('select count(*)::int as n from conversation_file_removed where file_key = any($1::text[])', [old.map((f) => f.file_key)])).rows[0].n).toBe(old.length);
  });
});

describe('Mark as sent for reports (C3)', () => {
  it('greys out the team and observers for the monthly report, for the database’s reasons', async () => {
    const options = await api('layla').reportDelivery.sendOptions.query({ id: REPORT_FILES.monthly });
    expect(options.refusals).toEqual([
      { role: 'team', reason: 'budget' },
      { role: 'team', reason: 'internal_entries' },
      { role: 'observer', reason: 'budget' },
      { role: 'observer', reason: 'internal_entries' },
    ]);
    expect(options.recipients.find((r) => r.name === 'Omar Saleh')).toMatchObject({ party: 'Sarab Systems', pick: { personId: DEMO.people.omar } });
  });

  it('proposes whoever at the client holds the work, not the first by the alphabet, and nobody where that is unclear', async () => {
    const proposed = async (id: string) => (await api('layla').reportDelivery.sendOptions.query({ id })).proposed;
    expect(await proposed(REPORT_FILES.monthly)).toBe(`person:${DEMO.people.omar}`);
    const second = 'd1000000-0000-4000-8000-0000000000e5';
    await run("insert into person (id, org_id, project_id, party_id, name) select $1, org_id, project_id, party_id, 'Abeer Mansour' from person where id = $2", [second, DEMO.people.salma]);
    try {
      expect(await proposed(REPORT_FILES.client)).toBe(`person:${DEMO.people.salma}`);
      const near = (await api('layla').reportDelivery.sendOptions.query({ id: REPORT_FILES.client })).recipients.filter((r) => r.near);
      expect(near.map((r) => r.name)).toEqual(expect.arrayContaining(['Abeer Mansour', 'Salma Rahman']));
      expect(near[0]!.name).toBe('Abeer Mansour');
      // She holds as much as Salma: a person says which of them has it.
      await run("insert into task_assignment (id, org_id, project_id, task_id, person_id) select gen_random_uuid(), a.org_id, a.project_id, a.task_id, $1 from task_assignment a where a.person_id = $2", [second, DEMO.people.salma]);
      expect(await proposed(REPORT_FILES.client)).toBeNull();
    } finally {
      await run('delete from task_assignment where person_id = $1', [second]);
      await run('delete from person where id = $1', [second]);
    }
  });

  it('refuses a direct call ticking the team or observers, and one with no recipient', async () => {
    const { version } = await api('layla').reportDelivery.sendOptions.query({ id: REPORT_FILES.monthly });
    const send = (share: ('team' | 'sponsor' | 'observer')[], who: Who = 'layla') =>
      api(who).reportDelivery.markSent.mutate({ id: REPORT_FILES.monthly, version, sentOn: TODAY, share, recipients: [{ personId: DEMO.people.omar }] });
    await expect(send(['sponsor', 'team'])).rejects.toSatisfy((e) => message(e) === 'shareRefused');
    await expect(send(['observer'])).rejects.toSatisfy((e) => message(e) === 'shareRefused');
    await expect(send(['sponsor'], 'hana')).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('layla').reportDelivery.markSent.mutate({ id: REPORT_FILES.monthly, version, sentOn: TODAY, share: ['sponsor'], recipients: [] })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await expect(api('layla').reportDelivery.markSent.mutate({ id: REPORT_FILES.monthly, version, sentOn: '2027-03-11', share: ['sponsor'], recipients: [{ personId: DEMO.people.omar }] })).rejects.toSatisfy((e) => message(e) === 'dateInFuture');
    await expect(api('layla').reportDelivery.markSent.mutate({ id: REPORT_FILES.draft, version: 1, sentOn: TODAY, share: [], recipients: [{ personId: DEMO.people.omar }] })).rejects.toSatisfy((e) => message(e) === 'notApproved');
  });

  it('records who it went to, frozen as names and parties, and shares it with the sponsor alone', async () => {
    const { version } = await api('layla').reportDelivery.sendOptions.query({ id: REPORT_FILES.monthly });
    await api('layla').reportDelivery.markSent.mutate({ id: REPORT_FILES.monthly, version, sentOn: TODAY, share: ['sponsor'], recipients: [{ personId: DEMO.people.omar }] });
    const row = (await run('select status, sent_on::text, shared_with_roles::text[] as roles, recipients from outgoing where id = $1', [REPORT_FILES.monthly])).rows[0];
    expect(row).toEqual({ status: 'sent', sent_on: TODAY, roles: ['sponsor'], recipients: [{ name: 'Omar Saleh', party: 'Sarab Systems', personId: DEMO.people.omar, partyId: DEMO.partyUs }] });
    // Sent, it still exports and still takes a live link.
    expect((await download((await linkFor(REPORT_FILES.monthly, 'pdf', 'ar')).url)).status).toBe(200);
  });

  it('gives whoever it was given to its PDF, the same one, and nobody else', async () => {
    const id = REPORT_FILES.client;
    const given = (who: Who, report: string, language: 'en' | 'ar' = 'en') => api(who).reportDelivery.givenLink.mutate({ projectId: DEMO.project, id: report, language });
    const missing = (e: unknown) => code(e) === 'NOT_FOUND';
    // Approved, and not given yet: nobody outside has it.
    await expect(given('salma', id)).rejects.toSatisfy(missing);
    const { version } = await api('layla').reportDelivery.sendOptions.query({ id });
    await api('layla').reportDelivery.markSent.mutate({ id, version, sentOn: TODAY, share: [], recipients: [{ personId: DEMO.people.salma }] });
    for (const language of ['en', 'ar'] as const) {
      const hers = await download((await given('salma', id, language)).url);
      expect([hers.status, hers.type]).toEqual([200, 'application/pdf']);
      expect(hers.bytes).toEqual((await download((await linkFor(id, 'pdf', language)).url)).bytes);
    }
    await expect(given('rami', id)).rejects.toSatisfy(missing);
    await expect(given('yousef', id)).rejects.toSatisfy(missing);
    // The sponsor has the one that was shared with him; the client doesn't read our own side's.
    expect((await download((await given('omar', REPORT_FILES.monthly)).url)).status).toBe(200);
    await expect(given('salma', REPORT_FILES.monthly)).rejects.toSatisfy(missing);
    // Her link is hers, for that report, and is read again as her when it is pressed.
    const { url } = await given('salma', id);
    expect((await download(url.replace(id, REPORT_FILES.monthly))).status).toBe(403);
    expect((await download(url.replace(DEMO.users.salma.id, DEMO.users.rami.id))).status).toBe(403);
  });
});

describe('a report’s logo', () => {
  it('stays with the approved report, though the organisation took it down and the same picture was deleted elsewhere', async () => {
    const attached = await upload('hana', `/api/tasks/${planId('sdd')}/attachments`, 'our-logo.png', fixture('sarab-logo.png'));
    expect(attached.status).toBe(201);
    // Two reports that the app prepared itself: whoever approves one sees the logo it will be sent with.
    const sheet = async (id: string) => await api('layla').reports.get.query({ projectId: DEMO.project, id, locale: 'en' });
    const made = async () => (await api('layla').reports.create.mutate({ projectId: DEMO.project, kind: 'monthly', language: 'en' })).id;
    const [draft, given] = [await made(), await made()];
    for (const id of [draft, given]) expect((await sheet(id)).logo).toMatchObject({ width: 600, height: 200 });
    await api('layla').reports.approve.mutate({ id: given, version: (await sheet(given)).version!, includeOnPurpose: true });
    const { id: commentId } = await api('hana').tasks.addComment.mutate({ taskId: planId('sdd'), body: 'For the cover.', files: [attached.body.id as string] });
    await api('maha').organisation.removeLogo.mutate();
    await api('hana').tasks.deleteComment.mutate({ commentId });
    // The comment's day is over, and the worker takes out of storage what nothing needs any more.
    await run("update removed_line set removed_at = removed_at - interval '25 hours' where id = $1", [commentId]);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60 * 60_000 });
    try {
      await built.worker.sweepConversation();
    } finally {
      vi.useRealTimers();
    }
    expect((await run('select 1 from removed_line where id = $1', [commentId])).rows).toEqual([]);
    const pdf = await download((await linkFor(REPORT_FILES.client, 'pdf', 'en')).url);
    expect([pdf.status, pdf.type]).toEqual([200, 'application/pdf']);
    expect((await documentOf(REPORT_FILES.client, 'en')).logo!.data).toEqual(fixture('sarab-logo.png'));
    // The sheet its manager reads has it too, as its files do; a draft has the logo as it is now, and there is none.
    const { logo: approved } = await sheet(given);
    expect(approved).toMatchObject({ width: 600, height: 200 });
    expect(await download(approved!.uri)).toMatchObject({ status: 200, type: 'image/png' });
    expect((await download(approved!.uri.replace(/k=[^&]+/, 'k=another'))).status).toBe(403);
    expect((await sheet(draft)).logo).toBeNull();
    // And no other place names a stored file that the database doesn’t know of.
    expect(await namedUnknown(owner)).toEqual([]);
  });
});
