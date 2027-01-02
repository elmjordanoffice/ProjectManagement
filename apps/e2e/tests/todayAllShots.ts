import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { allDayWords, headlines, mineDayWords } from '@almodeer/i18n';
import { plansPages, projectButton, projectsTile, USERS, whole } from './helpers';
import { ensureBenefits } from './benefits-fixture';
import { anyCount, DAY, like, loads, localeOf, phoneSized, toTop, within, wordsOf } from './shot-page';
import { rewriteAnswer } from './shot-states';
import { ensureWadiGhaim, WGR } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of one Today across a person's projects (docs/one-today.md section 11.3,
 * S1), on Wednesday 10 March 2027 with the Qamar patient portal, Wadi Ghaim refill app and Qamar lab
 * results app as `pnpm db:seed` leaves them: All my projects for Layla Haddad, with the whole list open too,
 * Hana Aziz's mixed roles, Yousef Karim and Salma Rahman; Omar Saleh's, with the questions across his
 * projects; the projects' menu with All my projects first; Yousef saying when his late work will be done, over the
 * list; Plan's home naming the project open; Lina Farouk's Today, unchanged with one project; and the designed states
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

const main = (page: Page) => page.getByRole('main');
const words = (ar: boolean) => allDayWords(localeOf(ar), DAY);
const day = (ar: boolean) => ({ locale: localeOf(ar), today: DAY });

/** What needs the person on every project has come, and where each of their projects is heading is drawn. */
async function allReady(page: Page, ar: boolean) {
  await whole(page, wordsOf(ar).m.todayAll.allProjects);
  await expect(projectsTile(page, anyCount(words(ar).projectsOf)).getByRole('button').first()).toBeVisible({ timeout: 30_000 });
}

/** Holds back every answer of a route, so the page stays loading for its shot. */
const hold = (procedure: string) => async (page: Page) => {
  await page.route(new RegExp(`/trpc/[^?]*\\b${procedure.replace('.', '\\.')}\\b`), () => undefined);
};

/**
 * What needs the person on one project fails every time, as a server that cannot be reached would fail them, the second
 * the page asks for; the others come as usual, so the row of the one that did not load says so beside
 * the others, and its retries fail too.
 */
async function secondFails(page: Page): Promise<void> {
  let failing: string | null = null;
  await page.route(
    (url) => url.pathname.includes('matters.list'),
    async (route) => {
      const url = new URL(route.request().url());
      const procedures = decodeURIComponent(url.pathname).split('/trpc/')[1]!.split(',');
      const inputs = JSON.parse(url.searchParams.get('input') ?? '{}') as Record<string, { json?: { projectId?: string } }>;
      const projectOf = (i: number) => inputs[String(i)]?.json?.projectId ?? null;
      const ours = procedures.flatMap((p, i) => (p === 'matters.list' ? [i] : []));
      if (failing === null && ours.length > 1) failing = projectOf(ours[1]!);
      const response = await route.fetch();
      const body = (await response.json()) as unknown;
      const failed = { error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: 'matters.list' } } } };
      const fails = (i: number) => procedures[i] === 'matters.list' && failing !== null && projectOf(i) === failing;
      const json = Array.isArray(body) ? body.map((item, i) => (fails(i) ? failed : item)) : fails(0) ? failed : body;
      const headers = { ...response.headers() };
      delete headers['content-length'];
      delete headers['content-encoding'];
      await route.fulfill({ status: !Array.isArray(body) && fails(0) ? 500 : response.status(), headers, json });
    },
  );
}

/** Two issues of Wadi Ghaim refill app past their review date: with them more needs Layla than the list has rows for, which nobody's does on this day. */
async function twoMore(page: Page): Promise<void> {
  const past = (label: string, title: string, dueOn: string) => {
    const key = `entry:${label}`;
    return { kind: 'entry', key, state: 'late', parts: [`${key}:late`], on: dueOn, entry: { entryId: label, kind: 'issue', label, title, dueOn } };
  };
  const two = [past('I1', 'The label printer is out of paper.', '2027-03-01'), past('I2', 'Two pharmacies share one login.', '2027-03-03')];
  await rewriteAnswer(page, 'matters.list', (d) => {
    const list = d as { project: { code: string }; matters: unknown[] };
    return list.project.code === WGR ? { ...list, matters: [...two, ...list.matters] } : list;
  });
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
  await rewriteAnswer(page, 'matters.list', (d) => ({ ...(d as object), matters: [], later: [], comingUp: [] }));
  await rewriteAnswer(page, 'today.archivedDue', () => []);
}

export function todayAllShots(): TodayAllShot[] {
  return [
    { name: 'today-all', signedIn: true, path: '/today/all', prepare: demo, ready: allReady },
    {
      // Everything that needs her, once the rest of the list is asked for.
      name: 'today-all-more',
      signedIn: true,
      path: '/today/all',
      prepare: demo,
      before: twoMore,
      ready: async (p, ar) => {
        await allReady(p, ar);
        const rest = main(p).getByRole('button', { name: anyCount(words(ar).moreThings) });
        const list = main(p).getByRole('list', { name: ar ? /بحاجة إليك$/ : /more things? needs? you$/ });
        await rest.click();
        await expect(rest).toHaveCount(0);
        await toTop(list);
      },
    },
    { name: 'today-all-hana', signedIn: true, as: 'hana', path: '/today/all', prepare: demo, ready: allReady },
    { name: 'today-all-yousef', signedIn: true, as: 'yousef', path: '/today/all', prepare: demo, ready: allReady },
    { name: 'today-all-salma', signedIn: true, as: 'salma', path: '/today/all', prepare: demo, ready: allReady },
    { name: 'today-all-sponsor', signedIn: true, as: 'omar', path: '/sponsor', prepare: demo, ready: allReady },
    {
      name: 'today-all-switcher',
      signedIn: true,
      path: '/today/all',
      prepare: demo,
      ready: async (p, ar) => {
        await allReady(p, ar);
        await projectButton(p, wordsOf(ar).m.todayAll.allProjects).click();
        await expect(p.getByRole('menuitemradio', { name: wordsOf(ar).m.todayAll.allProjects })).toHaveAttribute('aria-checked', 'true');
      },
    },
    {
      // When his late work will be done, said over the list.
      name: 'today-all-check-in',
      signedIn: true,
      as: 'yousef',
      path: '/today/all',
      prepare: demo,
      ready: async (p, ar) => {
        await allReady(p, ar);
        await main(p).getByRole('button', { name: like(words(ar).aboutOf(mineDayWords(localeOf(ar), DAY).row.sayWhen, 'Write the solution design document')) }).first().click();
        await expect(p.getByRole('dialog', { name: 'Write the solution design document' }).getByRole('radio').first()).toBeVisible();
      },
    },
    {
      name: 'today-all-space-home',
      signedIn: true,
      path: '/plan',
      prepare: demo,
      ready: async (p, ar) => {
        // On a phone they come first and stand under no heading: their list has its words.
        await expect(plansPages(p, localeOf(ar)).first()).toBeVisible({ timeout: 30_000 });
      },
    },
    {
      name: 'today-all-one-project',
      signedIn: true,
      as: 'lina',
      path: '/',
      prepare: demo,
      ready: async (p, ar) => {
        await expect(p).toHaveURL(/\/today$/);
        await whole(p, wordsOf(ar).m.nav.spaces.today);
        await expect(main(p).getByTestId(/^tile/).first()).toBeVisible();
      },
    },
    { name: 'today-all-loading', signedIn: true, path: '/today/all', prepare: demo, before: hold('matters.list'), ready: (p) => loads(main(p)) },
    {
      // What needs her is counted on what was loaded, and the project that wasn't can be asked again in its row.
      name: 'today-all-failed',
      signedIn: true,
      path: '/today/all',
      prepare: demo,
      before: secondFails,
      ready: async (p, ar) => {
        await allReady(p, ar);
        // The page says at its head that this isn't all: on a phone by the project's name, and on a wide page as part of the count.
        const said = phoneSized(p) ? words(ar).notLoaded(['Wadi Ghaim refill app']) : headlines.all.partial(day(ar), { n: 2 }).lines[1]!;
        await expect(main(p).getByText(within(said)).first()).toBeVisible({ timeout: 30_000 });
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
        await allReady(p, ar);
        await expect(main(p).getByRole('heading', { level: 1 }).first()).toContainText(within(headlines.all.clear(day(ar)).lines[0]!));
      },
    },
  ];
}
