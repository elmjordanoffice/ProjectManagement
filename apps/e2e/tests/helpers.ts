import { readFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import AxeBuilder from '@axe-core/playwright';
import { holdHyphens, planHomeWords, type Locale } from '@almodeer/i18n';
import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export const USERS = {
  faris: { email: 'faris@sarab.example', name: 'Faris Nasser' },
  noura: { email: 'noura@sarab.example', name: 'Noura Al-Faisal' },
  layla: { email: 'layla@sarab.example', name: 'Layla Haddad' },
  hana: { email: 'hana@sarab.example', name: 'Hana Aziz' },
  yousef: { email: 'yousef@sarab.example', name: 'Yousef Karim' },
  omar: { email: 'omar@sarab.example', name: 'Omar Saleh' },
  maha: { email: 'maha@sarab.example', name: 'Maha Qasim' },
  salma: { email: 'salma@qamar-health.example', name: 'Salma Rahman' },
  rami: { email: 'rami@bayan-hosting.example', name: 'Rami Aoun' },
  lina: { email: 'lina@sarab.example', name: 'Lina Farouk' },
  reem: { email: 'reem@wadi-ghaim.example', name: 'Reem Khatib' },
} as const;

/** Signs in through the development endpoint on a request context; a page's request context shares its cookies with the page. */
async function signInRequest(request: APIRequestContext, email: string): Promise<void> {
  const res = await request.post('/api/auth/dev/sign-in', { data: { email } });
  expect(res.ok()).toBe(true);
}

/** Signs in through the development endpoint (cookies land in the page's context) and opens a path. */
export async function signInAs(page: Page, email: string, path: string | null = '/'): Promise<void> {
  await signInRequest(page.request, email);
  if (path !== null) await page.goto(path);
}

/** The names of the pictures on a page that a picture around them has as well, where a screen reader reads both. Axe lets them pass. */
export const namedTwice = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const nameOf = (el: Element) => el.getAttribute('aria-label') ?? el.getAttribute('alt');
    const pictures = [...document.querySelectorAll('img, [role="img"]')].filter(nameOf);
    return pictures.filter((picture) => picture.parentElement?.closest(`[role="img"][aria-label="${CSS.escape(nameOf(picture)!)}"]`)).map((picture) => nameOf(picture)!);
  });

/**
 * Automated accessibility checks (the WCAG 2.2 AA rules in axe) on the page as it stands: no serious
 * or critical violation, and no picture named twice. Sheets fade in over a moment, and a page can be visible before that ends;
 * text caught mid-fade reads as low contrast, so axe waits until every animation that ends has ended
 * (a spinner turns for as long as it shows).
 */
export async function expectAccessible(page: Page): Promise<void> {
  // What was pressed a moment ago may begin to move a frame after the page has said that it is open, so two frames are let go by first.
  await page.waitForFunction(async () => {
    for (let frame = 0; frame < 2; frame++) await new Promise((next) => requestAnimationFrame(next));
    return document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity);
  });
  // A sheet takes the dialog role, and holds focus, in the render after its fade ends; until then it is a sheet on its way in.
  await page.waitForFunction(() => {
    const top = [...document.querySelectorAll('[aria-modal="true"]')].at(-1);
    return !top || top.getAttribute('role') === 'dialog';
  });
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
  expect(await namedTwice(page), 'pictures that are named twice').toEqual([]);
}

/** An answer written by hand for the demo is marked, and the mark says so when it is pressed. Closed again, it leaves the page as it was. */
export async function expectDemo(where: Page | Locator): Promise<void> {
  const page = 'page' in where ? where.page() : where;
  await where.getByRole('button', { name: 'Demo, written by hand', exact: true }).first().click();
  const said = page.getByRole('dialog', { name: 'Demo', exact: true });
  await expect(said).toContainText('Written by hand for this demo, not by Deputy’s AI.');
  // It is seen: nothing stands over it, whatever the mark stands in.
  await said.click({ trial: true });
  await page.keyboard.press('Escape');
  await expect(said).toHaveCount(0);
}

/** Sets the language and appearance before the app starts, as somebody who chose them in this tab a moment ago has them. */
export async function presetLook(page: Page, locale: 'en' | 'ar', appearance: 'light' | 'dark'): Promise<void> {
  await page.addInitScript(
    ([l, a]) => {
      localStorage.setItem('almodeer.locale', l);
      localStorage.setItem('almodeer.appearance', a);
      sessionStorage.setItem('almodeer.chosen', JSON.stringify({ locale: l, appearance: a }));
    },
    [locale, appearance] as const,
  );
}

/** Words as they are written, capitals and all: Today says "19 commitments wait", and is not the page Commitments. */
const asWritten = (words: string) => new RegExp(words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+').replace(/-/g, '-\\u2060?'));

export function heading(page: Page, name: string | RegExp) {
  return page.getByRole('heading', { level: 1, name: typeof name === 'string' ? asWritten(name) : name });
}

/** A page that isn't this person's, which says so under its own name and shows nothing of itself. */
export const notShared = (page: Page, locale: 'en' | 'ar' = 'en') =>
  page.getByRole('main').getByRole('heading', { level: 2, name: asWritten(locale === 'ar' ? 'هذا العنصر غير موجود، أو لم يُشارَك معك.' : 'This isn’t here, or it isn’t shared with you.') });
/** A page that every project has and that is the managers' alone, which says so to anybody else. */
export const managersOnly = (page: Page, locale: 'en' | 'ar' = 'en') =>
  page.getByRole('main').getByRole('heading', { level: 2, name: asWritten(locale === 'ar' ? 'هذه الصفحة لإدارة المشروع.' : 'This page is for whoever manages the project.') });

/**
 * The page of that name is open and has said what it has to say. A page's heading is its name or, where the page is headed
 * by its large thing, its name stands first in the window's title.
 */
export async function expectPage(page: Page, name: string, why?: string) {
  const headed = page.getByRole('heading', { level: 1 });
  await expect(headed.first(), why).toBeVisible();
  // A page on its way has its name for a heading already; it is there once its first part is.
  await expect(page.getByRole('main').getByTestId('loading').first(), why).toBeHidden();
  await expect.poll(async () => (await page.title()).startsWith(`${name} · `) || (await headed.filter({ hasText: asWritten(name) }).count()) > 0, why).toBe(true);
}

/** The page of that name is here, and nothing on it is on its way any more. */
export async function whole(page: Page, name: string) {
  await expectPage(page, name);
  await expect(page.getByRole('main').getByTestId('loading')).toHaveCount(0);
}

/** Words as a page draws them: a word with a hyphen in it stays on one line, by a mark that is read here as it is there. */
export const drawn = holdHyphens;

/** Whatever has just opened has been on the screen. Until then a press on it does nothing, since nobody can mean it. */
export const onScreen = (page: Page): Promise<void> => page.evaluate(() => new Promise<void>((then) => requestAnimationFrame(() => requestAnimationFrame(() => then()))));

/** Presses one way of a menu that has just opened. A journey is quicker than a person: its press would come before the menu has been on the screen, and do nothing. */
export async function fromMenu(way: Locator): Promise<void> {
  await expect(way).toBeVisible();
  await onScreen(way.page());
  await way.click();
}

/** A short message the page says. A panel that is on its way out keeps the words it had, and nobody can read them there. */
export const said = (page: Page, words: string, exact = false): Locator => page.getByText(words, { exact }).and(page.locator(':not([data-leaving] *)'));

/** The tiles of a page of that name: a part of it, headed by what it is about. */
export const tile = (page: Page, name: string | RegExp): Locator =>
  page
    .getByRole('main')
    .getByTestId(/^tile/)
    .filter({ has: page.getByRole('heading', { level: 2, ...(typeof name === 'string' ? { name: drawn(name), exact: true } : { name }) }) });

/** The page's one dark tile, which says first what matters most and holds what to do about it. */
export const darkTile = (page: Page): Locator => page.getByRole('main').getByTestId('tile-lead');

/** What the dark tile says, as its heading. */
export const leads = (page: Page, name: string | RegExp): Locator => darkTile(page).getByRole('heading', { level: 2, name });

/** Those that wait on a person's own Today behind what has a tile of its own, a line each. */
const BEHIND = /^\d+ more things? needs? you$/;

/**
 * The tile in which one thing that needs the reader is dealt with, on their own Today: `title` is what it is headed by, in hand and
 * on a tile of its own, and `record` what it is about: a name as it was written, or the words its line has where the thing has no
 * name of its own. One that waits as a line is brought to the dark tile as a person does it, by its line, which is in the panel of
 * all that wait where the page has no room for it.
 */
export async function needing(page: Page, title: string | RegExp, record: string | RegExp): Promise<Locator> {
  const own = typeof record === 'string' ? tile(page, title).filter({ hasText: drawn(record) }) : tile(page, title);
  const list = tile(page, BEHIND);
  const line = (at: Locator) => at.getByRole('button', { name: typeof record === 'string' ? drawn(record) : record, exact: true });
  const more = list.getByRole('button', { name: /^and \d+ more$/ });
  await expect(own.or(line(list)).or(more).first()).toBeVisible();
  if (await own.count()) return own;
  if (await line(list).count()) await line(list).click();
  else {
    await more.click();
    await line(page.getByRole('dialog', { name: BEHIND })).click();
  }
  await expect(darkTile(page).and(own)).toBeVisible();
  return own;
}

/** What only the reader may see, closed each time Today opens, in the panel that the button at the page's foot opens. */
export async function openPrivate(page: Page): Promise<Locator> {
  await page.getByRole('main').getByRole('button', { name: 'Private to you', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Private to you' });
  await expect(panel).toBeVisible();
  return panel;
}

/** Where a person's projects are heading, on one calendar: the tile that draws them under that name, each a press that opens it. */
export const projectsTile = (page: Page, name: string | RegExp): Locator =>
  page
    .getByRole('main')
    .getByTestId(/^tile/)
    .filter({ has: page.getByRole('img', { name }) });

/** Work with no date that waits for a manager on Today: its number and what it is, as in "2 documents to approve", which opens it. */
export const spareOnToday = (page: Page, name: string | RegExp) => page.getByRole('main').getByRole('listitem').getByRole('link', { name });

/**
 * The manager's Today on the demo leads with the two late designs, each with who has it and how late it is, and what waits for them.
 * Between the two stands the day its owner expects, once an earlier journey has given one.
 */
export async function twoLateLead(page: Page): Promise<void> {
  await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  for (const [task, owner] of [
    ['Write the solution design document', 'Yousef Karim'],
    ['UX design and clickable prototype', 'Dana Yassin'],
  ]) {
    await expect(darkTile(page).getByRole('button', { name: new RegExp(`^${task} ${owner}( Expected\\s\\d+\\s\\w+)? \\d+ days late$`) })).toBeVisible();
  }
}

/** The main navigation: the sidebar on a wide screen, the rail on a tablet and the tab bar on a phone. */
export function mainNav(page: Page) {
  return page.getByRole('navigation', { name: 'Main navigation' });
}

/** Today in the main navigation, named with what needs the person: "Today, 2 things need you", or "Today" alone. */
export function todayLink(nav: Locator): Locator {
  return nav.getByRole('link', { name: /^Today(, \d+ things? needs? you)?$/ });
}

/** Opens one of the four spaces from the main navigation: its home where it has one (Plan, and Run for those who read the work bar), otherwise its one page. */
export async function openSpace(page: Page, space: 'Today' | 'Plan' | 'Run' | 'Report'): Promise<void> {
  const nav = mainNav(page);
  await (space === 'Today' ? todayLink(nav) : nav.getByRole('link', { name: space, exact: true })).click();
}

/** Opens a page from the sidebar as a person does: its space, whose pages the sidebar lists once it is open, then the page. */
export async function openFromSidebar(page: Page, space: 'Plan' | 'Run' | 'Report', name: string): Promise<void> {
  const pages = mainNav(page).getByRole('list', { name: `Pages in ${space}` });
  if (!(await pages.isVisible())) await openSpace(page, space);
  await pages.getByRole('link', { name, exact: true }).click();
}

/** The pages of Plan on Plan's own page: every line of the menu, in two tiles or, where there are few, in one; on a phone a tile each. */
export function plansPages(page: Page, locale: Locale = 'en'): Locator {
  return page.getByRole('main').getByRole('list', { name: planHomeWords(locale, '2027-01-01').rests.title, exact: true });
}

/** A page's way in such a list, by the page's name. On a phone the way is a tile, which says one fact of the page under its name. */
export const pageIn = (list: Locator, name: string): Locator => list.getByRole('link').filter({ has: list.page().getByText(name, { exact: true }) });

/** The names in such a list, in the order they stand in: the first line of each way. */
export async function namesOfPages(list: Locator): Promise<string[]> {
  await expect(list.getByRole('link').first()).toBeVisible();
  return (await list.getByRole('link').allInnerTexts()).map((said) => said.split('\n')[0]!.replaceAll('\u00a0', ' ').replaceAll('\u2060', '').trim());
}

/** Plan's pages by their names. */
export const plansPageNames = (page: Page): Promise<string[]> => namesOfPages(plansPages(page));

/** Another view of the page that is open, by its name: the underlined words under what the page says, with how many wait in it where some do. */
export const viewOf = (page: Page, name: string, views = 'Views'): Locator => page.getByRole('main').getByRole('group', { name: views, exact: true }).getByRole('button', { name: new RegExp(`^${name}(\\s\\d+)?$`) });

/**
 * The button at the head of the frame, named after what the person is in: a project, all of theirs, or an organisation. Its menu holds
 * their projects. On the rail, as a tablet has it, two letters of the name come first.
 */
export function projectButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: new RegExp(`^(\\S{1,3}[,،] )?${name}`) }).and(page.locator('[aria-haspopup="menu"]'));
}

/** The field of the app's search, which Ctrl K opens: it finds records and pages, and asks Deputy. */
export function searchField(page: Page): Locator {
  return page.getByRole('combobox', { name: 'Search, or ask a question' });
}

export const DEMO = {
  org: '01a2309e-2400-7474-937c-3092767fea7f',
  project: '01a2309e-27e8-727b-948b-9670cde03c71',
  contract: '01a2309e-7608-7f97-b5f3-182256018489',
} as const;

type ReadingState = { canManage: boolean; run: { status: string } | null; counts: { proposed: number } | null };

/** A tRPC query or mutation over plain HTTP, in the demo organisation unless another is named. */
function call(request: APIRequestContext, procedure: string, input: unknown, kind: 'query' | 'mutation', org: string = DEMO.org) {
  const headers = { 'x-almodeer-org': org };
  return kind === 'query'
    ? request.get(`/trpc/${procedure}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`, { headers })
    : request.post(`/trpc/${procedure}`, { data: { json: input }, headers });
}

/** Signs a request context in as someone, for the steps that go through the API. */
export async function signedIn(request: APIRequestContext, email: string): Promise<APIRequestContext> {
  expect((await request.post('/api/auth/dev/sign-in', { data: { email } })).ok()).toBe(true);
  return request;
}

/** Calls a tRPC query or mutation over plain HTTP, as the person signed in on this request context. */
export async function trpc<T>(request: APIRequestContext, procedure: string, input: unknown, kind: 'query' | 'mutation', org?: string): Promise<T> {
  const res = await call(request, procedure, input, kind, org);
  expect(res.ok(), `${procedure}: ${res.status()}`).toBe(true);
  return ((await res.json()) as { result: { data: { json: T } } }).result.data.json;
}

/**
 * Starts a project as the person signed in on this request context, without a contract. One they chose in the app and left waiting goes
 * first, since a project starts with every file that waits for it or not at all.
 */
export async function startProject<T = { projectId: string }>(request: APIRequestContext, about: object): Promise<T> {
  await trpc(request, 'newProject.forget', { file: null }, 'mutation');
  return trpc<T>(request, 'newProject.create', about, 'mutation');
}

/**
 * What this page is told when it asks for one thing: the server's own answer, a failure, or nothing until it is let go. What
 * is asked for in the same request is answered as usual, and comes with it.
 */
export async function answerTo(page: Page, procedure: string): Promise<{ hold: () => void; fail: () => void; serve: () => void }> {
  let fails = false;
  let go = () => undefined as void;
  let held = Promise.resolve();
  await page.route(
    (url) => url.pathname.includes(procedure),
    async (route) => {
      await held;
      const response = await route.fetch().catch((lost: Error) => {
        // What the page still reads as its test ends has nowhere to go.
        if (/disposed|been closed/.test(lost.message)) return null;
        throw lost;
      });
      if (!response) return;
      if (!fails) return route.fulfill({ response });
      const procedures = decodeURIComponent(new URL(route.request().url()).pathname).split('/trpc/')[1]!.split(',');
      const failed = { error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: procedure } } } };
      const body = (await response.json()) as unknown;
      await route.fulfill({ response, json: Array.isArray(body) ? body.map((item, i) => (procedures[i] === procedure ? failed : item)) : failed });
    },
  );
  const from = (now: boolean) => () => ((fails = now), go());
  return { hold: () => void (held = new Promise((resolve) => (go = resolve))), fail: from(true), serve: from(false) };
}

/**
 * From here on the server answers what this page changes, and nothing that the page reads arrives until what this gives is called.
 * `onceChanged`: what is read before its next change still arrives, for an Undo that looks first how the record stands.
 */
export async function holdReads(page: Page, { onceChanged = false } = {}): Promise<() => void> {
  let changed = !onceChanged;
  let arrive = () => undefined as void;
  const arrives = new Promise<void>((resolve) => (arrive = resolve));
  await page.route(
    (url) => url.pathname.startsWith('/trpc/'),
    async (route) => {
      if (route.request().method() === 'POST') changed = true;
      else if (changed) await arrives;
      // What the page still reads as its test ends has nowhere to go.
      await route.continue().catch(() => undefined);
    },
  );
  return arrive;
}

/** Saves the signed-in person's language on their account, as the account menu does. */
export async function setLanguage(request: APIRequestContext, locale: 'en' | 'ar'): Promise<void> {
  await trpc(request, 'me.updatePreferences', { locale }, 'mutation');
}

/**
 * Saves the signed-in person's language and appearance on their account, as Settings does. A journey
 * that reads English sets it first: the accessibility checks before it leave accounts in Arabic and dark.
 */
export async function setLook(request: APIRequestContext, locale: 'en' | 'ar', appearance: 'light' | 'dark'): Promise<void> {
  await trpc(request, 'me.updatePreferences', { locale, appearance }, 'mutation');
}

/**
 * Makes sure the demo project has a finished reading, asking for one in English if needed. The
 * end-to-end server answers from hand-written fixtures (fixtures/demo-reading.ts), not a model.
 */
export async function ensureReading(request: APIRequestContext): Promise<void> {
  const state = () => trpc<ReadingState>(request, 'reading.state', { projectId: DEMO.project }, 'query');
  const now = await state();
  expect(now.canManage).toBe(true);
  if (now.counts) return;
  if (!now.run || now.run.status === 'failed') {
    await setLanguage(request, 'en');
    await trpc(request, 'reading.start', { projectId: DEMO.project }, 'mutation');
  }
  await expect.poll(async () => (await state()).run?.status, { timeout: 60_000, intervals: [500] }).toBe('succeeded');
}

type ReadingItem = { id: string; version: number; reviewStatus: string };

/** Confirms every fact still waiting for review, so plans can be drafted from them. */
export async function confirmFacts(request: APIRequestContext): Promise<void> {
  const items = await trpc<ReadingItem[]>(request, 'reading.items', { projectId: DEMO.project }, 'query');
  for (const item of items.filter((i) => i.reviewStatus === 'proposed')) {
    await trpc(request, 'reading.review', { action: 'confirm', itemId: item.id, version: item.version }, 'mutation');
  }
}

type Settleable = { id: string; version: number; status: string };

/** Settles every open issue in the documents with a note, and sets aside every open question. */
export async function settleDocuments(request: APIRequestContext): Promise<void> {
  const findings = await trpc<Settleable[]>(request, 'reading.findings', { projectId: DEMO.project }, 'query');
  for (const f of findings.filter((x) => x.status === 'open')) {
    await trpc(request, 'reading.setFinding', { findingId: f.id, version: f.version, status: 'resolved', note: 'To raise with the client in the first email.' }, 'mutation');
  }
  const questions = await trpc<Settleable[]>(request, 'reading.questions', { projectId: DEMO.project }, 'query');
  for (const q of questions.filter((x) => x.status === 'open')) {
    await trpc(request, 'reading.setQuestion', { questionId: q.id, version: q.version, status: 'dismissed' }, 'mutation');
  }
}

/** The reading's issues about the testing release's two dates and the two reporting rhythms (fixtures/demo-reading.ts). */
export const CONTRACT_ISSUES = { release: 'Two dates for the testing release', rhythms: 'Two reporting rhythms' } as const;

/** Opens or settles an issue of the reading, found by its title, as the project manager does in the reading review. */
export async function setIssue(request: APIRequestContext, title: string, status: 'open' | 'resolved', note?: string): Promise<void> {
  type Finding = { id: string; version: number; title: string; status: string };
  const issue = (await trpc<Finding[]>(request, 'reading.findings', { projectId: DEMO.project }, 'query')).find((f) => f.title === title)!;
  if (issue.status === status) return;
  await trpc(request, 'reading.setFinding', { findingId: issue.id, version: issue.version, status, ...(note ? { note } : {}) }, 'mutation');
}

export const PLAN_KINDS = ['charter', 'scope', 'schedule', 'stakeholders', 'responsibilities', 'risks', 'communication'] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

type Run = { status: string } | null;
type PlanList = { plans: { kind: PlanKind; current: { id: string; status: string } | null; draftRun: Run; review: Run }[] };
type PlanPage = {
  version: { id: string; status: string; rowVersion: number } | null;
  review: { status: string; stale: boolean } | null;
  points: { id: string; rowVersion: number; response: string }[];
};

const settled = (run: Run) => !run || (run.status !== 'queued' && run.status !== 'running');

/**
 * Brings the demo project's plan set to a known state through the API: the reading done and its
 * facts confirmed, every plan drafted in English, and the plans named in `approve` challenged,
 * every point answered (accepted, or adjusted when it names a gap left open) and approved. Deputy's parts come from the hand-written fixtures.
 */
export async function preparePlanSet(request: APIRequestContext, { approve = [], challenge = [] }: { approve?: readonly PlanKind[]; challenge?: readonly PlanKind[] } = {}): Promise<void> {
  await ensureReading(request);
  await confirmFacts(request);
  const list = () => trpc<PlanList>(request, 'plans.list', { projectId: DEMO.project }, 'query');
  const missing = (await list()).plans.filter((p) => !p.current).map((p) => p.kind);
  if (missing.length > 0) await trpc(request, 'plans.draft', { projectId: DEMO.project, kinds: missing, language: 'en' }, 'mutation');
  await expect.poll(async () => (await list()).plans.every((p) => settled(p.draftRun)), { timeout: 60_000, intervals: [500] }).toBe(true);

  const page = (kind: PlanKind) => trpc<PlanPage>(request, 'plans.get', { projectId: DEMO.project, kind }, 'query');
  for (const kind of new Set([...challenge, ...approve])) {
    let plan = await page(kind);
    if (plan.version?.status !== 'draft') continue;
    if (!plan.review || plan.review.stale) await trpc(request, 'plans.challenge', { versionId: plan.version.id }, 'mutation');
    await expect.poll(async () => settled((await page(kind)).review), { timeout: 60_000, intervals: [500] }).toBe(true);
    if (!approve.includes(kind)) continue;
    plan = await page(kind);
    await answerPoints(request, plan.points);
    plan = await page(kind);
    await trpc(request, 'plans.approve', { versionId: plan.version!.id, rowVersion: plan.version!.rowVersion }, 'mutation');
  }
}

/**
 * Answers every open point of a plan's second opinion: accepted, or, for a check that names something
 * the plan does not have yet, which is accepted only once the plan has it, adjusted with a reason.
 */
export async function answerPoints(request: APIRequestContext, points: readonly { id: string; rowVersion: number; response: string }[]): Promise<void> {
  for (const point of points.filter((p) => p.response === 'open')) {
    const answer = { challengeId: point.id, rowVersion: point.rowVersion, response: 'accepted' };
    const accepted = await request.post('/trpc/plans.respond', { data: { json: answer }, headers: { 'x-almodeer-org': DEMO.org } });
    if (accepted.ok()) continue;
    expect(await accepted.text()).toContain('stillMissing');
    await trpc(request, 'plans.respond', { ...answer, response: 'adjusted', reason: 'Agreed with the client at the kickoff, and written into the next version.' }, 'mutation');
  }
}

/** The two pieces of ours that the client's review of the design waits for, both late on 10 March 2027. */
const DESIGNS = ['Write the solution design document', 'UX design and clickable prototype'];

/** Marks both designs the client's review waits for as done, and gives the way to put them back as they were. */
export async function finishDesigns(request: APIRequestContext): Promise<(request: APIRequestContext) => Promise<void>> {
  type Row = { id: string; name: string; version: number; status: 'not_started' | 'in_progress' | 'done'; percentComplete: number };
  const read = async (r: APIRequestContext) => (await trpc<{ tasks: Row[] }>(r, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.filter((t) => DESIGNS.includes(t.name));
  const before = await read(request);
  const set = async (r: APIRequestContext, to: (t: Row) => { status: Row['status']; percent?: number }) =>
    void (await trpc(r, 'plan.setProgressMany', { projectId: DEMO.project, tasks: (await read(r)).map((t) => ({ taskId: t.id, version: t.version, ...to(t) })) }, 'mutation'));
  await set(request, () => ({ status: 'done' }));
  return (r) =>
    set(r, (t) => {
      const was = before.find((b) => b.id === t.id)!;
      return { status: was.status, percent: was.percentComplete };
    });
}

type DraftingState = { visible: boolean; started?: boolean; deputy?: { running: boolean } };
type Drafted = { drafts: { id: string; version: number }[] };

/**
 * Starts the demo project's registers through the API, as "Start the registers" on Plan's home does,
 * and waits for Deputy's first draft (hand-written fixtures, fixtures/demo-registers.ts). Started
 * registers are left as they are.
 */
export async function startRegisters(request: APIRequestContext): Promise<void> {
  const state = () => trpc<DraftingState>(request, 'drafting.state', { projectId: DEMO.project }, 'query');
  if (!(await state()).started) await trpc(request, 'drafting.start', { projectId: DEMO.project, language: 'en' }, 'mutation');
  await expect.poll(async () => (await state()).deputy?.running, { timeout: 60_000, intervals: [500] }).toBe(false);
}

/** The registers whose drafts confirmRegisters confirms. */
export type DraftedRegister = 'risks' | 'assumptions' | 'issues' | 'dependencies' | 'benefits' | 'stakeholders' | 'matrix' | 'communication';

/** Confirms every draft waiting in the registers named, as the project manager does with "Confirm all" in each. */
export async function confirmRegisters(request: APIRequestContext, registers: readonly DraftedRegister[]): Promise<void> {
  const project = { projectId: DEMO.project };
  const drafts = async (register: DraftedRegister): Promise<{ table: string; rows: Drafted['drafts'] }> => {
    if (register === 'stakeholders') return { table: 'stakeholder', rows: (await trpc<Drafted>(request, 'stakeholders.list', project, 'query')).drafts };
    if (register === 'matrix') return { table: 'raci_assignment', rows: (await trpc<Drafted>(request, 'matrix.letters', project, 'query')).drafts };
    if (register === 'communication') return { table: 'communication_item', rows: (await trpc<Drafted>(request, 'communication.items', project, 'query')).drafts };
    return { table: 'register_entry', rows: (await trpc<Drafted>(request, 'registers.entries', { ...project, view: register }, 'query')).drafts };
  };
  for (const register of registers) {
    const { table, rows } = await drafts(register);
    if (rows.length > 0) await trpc(request, 'registers.confirmAll', { table, rows: rows.map((r) => ({ id: r.id, version: r.version })) }, 'mutation');
  }
}

type KickoffState = { visible: boolean; drafts: { kind: 'kickoff_outline' | 'client_email'; run: Run; draft: unknown }[] };

/** Has Deputy draft whichever kickoff drafts are missing (the charter must be approved), and waits for them. */
export async function prepareKickoff(request: APIRequestContext): Promise<void> {
  const state = () => trpc<KickoffState>(request, 'kickoff.state', { projectId: DEMO.project }, 'query');
  for (const d of (await state()).drafts.filter((x) => !x.draft && settled(x.run))) {
    await trpc(request, 'kickoff.draft', { projectId: DEMO.project, kind: d.kind }, 'mutation');
  }
  await expect.poll(async () => (await state()).drafts.every((d) => settled(d.run) && d.draft), { timeout: 60_000, intervals: [500] }).toBe(true);
}

/** Calls a tRPC procedure that may be refused, and returns the HTTP status it answered with. */
export async function trpcStatus(request: APIRequestContext, procedure: string, input: unknown, kind: 'query' | 'mutation'): Promise<number> {
  return (await call(request, procedure, input, kind)).status();
}

/** Calls a tRPC procedure that should be refused, and returns the status and the message key it was refused with ("notAllowed"). */
export async function trpcRefusal(request: APIRequestContext, procedure: string, input: unknown, kind: 'query' | 'mutation'): Promise<{ status: number; message: string | null }> {
  const res = await call(request, procedure, input, kind);
  if (res.ok()) return { status: res.status(), message: null };
  const body = (await res.json()) as { error?: { json?: { message?: string } } };
  return { status: res.status(), message: body.error?.json?.message ?? null };
}

/**
 * The text of one file in a zip archive, such as word/document.xml in a Word document: found through
 * the archive's central directory, then read after its local header, stored or deflated.
 */
export function zipEntry(archive: Buffer, name: string): string | null {
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) return null;
  const count = archive.readUInt16LE(end + 10);
  let at = archive.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    const method = archive.readUInt16LE(at + 10);
    const size = archive.readUInt32LE(at + 20);
    const nameLength = archive.readUInt16LE(at + 28);
    const local = archive.readUInt32LE(at + 42);
    if (archive.toString('utf8', at + 46, at + 46 + nameLength) === name) {
      const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28);
      const data = archive.subarray(start, start + size);
      return (method === 8 ? inflateRawSync(data) : data).toString('utf8');
    }
    at += 46 + nameLength + archive.readUInt16LE(at + 30) + archive.readUInt16LE(at + 32);
  }
  return null;
}

type CalendarRow = { label: string; fact: { id: string } | null; rule: { id: string; label: string } | null };
type DatesState = {
  setupConfirmed: boolean;
  groups: Record<string, CalendarRow[]>;
  instalments: { fact: { id: string; label: string }; requests: { id: string; status: string }[] }[];
  offCalendar: { id: string; label: string }[];
};
type Fact = { id: string; kind: string; reviewStatus: string; fields: Record<string, unknown> };
type ProposedRule = {
  mode: string;
  label: string;
  owedBy: string;
  source?: string;
  fact?: { id: string } | null;
  anchor?: { kind: 'fact'; link: { id: string } } | { kind: 'date'; on: string } | { kind: 'task_start' | 'task_finish'; taskId: string } | null;
  offset?: unknown;
  every?: unknown;
  firstOn?: string | null;
  untilOn?: string | null;
  event?: string | null;
  onSilence?: string;
  silence?: { id: string } | null;
  remindDays?: number;
};
type RuleChanges = Record<string, unknown>;

const datesState = (request: APIRequestContext) => trpc<DatesState>(request, 'dates.view', { projectId: DEMO.project }, 'query');

type PlanTask = { id: string; name: string; start: string; finish: string };

/** The plan's tasks by name, with the days the schedule gives them, as the project manager reads them. */
export async function planTasks(request: APIRequestContext): Promise<Map<string, PlanTask>> {
  const plan = await trpc<{ tasks: PlanTask[] }>(request, 'plan.get', { projectId: DEMO.project }, 'query');
  return new Map(plan.tasks.map((t) => [t.name, t]));
}

/**
 * The reading reviewed and "About the contract" confirmed by the project manager from the candidates
 * code found: the client, the fee of clause 8.1 with VAT as that clause states it, and the 45 days of
 * clause 8.3. Each step is skipped once done.
 */
export async function setUpContract(request: APIRequestContext): Promise<void> {
  await ensureReading(request);
  await confirmFacts(request);
  if ((await datesState(request)).setupConfirmed) return;
  type Proposal = {
    fees: { passageId: string; clause: string | null; quote: string; amount: string; currency: string }[];
    vat: { passageId: string; clause: string | null; basis: string; quote: string }[];
    clientParties: { id: string }[];
    paymentPeriods: { fact: { id: string }; daysToPay: number | null }[];
  };
  const found = await trpc<Proposal>(request, 'contract.propose', { projectId: DEMO.project }, 'query');
  const fee = found.fees.find((f) => f.clause === '8.1' && f.currency === 'SAR')!;
  const vat = found.vat.find((v) => v.clause === '8.1')!;
  await trpc(
    request,
    'contract.confirm',
    {
      projectId: DEMO.project,
      clientPartyId: found.clientParties[0]!.id,
      fee: { passageId: fee.passageId, quote: fee.quote, amount: fee.amount, currency: fee.currency },
      vat: { basis: vat.basis, passageId: vat.passageId, quote: vat.quote },
      payFactId: found.paymentPeriods.find((p) => p.daysToPay === 45)!.fact.id,
    },
    'mutation',
  );
}

/** A proposed rule as the manager confirms it: links become fact ids; the rest as proposed, with the manager's changes. */
function ruleInput(rule: ProposedRule, changes: RuleChanges = {}) {
  const a = rule.anchor;
  const anchor = !a ? null : a.kind === 'fact' ? { kind: 'fact', factId: a.link.id } : a.kind === 'date' ? { kind: 'date', on: a.on } : { kind: a.kind, taskId: a.taskId };
  return {
    mode: rule.mode,
    label: rule.label,
    owedBy: rule.owedBy,
    source: rule.source ?? 'fact',
    factId: rule.fact?.id ?? null,
    anchor,
    offset: rule.offset ?? null,
    every: rule.every ?? null,
    firstOn: rule.firstOn ?? null,
    untilOn: rule.untilOn ?? null,
    event: rule.event ?? null,
    onSilence: rule.onSilence ?? 'nothing',
    silenceFactId: rule.silence?.id ?? null,
    remindDays: rule.remindDays ?? 5,
    ...changes,
  };
}

/** The sentence of clause 10.1 a rule from a clause keeps as its quote. */
export const CHANGE_QUOTE = 'The Supplier shall assess its effect on scope, schedule and fees within ten (10) working days.';

/**
 * The rules of journey J1 (docs/living-plans.md 4.6), confirmed through the API for every fact still
 * without one, as the project manager confirms what code proposes: the parts code could not read are
 * filled in as the journey fills them, and the deliverables the contract gives no date follow the
 * plan tasks that make them.
 */
export async function confirmDates(request: APIRequestContext): Promise<void> {
  const state = await datesState(request);
  const waiting = new Set(state.groups.needs_a_date!.filter((r) => r.fact && !r.rule).map((r) => r.fact!.id));
  const facts = (await trpc<Fact[]>(request, 'reading.items', { projectId: DEMO.project }, 'query')).filter((f) => f.reviewStatus === 'confirmed' || f.reviewStatus === 'corrected');
  const fact = (kind: string, words: string) => facts.find((f) => f.kind === kind && JSON.stringify(f.fields).includes(words))!;
  const tasks = await planTasks(request);
  const deemed = fact('acceptance_criterion', 'deemed accepted');
  const proposed: [string, string, RuleChanges][] = [
    ['obligation', 'Name a project sponsor', {}],
    ['obligation', 'test environments', {}],
    ['deliverable', 'Solution design document', {}],
    ['deliverable', 'Release for user acceptance testing', {}],
    // "Testing starts" names no fact exactly, so the manager picks the plan's testing task.
    ['obligation', 'anonymised test data', { anchor: { kind: 'task_start', taskId: tasks.get('User acceptance testing')!.id } }],
    ['obligation', 'written progress report', { firstOn: '2027-03-11' }],
    ['obligation', 'steering committee', { firstOn: '2027-03-31' }],
    // Clause 7.3 is picked by the manager from the confirmed acceptance criteria: nothing picks it for them.
    ['obligation', 'Review each deliverable', { onSilence: 'deemed_accepted', silenceFactId: deemed.id }],
    ['obligation', 'personal data breach', {}],
    ['obligation', 'confidential information', {}],
  ];
  for (const [kind, words, changes] of proposed) {
    const f = fact(kind, words);
    if (!waiting.has(f.id)) continue;
    const p = await trpc<{ proposal: { rule: ProposedRule } }>(request, 'dates.propose', { projectId: DEMO.project, factId: f.id }, 'query');
    await trpc(request, 'dates.save', { projectId: DEMO.project, rule: ruleInput(p.proposal.rule, changes) }, 'mutation');
  }
  for (const [words, task] of FOLLOW_TASKS) {
    const f = fact('deliverable', words);
    if (!waiting.has(f.id)) continue;
    const rule = { mode: 'once', label: words, owedBy: 'supplier', source: 'fact', fact: { id: f.id }, anchor: { kind: 'task_finish', taskId: tasks.get(task)!.id }, offset: { n: 0, unit: 'calendar_days', direction: 'after' } } as const;
    await trpc(request, 'dates.save', { projectId: DEMO.project, rule: ruleInput(rule) }, 'mutation');
  }
  // Clause 10.1 has no fact behind it: its sentence is stored as a verified quote.
  if (!Object.values(state.groups).some((rows) => rows.some((r) => r.rule?.label === 'Assess a requested change'))) {
    const doc = await trpc<{ passages: { id: string; clauseRef: string | null }[] }>(request, 'projects.document', { documentId: DEMO.contract }, 'query');
    const passageId = doc.passages.find((p) => p.clauseRef === '10.1')!.id;
    const read = await trpc<{ quote: string; reading: { proposal: { offset: unknown } } }>(request, 'dates.fromClause', { projectId: DEMO.project, passageId, quote: CHANGE_QUOTE }, 'query');
    const rule = { mode: 'on_event', label: 'Assess a requested change', owedBy: 'supplier', source: 'clause', offset: read.reading.proposal.offset, event: 'request' } as const;
    await trpc(request, 'dates.save', { projectId: DEMO.project, rule: ruleInput(rule), citation: { passageId, quote: read.quote } }, 'mutation');
  }
}

/** The deliverables the contract gives no date, and the plan task each one follows, from its finish. */
export const FOLLOW_TASKS = [
  ['Production release', 'Go-live'],
  ['Training materials', 'Prepare the training materials'],
  ['Operations handbook', 'Write the operations handbook'],
] as const;

type Delivery = { id: string; version: number; status: string; shared: boolean; actions: { share: boolean } };
type ForTask = { rules: { id: string; clause: string | null }[]; delivery: Delivery | null };

/**
 * A plan task's delivery as the manager records it: delivered on the day given, reviewed under
 * clause 7.1, releasing the instalment given or none. A delivery already recorded for the task is kept
 * as it is. Tasks are found by name: the database keeps no keys for them.
 */
export async function recordDelivery(request: APIRequestContext, task: string, on: string, payFactId: string | null): Promise<Delivery> {
  const taskId = (await planTasks(request)).get(task)!.id;
  const forTask = () => trpc<ForTask>(request, 'acceptance.forTask', { taskId }, 'query');
  const before = await forTask();
  if (before.delivery) return before.delivery;
  const reviewRuleId = before.rules.find((r) => r.clause === '7.1')!.id;
  await trpc(request, 'acceptance.deliver', { taskId, deliveredOn: on, reviewRuleId, payFactId }, 'mutation');
  return (await forTask()).delivery!;
}

type OutgoingListRow = { id: string; sequence: number; status: string; outcome: string | null; version: number };

/** The documents that leave the project, as the managers list them. */
export function outgoingList(request: APIRequestContext): Promise<OutgoingListRow[]> {
  return trpc<OutgoingListRow[]>(request, 'outgoing.list', { projectId: DEMO.project, view: 'outgoing' }, 'query');
}

/** The instalment of clause 8.2 that the solution design's acceptance releases, and the milestone it is delivered on. */
const DESIGN_SHARE = 'Acceptance of the solution design document';
export const DESIGN_ACCEPTED = 'Solution design accepted';

/**
 * The one instalment event of the demo that has happened by 10 March 2027: the agreement was signed on the day its opening
 * says it was made, weeks before the Start Date (clause 3.1). Go-live is due by 31 August 2027 (clause 4.4) and the warranty ends twelve
 * months after it, so a request for either would record a day that has not come.
 */
const SIGNATURE = { label: 'Signature', on: '2026-12-01', note: 'The agreement was signed.' } as const;

type Instalment = DatesState['instalments'][number];
const instalment = async (request: APIRequestContext, label: string): Promise<Instalment> => (await datesState(request)).instalments.find((i) => i.fact.label === label)!;
/** None before the contract is confirmed, which is where a run of one file starts. */
const liveRequest = (i: Instalment | undefined) => i?.requests.find((r) => r.status !== 'cancelled');

/**
 * The first half of journey J2 through the API: the solution design delivered on 10 March 2027 under
 * clause 7.1, releasing the instalment of clause 8.2, and the client asked to answer in Almodeer. It is
 * the one delivery the demo's story has by that day; until the client answers, it waits for them.
 */
export async function prepareWaitingDesign(request: APIRequestContext): Promise<void> {
  await setUpContract(request);
  await confirmDates(request);
  const delivery = await recordDelivery(request, DESIGN_ACCEPTED, '2027-03-10', (await instalment(request, DESIGN_SHARE)).fact.id);
  if (delivery.actions.share) await trpc(request, 'acceptance.share', { id: delivery.id, version: delivery.version }, 'mutation');
}

/** The deliverable that the milestone hands over, by its name in clause 4.2. */
export const DESIGN_DOCUMENT = 'Solution design document';

/** Ties the two as the project manager does on Scope, once: the client then reads what was delivered by its own name. */
export async function tieDesign(request: APIRequestContext): Promise<void> {
  type Deliverables = { deliverables: { factId: string; label: string; taskName: string | null }[] };
  const { deliverables } = await trpc<Deliverables>(request, 'registerPages.deliverables', { projectId: DEMO.project }, 'query');
  const design = deliverables.find((d) => d.label === DESIGN_DOCUMENT)!;
  if (design.taskName) return;
  await trpc(request, 'registers.link', { projectId: DEMO.project, from: { type: 'deliverable', factId: design.factId }, to: { type: 'plan_task', id: (await planTasks(request)).get(DESIGN_ACCEPTED)!.id }, relation: 'related' }, 'mutation');
}

/**
 * Journey J2 through the API, for a run that starts from the seeded demo: the solution design
 * delivered and the client asked (prepareWaitingDesign), the client accepting it in Almodeer, and the
 * payment request it releases composed in English, approved and marked as sent that day, with the
 * invoice received that day and shared with the team. Each step is skipped once done, so after the
 * journeys the request is left as J2 left it. Returns the request's id.
 */
export async function prepareSentRequest(request: APIRequestContext): Promise<string> {
  let share = await instalment(request, DESIGN_SHARE);
  if (!liveRequest(share)) {
    await prepareWaitingDesign(request);
    // The client representative answers as themselves; the project manager is signed in again after.
    await signInRequest(request, USERS.salma.email);
    type Waiting = { id: string; taskName: string; version: number };
    const asked = (await trpc<Waiting[]>(request, 'acceptance.waiting', { projectId: DEMO.project }, 'query')).find((w) => w.taskName === DESIGN_ACCEPTED);
    if (asked) await trpc(request, 'acceptance.answer', { id: asked.id, version: asked.version, projectId: DEMO.project, accept: true, note: 'Thank you.' }, 'mutation');
    await signInRequest(request, USERS.layla.email);
    // The project manager's next visit composes the request, as opening the Overview does, in the
    // language of their account, which the last screen they opened may have left in Arabic.
    await setLanguage(request, 'en');
    await trpc(request, 'dates.prepare', { projectId: DEMO.project }, 'mutation');
    share = await instalment(request, DESIGN_SHARE);
  }
  const id = liveRequest(share)!.id;
  let row = (await outgoingList(request)).find((r) => r.id === id)!;
  if (row.status === 'draft') row = { ...row, status: 'approved', version: (await trpc<{ version: number }>(request, 'outgoing.approve', { id, version: row.version }, 'mutation')).version };
  if (row.status === 'approved') {
    await trpc(request, 'outgoing.markSent', { id, version: row.version, sentOn: '2027-03-10', share: ['team'], invoiceReceivedOn: '2027-03-10' }, 'mutation');
  }
  return id;
}

/**
 * The payment request for the signature instalment, in the state asked for: prepared by the project
 * manager in English with the day the agreement was signed, then approved, reopened as a draft or
 * marked as sent (with no invoice received yet) to reach it. A sent request keeps its status, so once
 * it is sent it is never a draft or approved again. Returns the request's id.
 */
export async function signatureRequest(request: APIRequestContext, state: 'draft' | 'approved' | 'sent'): Promise<string> {
  await setUpContract(request);
  const signature = await instalment(request, SIGNATURE.label);
  let id = liveRequest(signature)?.id;
  if (!id) {
    // A request is written in the language of its composer's account, which the last screen opened may have left in Arabic.
    await setLanguage(request, 'en');
    const made = await trpc<{ ok: true; id: string } | { ok: false; problem: string }>(
      request,
      'payments.fromEvent',
      { projectId: DEMO.project, payFactId: signature.fact.id, on: SIGNATURE.on, note: SIGNATURE.note },
      'mutation',
    );
    if (!made.ok) throw new Error(made.problem);
    id = made.id;
  }
  const row = () => outgoingList(request).then((rows) => rows.find((r) => r.id === id)!);
  let now = await row();
  if (now.status === 'sent' && state !== 'sent') throw new Error(`The signature's payment request is sent already; it cannot be ${state} again.`);
  if (now.status === 'approved' && state === 'draft') await trpc(request, 'outgoing.reopen', { id, version: now.version }, 'mutation');
  if (now.status === 'draft' && state !== 'draft') await trpc(request, 'outgoing.approve', { id, version: now.version }, 'mutation');
  now = await row();
  if (now.status === 'approved' && state === 'sent') await trpc(request, 'outgoing.markSent', { id, version: now.version, sentOn: '2027-03-10', share: [] }, 'mutation');
  return id;
}

/**
 * The contract's dates and money in a state every screen of them can show (docs/living-plans.md
 * 4 to 7), whatever the journeys left: the reading reviewed, "About the contract" confirmed, the J1
 * rules, and the solution design's payment request sent as in J2. The reading's two issues about the
 * release dates and the reporting rhythms are open, as J1 shows them (section 4.6), so the release
 * shows both its dates and the two rhythms carry their notice. The signature's payment request is put
 * in the state each screen needs by `signatureRequest`. Each step is skipped once done.
 */
export async function prepareContractWork(request: APIRequestContext) {
  await setUpContract(request);
  await confirmDates(request);
  const sent = await prepareSentRequest(request);
  await setIssue(request, CONTRACT_ISSUES.release, 'open');
  await setIssue(request, CONTRACT_ISSUES.rhythms, 'open');
  return { sent };
}

/**
 * An open slip decision: one already open, or one opened as Yousef's will-miss check-in on Integration
 * complete is followed by the project manager's opening step, as Today runs it. The request is left
 * signed in as the project manager.
 */
export async function openSlip(request: APIRequestContext): Promise<string> {
  type Log = { decisions: { id: string; kind: string; status: string }[] };
  const open = async () => (await trpc<Log>(request, 'decisions.list', { projectId: DEMO.project }, 'query')).decisions.find((d) => d.kind === 'slip' && d.status === 'open')?.id;
  await signInRequest(request, USERS.layla.email);
  const found = await open();
  if (found) return found;
  await signInRequest(request, USERS.yousef.email);
  const mine = await trpc<{ myPersonId: string; commitments: { taskId: string; name: string }[] }>(request, 'commitments.list', { projectId: DEMO.project }, 'query');
  const task = mine.commitments.find((c) => c.name === 'Integration complete')!;
  await trpc(request, 'commitments.checkIn', { projectId: DEMO.project, taskId: task.taskId, personId: mine.myPersonId, confidence: 'will_miss' }, 'mutation');
  await signInRequest(request, USERS.layla.email);
  await trpc(request, 'dates.prepare', { projectId: DEMO.project }, 'mutation');
  return (await open())!;
}

/** An open issue of the issue log: the booking issue the register journeys enter, or one entered here when they have not run. */
export async function openIssueEntry(request: APIRequestContext): Promise<{ id: string; title: string }> {
  type Entries = { entries: { id: string; title: string; status: string }[] };
  const open = async () => (await trpc<Entries>(request, 'registers.entries', { projectId: DEMO.project, view: 'issues' }, 'query')).entries.find((e) => e.status === 'open');
  const found = await open();
  if (found) return found;
  const entry = { title: 'The booking flow needs a further design round with the clinicians.', description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' };
  await trpc(request, 'registers.create', { projectId: DEMO.project, kind: 'issue', entry, fields: { impact: null, action: null } }, 'mutation');
  return (await open())!;
}

/** A decision on the reading's release issue, decided by the project manager, with the issue open so it can be settled with it. */
export async function decidedIssue(request: APIRequestContext): Promise<string> {
  type Finding = { id: string; title: string; status: string; version: number };
  const issue = async () => (await trpc<Finding[]>(request, 'reading.findings', { projectId: DEMO.project }, 'query')).find((f) => f.title === CONTRACT_ISSUES.release)!;
  const before = await issue();
  if (before.status !== 'open') await trpc(request, 'reading.setFinding', { findingId: before.id, version: before.version, status: 'open' }, 'mutation');
  type Log = { decisions: { id: string; question: string; status: string }[] };
  const decided = (await trpc<Log>(request, 'decisions.list', { projectId: DEMO.project }, 'query')).decisions.find((d) => d.question === CONTRACT_ISSUES.release && d.status === 'decided');
  if (decided) return decided.id;
  const { id } = await trpc<{ id: string }>(request, 'decisions.fromIssue', { projectId: DEMO.project, findingId: (await issue()).id, language: 'en' }, 'mutation');
  const current = await trpc<{ decision: { version: number } }>(request, 'decisions.get', { projectId: DEMO.project, id }, 'query');
  await trpc(request, 'decisions.decide', { id, version: current.decision.version, optionId: 'confirm_date', reason: 'The client confirms the date in writing.', agreedWith: [], lookBackOn: null, language: 'en' }, 'mutation');
  return id;
}

/** Exports the register the page shows from its Export sheet, and reads the file back. */
export async function exportFrom(page: Page, format: 'Excel' | 'Word' | 'PDF', language: 'English' | 'Arabic', externalOnly = false) {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: /^Export: / });
  await sheet.getByRole('radio', { name: format, exact: true }).click();
  await sheet.getByRole('radio', { name: language, exact: true }).click();
  if (externalOnly) await sheet.getByRole('switch', { name: 'Only entries safe to share outside' }).click();
  const file = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Download', exact: true }).click();
  const done = await file;
  await expect(sheet).toBeHidden();
  return { name: done.suggestedFilename(), bytes: await readFile((await done.path())!) };
}

/**
 * The same from a page's export panel: a file of that format, in that language, and for a manager of only what is safe
 * outside. The panel is open when `open` has been pressed; it says which file was downloaded, and stays open for another.
 */
export async function exportFromPanel(page: Page, open: Locator, format: 'Excel' | 'Word' | 'PDF', language: 'English' | 'Arabic', externalOnly = false) {
  await open.click();
  const panel = page.getByRole('dialog');
  await panel.getByRole('group', { name: 'Format' }).getByRole('button', { name: format, exact: true }).click();
  await panel.getByRole('group', { name: 'Language' }).getByRole('button', { name: language, exact: true }).click();
  if (externalOnly) await panel.getByRole('button', { name: 'Only entries safe to share outside', exact: true }).click();
  const file = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download', exact: true }).click();
  const done = await file;
  await expect(panel.getByRole('status')).toHaveText({ Excel: 'Excel file downloaded', Word: 'Word file downloaded', PDF: 'PDF downloaded' }[format]);
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(panel).toBeHidden();
  return { name: done.suggestedFilename(), bytes: await readFile((await done.path())!) };
}

/** An entry in the list of Risks, by its title; in one group of it, by when it bites. */
export function listedEntry(page: Page, title: string, group?: string): Locator {
  const within = group ? page.getByRole('region', { name: group, exact: true }) : page.getByRole('region').getByRole('list');
  return within.getByRole('button').filter({ hasText: title }).first();
}

/** The words of a spreadsheet's first sheet, from its shared strings and its inline cells. */
export function sheetWords(bytes: Buffer): string {
  return [zipEntry(bytes, 'xl/sharedStrings.xml') ?? '', zipEntry(bytes, 'xl/worksheets/sheet1.xml') ?? ''].join(' ');
}
