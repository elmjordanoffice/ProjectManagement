import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { trpc, USERS } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';
import { failAnswer, rewriteAnswer } from './shot-states';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 5c's portfolio (docs/closure-and-portfolio.md sections 3.5
 * and 6), as Noura Al-Faisal, the portfolio lead, on Wednesday 10 March 2027 with the Qamar patient
 * portal, Wadi Ghaim refill app and Qamar lab results app as `pnpm db:seed` leaves them: Organisation →
 * Projects with its sentence and finish against the contract date, filtered by stage, its filter menu
 * (the sheet on a phone), the export; a project's page, for the Qamar patient portal and for Qamar lab
 * results app, done after its contract date; and their designed states, reached on the page's way to
 * the server (shot-states.ts): loading, could not load, no project yet, a project whose figures wait for
 * a project manager, and one too early to forecast.
 */
export interface PortfolioShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as?: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** The three projects of the demo, played once; the request is left signed in as Hana Aziz. */
async function demo(request: APIRequestContext): Promise<void> {
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  expect(signedIn.ok()).toBe(true);
  await ensureWadiGhaim(request);
  await ensureKnowledge(request);
}

type Row = { id: string; code: string; name: string; status: string | null; since: string | null; likely: string | null; doneOn: string | null; needsManager: boolean; counts: unknown; workedOut: unknown; updated: unknown };
type List = { rows: Row[]; total: number };

/** A project's id, by its code, as the portfolio lists it to Noura. */
async function projectPath(request: APIRequestContext, code: string): Promise<string> {
  await demo(request);
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.noura.email } });
  expect(signedIn.ok()).toBe(true);
  const list = await trpc<List>(request, 'portfolio.list', undefined, 'query');
  return `/organisation/projects/${list.rows.find((r) => r.code === code)!.id}`;
}

/** Holds back every answer of a route, so the page stays loading for its shot. */
const hold = (procedure: string) => async (page: Page) => {
  await page.route(new RegExp(`/trpc/[^?]*\\b${procedure.replace('.', '\\.')}\\b`), () => undefined);
};

/** Wadi Ghaim refill app as it would read with no project manager, or too early to forecast. */
const waits = (row: Row): Row => ({ ...row, status: null, since: null, likely: null, doneOn: null, needsManager: true, counts: null, workedOut: null, updated: null });
const tooEarly = (row: Row): Row => ({ ...row, likely: null });
/** A row whose figures could not be worked out this time (the review of Phase 5, finding 6). */
const failed = (row: Row): Row => ({ ...row, figuresFailed: true, counts: null, workedOut: null }) as Row;
const changeRow = (code: string, change: (row: Row) => Row) => (page: Page) =>
  rewriteAnswer(page, 'portfolio.list', (data) => ({ ...(data as List), rows: (data as List).rows.map((r) => (r.code === code ? change(r) : r)) }));

const sentence = (page: Page) => expect(page.getByTestId('organisation-sentence')).toBeVisible({ timeout: 30_000 });
const rows = (page: Page) => expect(page.getByTestId('finish-row').first()).toBeVisible({ timeout: 30_000 });
const projectReady = (page: Page) => expect(page.getByTestId('portfolio-project-sentence')).toBeVisible({ timeout: 30_000 });

export function portfolioShots(): PortfolioShot[] {
  return [
    {
      name: 'portfolio',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects',
      prepare: demo,
      ready: async (p) => {
        await sentence(p);
        await rows(p);
      },
    },
    {
      name: 'portfolio-filtered',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects?stage=closing',
      prepare: demo,
      ready: async (p, ar) => {
        await rows(p);
        await expect(p.getByText(ar ? /^يظهر مشروع واحد من أصل/ : /^Showing 1 of \d+ projects\.$/).first()).toBeVisible();
      },
    },
    {
      name: 'portfolio-filter-menu',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects',
      prepare: demo,
      ready: async (p, ar) => {
        await rows(p);
        const phone = (p.viewportSize()?.width ?? 0) < 600;
        if (phone) {
          await p.getByRole('button', { name: ar ? 'تصفية المشاريع' : 'Filter the projects' }).click();
          await expect(p.getByRole('dialog', { name: ar ? 'تصفية المشاريع' : 'Filter the projects' })).toBeVisible();
        } else {
          await p.getByRole('group', { name: ar ? 'تصفية المشاريع' : 'Filter the projects' }).getByRole('button', { name: ar ? 'المرحلة' : 'Stage' }).click();
          await expect(p.getByRole('menuitemradio').first()).toBeVisible();
        }
      },
    },
    {
      name: 'portfolio-export',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects',
      prepare: demo,
      ready: async (p, ar) => {
        await rows(p);
        await p.getByRole('button', { name: ar ? 'تصدير المحفظة' : 'Export the portfolio' }).click();
        await expect(p.getByRole('dialog', { name: ar ? 'تصدير المحفظة' : 'Export the portfolio' })).toBeVisible();
      },
    },
    {
      name: 'portfolio-loading',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects',
      prepare: demo,
      before: hold('portfolio.list'),
      ready: (p) => expect(p.locator('[aria-busy="true"]').first()).toBeVisible(),
    },
    {
      name: 'portfolio-error',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects',
      prepare: demo,
      before: (page) => failAnswer(page, 'portfolio.list'),
      ready: (p, ar) => expect(p.getByText(ar ? 'تعذّر تحميل المحفظة.' : 'The portfolio couldn’t load.')).toBeVisible({ timeout: 30_000 }),
    },
    {
      name: 'portfolio-empty',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects',
      prepare: demo,
      before: (page) => rewriteAnswer(page, 'portfolio.list', (data) => ({ ...(data as List), rows: [], total: 0, options: { stages: [], clients: [], approaches: [] } })),
      ready: (p, ar) => expect(p.getByText(ar ? 'تظهر المشاريع هنا حين يُنشأ مشروع.' : 'Projects show here once someone creates one.')).toBeVisible({ timeout: 30_000 }),
    },
    {
      name: 'portfolio-figures-failed',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects',
      prepare: demo,
      before: async (page) => {
        await changeRow('WGR', failed)(page);
      },
      ready: async (p) => {
        await rows(p);
        await expect(p.getByTestId('portfolio-failed-WGR')).toBeVisible();
      },
    },
    {
      name: 'portfolio-project-failed',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'WGR'),
      before: (page) => rewriteAnswer(page, 'portfolio.project', (data) => ({ ...(data as { row: Row }), row: failed((data as { row: Row }).row) })),
      ready: (p) => expect(p.getByTestId('portfolio-project-failed')).toBeVisible({ timeout: 30_000 }),
    },
    {
      name: 'portfolio-waits',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects',
      prepare: demo,
      before: async (page) => {
        await changeRow('WGR', waits)(page);
      },
      ready: async (p, ar) => {
        await rows(p);
        await expect(p.getByText(ar ? 'الأرقام بانتظار مدير مشروع.' : 'Figures wait for a project manager.').first()).toBeVisible();
      },
    },
    {
      name: 'portfolio-too-early',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects',
      prepare: demo,
      before: changeRow('WGR', tooEarly),
      ready: async (p, ar) => {
        await rows(p);
        await expect(p.getByText(ar ? 'من السابق لأوانه التوقّع' : 'Too early to forecast').first()).toBeVisible();
      },
    },
    {
      name: 'portfolio-project',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'QPP'),
      ready: projectReady,
    },
    {
      name: 'portfolio-project-done',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'QLR'),
      ready: projectReady,
    },
    {
      name: 'portfolio-project-waits',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'WGR'),
      before: (page) =>
        rewriteAnswer(page, 'portfolio.project', (data) => ({ ...(data as { row: Row }), row: waits((data as { row: Row }).row), budget: null, manager: null })),
      ready: (p, ar) => expect(p.getByTestId('portfolio-project-sentence')).toHaveText(ar ? 'الأرقام بانتظار مدير مشروع.' : 'Figures wait for a project manager.', { timeout: 30_000 }),
    },
    {
      name: 'portfolio-project-loading',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'QPP'),
      before: hold('portfolio.project'),
      ready: (p, ar) => expect(p.getByRole('button', { name: ar ? 'المشاريع' : 'Projects' }).or(p.locator('[aria-busy="true"]')).first()).toBeVisible(),
    },
    {
      name: 'portfolio-project-error',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'QPP'),
      before: (page) => failAnswer(page, 'portfolio.project'),
      ready: (p, ar) => expect(p.getByText(ar ? 'تعذّر تحميل هذا المشروع.' : 'This project couldn’t load.')).toBeVisible({ timeout: 30_000 }),
    },
  ];
}
