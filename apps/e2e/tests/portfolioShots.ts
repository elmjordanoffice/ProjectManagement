import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { newProjectPageWords, portfolioPageWords, slipWords } from '@almodeer/i18n';
import { drawn, tile, trpc, USERS, whole } from './helpers';
import { ensureBenefits } from './benefits-fixture';
import { like, loads, localeOf, notLoaded, tableOf, toTop, wordsOf } from './shot-page';
import { failAnswer, rewriteAnswer } from './shot-states';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 5c's portfolio (docs/closure-and-portfolio.md sections 3.5
 * and 6), as Noura Al-Faisal, the portfolio lead, on Wednesday 10 March 2027 with the Qamar patient
 * portal, Wadi Ghaim refill app and Qamar lab results app as `pnpm db:seed` leaves them, its benefits
 * included: Projects with what needs attention and where each project is heading, the same as a list and
 * as the table of what stands open, filtered by stage, the filter, the export; a project's page, for the
 * Qamar patient portal and for Qamar lab results app, done after its contract date; and their designed
 * states, reached on the page's way to the server (shot-states.ts): loading, could not load, no project
 * yet, no project matching the filter, someone the page isn't shared with, a project whose figures wait
 * for a project manager or couldn't be worked out, and one too early to forecast. A project's page is
 * long, so what stands further down it has shots of its own: closing it, its benefits, its registers,
 * its commitments and its budget. Once Qamar lab results app is archived, it stands among the archived
 * projects, and its page is no longer in the portfolio (`portfolioArchivedShots`, taken after the
 * archive's shots).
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

/** The three projects of the demo, Qamar lab results app with its benefits, played once; the request is left signed in as Hana Aziz. */
async function demo(request: APIRequestContext): Promise<void> {
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  expect(signedIn.ok()).toBe(true);
  await ensureWadiGhaim(request);
  await ensureBenefits(request);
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

/** A project's page answered with other counts or benefits, for a state the demo does not hold on its day. */
type ProjectAnswer = { row: Row & { counts: Record<string, number>; benefits: { key: string; count: number }[] } };
const changeProject = (change: (row: ProjectAnswer['row']) => ProjectAnswer['row']) => (page: Page) =>
  rewriteAnswer(page, 'portfolio.project', (data) => ({ ...(data as ProjectAnswer), row: change((data as ProjectAnswer).row) }));

/**
 * The Qamar patient portal's budget as it reads before work done gives a forecast at the rate so far: "Too early".
 * The forecast is a whole number the answer carries as a bigint, so its note in the answer's meta goes with it.
 */
async function budgetTooEarly(page: Page): Promise<void> {
  type Item = { result?: { data?: { json?: { budget?: Record<string, unknown> | null }; meta?: { values?: Record<string, unknown> } } } };
  await page.route(
    (url) => url.pathname.includes('portfolio.project'),
    async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as Item | Item[];
      const change = (item: Item): Item => {
        const data = item.result?.data;
        if (!data?.json?.budget) return item;
        const values = { ...(data.meta?.values ?? {}) };
        delete values['budget.forecastMinor'];
        return { ...item, result: { ...item.result, data: { ...data, json: { ...data.json, budget: { ...data.json.budget, forecastMinor: null } }, meta: { ...data.meta, values } } } };
      };
      const headers = { ...response.headers() };
      delete headers['content-length'];
      delete headers['content-encoding'];
      await route.fulfill({ status: response.status(), headers, json: Array.isArray(body) ? body.map(change) : change(body) });
    },
  );
}

const words = (ar: boolean) => portfolioPageWords(localeOf(ar));
const main = (page: Page) => page.getByRole('main');

/** Projects, whole: every project on one calendar, which a phone lists. */
async function projects(page: Page, ar: boolean): Promise<void> {
  await whole(page, words(ar).title);
  await expect(ends(page, ar)).toBeVisible();
}
const ends = (page: Page, ar: boolean) => tile(page, words(ar).ends.title);

/** One project, whole: where it is heading, with what the shot is of brought to the top of the picture. */
async function project(page: Page, ar: boolean, name: string, part?: string | ((w: ReturnType<typeof words>) => string)): Promise<Locator> {
  const w = words(ar);
  await whole(page, name);
  await expect(main(page).getByRole('heading', { level: 1 })).toBeVisible();
  if (!part) {
    // Where it is heading is one tile, and a second beside it where that needs attention. Qamar lab results app is live, so there it says when it finished.
    const heading = tile(page, name === QLR ? w.ends.finished : w.ends.one).first();
    await expect(heading).toBeVisible();
    return heading;
  }
  const shown = tile(page, typeof part === 'string' ? part : part(w)).first();
  await expect(shown).toBeVisible();
  await toTop(shown);
  return shown;
}
const QPP = 'Qamar patient portal';
const QLR = 'Qamar lab results app';
const WGR = 'Wadi Ghaim refill app';

const oneProject = (code: string, name: string, shot: string, part?: Parameters<typeof project>[3], says?: (of: Locator, ar: boolean) => Promise<void>, before?: PortfolioShot['before']): PortfolioShot => ({
  name: shot,
  signedIn: true,
  as: 'noura',
  path: (request) => projectPath(request, code),
  ...(before ? { before } : {}),
  ready: async (p, ar) => {
    const shown = await project(p, ar, name, part);
    await says?.(shown, ar);
  },
});
/** That a tile says something of the app's own. */
const saying = (what: (ar: boolean) => string) => async (of: Locator, ar: boolean) => expect(of.getByText(what(ar), { exact: true }).first()).toBeVisible();

export function portfolioShots(): PortfolioShot[] {
  const lead = { signedIn: true, as: 'noura', path: '/organisation/projects', prepare: demo } as const;
  const benefits = (ar: boolean) => wordsOf(ar).m.portfolio.project.benefits;
  return [
    { name: 'portfolio', ...lead, ready: projects },
    {
      // Further down: every project on one calendar, over what stands open in them.
      name: 'portfolio-ends',
      ...lead,
      ready: async (p, ar) => {
        await projects(p, ar);
        await toTop(ends(p, ar));
      },
    },
    {
      // What stands open, project by project.
      name: 'portfolio-open',
      ...lead,
      path: '/organisation/projects?view=open',
      ready: async (p, ar) => {
        await whole(p, words(ar).open.title);
        await expect(tableOf(p, words(ar).open.title).getByText(QPP).first()).toBeVisible();
      },
    },
    {
      name: 'portfolio-filtered',
      ...lead,
      path: '/organisation/projects?stage=closing',
      ready: async (p, ar) => {
        await whole(p, words(ar).title);
        // The one that is closing is live already.
        await expect(tile(p, words(ar).ends.finished)).toBeVisible();
        await expect(main(p).getByText(QPP)).toHaveCount(0);
      },
    },
    {
      // What the projects can be filtered by: a panel, and on a phone the one control over the page.
      name: 'portfolio-filter-menu',
      ...lead,
      ready: async (p, ar) => {
        await projects(p, ar);
        await main(p)
          .getByRole('button', { name: words(ar).filter.open, exact: true })
          .or(main(p).getByRole('button', { name: /^(What is shown|ما يظهر): / }))
          .click();
        await expect(p.getByRole('dialog').getByRole('radio').first()).toBeVisible();
      },
    },
    {
      name: 'portfolio-export',
      ...lead,
      ready: async (p, ar) => {
        await projects(p, ar);
        await main(p).getByRole('button', { name: words(ar).export, exact: true }).click();
        await expect(p.getByRole('dialog', { name: wordsOf(ar).m.portfolio.export.title }).getByRole('group').first()).toBeVisible();
      },
    },
    { name: 'portfolio-loading', ...lead, before: hold('portfolio.list'), ready: (p) => loads(main(p)) },
    { name: 'portfolio-error', ...lead, before: (page) => failAnswer(page, 'portfolio.list'), ready: (p, ar) => notLoaded(main(p), ar) },
    {
      name: 'portfolio-empty',
      ...lead,
      before: (page) => rewriteAnswer(page, 'portfolio.list', (data) => ({ ...(data as List), rows: [], total: 0, options: { stages: [], clients: [], approaches: [] } })),
      ready: async (p, ar) => {
        await whole(p, words(ar).title);
        // Whoever may start a project is asked for its contract there.
        await expect(main(p).getByRole('button', { name: newProjectPageWords(localeOf(ar)).contract.choose })).toBeVisible();
      },
    },
    {
      name: 'portfolio-figures-failed',
      ...lead,
      before: changeRow('WGR', failed),
      ready: async (p, ar) => {
        await projects(p, ar);
        await expect(ends(p, ar).getByRole('alert')).toBeVisible();
        await toTop(ends(p, ar));
      },
    },
    {
      name: 'portfolio-project-failed',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'WGR'),
      before: (page) => rewriteAnswer(page, 'portfolio.project', (data) => ({ ...(data as { row: Row }), row: failed((data as { row: Row }).row) })),
      ready: async (p, ar) => {
        await whole(p, WGR);
        await expect(main(p).getByText(words(ar).one.failed)).toBeVisible();
      },
    },
    {
      name: 'portfolio-waits',
      ...lead,
      before: changeRow('WGR', waits),
      ready: async (p, ar) => {
        await projects(p, ar);
        await expect(main(p).getByText(drawn(words(ar).needs.noManager)).first()).toBeVisible();
      },
    },
    {
      name: 'portfolio-too-early',
      ...lead,
      before: changeRow('WGR', tooEarly),
      ready: async (p, ar) => {
        await projects(p, ar);
        await expect(ends(p, ar).getByText(slipWords(localeOf(ar)).tooEarly).first()).toBeVisible();
        await toTop(ends(p, ar));
      },
    },
    oneProject('QPP', QPP, 'portfolio-project'),
    oneProject('QLR', QLR, 'portfolio-project-done'),
    {
      name: 'portfolio-project-waits',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'WGR'),
      before: (page) =>
        rewriteAnswer(page, 'portfolio.project', (data) => ({ ...(data as { row: Row }), row: waits((data as { row: Row }).row), budget: null, manager: null })),
      ready: async (p, ar) => {
        await whole(p, WGR);
        await expect(main(p).getByText(drawn(words(ar).needs.noManager)).first()).toBeVisible();
      },
    },
    { name: 'portfolio-project-loading', signedIn: true, as: 'noura', path: (request) => projectPath(request, 'QPP'), before: hold('portfolio.project'), ready: (p) => loads(main(p)) },
    // Phase 5's join: how closing a project stands, and its benefits.
    oneProject('QLR', QLR, 'portfolio-project-closure', undefined, async (heading, ar) => {
      const closure = tile(heading.page(), wordsOf(ar).m.portfolio.project.closure.title);
      await expect(closure).toBeVisible();
      await toTop(closure);
    }),
    {
      name: 'portfolio-project-pack-waiting',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'QLR'),
      before: changeProject((row) => ({ ...row, counts: { ...row.counts, packsSent: 1, packsAnswered: 0, packsAccepted: 0 } })),
      ready: async (p, ar) => {
        const { title, noneSent } = wordsOf(ar).m.portfolio.project.closure;
        await project(p, ar, QLR, title);
        await expect(tile(p, title).getByText(noneSent)).toHaveCount(0);
      },
    },
    {
      name: 'portfolio-project-benefits-none',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'QPP'),
      ready: async (p, ar) => {
        const { title, none } = benefits(ar);
        // No register entry of it is confirmed either, and what nothing is recorded of stands in one tile.
        const nothing = await project(p, ar, QPP, (w) => w.one.nothing);
        await expect(nothing.getByText(title, { exact: true })).toBeVisible();
        await expect(nothing.getByText(like(none.replace(/\.$/, '')))).toBeVisible();
      },
    },
    {
      name: 'portfolio-project-benefits-not-started',
      signedIn: true,
      as: 'noura',
      path: (request) => projectPath(request, 'QPP'),
      before: changeProject((row) => ({ ...row, benefits: [{ key: 'not_started', count: 3 }] })),
      ready: async (p, ar) => void (await project(p, ar, QPP, benefits(ar).title)),
    },
    // Phase 5's screen review: the states it found missing.
    {
      name: 'portfolio-no-match',
      ...lead,
      path: '/organisation/projects?status=off_track',
      ready: async (p, ar) => {
        await whole(p, words(ar).title);
        await expect(main(p).getByRole('heading', { level: 1, name: words(ar).filter.none })).toBeVisible();
      },
    },
    {
      name: 'portfolio-refused',
      ...lead,
      as: 'layla',
      ready: async (p, ar) => {
        await whole(p, words(ar).title);
        await expect(main(p).getByText(wordsOf(ar).m.common.notFound)).toBeVisible();
      },
    },
    oneProject('QLR', QLR, 'portfolio-project-registers', (w) => w.one.registers.name),
    oneProject('QPP', QPP, 'portfolio-project-more', (w) => w.one.stage.name),
    oneProject(
      'QPP',
      QPP,
      'portfolio-project-no-commitment',
      (w) => w.open.late.name,
      saying((ar) => words(ar).open.late.nothing),
      changeProject((row) => ({ ...row, counts: { ...row.counts, commitmentsOpen: 0, commitmentsDone: 0, commitmentsOverdue: 0, commitmentsLandLate: 0, commitmentsBehind: 0 } })),
    ),
    oneProject('QPP', QPP, 'portfolio-project-budget-too-early', (w) => w.one.money.name, saying((ar) => words(ar).one.money.early), budgetTooEarly),
    { name: 'portfolio-project-error', signedIn: true, as: 'noura', path: (request) => projectPath(request, 'QPP'), before: (page) => failAnswer(page, 'portfolio.project'), ready: (p, ar) => notLoaded(main(p), ar) },
  ];
}

/** Qamar lab results app with its benefits, archived as the archive's shots leave it (archived here when taken alone); gives its id. */
async function archivedQlr(request: APIRequestContext): Promise<string> {
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  expect(signedIn.ok()).toBe(true);
  await ensureWadiGhaim(request);
  const qlr = (await ensureBenefits(request)).project;
  const project = await trpc<{ archived: unknown }>(request, 'projects.get', { projectId: qlr }, 'query');
  if (!project.archived) await trpc(request, 'archive.archive', { projectId: qlr, note: 'CR-2’s signed copy is on its way from Qamar.' }, 'mutation');
  return qlr;
}

/**
 * Taken after the archive's shots, which archive Qamar lab results app: the archived projects, that one
 * opened with its benefits counted by state (Phase 5's join; docs/closure-and-portfolio.md section 6.6),
 * and its page no longer in the portfolio.
 */
export function portfolioArchivedShots(): PortfolioShot[] {
  return [
    {
      name: 'portfolio-archived-benefits',
      signedIn: true,
      as: 'noura',
      path: '/organisation/projects?view=archived',
      prepare: async (request) => {
        await archivedQlr(request);
      },
      ready: async (p, ar) => {
        await whole(p, words(ar).title);
        await tile(p, words(ar).archived.kept).getByRole('button', { name: new RegExp(QLR) }).click();
        await expect(p.getByRole('dialog', { name: QLR }).getByText(ar ? /^3 منافع/ : /^3 benefits/)).toBeVisible();
      },
    },
    {
      name: 'portfolio-project-not-found',
      signedIn: true,
      as: 'noura',
      path: async (request) => `/organisation/projects/${await archivedQlr(request)}`,
      ready: async (p, ar) => {
        await whole(p, words(ar).title);
        await expect(main(p).getByText(wordsOf(ar).m.common.notFound)).toBeVisible();
      },
    },
  ];
}
