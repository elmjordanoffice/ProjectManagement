import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, USERS, confirmFacts, confirmRegisters, ensureReading, startRegisters, trpc } from './helpers';
import { ensureBenefits, VALUES_FILE } from './benefits-fixture';
import { rewriteAnswer } from './shot-states';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 5b, benefits after go-live (docs/closure-and-portfolio.md section
 * 5), into docs/design-review/phase-5b/after/: on Qamar lab results app as its fixtures play it with its
 * benefits, on Wednesday 10 March 2027, the Benefits page with its progress rows and as a list, B1's page
 * with its values over time, B3 too early, B2 realised, the sheets to record a value, correct one, set
 * how it is measured and stop measuring, the import page and its preview, the loading, error and refusal
 * states; on 2 April 2027, Hana's Today and Omar's home with the values due to each. `benefitEndShots`
 * comes after the archive's shots: an archived project's Today with a value due, and a benefit of the
 * Qamar patient portal before go-live. Nothing is recorded: each sheet is shot open, never saved.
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
const benefit = (label: 'B1' | 'B2' | 'B3') => async (request: APIRequestContext) => `/plan/scope/benefits/${(await ensureBenefits(request)).benefits[label]}`;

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
    { name: 'benefit-b1-history', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, ready: async (p) => (await page(p), await toTop(p, 'benefit-history')) },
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
      name: 'benefit-record',
      signedIn: true,
      as: 'omar',
      path: benefit('B1'),
      project: qlr,
      ready: async (p, ar) => {
        await page(p);
        await p.getByRole('button', { name: ar ? 'تسجيل قيمة' : 'Record a value' }).click();
        await expect(p.getByTestId('record-value')).toBeVisible();
      },
    },
    {
      name: 'benefit-correct',
      signedIn: true,
      as: 'omar',
      path: benefit('B1'),
      project: qlr,
      ready: async (p, ar) => {
        await page(p);
        await p.getByRole('button', { name: ar ? 'تسجيل قيمة' : 'Record a value' }).click();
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
      ready: (p, ar) => expect(p.getByText(ar ? 'هذه المنفعة غير موجودة، أو لا تملك صلاحية الوصول إليها.' : 'This benefit isn’t here, or you don’t have access to it.')).toBeVisible(),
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
    { name: 'today-benefits-due', signedIn: true, as: 'hana', path: '/today', project: due, ready: async (p) => (await expect(p.getByTestId('benefits-due')).toBeVisible(), await toTop(p, 'benefits-due')) },
    { name: 'sponsor-benefits-due', signedIn: true, as: 'omar', path: async (r) => `/sponsor?project=${await due(r)}`, project: due, ready: async (p) => (await expect(p.getByTestId('sponsor-benefit-due')).toBeVisible(), await toTop(p, 'sponsor-needs')) },
  ];
}

/** QLR archived (by the archive's shots), on 2 April 2027, when B3's March value is due to Hana. */
const archivedDue = async (request: APIRequestContext) => {
  const project = await due(request);
  const p = await trpc<{ archived: unknown }>(request, 'projects.get', { projectId: project }, 'query');
  if (!p.archived) await trpc(request, 'archive.archive', { projectId: project, note: 'CR-2’s signed copy is on its way from Qamar.' }, 'mutation');
  return project;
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
    { name: 'benefits-before-go-live', signedIn: true, as: 'layla', path: '/plan/scope?view=benefits', project: qppBenefits, ready: (p) => expect(p.getByTestId('register-answer')).toBeVisible() },
    { name: 'benefit-before-go-live', signedIn: true, as: 'layla', path: qppBenefit, project: qppBenefits, ready: page },
  ];
}
