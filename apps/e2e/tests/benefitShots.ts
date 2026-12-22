import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, USERS, confirmFacts, confirmRegisters, ensureReading, startRegisters, trpc, trpcStatus } from './helpers';
import { ensureBenefits, VALUES_FILE } from './benefits-fixture';
import { ensureKnowledge } from './knowledge-fixture';
import { rewriteAnswer } from './shot-states';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 5b, benefits after go-live (docs/closure-and-portfolio.md section
 * 5), into docs/design-review/phase-5b/after/: on Qamar lab results app as its fixtures play it with its
 * benefits, on Wednesday 10 March 2027, the Benefits page with its progress rows and as a list, B1's page
 * with its values over time, every month of it holding a value, B3 too early, B2 realised, the sheets to
 * correct a value, set how it is measured and stop measuring, the import page and its preview, the
 * closure report's benefits block as it reads today, the loading, error and refusal states, and the
 * Benefits page of a project with no benefit; on 2 April 2027, Hana's Today, Omar's home and the
 * managers' Benefits page with the values due, and "Record a value" on the month due. Then, on 10 March,
 * the fixture's import undone: B1's value withdrawn in its history, B3 with no value since measuring
 * started, and the first import's preview; and, the import applied again, a file that corrects two
 * values with one reason. `benefitEndShots` comes after the archive's shots, on the archived project:
 * its Today, the sponsor's home and the Benefits page with the values due, and a value recorded there;
 * on 3 May 2027, B1 missed its target date, then marked not realised and B3 stopped, and B2 measured
 * again to be marked realised; and a benefit of the Qamar patient portal before go-live.
 * `benefitReportShots` comes last of all, after the closure pack's shots, since the report it prepares is
 * an outgoing document every archive and pack shot would list: the closure report's benefits block on
 * QLR live again, B2 realised again. Sheets are shot open, never saved; the import's undo and its second
 * import, the verdicts and the report are made through the routes, as the person would, each once.
 */
export interface BenefitShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as: keyof typeof USERS;
  project: (request: APIRequestContext) => Promise<string>;
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** QLR with its benefits on a day, as Hana reads the project list. */
const on = (day: string) => async (request: APIRequestContext) => {
  const played = await ensureBenefits(request);
  await moveDay(request, day);
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  return played.project;
};
const qlr = on('2027-03-10');
const due = on('2027-04-02');

type Listed = { benefits: { id: string; label: string | null; verdict: { verdict: string } | null }[] };

/**
 * A benefit's page by its number. A path is worked out after the shot's project has set its day, so it reads QLR as Hana
 * does without moving the day, as ensureBenefits would.
 */
const benefit = (label: 'B1' | 'B2' | 'B3') => async (request: APIRequestContext) => {
  const project = await ensureKnowledge(request);
  const list = await trpc<Listed>(request, 'benefits.list', { projectId: project }, 'query');
  return `/plan/scope/benefits/${list.benefits.find((b) => b.label === label)!.id}`;
};

type Imports = { id: string; undone: unknown }[];
const importsOf = (request: APIRequestContext, project: string) => trpc<Imports>(request, 'benefits.imports', { projectId: project }, 'query');

/** QLR on 10 March with every import undone, as Hana undoes the fixture's from the import page: its values withdrawn, kept in each history. */
const undone = async (request: APIRequestContext) => {
  const project = await qlr(request);
  for (const x of await importsOf(request, project)) if (!x.undone) await trpc(request, 'benefits.undoImport', { id: x.id }, 'mutation');
  return project;
};

/** Sends a values file to the import route, as the import page does, and gives the file as the preview reads it. */
async function sendValues(request: APIRequestContext, project: string, name: string, buffer: Buffer, mimeType: string) {
  const res = await request.post(`/api/projects/${project}/benefits/import`, { headers: { 'x-almodeer-org': DEMO.org }, multipart: { file: { name, mimeType, buffer } } });
  expect(res.ok(), `values file: ${res.status()}`).toBe(true);
  return ((await res.json()) as { file: { key: string; sha256: string; name: string } }).file;
}

/** QLR on 10 March with the values file imported again once every import was undone, so February's values count again. */
const reimported = async (request: APIRequestContext) => {
  const project = await qlr(request);
  if ((await importsOf(request, project)).every((x) => x.undone)) {
    const file = await sendValues(request, project, 'qlr-benefit-values.xlsx', readFileSync(VALUES_FILE), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    await trpc(request, 'benefits.importApply', { projectId: project, file, correct: false, reason: null }, 'mutation');
  }
  return project;
};

/** A file whose two rows hold a value other than the one recorded for their month: each kept only with "Correct the values". */
const REVISED = {
  name: 'qlr-benefit-values-revised.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from(['Benefit,For,Value,From,Note', 'B1,2027-01,2650,Qamar’s revised call centre report for January 2027,', 'B3,2027-02,7450,The clinics’ corrected print counts for February 2027,'].join('\n')),
};

/** Wadi Ghaim refill app, which records no benefit, as Hana, its co-manager, reads it on 10 March 2027. */
const noBenefits = async (request: APIRequestContext) => {
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  const project = await ensureWadiGhaim(request);
  await moveDay(request, '2027-03-10');
  return project;
};

const sentence = (p: Page) => expect(p.getByTestId('benefits-sentence')).toBeVisible();
const page = (p: Page) => expect(p.getByTestId('benefit-answer')).toBeVisible();
const routeOf = (procedure: string) => new RegExp(`/trpc/[^?]*\\b${procedure.replace('.', '\\.')}\\b`);
/** Holds a route's answer back, so its loading state shows. */
const hold = (procedure: string) => async (p: Page) => {
  await p.route(routeOf(procedure), () => undefined);
};
/** Answers a route with a server error, so its error state shows. */
const fail = (procedure: string) => async (p: Page) => {
  await p.route(routeOf(procedure), (r) => r.fulfill({ status: 503, json: { error: 'unavailable' } }));
};
/** Brings a part of the page to the top, so the shot shows it. */
const toTop = (p: Page, testId: string) => p.getByTestId(testId).evaluate((el) => el.scrollIntoView({ block: 'start' }));

export function benefitShots(): BenefitShot[] {
  return [
    { name: 'benefits-progress', signedIn: true, as: 'hana', path: '/plan/scope?view=benefits', project: qlr, ready: sentence },
    { name: 'benefits-as-list', signedIn: true, as: 'hana', path: '/plan/scope?view=benefits&as=list', project: qlr, ready: sentence },
    { name: 'benefits-sponsor', signedIn: true, as: 'omar', path: '/plan/scope?view=benefits', project: qlr, ready: sentence },
    { name: 'benefits-loading', signedIn: true, as: 'hana', path: '/plan/scope?view=benefits', project: qlr, before: hold('benefits.list'), ready: (p) => expect(p.getByRole('heading', { level: 1 })).toBeVisible() },
    {
      name: 'benefits-error',
      signedIn: true,
      as: 'hana',
      path: '/plan/scope?view=benefits',
      project: qlr,
      before: fail('benefits.list'),
      // The list's route may share its request with the register's, whose words then say it could not load.
      ready: (p) => expect(p.getByRole('alert').first()).toBeVisible(),
    },
    { name: 'benefit-b1', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, ready: page },
    { name: 'benefit-b1-measure', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, ready: async (p) => (await page(p), await toTop(p, 'benefit-measure')) },
    // The history is under "Show more", beneath the answer, the visual and the three blocks.
    { name: 'benefit-b1-history', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, ready: async (p) => (await page(p), await p.getByTestId('benefit-show-more').click(), await toTop(p, 'benefit-history')) },
    { name: 'benefit-b1-as-list', signedIn: true, as: 'omar', path: async (r) => `${await benefit('B1')(r)}?as=list`, project: qlr, ready: page },
    { name: 'benefit-b3-too-early', signedIn: true, as: 'hana', path: benefit('B3'), project: qlr, ready: page },
    // Go-live done with no day recorded, as on a project that went live before the progress history (the review of Phase 5,
    // finding 4): the benefit says so and offers a manager a date, never a day made up.
    {
      name: 'benefit-no-done-day',
      signedIn: true,
      as: 'hana',
      path: benefit('B1'),
      project: qlr,
      before: (p) =>
        rewriteAnswer(p, 'benefits.get', (data) => {
          const d = data as { benefit: Record<string, unknown> };
          return {
            ...d,
            benefit: { ...d.benefit, startedOn: null, state: 'not_started', reading: { key: 'not_started' }, start: { kind: 'go_live', undated: true }, measured: [], latest: null, due: [] },
          };
        }),
      ready: async (p) => {
        await page(p);
        await expect(p.getByTestId('benefit-start-on-date')).toBeVisible();
      },
    },
    { name: 'benefit-b2-realised', signedIn: true, as: 'omar', path: benefit('B2'), project: qlr, ready: async (p) => (await page(p), await expect(p.getByTestId('benefit-verdict')).toBeVisible()) },
    {
      // Every month of B1 holds a value on 10 March: "Correct a value", then November chosen.
      name: 'benefit-correct',
      signedIn: true,
      as: 'omar',
      path: benefit('B1'),
      project: qlr,
      ready: async (p, ar) => {
        await page(p);
        await p.getByTestId('benefit-answer').getByRole('button', { name: ar ? 'تصحيح قيمة' : 'Correct a value' }).click();
        await p.getByRole('radio', { name: ar ? 'نوفمبر 2026' : 'November 2026' }).click();
        await expect(p.getByRole('dialog', { name: ar ? 'تصحيح القيمة' : 'Correct the value' })).toBeVisible();
      },
    },
    {
      name: 'benefit-measure-sheet',
      signedIn: true,
      as: 'hana',
      path: benefit('B1'),
      project: qlr,
      ready: async (p, ar) => {
        await page(p);
        await p.getByRole('button', { name: ar ? 'تغيير طريقة القياس' : 'Change how it is measured' }).click();
        await expect(p.getByTestId('measure-form')).toBeVisible();
      },
    },
    {
      name: 'benefit-stop-measuring',
      signedIn: true,
      as: 'hana',
      path: benefit('B1'),
      project: qlr,
      ready: async (p, ar) => {
        await page(p);
        await p.getByTestId('benefit-verdict').getByRole('button', { name: ar ? 'إيقاف القياس' : 'Stop measuring' }).click();
        await expect(p.getByRole('dialog', { name: ar ? 'إيقاف القياس' : 'Stop measuring' })).toBeVisible();
      },
    },
    { name: 'benefit-loading', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, before: hold('benefits.get'), ready: (p) => expect(p.getByTestId('benefit-loading')).toBeVisible() },
    {
      name: 'benefit-error',
      signedIn: true,
      as: 'hana',
      path: benefit('B1'),
      project: qlr,
      before: fail('benefits.get'),
      ready: (p, ar) => expect(p.getByText(ar ? 'تعذّر تحميل هذه المنفعة.' : 'This benefit couldn’t load.')).toBeVisible(),
    },
    {
      name: 'benefit-refused',
      signedIn: true,
      as: 'yousef',
      path: benefit('B1'),
      project: qlr,
      // The refusal is the page's title, in gender-neutral Arabic.
      ready: async (p, ar) => {
        await expect(p.getByTestId('benefit-refused')).toBeVisible();
        await expect(p.getByText(ar ? 'هذه المنفعة غير موجودة، أو لا صلاحية للوصول إليها.' : 'This benefit isn’t here, or you don’t have access to it.')).toBeVisible();
      },
    },
    { name: 'benefit-import', signedIn: true, as: 'hana', path: '/plan/scope/benefits/import', project: qlr, ready: (p) => expect(p.getByTestId('benefit-imports')).toBeVisible() },
    {
      name: 'benefit-import-preview',
      signedIn: true,
      as: 'hana',
      path: '/plan/scope/benefits/import',
      project: qlr,
      ready: async (p, ar) => {
        const chooser = p.waitForEvent('filechooser');
        await p.getByRole('button', { name: ar ? 'اختيار ملف' : 'Choose a file' }).click();
        await (await chooser).setFiles(VALUES_FILE);
        await expect(p.getByTestId('import-summary')).toBeVisible();
      },
    },
    { name: 'benefits-empty', signedIn: true, as: 'hana', path: '/plan/scope?view=benefits', project: noBenefits, ready: (p) => expect(p.getByTestId('register-answer')).toBeVisible() },
    { name: 'today-benefits-due', signedIn: true, as: 'hana', path: '/today', project: due, ready: async (p) => (await expect(p.getByTestId('benefits-due')).toBeVisible(), await toTop(p, 'benefits-due')) },
    { name: 'sponsor-benefits-due', signedIn: true, as: 'omar', path: async (r) => `/sponsor?project=${await due(r)}`, project: due, ready: async (p) => (await expect(p.getByTestId('sponsor-benefit-due')).toBeVisible(), await toTop(p, 'sponsor-needs')) },
    // The managers read "Due" beside each benefit with a value due.
    { name: 'benefits-due', signedIn: true, as: 'hana', path: '/plan/scope?view=benefits', project: due, ready: sentence },
    {
      // March 2027 has ended and holds no value: "Record a value" offers it, and it alone.
      name: 'benefit-record',
      signedIn: true,
      as: 'omar',
      path: benefit('B1'),
      project: due,
      ready: async (p, ar) => {
        await page(p);
        await p.getByTestId('benefit-answer').getByRole('button', { name: ar ? 'تسجيل قيمة' : 'Record a value' }).click();
        await expect(p.getByTestId('record-value')).toBeVisible();
      },
    },
    // The fixture's import undone: B1's February value withdrawn and kept in its history; B3 with no value since measuring started.
    // The history is under "Show more", beneath the answer, the visual and the three blocks.
    {
      name: 'benefit-withdrawn',
      signedIn: true,
      as: 'hana',
      path: benefit('B1'),
      project: undone,
      ready: async (p) => (await page(p), await p.getByTestId('benefit-show-more').click(), await toTop(p, 'benefit-history')),
    },
    { name: 'benefit-no-value', signedIn: true, as: 'hana', path: benefit('B3'), project: undone, ready: page },
    {
      // The first import's preview: 4 rows read, 2 to keep, B4 no benefit of this project and April 2027 not ended.
      name: 'benefit-import-first',
      signedIn: true,
      as: 'hana',
      path: '/plan/scope/benefits/import',
      project: undone,
      ready: async (p, ar) => {
        const chooser = p.waitForEvent('filechooser');
        await p.getByRole('button', { name: ar ? 'اختيار ملف' : 'Choose a file' }).click();
        await (await chooser).setFiles(VALUES_FILE);
        await expect(p.getByTestId('import-summary')).toBeVisible();
      },
    },
    {
      // The import applied again; a file that holds other values for two months, kept with "Correct the values" and one reason.
      name: 'benefit-import-correct',
      signedIn: true,
      as: 'hana',
      path: '/plan/scope/benefits/import',
      project: reimported,
      ready: async (p, ar) => {
        const chooser = p.waitForEvent('filechooser');
        await p.getByRole('button', { name: ar ? 'اختيار ملف' : 'Choose a file' }).click();
        await (await chooser).setFiles(REVISED);
        const preview = p.getByTestId('import-preview');
        await preview.getByRole('switch', { name: ar ? 'تصحيح القيم' : 'Correct the values' }).click();
        await preview.getByLabel(ar ? 'سبب التصحيح' : 'Why they are corrected').fill(ar ? 'صحّح العميل عدد اتصالات يناير، وصحّحت العيادات أعداد الطباعة لفبراير.' : 'Qamar revised January’s call count, and the clinics their February print counts.');
        await expect(preview.getByRole('button', { name: ar ? 'استيراد قيمتين' : 'Import 2 values' })).toBeEnabled();
      },
    },
  ];
}

/** QLR archived (by the archive's shots), on 2 April 2027, when B3's March value is due to Hana. */
const archivedDue = async (request: APIRequestContext) => {
  const project = await due(request);
  const p = await trpc<{ archived: unknown }>(request, 'projects.get', { projectId: project }, 'query');
  if (!p.archived) await trpc(request, 'archive.archive', { projectId: project, note: 'CR-2’s signed copy is on its way from Qamar.' }, 'mutation');
  return project;
};

/** The archived QLR on 3 May 2027, the day after B1's target date of 30 April passed with 2,350 calls a month against 1,500. */
const pastTarget = async (request: APIRequestContext) => {
  const project = await archivedDue(request);
  await moveDay(request, '2027-05-03');
  return project;
};

/** Records a verdict once, as Hana does on the benefit's page: a benefit whose newest verdict is already this one is left as it is. */
const verdictOn = async (request: APIRequestContext, project: string, label: 'B1' | 'B2' | 'B3', key: 'realised' | 'not_realised' | 'stopped' | 'measuring', reason: string | null) => {
  const b = (await trpc<Listed>(request, 'benefits.list', { projectId: project }, 'query')).benefits.find((x) => x.label === label)!;
  if (b.verdict?.verdict !== key) await trpc(request, 'benefits.verdict', { id: b.id, verdict: key, reason }, 'mutation');
};
const verdict = (label: 'B1' | 'B2' | 'B3', key: 'not_realised' | 'stopped' | 'measuring', reason: string | null) => async (request: APIRequestContext) => {
  const project = await pastTarget(request);
  await verdictOn(request, project, label, key, reason);
  return project;
};
const notRealised = verdict('B1', 'not_realised', 'Calls fell to 2,350 a month but stayed well above 1,500 by 30 April 2027; Qamar’s clinics still phone patients with results.');
const stopped = async (request: APIRequestContext) => {
  await notRealised(request);
  return verdict('B3', 'stopped', 'The clinics now print only on a patient’s request, so the count no longer shows what the app changed.')(request);
};
const measuredAgain = async (request: APIRequestContext) => {
  await stopped(request);
  return verdict('B2', 'measuring', 'Measured again to record the verdict on its latest values.')(request);
};

/** The Qamar patient portal with its benefits confirmed as step 3b's drafts give them, before its go-live. */
const qppBenefits = async (request: APIRequestContext) => {
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  await moveDay(request, '2027-03-10');
  // The registers are drafted from the contract's reading, as journey R1 drafts them.
  await ensureReading(request);
  await confirmFacts(request);
  await startRegisters(request);
  await confirmRegisters(request, ['benefits']);
  return DEMO.project;
};
const qppBenefit = async (request: APIRequestContext) => {
  await qppBenefits(request);
  const list = await trpc<{ benefits: { id: string }[] }>(request, 'benefits.list', { projectId: DEMO.project }, 'query');
  return `/plan/scope/benefits/${list.benefits[0]!.id}`;
};

export function benefitEndShots(): BenefitShot[] {
  return [
    { name: 'today-archived-benefits-due', signedIn: true, as: 'hana', path: '/today', project: archivedDue, ready: (p) => expect(p.getByTestId('benefit-due')).toBeVisible() },
    {
      name: 'sponsor-archived-benefits-due',
      signedIn: true,
      as: 'omar',
      path: async (r) => `/sponsor?project=${await archivedDue(r)}`,
      project: archivedDue,
      ready: async (p) => (await expect(p.getByTestId('sponsor-benefit-due')).toBeVisible(), await toTop(p, 'sponsor-needs')),
    },
    // Benefits are measured after a project closes: the archived project's Benefits page says so, with the values due.
    { name: 'benefits-archived', signedIn: true, as: 'hana', path: '/plan/scope?view=benefits', project: archivedDue, ready: sentence },
    {
      name: 'benefit-record-archived',
      signedIn: true,
      as: 'omar',
      path: benefit('B1'),
      project: archivedDue,
      ready: async (p, ar) => {
        await page(p);
        await p.getByTestId('benefit-answer').getByRole('button', { name: ar ? 'تسجيل قيمة' : 'Record a value' }).click();
        await expect(p.getByTestId('record-value')).toBeVisible();
      },
    },
    // 3 May 2027: B1's target date has passed short of its target, the only red in benefits.
    { name: 'benefits-missed', signedIn: true, as: 'hana', path: '/plan/scope?view=benefits', project: pastTarget, ready: sentence },
    { name: 'benefit-missed', signedIn: true, as: 'hana', path: benefit('B1'), project: pastTarget, ready: page },
    { name: 'benefit-not-realised', signedIn: true, as: 'hana', path: benefit('B1'), project: notRealised, ready: async (p) => (await page(p), await expect(p.getByTestId('benefit-verdict')).toBeVisible()) },
    { name: 'benefit-stopped', signedIn: true, as: 'hana', path: benefit('B3'), project: stopped, ready: async (p) => (await page(p), await expect(p.getByTestId('benefit-verdict')).toBeVisible()) },
    { name: 'benefits-closed', signedIn: true, as: 'hana', path: '/plan/scope?view=benefits', project: stopped, ready: sentence },
    {
      // B2 measured again: met, so "Mark as realised" is offered, and its sheet keeps the latest value and the target beside the verdict.
      name: 'benefit-mark-realised',
      signedIn: true,
      as: 'hana',
      path: benefit('B2'),
      project: measuredAgain,
      ready: async (p, ar) => {
        await page(p);
        await p.getByTestId('benefit-verdict').getByRole('button', { name: ar ? 'تسجيلها متحققة' : 'Mark as realised' }).click();
        await expect(p.getByRole('dialog', { name: ar ? 'تسجيلها متحققة' : 'Mark as realised' })).toBeVisible();
      },
    },
    { name: 'benefits-before-go-live', signedIn: true, as: 'layla', path: '/plan/scope?view=benefits', project: qppBenefits, ready: (p) => expect(p.getByTestId('register-answer')).toBeVisible() },
    { name: 'benefit-before-go-live', signedIn: true, as: 'layla', path: qppBenefit, project: qppBenefits, ready: page },
  ];
}

/**
 * QLR live again on 10 March 2027, restored as the closure pack's shots restore it where an earlier shot archived it, its
 * benefits as they stood that day where the shots before recorded verdicts on 3 May (B1 and B3 measured again, B2 realised
 * again), and the closure report, the milestone and closure report on no one milestone, prepared once, as Hana prepares it
 * from Reports' "New report".
 */
const reported = async (request: APIRequestContext) => {
  const project = await qlr(request);
  const p = await trpc<{ archived: unknown }>(request, 'projects.get', { projectId: project }, 'query');
  if (p.archived) {
    // An earlier shot may have asked for its deletion, which only an owner cancels; refused when none was asked for.
    await request.post('/api/auth/dev/sign-in', { data: { email: USERS.faris.email } });
    await trpcStatus(request, 'retention.cancelDeletion', { projectId: project }, 'mutation');
    await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
    const sheet = await trpc<{ guests: { userId: string }[] }>(request, 'archive.restoreSheet', { projectId: project }, 'query');
    await trpc(request, 'archive.restore', { projectId: project, note: 'Reopened to report on its benefits.', guests: sheet.guests.map((g) => g.userId), managerId: null }, 'mutation');
  }
  for (const label of ['B1', 'B3'] as const) {
    const b = (await trpc<Listed>(request, 'benefits.list', { projectId: project }, 'query')).benefits.find((x) => x.label === label)!;
    if (b.verdict && b.verdict.verdict !== 'measuring') await verdictOn(request, project, label, 'measuring', 'Measured again for the closure report.');
  }
  await verdictOn(request, project, 'B2', 'realised', 'Met its target in December and held in January.');
  const drafts = await trpc<{ reports: { kind: string }[] }>(request, 'reports.list', { projectId: project, view: 'drafts' }, 'query');
  if (!drafts.reports.some((r) => r.kind === 'milestone_closure')) {
    const { id } = await trpc<{ id: string }>(request, 'reports.create', { projectId: project, kind: 'milestone_closure', language: 'en', milestoneTaskId: null }, 'mutation');
    // Deputy's words are drafted a moment after it is prepared; the shots wait for them, as a person reading it would.
    await expect.poll(async () => (await trpc<{ drafting: boolean }>(request, 'reports.get', { projectId: project, id, locale: 'en' }, 'query')).drafting, { timeout: 60_000 }).toBe(false);
  }
  return project;
};
const closureReport = async (request: APIRequestContext) => {
  const project = await ensureKnowledge(request);
  const drafts = await trpc<{ reports: { id: string; kind: string }[] }>(request, 'reports.list', { projectId: project, view: 'drafts' }, 'query');
  return `/report/reports/${drafts.reports.find((r) => r.kind === 'milestone_closure')!.id}`;
};

export function benefitReportShots(): BenefitShot[] {
  return [
    {
      // Gate 22: the closure report's benefits block, each benefit with its latest value and state in the Benefits page's words.
      name: 'closure-report-benefits',
      signedIn: true,
      as: 'hana',
      path: closureReport,
      project: reported,
      ready: async (p) => {
        const heading = p.getByRole('heading', { level: 2, name: /^(Benefits|المنافع)$/ });
        await expect(heading).toBeVisible();
        await heading.evaluate((el) => el.scrollIntoView({ block: 'start' }));
      },
    },
  ];
}
