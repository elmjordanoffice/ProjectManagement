import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ar, commitmentPageWords, en, interpolate, isolate } from '@almodeer/i18n';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { buildSchedule, EMPTY_PROJECT, JABAL_SAHR, type Call } from '../fixtures/second-project';
import { DEMO, USERS, confirmDates, expectAccessible, heading, presetLook, setUpContract, showMore, signInAs, trpc, trpcStatus } from './helpers';

/**
 * Step 3c's journeys of the status and the sponsor (docs/reports-and-sponsor.md section 18.3):
 * C8, the sponsor's home; C9, Today's warning; C10, a sponsor's two projects; C11, Report and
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
  await page.getByRole('menuitem', { name: words.trend }).click();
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
  if (opts.project) await page.addInitScript(([org, id]) => localStorage.setItem(`almodeer.project:${org}`, id), [DEMO.org, opts.project] as const);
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

/** The status's own words, as "How this status is set" shows them to a reader. */
async function ruleWords(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'How this status is set' }).first().click();
  const sheet = page.getByRole('dialog', { name: 'How this status is set' });
  await expect(sheet).toBeVisible();
  const words = await sheet.getByTestId('status-rule').innerText();
  await sheet.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByTestId('status-rule')).toHaveCount(0);
  return words;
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
  /** Each new screen, and what shows once its figures have arrived. */
  const SCREENS: { who: keyof typeof USERS; path: string; title: (m: typeof en) => string; ready: string; phone?: boolean; trend?: boolean }[] = [
    { who: 'layla', path: '/report', title: (m) => m.nav.spaces.report, ready: 'rings-title' },
    { who: 'layla', path: '/report/health', title: (m) => m.sponsor.report.pages.health, ready: 'ring-reasons' },
    { who: 'layla', path: '/report/sponsor', title: (m) => m.sponsor.report.pages.sponsorView, ready: 'sponsor-needs' },
    { who: 'omar', path: '/sponsor', title: (m) => m.nav.spaces.today, ready: 'sponsor-needs', phone: true },
    { who: 'omar', path: '/sponsor', title: (m) => m.nav.spaces.today, ready: 'sponsor-needs' },
    { who: 'yousef', path: '/report', title: (m) => m.nav.spaces.report, ready: 'report-sentence' },
    { who: 'salma', path: '/report', title: (m) => m.nav.spaces.report, ready: 'report-sentence' },
    { who: 'layla', path: '/run/commitments', title: (m) => m.commitments.title, ready: 'project-trend', trend: true },
    { who: 'layla', path: '/plan/budget', title: (m) => m.money.budget.title, ready: 'budget-forecast' },
  ];
  for (const locale of ['en', 'ar'] as const) {
    for (const appearance of ['light', 'dark'] as const) {
      const m = locale === 'ar' ? ar : en;
      for (const s of SCREENS) {
        test(`${s.path} as ${s.who}${s.phone ? ' on a phone' : ''}, ${locale}, ${appearance}`, async ({ page }) => {
          if (s.phone) await page.setViewportSize(PHONE);
          await presetLook(page, locale, appearance);
          await signInAs(page, USERS[s.who].email, s.path);
          await expect(heading(page, s.title(m))).toBeVisible();
          if (s.trend) await openTrend(page, commitmentPageWords(locale, '2027-03-10').tools);
          await expect(page.getByTestId(s.ready).first()).toBeVisible();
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
        const omar = locale === 'ar' ? isolate(USERS.omar.name) : USERS.omar.name;
        const section = page.getByTestId('decision-ask');
        await section.getByRole('button', { name: interpolate(m.money.ask.action, { name: omar }), exact: true }).click();
        const sheet = page.getByRole('dialog', { name: interpolate(m.money.ask.action, { name: omar }) });
        await expect(sheet).toBeVisible();
        // With no options of its own it is asked as an approval; a question to decide needs options, and says so.
        await expect(sheet.getByRole('radio', { name: new RegExp(`^${m.money.ask.asks.approve}`) })).toBeChecked();
        await sheet.getByRole('radio', { name: new RegExp(`^${m.money.ask.asks.decide}`) }).click();
        await expect(sheet.getByRole('alert')).toHaveText(m.money.errors.askOptions);
        await expectAccessible(page);
        await sheet.getByRole('radio', { name: new RegExp(`^${m.money.ask.asks.approve}`) }).click();
        await sheet.getByRole('button', { name: m.money.ask.prepare, exact: true }).click();
        await expect(sheet).toHaveCount(0);
        await expect(section).toContainText(interpolate(m.money.ask.prepared.approve, { name: omar }));
        await expect(page.getByTestId('comment-thread')).toBeVisible();
        await expectAccessible(page);
        const prepared = await trpc<{ decision: { version: number } }>(page.request, 'decisions.get', { projectId: DEMO.project, id: decision.id }, 'query');
        await trpc(page.request, 'decisions.remove', { id: decision.id, version: prepared.decision.version }, 'mutation');
      });
      test(`the sponsor’s answer sheet, the rule and the comment box, ${locale}, ${appearance}`, async ({ page }) => {
        await presetLook(page, locale, appearance);
        await signInAs(page, USERS.omar.email, '/sponsor');
        await page.getByTestId('sponsor-ask').first().getByRole('button', { name: m.sponsor.home.asks.buttons.approve, exact: true }).click();
        await expect(page.getByRole('dialog', { name: m.sponsor.home.asks.sheetTitle.approve })).toBeVisible();
        await expectAccessible(page);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await page.getByRole('button', { name: m.reporting.status.howSet }).first().click();
        await expect(page.getByTestId('status-rule')).toBeVisible();
        await expectAccessible(page);
        await page.keyboard.press('Escape');
        await expect(page.getByTestId('status-rule')).toHaveCount(0);
        await page.getByRole('button', { name: m.sponsor.comments.heading, exact: true }).click();
        await expect(page.getByTestId('comment-box')).toBeVisible();
        await expectAccessible(page);
      });
    }
  }
});

test('C8: the sponsor’s home, on a phone: the status as Layla sees it, the note, two answers and a comment, and nothing to edit', async ({ browser }) => {
  test.setTimeout(180_000);
  // Layla writes the note from What the sponsor sees.
  const layla = await open(browser, 'layla', '/report/sponsor');
  await expect(heading(layla, 'What the sponsor sees')).toBeVisible();
  await expect(layla.getByTestId('sponsor-preview-banner')).toContainText('This is Omar Saleh’s view.');
  await layla.getByRole('textbox', { name: 'A note beside the status' }).fill(NOTE);
  await layla.getByRole('button', { name: 'Add the note', exact: true }).click();
  await expect(layla.getByTestId('status-note-body')).toHaveText(NOTE);
  await expect(layla.getByTestId('status-updated')).toHaveText('Last changed 10 March 2027, 09:00');
  const laylaRule = await ruleWords(layla);

  // Omar lands on their own home, in place of Today, on a 390-wide phone.
  const omar = await open(browser, 'omar', '/', { phone: true });
  await expect(omar).toHaveURL(/\/sponsor$/);
  const home = omar.getByTestId('sponsor-home');
  const order = ['Status', 'Milestones done and next', 'Budget spent against work done', 'The top risks', 'What Layla Haddad needs from you'];
  for (const name of order) await expect(home.getByRole('heading', { level: 2, name, exact: true })).toBeAttached();
  const tops: number[] = [];
  for (const name of order) tops.push((await home.getByRole('heading', { level: 2, name, exact: true }).boundingBox())!.y);
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  await expect(home.getByTestId('status-word')).toHaveText('At risk');
  await expect(home.getByTestId('status-since')).toHaveText('Since 8 March 2027');
  await expect(home.getByTestId('status-updated')).toHaveText('Last changed 10 March 2027, 09:00');
  await expect(home.getByTestId('status-sentence')).toHaveText(
    'At risk. Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).',
  );
  await expect(home.getByTestId('status-note-body')).toHaveText(NOTE);
  // The milestone track follows the status and its note, and is titled by the milestone that matters most.
  await expect(home.getByTestId('sponsor-milestones-title')).toHaveText('Solution design accepted is late, now expected on 4 April 2027 if the rest goes to plan.');
  await expect(home.getByTestId('sponsor-risks-none')).toHaveText('No risk confirmed yet. Risks show here once the project manager confirms them in the risk register.');
  // The same words of the rule as on Layla's screen, and the same status on Layla's Today.
  expect(await ruleWords(omar)).toBe(laylaRule);
  // The project at a glance, under Today's "Show more", says what the sponsor sees.
  await layla.goto('/today');
  await showMore(layla);
  await expect(layla.getByTestId('sponsor-sees-line')).toHaveText('What the sponsor sees: At risk, since 8 March 2027.');

  // Omar approves the second developer, and takes the escalation on, each with a reason of one line.
  const asks = home.getByTestId('sponsor-ask');
  await expect(asks).toHaveCount(2);
  await expect(asks.nth(0)).toContainText('Approve · Needed by Monday 15 March 2027');
  await expect(asks.nth(1)).toContainText('Escalated to you · Needed by Wednesday 24 March 2027');
  await asks.nth(0).getByRole('button', { name: 'Approve', exact: true }).click();
  let sheet = omar.getByRole('dialog', { name: 'Approve' });
  await sheet.getByRole('radio', { name: 'Approve', exact: true }).check();
  await sheet.getByRole('textbox', { name: 'Your reason, in one line' }).fill('Eight weeks of a second developer keeps the integration on its date.');
  await sheet.getByRole('button', { name: 'Send your answer' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(asks).toHaveCount(1);
  await asks.nth(0).getByRole('button', { name: 'Decide', exact: true }).click();
  sheet = omar.getByRole('dialog', { name: 'Escalated to you' });
  await sheet.getByRole('radio', { name: 'I will take this on' }).check();
  await sheet.getByRole('textbox', { name: 'Your reason, in one line' }).fill('I will ask Qamar’s sponsor for the specification this week.');
  await sheet.getByRole('button', { name: 'Send your answer' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(home.getByTestId('sponsor-needs')).toContainText('Nothing is waiting for you.');
  // Both are recorded as decided, with the choice and the reason Omar gave.
  type Listed = { question: string; status: string };
  const log = await trpc<{ decisions: Listed[] }>(layla.request, 'decisions.list', { projectId: DEMO.project }, 'query');
  expect(log.decisions.filter((d) => /second developer|interface specification/.test(d.question)).map((d) => d.status)).toEqual(['decided', 'decided']);

  // Omar comments on the status, from the thread's one button.
  await home.getByRole('button', { name: 'Comments', exact: true }).click();
  await home.getByRole('textbox', { name: 'Your comment' }).fill('Thank you. I will call Qamar’s sponsor on Sunday.');
  await home.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(home.getByTestId('comment-thread')).toContainText('Thank you. I will call Qamar’s sponsor on Sunday.');
  await expect(home.getByTestId('comment-thread')).toContainText('The project manager, the co-manager, the team and the sponsor can read this.');
  await expect(home.getByRole('button', { name: '1 comment', exact: true })).toHaveAttribute('aria-expanded', 'true');

  // Nothing on the home edits the project, and direct calls to change a task, a risk or a budget line are refused.
  const buttons = (await home.getByRole('button').allInnerTexts()).map((b) => b.trim());
  expect(buttons.filter((b) => /^(Edit|Delete|Remove|Save|Change|Move|Rename|Add a note)/.test(b))).toEqual([]);
  await expect(home.getByTestId('status-note-box')).toHaveCount(0);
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

  // Omar's Report holds Stages alone and opens there, with no Reports and no Health, and none of Omar's screens draws a ring.
  await expect(omar.getByTestId('rings-title')).toHaveCount(0);
  await omar.goto('/report');
  await expect(omar).toHaveURL(/\/report\/stages$/);
  await expect(heading(omar, 'Stages')).toBeVisible();
  await expect(omar.getByRole('link', { name: /^(Health|Reports|What the sponsor sees)$/ })).toHaveCount(0);
  await expect(omar.getByTestId('rings-title')).toHaveCount(0);
  await omar.goto('/report/health');
  await expect(omar).toHaveURL(/\/report\/stages$/);
  await omar.goto('/report/sponsor');
  await expect(omar).toHaveURL(/\/report\/stages$/);
  refused(await trpcStatus(omar.request, 'status.health', { projectId: DEMO.project }, 'query'));

  // Layla's screens offer no control to change, hide or delay the status.
  for (const at of ['/report/sponsor', '/report', '/today']) {
    await layla.goto(at);
    await expect(layla.getByTestId(at === '/today' ? 'sponsor-sees-line' : 'report-sentence').or(layla.getByTestId('sponsor-home')).first()).toBeVisible();
    // A line of "Since you last looked" ("New comment on the status.") reports a change and opens it; it is not a control over the status.
    const controls = await layla.locator('[role="button"]').evaluateAll((els) => els.filter((el) => !el.closest('[data-testid^="since-"]')).map((el) => (el as HTMLElement).innerText.trim()));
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

test('C9: on Jabal Sahr clinics booking, Layla is warned of At risk from Monday 15 March 2027, and it counts in their ring; Omar sees On track', async ({ browser }) => {
  test.setTimeout(180_000);
  await fixtureProjects(browser);
  const warning = 'From Monday 15 March 2027, Omar Saleh will see At risk unless Clinic list loaded is done.';
  const layla = await open(browser, 'layla', '/today', { project: JABAL_SAHR.project });
  await expect(layla.getByTestId('sponsor-warning-line')).toHaveText(warning);
  await showMore(layla);
  await expect(layla.getByTestId('sponsor-sees-line')).toHaveText(/^What the sponsor sees: On track, since /);
  // The warning is one of the things the Today ring counts, and its list opens it.
  await layla.getByRole('button', { name: /^\d+ of \d+ handled today$/ }).click();
  const list = layla.getByRole('dialog', { name: 'What needs you today' });
  await expect(list.getByText(warning)).toBeVisible();
  // Omar, the same day, sees On track.
  const omar = await open(browser, 'omar', `/sponsor?project=${JABAL_SAHR.project}`, { phone: true });
  await expect(omar.getByTestId('status-word')).toHaveText('On track');
  await Promise.all([layla, omar].map((p) => p.context().close()));
});

test('C10: Omar’s home lists their projects worst first, Qamar patient portal before Jabal Sahr clinics booking', async ({ browser }) => {
  const omar = await open(browser, 'omar', '/', { phone: true });
  const rows = omar.getByTestId('sponsor-projects').getByRole('button');
  await expect(rows).toHaveCount(3);
  const texts = await rows.allInnerTexts();
  expect(texts[0]).toContain('Qamar patient portal');
  expect(texts[0]).toContain('At risk');
  expect(texts[1]).toContain(JABAL_SAHR.name);
  expect(texts[1]).toContain('On track');
  expect(texts[2]).toContain(EMPTY_PROJECT.name);
  // A row opens that project's home.
  await rows.nth(1).click();
  await expect(omar).toHaveURL(new RegExp(`/sponsor\\?project=${JABAL_SAHR.project}$`));
  await expect(omar.getByTestId('sponsor-milestones-title')).toContainText('Clinic list loaded');
  await omar.context().close();
});

test('C11: Report and Health: the status Omar sees, the eyebrow to Stages, the rings with their reasons, the forecast and the budget; the empty project says what is missing; the trend for the managers only', async ({ browser }) => {
  test.setTimeout(180_000);
  const layla = await open(browser, 'layla', '/report', { project: DEMO.project });
  await expect(layla.getByTestId('report-sentence')).toContainText('Omar Saleh sees At risk, since 8 March 2027.');
  await expect(layla.getByTestId('report-eyebrow')).toHaveText(/^Report · Management stage 1 of 4 · Starting up$/i);
  await expect(layla.getByTestId('rings-title')).toBeVisible();
  await layla.getByTestId('report-eyebrow').click();
  await expect(layla).toHaveURL(/\/report\/stages$/);
  await expect(layla.getByRole('button', { name: /^Starting up: Now, \d+ of \d+ ready$/ })).toHaveAttribute('aria-pressed', 'true');

  await layla.goto('/report/health');
  await expect(heading(layla, 'Health')).toBeVisible();
  const schedule = layla.getByTestId('ring-schedule');
  // Our contract duties have data from journey J1, and none is overdue; dependencies still have none.
  await expect(schedule).toContainText('Schedule · 4 need attention · 1 without data');
  await expect(schedule).toContainText('1 contract date already missed:');
  await expect(schedule.getByRole('button', { name: 'Solution design accepted, due 7 March 2027 (Annex B, M2)', exact: true })).toBeVisible();
  await expect(schedule).toContainText('5 contract dates expected to be missed:');
  await expect(schedule.getByRole('button', { name: /^Go-live is expected on 26 September 2027 if the rest goes to plan/ })).toBeVisible();
  // Work past its date on the critical path is called late, each piece with its day, and never at risk.
  await expect(schedule).toContainText('4 pieces of critical-path work late:');
  await expect(schedule.getByRole('button', { name: `${UX}, due 10 February 2027, which Dana Yassin said was at risk on 4 March 2027`, exact: true })).toBeVisible();
  await expect(schedule).toContainText('The likely finish at the pace so far, 8 December 2027, is after the contract date, 31 August 2027');
  await expect(layla.getByTestId('ring-finance')).toContainText('Finance · 1 needs attention');
  await expect(layla.getByTestId('ring-governance')).toContainText('Governance · All fine');
  await expect(layla.getByTestId('ring-risk')).toContainText('Risk · Too little data');
  await expect(layla.getByTestId('ring-risk')).toContainText('Confirm the risk register to see this.');
  // An item behind a reason opens what it names.
  await schedule.getByRole('button', { name: /^Go-live is expected on/ }).click();
  const task = layla.getByRole('dialog', { name: /Go-live/ });
  await expect(task).toBeVisible();
  await task.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(task).toHaveCount(0);
  await expect(layla.getByTestId('health-forecast-sentence')).toHaveText(
    'Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).',
  );
  await layla.getByTestId('health-forecast').getByRole('button', { name: 'How this forecast is worked out' }).click();
  await expect(layla.getByTestId('forecast-method')).toContainText('a pace of 0.73');
  await expect(layla.getByTestId('health-budget')).toContainText('At the rate so far the work will cost SAR 3,908,653.85, against a budget of SAR 3,600,000.00.');

  // On the empty project each says what is missing in words, and draws nothing.
  const empty = await open(browser, 'layla', '/report/health', { project: EMPTY_PROJECT.project });
  await expect(empty.getByTestId('health-forecast-sentence')).toHaveText('Add the Schedule to see when the project will finish.');
  await expect(empty.getByText('Add budget lines, or import them from finance’s spreadsheet, to compare spending with work done.')).toBeVisible();
  await expect(empty.getByTestId('ring-risk')).toContainText('Too little data');
  await expect(empty.getByTestId('health-forecast').locator('svg')).toHaveCount(0);
  const omarEmpty = await open(browser, 'omar', `/sponsor?project=${EMPTY_PROJECT.project}`, { phone: true });
  await expect(omarEmpty.getByTestId('status-sentence')).toHaveText('On track. The project has no Schedule yet, so no finish can be forecast.');
  await expect(omarEmpty.getByTestId('sponsor-milestones-title')).toHaveText('The Schedule has no milestones yet. Milestones show here once the project manager adds them.');

  // The confidence trend on Run → Commitments, for the managers.
  await layla.goto('/run/commitments');
  await openTrend(layla);
  await expect(layla.getByTestId('project-trend-few')).toHaveText('Not enough check-ins yet to show a trend: 5 check-ins over 2 weeks.');
  const ux = (await tasksOf(layla)).get(UX)!;
  await trpc(layla.request, 'commitments.checkIn', { projectId: DEMO.project, taskId: ux.id, personId: DANA, confidence: 'at_risk' }, 'mutation');
  await layla.reload();
  await openTrend(layla);
  await expect(layla.getByTestId('project-trend-title')).toHaveText('Owners say 1 commitment is at risk or will miss, as many as last week.');
  await expect(layla.getByTestId('project-trend-few')).toHaveCount(0);

  // Yousef and Omar get no project trend, no Health, and no ring on Report's home.
  const yousef = await open(browser, 'yousef', '/run/commitments', { project: DEMO.project });
  await expect(heading(yousef, 'Commitments')).toBeVisible();
  await yousef.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
  await expect(yousef.getByRole('menuitem')).toHaveText(['Export to Excel']);
  refused(await trpcStatus(yousef.request, 'status.trend', { projectId: DEMO.project }, 'query'));
  await yousef.goto('/report');
  await expect(yousef.getByTestId('report-sentence')).toHaveText('The project is At risk, since 8 March 2027.');
  await expect(yousef.getByTestId('rings-title')).toHaveCount(0);
  await expect(yousef.getByRole('link', { name: /^Health$/ })).toHaveCount(0);
  const omar = await open(browser, 'omar', '/run/commitments', { project: DEMO.project });
  await expect(heading(omar, 'Commitments')).toBeVisible();
  await omar.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
  await expect(omar.getByRole('menuitem')).toHaveText(['Export to Excel']);
  refused(await trpcStatus(omar.request, 'status.trend', { projectId: DEMO.project }, 'query'));

  // Qamar's and Bayan's people read on Report's home what their party has been sent, never the live status, and no ring.
  const guests: Page[] = [];
  for (const [who, party] of [
    ['salma', 'Qamar Health Cluster'],
    ['rami', 'Bayan Hosting'],
  ] as const) {
    const guest = await open(browser, who, '/report', { project: DEMO.project });
    guests.push(guest);
    await expect(guest.getByTestId('report-sentence')).toHaveText(`No report has been sent to ${party} yet.`);
    await expect(guest.getByTestId('rings-title')).toHaveCount(0);
    await expect(guest.getByRole('link', { name: /^Health$/ })).toHaveCount(0);
    refused(await trpcStatus(guest.request, 'status.health', { projectId: DEMO.project }, 'query'));
  }
  await Promise.all([layla, empty, omarEmpty, yousef, omar, ...guests].map((p) => p.context().close()));
});
