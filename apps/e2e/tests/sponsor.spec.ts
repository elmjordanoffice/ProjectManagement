import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ar, commitmentPageWords, decisionPageWords, en, sponsorDayWords } from '@almodeer/i18n';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { buildSchedule, EMPTY_PROJECT, JABAL_SAHR, type Call } from '../fixtures/second-project';
import { more } from './decision-pages';
import { onProject } from './new-projects';
import { DEMO, USERS, confirmDates, darkTile, drawn, expectAccessible, expectPage, heading, leads, onScreen, presetLook, projectsTile, setUpContract, signInAs, tile, trpc, trpcStatus } from './helpers';

/**
 * Step 3c's journeys of the status and the sponsor (docs/reports-and-sponsor.md section 18.3):
 * C8, the sponsor's Today; C9, the date their status will change; C10, a sponsor's several projects; C11, Report and
 * Health; with the accessibility of every new screen in both languages and appearances.
 *
 * Like the other C journeys they start from the seeded demo, after the reading and journey J1 have
 * set the contract's dates, with no acceptance recorded, so Solution design accepted is still late.
 * They make the database afresh, so they read the status exactly as seeded, whatever ran before.
 * Jabal Sahr clinics booking and the empty project are the fixtures of section 18.2, written by us.
 */
test.describe.configure({ mode: 'serial' });

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const PHONE = { width: 390, height: 844 };
const NOTE = 'Qamar has the solution design for review. We expect their acceptance next week.';
const DANA = '01a2309e-8a01-7001-8001-0000000000d1';
const UX = 'UX design and clickable prototype';

/** The demo's tasks by name, with the version a change must name. */
async function tasksOf(page: Page): Promise<Map<string, { id: string; version: number }>> {
  const plan = await trpc<{ tasks: { id: string; name: string; version: number }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
  return new Map(plan.tasks.map((t) => [t.name, t]));
}

/** The project's risk week by week, from the page's own menu, for the managers alone. */
async function openTrend(page: Page, words: { more: string; trend: string } = commitmentPageWords('en', '2027-03-10').tools) {
  await page.getByRole('main').getByRole('button', { name: words.more, exact: true }).click();
  const trend = page.getByRole('menuitem', { name: words.trend });
  await expect(trend).toBeVisible();
  await onScreen(page);
  await trend.click();
}

/** A change the sponsor tries is refused: forbidden, or not found where they may not even read the row. */
const refused = (status: number) => expect([403, 404]).toContain(status);

/** A tRPC call by its path, as the fixture builds Jabal Sahr's Schedule. */
const caller =
  (page: Page): Call =>
  <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') =>
    trpc<T>(page.request, procedure, input, kind);

/** A new browser on a phone or a desktop, signed in as someone, opened at a path. */
async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { phone?: boolean; project?: string } = {}) {
  const ctx = await browser.newContext({ viewport: opts.phone ? PHONE : { width: 1440, height: 900 }, hasTouch: !!opts.phone });
  const page = await ctx.newPage();
  // The accessibility checks leave each person's account in Arabic and dark: the journeys read English, in light.
  await presetLook(page, 'en', 'light');
  if (opts.project) await onProject(page, opts.project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

/** Writes the fixture projects' shells as the database's owner, then builds Jabal Sahr's Schedule through the API as Layla. */
async function fixtureProjects(browser: Browser) {
  execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/fixture-projects.ts'], { cwd: root, env: { ...process.env, PG_DATABASE: 'almodeer_e2e' }, stdio: 'inherit' });
  const page = await open(browser, 'layla', '/');
  await buildSchedule(caller(page));
  await page.context().close();
}

const DAY = sponsorDayWords('en', '2027-03-10');

/** The seven areas on Report's home, which only the managers have. */
const areasTile = (page: Page): Locator => tile(page, 'Project health');

/** What is behind the status and the figures, from the sponsor's own page or the managers' preview of it. */
async function howWeKnow(page: Page, words: { how: string } = DAY.status): Promise<Locator> {
  await page.getByRole('main').getByRole('button', { name: words.how, exact: true }).click();
  const panel = page.getByRole('dialog', { name: words.how });
  await expect(panel).toBeVisible();
  return panel;
}

/** The rule that sets the status, in its own words, as it is shown to a reader. */
async function ruleWords(page: Page): Promise<string> {
  const panel = await howWeKnow(page);
  await panel.getByRole('button', { name: 'How this status is set' }).click();
  await expect(panel.getByText('Nobody chooses it.')).toBeVisible();
  const words = await panel.innerText();
  await panel.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(panel).toHaveCount(0);
  const [from, to] = [words.indexOf('The status is set from'), words.indexOf('At the pace so far:')];
  expect(from).toBeGreaterThan(-1);
  expect(to).toBeGreaterThan(from);
  return words.slice(from, to);
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  const page = await open(browser, 'layla', '/');
  await setUpContract(page.request);
  await confirmDates(page.request);
  await page.context().close();
});

test.describe('accessibility of the new screens', () => {
  test.use({ reducedMotion: 'reduce' });
  /** The last of the sponsor's page to arrive: the contract's other dates. */
  const dates = (page: Page, words: typeof DAY) => tile(page, words.dates.title).getByRole('listitem').first();
  /** Each new screen, and what shows once its figures have arrived. */
  const SCREENS: { who: keyof typeof USERS; path: string; title: (m: typeof en) => string | RegExp; ready?: string | ((page: Page, words: typeof DAY) => Locator); phone?: boolean; trend?: boolean }[] = [
    { who: 'layla', path: '/report', title: (m) => m.nav.spaces.report, ready: 'tile-lead' },
    // Its head counts the areas that need attention, and an area's own page is headed by its name.
    { who: 'layla', path: '/report/health', title: () => /areas|مجالات|مجالان|مجال / },
    { who: 'layla', path: '/report/health?ring=schedule', title: () => /^(Schedule|الجدول الزمني)$/, ready: 'health-finish' },
    { who: 'layla', path: '/report/sponsor', title: (m) => m.sponsor.report.pages.sponsorView, ready: dates },
    { who: 'omar', path: '/sponsor', title: (m) => m.nav.spaces.today, ready: dates, phone: true },
    { who: 'omar', path: '/sponsor', title: (m) => m.nav.spaces.today, ready: dates },
    { who: 'yousef', path: '/report', title: (m) => m.nav.spaces.report, ready: 'tile-lead' },
    { who: 'layla', path: '/run/commitments?view=list', title: () => /^(All commitments|كل الالتزامات)$/, ready: 'project-trend', trend: true },
    { who: 'layla', path: '/plan/budget?view=forecast', title: () => /^(Final cost|التكلفة النهائية)$/, ready: 'budget-forecast' },
  ];
  for (const locale of ['en', 'ar'] as const) {
    for (const appearance of ['light', 'dark'] as const) {
      const m = locale === 'ar' ? ar : en;
      const words = sponsorDayWords(locale, '2027-03-10');
      for (const s of SCREENS) {
        test(`${s.path} as ${s.who}${s.phone ? ' on a phone' : ''}, ${locale}, ${appearance}`, async ({ page }) => {
          if (s.phone) await page.setViewportSize(PHONE);
          await presetLook(page, locale, appearance);
          await signInAs(page, USERS[s.who].email, s.path);
          const title = s.title(m);
          await (typeof title === 'string' ? expectPage(page, title) : expect(heading(page, title)).toBeVisible());
          if (s.trend) await openTrend(page, commitmentPageWords(locale, '2027-03-10').tools);
          if (s.ready) await expect(typeof s.ready === 'string' ? page.getByTestId(s.ready).first() : s.ready(page, words)).toBeVisible();
          await expectAccessible(page);
        });
      }
      test(`a decision’s question for the sponsor, its sheet and the prepared question, ${locale}, ${appearance}`, async ({ page }) => {
        await presetLook(page, locale, appearance);
        await signInAs(page, USERS.layla.email, null);
        const decision = await trpc<{ id: string; version: number }>(
          page.request,
          'decisions.create',
          { projectId: DEMO.project, question: 'Do we add a third tester for the user acceptance tests?', context: null, decideBy: '2027-03-22', taskId: null, involved: [], options: [], ask: null },
          'mutation',
        );
        await page.goto(`/run/decisions/${decision.id}`);
        const d = decisionPageWords(locale, '2027-03-10');
        const main = page.getByRole('main');
        await more(page, d.menu.sponsor, d.more);
        const sheet = page.getByRole('dialog', { name: d.askPanel.title });
        await expect(sheet).toBeVisible();
        // With no options of its own it is asked as an approval; a question to choose in needs options, and says so.
        const asks = sheet.getByRole('group', { name: d.panel.asks.label });
        const ask = (id: 'approve' | 'decide') => asks.getByRole('button', { name: new RegExp(`^${d.panel.asks[id]}`) });
        await expect(ask('approve')).toHaveAttribute('aria-pressed', 'true');
        await ask('decide').click();
        // The button waits for them and says why beside it, to the eye and to a screen reader.
        const first = m.money.errors.askOptions;
        const now = sheet.getByRole('button', { name: d.askOf(USERS.omar.name), exact: true });
        await expect(now).toBeDisabled();
        await expect(now).toHaveAccessibleDescription(first);
        await expect(sheet.getByText(first, { exact: true })).toBeVisible();
        await expectAccessible(page);
        await ask('approve').click();
        await expect(now).toBeEnabled();
        await sheet.getByRole('button', { name: d.askPanel.prepare, exact: true }).click();
        await expect(sheet).toHaveCount(0);
        await expect(main.getByText(d.ready.note.you)).toBeVisible();
        await expect(main.getByRole('button', { name: d.askOf(USERS.omar.name), exact: true })).toBeVisible();
        // What is said about it stands at its foot, with the box to say more.
        await expect(main.getByRole('heading', { name: d.comments, exact: true })).toBeVisible();
        await expect(main.getByRole('textbox', { name: m.sponsor.comments.label })).toBeVisible();
        await expectAccessible(page);
        const prepared = await trpc<{ decision: { version: number } }>(page.request, 'decisions.get', { projectId: DEMO.project, id: decision.id }, 'query');
        await trpc(page.request, 'decisions.remove', { id: decision.id, version: prepared.decision.version }, 'mutation');
      });
      test(`the sponsor’s answer in its place, the rule and the comment box, ${locale}, ${appearance}`, async ({ page }) => {
        await presetLook(page, locale, appearance);
        await signInAs(page, USERS.omar.email, '/sponsor');
        const answers = page.getByRole('main').getByRole('group', { name: words.answer });
        // Two questions wait, and one is asked at a time, with its answers under it.
        await expect(answers).toHaveCount(1);
        await expect(darkTile(page).getByRole('group', { name: words.answer })).toHaveCount(1);
        const send = page.getByRole('main').getByRole('button', { name: new RegExp(`^${words.send(USERS.layla.name)}`) });
        // An approval may go as it is.
        await answers.getByRole('button', { name: words.options.approve, exact: true }).click();
        await expect(page.getByRole('main').getByRole('textbox', { name: words.reasonToo, exact: true })).toBeVisible();
        await expect(send).toBeEnabled();
        await expect(page.getByText(words.notYet.reason, { exact: true })).toHaveCount(0);
        await expectAccessible(page);
        // Any other answer goes with a line of why, so the button says what is still missing.
        await answers.getByRole('button', { name: words.options.decline, exact: true }).click();
        await expect(page.getByRole('main').getByRole('textbox', { name: words.reason, exact: true })).toBeVisible();
        await expect(send).toBeDisabled();
        await expect(send).toHaveAccessibleDescription(words.notYet.reason);
        await expect(page.getByText(words.notYet.reason, { exact: true })).toBeVisible();
        await expectAccessible(page);
        const panel = await howWeKnow(page, words.status);
        await panel.getByRole('button', { name: m.reporting.rule.title }).click();
        await expect(panel.getByRole('listitem').first()).toBeVisible();
        await expect(panel.getByRole('textbox', { name: m.sponsor.comments.label })).toBeVisible();
        await expectAccessible(page);
      });
    }
  }
});

test('C8: the sponsor’s Today, on a phone: the two decisions first, the status as Layla sees it, the note, two answers and a comment, and nothing to edit', async ({ browser }) => {
  test.setTimeout(180_000);
  // Layla writes the note from What the sponsor sees.
  const layla = await open(browser, 'layla', '/report/sponsor');
  await expectPage(layla, 'What the sponsor sees');
  await layla.getByRole('textbox', { name: 'A note beside the status' }).fill(NOTE);
  await layla.getByRole('button', { name: 'Add the note', exact: true }).click();
  await expect(layla.getByRole('main').getByText(NOTE, { exact: true }).first()).toBeVisible();
  await expect(leads(layla, '5 days left for your decision')).toBeVisible();
  // The sponsor's answers are there to be read: nothing on them can be pressed.
  await expect(layla.locator('[inert]').getByRole('button', { name: 'Approve', exact: true })).toHaveCount(1);
  const laylaRule = await ruleWords(layla);

  // Omar lands on their own Today on a 390-wide phone: what waits for them, how the project stands, and the contract's dates.
  const omar = await open(browser, 'omar', '/', { phone: true });
  await expect(omar).toHaveURL(/\/sponsor$/);
  const home = omar.getByRole('main');
  await expect(heading(omar, '2 things need you')).toBeVisible();
  const order = ['5 days left for your decision', 'At risk since 8 March', 'The contract’s other dates'];
  const tops: number[] = [];
  for (const name of order) tops.push((await home.getByRole('heading', { name, exact: true }).boundingBox())!.y);
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await expect(home.getByText('Solution design accepted was due 7 March and isn’t done')).toBeVisible();
  await expect(home.getByText(NOTE, { exact: true })).toBeVisible();
  // Where it is heading, both dates with what each rests on, and the money against its budget.
  await expect(tile(omar, 'Go-live')).toContainText(/99\s*days late\s*at the pace so far/);
  await expect(tile(omar, 'Go-live').getByRole('img', { name: /31 August in the contract, 26 September if the rest goes to plan, 8 December at the pace so far\.$/ })).toBeVisible();
  await expect(tile(omar, 'Final cost').getByRole('img', { name: /is spent of a budget of SAR 3,600,000/ })).toBeVisible();
  // The contract's other dates, each with how late it lands.
  await expect(tile(omar, 'The contract’s other dates').getByRole('listitem').filter({ hasText: 'Solution design accepted' })).toContainText(/4\s*April.*28\sdays late.*7\sMarch in the contract/);
  // No risk is confirmed yet, so nothing is said of any.
  await expect(tile(omar, 'What could make it worse')).toHaveCount(0);
  // The same words of the rule as on Layla's screen, and when what it rests on last changed.
  expect(await ruleWords(omar)).toBe(laylaRule);
  let panel = await howWeKnow(omar);
  await expect(panel).toContainText('The dates and reasons behind it last changed 10 March 2027, 09:00');
  await panel.getByRole('button', { name: 'Close', exact: true }).click();

  // Omar approves the second developer, and takes the escalation on, each with a line of why, where the question stands.
  // One is asked at a time, the first by its day; the other waits as a line with its own.
  await expect(darkTile(omar).getByRole('heading', { name: /^Add a second developer/ })).toBeVisible();
  await expect(darkTile(omar)).toContainText('By 15 March');
  await expect(tile(omar, '1 more thing needs you').getByRole('listitem').filter({ hasText: 'Ask Qamar for the interface specification' })).toContainText('By 24 March');
  await darkTile(omar)
    .getByRole('button', { name: /^Give your decision: Add a second developer/ })
    .click();
  const answer = omar.getByRole('dialog');
  await answer.getByRole('button', { name: 'Approve', exact: true }).click();
  await answer.getByRole('textbox', { name: 'Add a note (optional)' }).fill('Eight weeks of a second developer keeps the integration on its date.');
  await answer.getByRole('button', { name: /^Send to Layla/ }).click();
  await expect(home.getByText('Approved. Sent to Layla', { exact: true })).toBeVisible();
  await expect(heading(omar, '1 thing needs you')).toBeVisible();
  await expect(darkTile(omar)).toContainText('By 24 March');
  await darkTile(omar)
    .getByRole('button', { name: /^Give your decision: Ask Qamar for the interface specification/ })
    .click();
  await answer.getByRole('button', { name: 'I’ll take this on', exact: true }).click();
  await answer.getByRole('textbox', { name: 'Your reason, in one line' }).fill('I will ask Qamar’s sponsor for the specification this week.');
  await answer.getByRole('button', { name: /^Send to Layla/ }).click();
  await expect(home.getByText('You take this on. Sent to Layla', { exact: true })).toBeVisible();
  // With nothing left to answer, the page says so over the project's own line and its next date, then how the project stands, and nothing is counted.
  await expect(heading(omar, 'Nothing needs you today')).toBeVisible();
  await expect(home.getByText(/\d+ things? needs? you/)).toHaveCount(0);
  await expect(home.getByRole('img', { name: /today on 10\sMarch/ })).toBeVisible();
  await expect(home.getByRole('heading', { name: 'At risk since 8 March', exact: true })).toBeVisible();
  // Both are recorded as decided, with the choice and the reason Omar gave.
  type Listed = { question: string; status: string };
  const log = await trpc<{ decisions: Listed[] }>(layla.request, 'decisions.list', { projectId: DEMO.project }, 'query');
  expect(log.decisions.filter((d) => /second developer|interface specification/.test(d.question)).map((d) => d.status)).toEqual(['decided', 'decided']);

  // Omar comments on the status, beside what is behind it.
  panel = await howWeKnow(omar);
  await panel.getByRole('textbox', { name: 'Your comment' }).fill('Thank you. I will call Qamar’s sponsor on Sunday.');
  await panel.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(panel.getByRole('list', { name: 'Comments' })).toContainText('Thank you. I will call Qamar’s sponsor on Sunday.');
  await expect(panel).toContainText(drawn('The project manager, the co-manager, the team and the sponsor can read this.'));
  await panel.getByRole('button', { name: 'Close', exact: true }).click();

  // Nothing on the page edits the project, and direct calls to change a task, a risk or a budget line are refused.
  const buttons = (await home.getByRole('button').allInnerTexts()).map((b) => b.trim());
  expect(buttons.filter((b) => /^(Edit|Delete|Remove|Save|Change|Move|Rename|Add a note|Add the note)/.test(b))).toEqual([]);
  await expect(home.getByRole('textbox')).toHaveCount(0);
  const sdd = (await tasksOf(layla)).get('Write the solution design document')!;
  refused(await trpcStatus(omar.request, 'plan.updateTask', { taskId: sdd.id, version: sdd.version, name: 'Renamed by the sponsor' }, 'mutation'));
  const entry = { title: 'A risk the sponsor writes', description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' };
  refused(await trpcStatus(omar.request, 'registers.create', { projectId: DEMO.project, kind: 'risk', entry, fields: {} }, 'mutation'));
  const budget = await trpc<{ lines: { id: string; version: number; name: string; category: string | null; role: string | null; taskId: string | null }[] }>(
    layla.request,
    'budget.page',
    { projectId: DEMO.project },
    'query',
  );
  const line = budget.lines[0]!;
  const changeLine = { id: line.id, version: line.version, line: { name: line.name, category: line.category, role: line.role, plannedMinor: '1', taskId: line.taskId } };
  refused(await trpcStatus(omar.request, 'budget.updateLine', changeLine, 'mutation'));
  expect((await tasksOf(layla)).get('Write the solution design document')!.version).toBe(sdd.version);
  expect((await trpc<typeof budget>(layla.request, 'budget.page', { projectId: DEMO.project }, 'query')).lines[0]!.version).toBe(line.version);

  // Omar's Report opens on its home before any report is given to him, with no Reports and no Health, and none of Omar's screens lists the areas.
  await expect(areasTile(omar)).toHaveCount(0);
  await omar.goto('/report');
  await expect(omar).toHaveURL(/\/report$/);
  await expect(tile(omar, 'Stages')).toBeVisible();
  await expect(omar.getByRole('link', { name: /^(Project health|Reports|What the sponsor sees|See it as the sponsor)$/ })).toHaveCount(0);
  await expect(areasTile(omar)).toHaveCount(0);
  await omar.goto('/report/health');
  await expect(omar).toHaveURL(/\/report\/stages$/);
  await omar.goto('/report/sponsor');
  await expect(omar).toHaveURL(/\/report\/stages$/);
  refused(await trpcStatus(omar.request, 'status.health', { projectId: DEMO.project }, 'query'));

  // Layla's screens offer no control to change, hide or delay the status.
  for (const at of ['/report/sponsor', '/report', '/today']) {
    await layla.goto(at);
    await expect(layla.getByRole('main').getByTestId(/^tile/).first()).toBeVisible();
    const controls = (await layla.locator('[role="button"], button').allInnerTexts()).map((b) => b.trim());
    expect(controls.filter((b) => /status/i.test(b) && b !== 'How this status is set')).toEqual([]);
    expect(controls.filter((b) => /^(Hide|Delay|Hold|Publish|Override|Set the status)/i.test(b))).toEqual([]);
  }

  // Salma, signed in, reads no comment.
  const status = await trpc<{ snapshotId: string }>(layla.request, 'status.read', { projectId: DEMO.project }, 'query');
  const salma = await open(browser, 'salma', '/');
  const read = await trpcStatus(salma.request, 'comments.list', { projectId: DEMO.project, subjectType: 'status_snapshot', subjectId: status.snapshotId }, 'query');
  if (read === 200) {
    expect(await trpc(salma.request, 'comments.list', { projectId: DEMO.project, subjectType: 'status_snapshot', subjectId: status.snapshotId }, 'query')).toEqual({ canWrite: false, comments: [] });
  } else refused(read);
  await Promise.all([layla, omar, salma].map((p) => p.context().close()));
});

test('C9: on Jabal Sahr clinics booking, Layla’s Today says the day the sponsor will see At risk, and opens what they see; Omar sees On track', async ({ browser }) => {
  test.setTimeout(180_000);
  await fixtureProjects(browser);
  const layla = await open(browser, 'layla', '/today', { project: JABAL_SAHR.project });
  // Among what is coming up: the milestone's own day, and the day after it, on which the sponsor would see At risk.
  const ahead = layla.getByRole('main').getByRole('listitem');
  await expect(ahead.filter({ hasText: 'Clinic list loaded' })).toContainText(/14\s*March/);
  const warned = ahead.filter({ hasText: 'The sponsor will see “At risk” from this day' });
  await expect(warned).toContainText(/15\s*March/);
  await expect(warned).toContainText('Unless the work is back on its dates by then');
  await warned.getByRole('link', { name: /The sponsor will see “At risk” from this day/ }).click();
  // It opens what the sponsor sees today.
  await expect(layla).toHaveURL(/\/report\/sponsor$/);
  await expect(layla.getByRole('main').getByRole('heading', { name: /^On track since / })).toBeVisible();
  // Omar, the same day, is told that nothing needs him, over how the project stands: On track, and nothing of what may come.
  const omar = await open(browser, 'omar', `/sponsor?project=${JABAL_SAHR.project}`, { phone: true });
  await expect(heading(omar, 'Nothing needs you today')).toBeVisible();
  await expect(omar.getByRole('main').getByRole('heading', { name: /^On track since / })).toBeVisible();
  // The page lists their other projects too, and only there does it say At risk: of the Qamar patient portal, which is.
  await expect(tile(omar, 'Your other two projects')).toContainText(/Qamar patient portal\s*At risk/);
  await expect(omar.getByRole('main').getByText('At risk')).toHaveCount(1);
  await expect(omar.getByRole('main')).not.toContainText('The sponsor will see');
  await expect(omar.getByRole('main')).not.toContainText('back on its dates');
  await Promise.all([layla, omar].map((p) => p.context().close()));
});

test('C10: a sponsor of several projects opens on all of them, worst first, Qamar patient portal before Jabal Sahr clinics booking', async ({ browser }) => {
  const omar = await open(browser, 'omar', '/', { phone: true });
  await expectPage(omar, 'All my projects');
  const rows = projectsTile(omar, 'Your three projects').getByRole('button');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toHaveAccessibleName(/^Qamar patient portal: At risk, /);
  await expect(rows.nth(1)).toHaveAccessibleName(new RegExp(`^${JABAL_SAHR.name}: On track, `));
  await expect(rows.nth(2)).toHaveAccessibleName(new RegExp(`^${EMPTY_PROJECT.name}`));
  // A project opens its own page.
  await rows.nth(1).click();
  await expect(omar).toHaveURL(new RegExp(`/sponsor\\?project=${JABAL_SAHR.project}$`));
  await expect(tile(omar, 'The contract’s other dates').getByRole('listitem').filter({ hasText: 'Clinic list loaded' })).toContainText(/14\s*March/);
  await omar.context().close();
});

test('C11: Report and Project health: the status Omar sees, the stage and the way to Stages, the areas with their reasons, the forecast and the budget; the empty project says what is missing; the trend for the managers only', async ({ browser }) => {
  test.setTimeout(180_000);
  const layla = await open(browser, 'layla', '/report', { project: DEMO.project });
  await expect(heading(layla, /^The sponsor sees\s+“At risk”$/)).toBeVisible();
  await expect(layla.getByRole('main')).toContainText(/Omar Saleh has seen this since\s+8\s+March\./);
  // All seven areas are on it, a line each.
  await expect(areasTile(layla).getByRole('listitem')).toHaveCount(7);
  // The stage is said, first of the four, and the page behind it is one press away.
  const stages = tile(layla, 'Stages');
  await expect(stages).toContainText('Management stage: Starting up');
  await expect(stages.getByRole('group', { name: 'The project’s stages' }).getByRole('link').first()).toHaveText(/^Starting up/);
  await stages.getByRole('link', { name: 'Open Stages' }).click();
  await expect(layla).toHaveURL(/\/report\/stages$/);
  await expect(layla.getByRole('img', { name: /^Starting up, \d+ of \d+ ready, the management stage now$/ })).toBeVisible();

  await layla.goto('/report/health');
  await expectPage(layla, 'Project health');
  await expect(layla.getByRole('heading', { level: 1 })).toHaveText(/^\d\s+of\s+7\s+areas\s+need\s+attention$/);
  // The worst area leads, with the one thing that helps it. Each of the others says its one reason, and all seven open.
  const areas = ['Schedule', 'Stakeholders', 'Risk', 'Finance', 'Scope', 'Resources', 'Governance'];
  for (const area of areas) await expect(layla.getByRole('link', { name: `Open ${area}`, exact: true })).toBeVisible();
  await expect(layla.getByRole('heading', { level: 2 }).nth(1)).toHaveText(/^99\s*days late at the pace so far$/);
  await expect(layla.getByRole('link', { name: /^See what moves the dates/ })).toHaveAttribute('href', /\/plan$/);
  await expect(layla.getByRole('main')).toContainText(/308,654\s*over the budget/);
  // No decision is late, and no change is recorded: that is what is known, and not that the area is in order.
  await expect(layla.getByText('No change is recorded yet', { exact: true })).toBeVisible();
  await expect(layla.getByRole('main')).not.toContainText('Decisions and changes are in order');
  await expect(layla.getByText('No risk is confirmed yet')).toBeVisible();
  // Our contract duties have data from journey J1, and none is late; dependencies still have none.
  await layla.getByRole('link', { name: 'Open Schedule', exact: true }).click();
  await expect(heading(layla, 'Schedule')).toBeVisible();
  const schedule = layla.getByRole('main');
  await expect(schedule.getByText('Six contract dates land late', { exact: true })).toBeVisible();
  const checked = schedule.getByRole('list', { name: 'The measures' });
  await expect(checked).toContainText('One contract date is missed');
  await expect(checked).toContainText(/Five\s+more\s+land\s+late\s+if\s+the\s+rest\s+goes\s+to\s+plan/);
  await expect(checked).toContainText(drawn('At the pace so far, Go-live lands on 8 December, 99 days late'));
  await expect(checked).toContainText(drawn('Four tasks that hold go-live are late'));
  // Work past its date on the critical path is called late, each piece with its day, and never at risk.
  const besides = schedule.getByRole('list', { name: 'Besides the dates' }).getByRole('listitem').filter({ hasText: UX });
  await expect(besides).toContainText(/10\s+Feb/);
  await expect(besides).toContainText(/28\s+days\s+late/);
  await expect(besides).toContainText(/Dana\s+Yassin\s+said\s+on\s+4\s+March\s+that\s+it\s+is\s+at\s+risk/);
  // The dates as a list, and one of them opens what it names.
  await schedule.getByRole('button', { name: 'Show as a list' }).click();
  const dates = layla.getByRole('dialog', { name: 'Six contract dates land late' });
  await expect(dates.getByRole('listitem').filter({ hasText: 'Solution design accepted' })).toContainText(/28\s+days\s+late\s+when\s+it\s+lands/);
  await expect(dates.getByRole('listitem').filter({ hasText: /Go-\u2060?live/ })).toContainText(/26\s+days\s+late/);
  await dates.getByRole('button', { name: /^Go-\u2060?live/ }).click();
  const task = layla.getByRole('dialog', { name: /^Go-live/ });
  await expect(task).toBeVisible();
  await task.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(task).toHaveCount(0);

  // The finish, as a sum a person can redo, with what it rests on in full one press away.
  const finish = layla.getByTestId('health-finish');
  await expect(finish).toContainText(/142\s+×\s+50\s+÷\s+36\.5\s+=\s+194\.5/);
  await expect(finish).toContainText(/to\s+8\s+December,\s+99\s+days\s+late/);
  await expect(finish).toContainText(/26\s+September,\s+26\s+days\s+late/);
  await schedule.getByRole('button', { name: 'What both dates rest on' }).click();
  await expect(layla.getByTestId('forecast-method')).toContainText('Of the 50 days of work planned by today, 36.5 got done. At that pace, the 142 working days left take 195 working days.');
  await layla.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();

  // Each of the others opens on what is wrong in it, or on what is missing.
  const openArea = async (area: string) => {
    await layla.getByRole('link', { name: 'Back to Project health', exact: true }).click();
    await layla.getByRole('link', { name: `Open ${area}`, exact: true }).click();
  };
  await openArea('Finance');
  await expect(layla.getByTestId('health-budget')).toBeVisible();
  // By how much the budget is overrun is said once: with the measures.
  await expect(layla.getByRole('main').getByRole('list', { name: 'The measures', exact: true })).toContainText(/SAR\s+308,654\s+over/);
  await expect(layla.getByRole('main').getByText(/308,654/)).toHaveCount(1);
  await expect(layla.getByRole('link', { name: /^Open Budget/ })).toHaveAttribute('href', /\/plan\/budget$/);
  await openArea('Governance');
  await expect(heading(layla, 'Governance')).toBeVisible();
  await expect(layla.getByRole('main').getByText('No change is recorded yet', { exact: true }).first()).toBeVisible();
  await expect(layla.getByRole('main')).toContainText('No decision is past its date');
  await openArea('Risk');
  await expect(layla.getByRole('link', { name: /^Open Risks/ })).toBeVisible();

  // On the empty project each says what is missing in words, and draws nothing.
  const empty = await open(browser, 'layla', '/report/health', { project: EMPTY_PROJECT.project });
  await expect(empty.getByRole('heading', { level: 1 })).toHaveText(/^Too\s+little\s+recorded\s+to\s+judge\s+yet$/);
  await expect(empty.getByText('No risk is confirmed yet')).toBeVisible();
  await expect(empty.getByRole('link', { name: /^Open the contract’s dates/ })).toHaveAttribute('href', /\/plan\/contract\?view=dates$/);
  await empty.getByRole('link', { name: 'Open Schedule', exact: true }).click();
  await expect(empty.getByTestId('health-finish')).toContainText('Add the Schedule to see when the project will finish.');
  await expect(empty.getByTestId('health-finish')).not.toContainText(/lands\s+on|late/);
  // Nothing is drawn of it. Beside it the finished projects there are stand against the three that a comparison needs.
  await expect(empty.getByTestId('health-finish').locator('svg')).toHaveCount(0);
  await expect(empty.getByTestId('health-early').getByRole('img', { name: /^\d of 3$/ })).toBeVisible();
  const omarEmpty = await open(browser, 'omar', `/sponsor?project=${EMPTY_PROJECT.project}`, { phone: true });
  // Nobody reads that a project without a plan is on track. Their own page says so and draws nothing: no date of the contract, no landing and no sum.
  await expect(heading(omarEmpty, 'No status yet')).toBeVisible();
  for (const name of ['The contract’s other dates', 'Go-live', 'Final cost']) await expect(tile(omarEmpty, name), name).toHaveCount(0);
  await expect((await howWeKnow(omarEmpty))).toContainText('no finish can be forecast');

  // The confidence trend on Run → Commitments → All commitments, for the managers.
  await layla.goto('/run/commitments?view=list');
  await openTrend(layla);
  await expect(layla.getByTestId('project-trend-few')).toHaveText(drawn('Not enough check-ins yet to show a trend: 5 check-ins over 2 weeks.'));
  const ux = (await tasksOf(layla)).get(UX)!;
  await trpc(layla.request, 'commitments.checkIn', { projectId: DEMO.project, taskId: ux.id, personId: DANA, confidence: 'at_risk' }, 'mutation');
  await layla.reload();
  await openTrend(layla);
  await expect(layla.getByTestId('project-trend-title')).toHaveText('Owners say 1 commitment is at risk or will miss, as many as last week.');
  await expect(layla.getByTestId('project-trend-few')).toHaveCount(0);

  // Yousef and Omar get no project trend, no Health, and none of the areas on Report's home.
  const yousef = await open(browser, 'yousef', '/run/commitments?view=list', { project: DEMO.project });
  await expect(heading(yousef, 'All commitments')).toBeVisible();
  await yousef.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
  await expect(yousef.getByRole('menuitem')).toHaveText(['Export to Excel']);
  refused(await trpcStatus(yousef.request, 'status.trend', { projectId: DEMO.project }, 'query'));
  await yousef.goto('/report');
  await expect(heading(yousef, /^At risk since\s+8\s+March$/)).toBeVisible();
  await expect(areasTile(yousef)).toHaveCount(0);
  await expect(yousef.getByRole('link', { name: /^Project health$/ })).toHaveCount(0);
  const omar = await open(browser, 'omar', '/run/commitments?view=list', { project: DEMO.project });
  await expect(heading(omar, 'All commitments')).toBeVisible();
  await omar.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
  await expect(omar.getByRole('menuitem')).toHaveText(['Export to Excel']);
  refused(await trpcStatus(omar.request, 'status.trend', { projectId: DEMO.project }, 'query'));

  // Qamar's and Bayan's people read what their party has been sent, never the live status, and none of the areas. Until something
  // is, no line of their menu says Report, and its address leads to Today.
  const guests: Page[] = [];
  for (const who of ['salma', 'rami'] as const) {
    const guest = await open(browser, who, '/report', { project: DEMO.project });
    guests.push(guest);
    await expect(guest).toHaveURL(/\/today$/);
    await expectPage(guest, 'Today');
    await expect(guest.getByRole('navigation').getByRole('link', { name: 'Report', exact: true })).toHaveCount(0);
    await expect(guest.getByRole('main')).not.toContainText(/At risk|On track|Off track/);
    await expect(areasTile(guest)).toHaveCount(0);
    await expect(guest.getByRole('link', { name: /^Project health$/ })).toHaveCount(0);
    refused(await trpcStatus(guest.request, 'status.health', { projectId: DEMO.project }, 'query'));
  }
  await Promise.all([layla, empty, omarEmpty, yousef, omar, ...guests].map((p) => p.context().close()));
});
