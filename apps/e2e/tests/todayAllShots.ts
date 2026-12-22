import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { USERS } from './helpers';
import { ensureBenefits } from './benefits-fixture';
import { rewriteAnswer } from './shot-states';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of one Today across a person's projects (docs/one-today.md section 11.3,
 * S1), on Wednesday 10 March 2027 with the Qamar patient portal, Wadi Ghaim refill app and Qamar lab
 * results app as `pnpm db:seed` leaves them: All my projects for Layla Haddad, with "Show more" open too,
 * Hana Aziz's mixed roles, Yousef Karim and Salma Rahman; Omar Saleh's short list with the questions
 * across his projects; the switcher with All my projects first; Yousef's check-in sheet in place; Plan's
 * home naming the project open; Lina Farouk's Today, unchanged with one project; and the designed states
 * reached on the page's way to the server (shot-states.ts): loading, a project that did not load, and
 * nothing on any project.
 */
export interface TodayAllShot {
  name: string;
  signedIn: boolean;
  path: string;
  as?: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** The three projects of the demo, played once; the request is left signed in as Layla. The shot that plays them takes the time it needs. */
async function demo(request: APIRequestContext): Promise<void> {
  test.setTimeout(600_000);
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  expect(signedIn.ok()).toBe(true);
  await ensureWadiGhaim(request);
  await ensureBenefits(request);
}

const sentence = (page: Page) => expect(page.getByTestId('today-sentence')).toBeVisible({ timeout: 30_000 });

/** Every project's lines have come, and the first card is drawn. */
async function allReady(page: Page) {
  await sentence(page);
  await expect(page.getByTestId('your-projects').getByRole('listitem').first()).toBeVisible();
}

/** Holds back every answer of a route, so the page stays loading for its shot. */
const hold = (procedure: string) => async (page: Page) => {
  await page.route(new RegExp(`/trpc/[^?]*\\b${procedure.replace('.', '\\.')}\\b`), () => undefined);
};

/**
 * One project's lines fail every time, as a server that cannot be reached would fail them, the second
 * the page asks for; the others come as usual, so the row of the one that did not load says so beside
 * the others, and its retries fail too.
 */
async function secondFails(page: Page): Promise<void> {
  let failing: string | null = null;
  await page.route(
    (url) => url.pathname.includes('today.project'),
    async (route) => {
      const url = new URL(route.request().url());
      const procedures = decodeURIComponent(url.pathname).split('/trpc/')[1]!.split(',');
      const inputs = JSON.parse(url.searchParams.get('input') ?? '{}') as Record<string, { json?: { projectId?: string } }>;
      const projectOf = (i: number) => inputs[String(i)]?.json?.projectId ?? null;
      const ours = procedures.flatMap((p, i) => (p === 'today.project' ? [i] : []));
      if (failing === null && ours.length > 1) failing = projectOf(ours[1]!);
      const response = await route.fetch();
      const body = (await response.json()) as unknown;
      const failed = { error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: 'today.project' } } } };
      const fails = (i: number) => procedures[i] === 'today.project' && failing !== null && projectOf(i) === failing;
      const json = Array.isArray(body) ? body.map((item, i) => (fails(i) ? failed : item)) : fails(0) ? failed : body;
      const headers = { ...response.headers() };
      delete headers['content-length'];
      delete headers['content-encoding'];
      await route.fulfill({ status: !Array.isArray(body) && fails(0) ? 500 : response.status(), headers, json });
    },
  );
}

/** Every project with nothing that needs the person today, as a quiet day reads. */
async function nothingToday(page: Page): Promise<void> {
  await rewriteAnswer(page, 'today.project', (d) => {
    const digest = d as Record<string, unknown> & { guest: Record<string, unknown> | null };
    return {
      ...digest,
      counts: null,
      warning: null,
      chooseApproach: false,
      moments: null,
      own: [],
      atRisk: [],
      guest: digest.guest ? { ...digest.guest, owes: [], deliveries: [] } : null,
      asks: [],
      wordAsks: [],
      notHeard: null,
      reviews: [],
      due: [],
      comingUp: [],
      briefs: [],
      offers: null,
    };
  });
  await rewriteAnswer(page, 'today.archivedDue', () => []);
}

export function todayAllShots(): TodayAllShot[] {
  return [
    { name: 'today-all', signedIn: true, path: '/today/all', prepare: demo, ready: allReady },
    {
      name: 'today-all-more',
      signedIn: true,
      path: '/today/all',
      prepare: demo,
      ready: async (p, ar) => {
        await allReady(p);
        await p.getByRole('button', { name: ar ? 'عرض المزيد' : 'Show more', exact: true }).click();
        const more = p.getByTestId('all-more');
        await expect(more).toBeVisible();
        await more.evaluate((el) => {
          (el as HTMLElement).style.scrollMarginTop = '96px';
          el.scrollIntoView({ block: 'start' });
        });
      },
    },
    { name: 'today-all-hana', signedIn: true, as: 'hana', path: '/today/all', prepare: demo, ready: allReady },
    { name: 'today-all-yousef', signedIn: true, as: 'yousef', path: '/today/all', prepare: demo, ready: allReady },
    { name: 'today-all-salma', signedIn: true, as: 'salma', path: '/today/all', prepare: demo, ready: allReady },
    {
      name: 'today-all-sponsor',
      signedIn: true,
      as: 'omar',
      path: '/sponsor',
      prepare: demo,
      ready: async (p) => {
        await expect(p.getByTestId('sponsor-waiting')).toBeVisible({ timeout: 30_000 });
      },
    },
    {
      name: 'today-all-switcher',
      signedIn: true,
      path: '/today/all',
      prepare: demo,
      ready: async (p, ar) => {
        await allReady(p);
        await p.getByRole('button', { name: ar ? /^كل مشاريعي, / : /^All my projects, / }).click();
        await expect(p.getByRole('menuitemradio').first()).toBeVisible();
      },
    },
    {
      name: 'today-all-check-in',
      signedIn: true,
      as: 'yousef',
      path: '/today/all',
      prepare: demo,
      ready: async (p) => {
        await allReady(p);
        await p.getByTestId('all-yours').getByRole('button', { name: /^(Qamar patient portal|\u2068Qamar patient portal\u2069): .+, Write the solution design document$/ }).click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
    {
      name: 'today-all-space-home',
      signedIn: true,
      path: '/plan',
      prepare: demo,
      ready: async (p, ar) => {
        await expect(p.getByRole('heading', { level: 1, name: ar ? 'الخطة' : 'Plan' })).toBeVisible({ timeout: 30_000 });
        await expect(p.getByTestId('space-sentence').or(p.getByRole('heading', { level: 2 })).first()).toBeVisible();
      },
    },
    {
      name: 'today-all-one-project',
      signedIn: true,
      as: 'lina',
      path: '/',
      prepare: demo,
      ready: async (p) => {
        await expect(p).toHaveURL(/\/today$/);
        await expect(p.getByTestId('next-step')).toBeVisible({ timeout: 30_000 });
      },
    },
    {
      name: 'today-all-loading',
      signedIn: true,
      path: '/today/all',
      prepare: demo,
      before: hold('today.project'),
      ready: async (p) => {
        await expect(p.getByTestId('all-today')).toBeVisible({ timeout: 30_000 });
        await expect(p.locator('[aria-busy="true"]').first()).toBeVisible();
      },
    },
    {
      name: 'today-all-failed',
      signedIn: true,
      path: '/today/all',
      prepare: demo,
      before: secondFails,
      ready: async (p) => {
        await expect(p.getByTestId('project-failed')).toBeVisible({ timeout: 30_000 });
      },
    },
    {
      name: 'today-all-nothing',
      signedIn: true,
      as: 'hana',
      path: '/today/all',
      prepare: demo,
      before: nothingToday,
      ready: async (p, ar) => {
        await expect(p.getByTestId('today-sentence')).toHaveText(ar ? 'لا شيء ينتظرك اليوم في أيٍّ من مشاريعك.' : 'Nothing needs you today on any of your projects.', { timeout: 30_000 });
      },
    },
  ];
}
