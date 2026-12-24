import { readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, expectAccessible, heading, presetLook, projectButton, signInAs, trpc, USERS } from './helpers';
import { confirmMilestones, onProject, WADI_CONTRACT_PATH } from './new-projects';
import { moveDay, playWadiGhaim, wadiGhaimId } from './wadi-ghaim';
import { makeSprintsProject, readContractInto } from './agilePlanShots';
import { closePanel, exactly, openTask, show } from './plan-pages';
import { approveOnPage } from './report-delivery';

/**
 * Work in sprints in the plan (docs/delivery-and-agile.md sections 4.2, 5.3, 6.2, 7.1, 17.1, 17.5 and
 * 17.8, step 3f-a), on Wadi Ghaim refill app as its fixture plays it through the server's routes to
 * Wednesday 10 March 2027, on a database made afresh before they start. Deputy answers from the
 * HAND-WRITTEN fixtures of fixtures/wadi-ghaim-reading.ts; none of it is model output.
 * - The New project sheet's details filled from the contract's reading, each marked with its clause.
 * - Plan → Schedule: Build as one block of its planned sprints, items dated by their sprint, the lane of
 *   sprints opening Run → Sprint, the backlog items in no sprint counted; sprint rows on a phone.
 * - "Runs in sprints" on a top-level row's task sheet, and back.
 * - "Add sprints until {date}" on a project in Sprints.
 * - Plan → Backlog's "Export to Excel", for the managers, the team lead, the sponsor and the client's
 *   product owner, and not for a team member who does not lead the team.
 * - A client report's flagged parts, included on purpose at approval.
 * - The plan set's Schedule with "Releases and sprints".
 * Each screen passes axe in English and Arabic, light and dark.
 */
test.describe.configure({ mode: 'serial' });

const PHONE = { width: 390, height: 844 };
const REORDER = 'Reorder a refill from the prescription history';
let project = '';

async function open(browser: Browser, who: keyof typeof USERS, at: string | null, opts: { phone?: boolean; on?: string; look?: ['en' | 'ar', 'light' | 'dark'] } = {}): Promise<Page> {
  const look = opts.look ?? ['en', 'light'];
  const ctx = await browser.newContext({ viewport: opts.phone ? PHONE : { width: 1440, height: 900 }, hasTouch: !!opts.phone, colorScheme: look[1], reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, look[0], look[1]);
  await onProject(page, opts.on ?? project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

const LOOKS: ['en' | 'ar', 'light' | 'dark'][] = [
  ['en', 'light'],
  ['ar', 'dark'],
];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  playWadiGhaim();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  project = (await wadiGhaimId(page.request))!;
  await moveDay(page.request, '2027-03-10');
  await ctx.close();
});

test.afterAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  await moveDay(ctx.request, '2027-03-10');
  await ctx.close();
});

/** Opens the New project sheet, chooses Mixed and adds the Wadi Ghaim contract, then goes on to the details. */
async function toDetails(page: Page, ar: boolean) {
  await projectButton(page, 'Wadi Ghaim refill app').click();
  await page.getByRole('menuitem', { name: ar ? 'مشروع جديد' : 'New project' }).click();
  const sheet = page.getByRole('dialog', { name: ar ? 'مشروع جديد' : 'New project' });
  await sheet.getByRole('radio', { name: ar ? /^مختلط/ : /^Mixed\./ }).click();
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: ar ? 'إضافة العقد وملاحقه' : 'Add the contract and its annexes' }).click();
  await (await chooser).setFiles(WADI_CONTRACT_PATH);
  await expect(sheet.getByText('wadi-ghaim-contract.docx')).toBeVisible();
  await sheet.getByRole('button', { name: ar ? 'التالي' : 'Next' }).click();
  return sheet;
}

test('the reading fills the New project sheet’s details from the contract, each marked with its clause, and they stay the person’s to change', async ({ browser }) => {
  test.setTimeout(180_000);
  const page = await open(browser, 'layla', '/today');
  const sheet = await toDetails(page, false);
  await expect(sheet.getByText('Step 2 of 3', { exact: true })).toBeVisible();
  await expect(sheet.getByTestId('details-reading')).toContainText('The reading fills these in when it is done. You can type them now and the reading will not change what you typed.');
  // The sheet learns the reading is done when its request answers, and fills what was left empty.
  await expect(sheet.getByRole('textbox', { name: 'Name' })).toHaveValue('Wadi Ghaim refill app', { timeout: 30_000 });
  await expect(sheet.getByText('From the contract, clause 1.1: “for the Wadi Ghaim refill app”')).toBeVisible();
  await expect(sheet.getByRole('textbox', { name: 'Client' })).toHaveValue('Wadi Ghaim Pharmacies');
  await expect(sheet.getByText('From the contract, clause 1.1: “Wadi Ghaim Pharmacies ("the Customer")”')).toBeVisible();
  await expect(sheet.getByRole('textbox', { name: 'Start' })).toHaveValue('3 Jan 2027');
  await expect(sheet.getByText('From the contract, clause 2.1: “The Agreement starts on 3 January 2027”')).toBeVisible();
  await expect(sheet.getByRole('textbox', { name: 'Contract date' })).toHaveValue('29 Jul 2027');
  await expect(sheet.getByText('From the contract, clause 3.4: “complete the rollout to every branch by 29 July 2027”')).toBeVisible();
  // The short code follows the name; WGR is the fixture's own Wadi Ghaim refill app.
  await expect(sheet.getByRole('textbox', { name: 'Short code' })).toHaveValue('WGRA');
  await expectAccessible(page);

  // Changed by the person, a detail is theirs: it no longer reads "From the contract".
  await sheet.getByRole('textbox', { name: 'Client' }).fill('Wadi Ghaim Pharmacies Co.');
  await expect(sheet.getByText(/^From the contract, clause 1\.1:\s“Wadi Ghaim Pharmacies/)).toHaveCount(0);
  await expect(sheet.getByText('From the contract, clause 1.1: “for the Wadi Ghaim refill app”')).toBeVisible();
  await sheet.getByRole('button', { name: 'Next' }).click();
  await expect(sheet.getByText('Step 3 of 3', { exact: true })).toBeVisible();
  await sheet.getByRole('button', { name: 'Create the project' }).click();
  await expect(page).toHaveURL(/\/plan\/documents$/);
  await expect(page.getByText('Wadi Ghaim refill app is ready. The contract is being read.')).toBeVisible();
  const made = (await trpc<{ code: string; startsOn: string | null; finishesOn: string | null; clientName: string | null }[]>(page.request, 'projects.list', undefined, 'query')).find((p) => p.code === 'WGRA')!;
  expect([made.startsOn, made.finishesOn, made.clientName]).toEqual(['2027-01-03', '2027-07-29', 'Wadi Ghaim Pharmacies Co.']);
  await page.context().close();

  // In Arabic and dark, the same details and marks pass axe.
  const ar = await open(browser, 'layla', '/today', { look: ['ar', 'dark'] });
  const arSheet = await toDetails(ar, true);
  // The quote keeps its own direction, on its own line under the Arabic words.
  await expect(arSheet.getByText(/^من العقد، البند 2\.1:\s«.?The Agreement starts on 3 January 2027.?»$/)).toBeVisible({ timeout: 30_000 });
  await expectAccessible(ar);
  await ar.context().close();
});

test('the Schedule draws Build as the block of its sprints, each item at its sprint’s dates, and the lane of sprints opens Run → Sprint', async ({ browser }) => {
  test.setTimeout(180_000);
  for (const look of LOOKS) {
    const ar = look[0] === 'ar';
    const page = await open(browser, 'layla', '/plan/schedule', { look });
    await expect(heading(page, ar ? 'الجدول الزمني' : 'Schedule')).toBeVisible();
    const lane = page.getByRole('list', { name: ar ? 'الدورات' : 'Sprints', exact: true });
    await expect(lane.getByRole('link')).toHaveCount(10);
    if (!ar) {
      await expect(lane.getByRole('link', { name: /^Sprint 4, 28\sFeb to 11\sMar, running$/ })).toBeVisible();
      await expect(lane.getByRole('link', { name: /^Sprint 3, 14\sFeb to 25\sFeb, closed$/ })).toBeVisible();
      await expect(page.getByText('A block of 10 sprints').first()).toBeVisible();
      await expect(page.getByRole('list', { name: 'Timeline' }).getByRole('listitem').filter({ hasText: REORDER })).toContainText('Story · Sprint 4 · 5 points');
      await expect(page.getByTestId('schedule-not-in-sprint')).toContainText(/^\d+ not in a sprint/);
    }
    await expectAccessible(page);
    if (!ar) {
      await lane.getByRole('link', { name: /^Sprint 2,/ }).click();
      await expect(page).toHaveURL(/\/run\/sprint\/2$/);
      await page.goto('/plan/schedule');
      await page.getByRole('list', { name: 'Sprints', exact: true }).getByRole('link', { name: /^Sprint 4,/ }).click();
      await expect(page).toHaveURL(/\/run\/sprint$/);
      await page.goto('/plan/schedule');
      await page.getByTestId('schedule-not-in-sprint').getByRole('link', { name: 'Open the backlog' }).click();
      await expect(page).toHaveURL(/\/plan\/backlog$/);
    }
    await page.context().close();
  }
  // On a phone the sprints are rows of their own between the phases.
  for (const look of LOOKS) {
    const ar = look[0] === 'ar';
    const phone = await open(browser, 'omar', '/plan/schedule', { phone: true, look });
    await show(phone, ar ? 'حسب المرحلة' : 'By phase');
    await expect(phone.getByRole('main').getByRole('link', { name: ar ? /^الدورة\s4 .*جارية$/ : /^Sprint\s4 .*running$/ })).toBeVisible();
    await expectAccessible(phone);
    await phone.context().close();
  }
});

test('a top-level row of a Mixed project runs in sprints from its task sheet, with its planned sprints laid across it, and goes back to step by step', async ({ browser }) => {
  test.setTimeout(180_000);
  const setup = await open(browser, 'layla', null);
  await trpc(setup.request, 'plan.addTask', { projectId: project, name: 'Pharmacy kiosk pilot', duration: 5, start: '2027-08-01' }, 'mutation');
  await setup.context().close();

  const page = await open(browser, 'layla', '/plan/schedule');
  const panel = await openTask(page, 'Pharmacy kiosk pilot');
  await panel.getByRole('button', { name: /^Runs in sprints\b/ }).click();
  const part = panel.getByTestId('runs-in-sprints');
  await expect(part.getByText('On the Schedule it is one block of its planned sprints, and its stories and bugs are planned on the backlog.')).toBeVisible();
  await part.getByRole('button', { name: 'Planned sprints: higher' }).click();
  await expect(part.getByText('2 sprints', { exact: true })).toBeVisible();
  await expectAccessible(page);
  await part.getByRole('button', { name: 'Run it in sprints' }).click();
  await expect(part.getByText('Pharmacy kiosk pilot runs in 2 sprints.')).toBeVisible();
  await expect(part.getByText(/^Its sprints: 1\sAugust to 26\sAugust\.$/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Sprints', exact: true }).getByRole('link')).toHaveCount(12);
  await expect(page.getByText('A block of 2 sprints').first()).toBeVisible();
  await part.getByRole('button', { name: 'Run it step by step' }).click();
  await expect(part.getByText('Pharmacy kiosk pilot runs step by step again.')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Sprints', exact: true }).getByRole('link')).toHaveCount(10);
  await closePanel(page, panel);

  // Build holds its items, so it keeps running in sprints: its planned sprints change, but it is offered no way back.
  // Its name folds it, so on the timeline its bracket opens it, or Enter, and in the table its days do.
  await page.getByRole('group', { name: 'How to see it' }).getByRole('button', { name: 'Table' }).click();
  await page.getByRole('table').getByRole('button', { name: /^Open Build\b/ }).click();
  const build = page.getByRole('dialog', { name: 'Build' });
  await build.getByRole('button', { name: /^Runs in sprints\b/ }).click();
  await expect(build.getByTestId('runs-in-sprints').getByText('10 sprints', { exact: true })).toBeVisible();
  await expect(build.getByRole('button', { name: 'Run it step by step' })).toHaveCount(0);
  await page.context().close();

  // In Arabic and dark, the part passes axe; the team lead, who does not manage the plan, is offered none of it.
  const ar = await open(browser, 'layla', '/plan/schedule', { look: ['ar', 'dark'] });
  await ar.getByRole('list', { name: 'المخطط الزمني' }).getByRole('button', { name: new RegExp(`^${exactly('Pharmacy kiosk pilot')}`) }).click();
  await ar.getByRole('dialog', { name: 'Pharmacy kiosk pilot' }).getByRole('button', { name: /^تُنفَّذ في دورات/ }).click();
  await expect(ar.getByTestId('runs-in-sprints')).toBeVisible();
  await expectAccessible(ar);
  await ar.context().close();
  const yousef = await open(browser, 'yousef', '/plan/schedule');
  const read = await openTask(yousef, 'Pharmacy kiosk pilot');
  await expect(read.getByRole('button', { name: /^Dates\b/ })).toBeVisible();
  await expect(read.getByRole('button', { name: /^Runs in sprints\b/ })).toHaveCount(0);
  await yousef.context().close();
});

test('“Add sprints until {date}” lays planned sprints back to back on a project in Sprints, and is not offered on a Mixed one', async ({ browser }) => {
  test.setTimeout(120_000);
  const setup = await open(browser, 'layla', null);
  const sprints = await makeSprintsProject(setup.request);
  await setup.context().close();
  // Arabic first, which only looks: the English pass then lays the sprints out.
  for (const look of [...LOOKS].reverse()) {
    const ar = look[0] === 'ar';
    const page = await open(browser, 'layla', '/run/sprint/next', { on: sprints, look });
    await page.getByRole('button', { name: ar ? 'إضافة دورات' : 'Add sprints' }).click();
    const sheet = page.getByRole('dialog', { name: ar ? 'إضافة دورات' : 'Add sprints' });
    await expect(sheet.getByText(ar ? 'لم تُرتَّب أي دورة بعد، وتبدأ الأولى مع أول أسبوع يبدأ اليوم أو بعده.' : 'No sprint is laid out yet; the first starts with the first week that begins on or after today.')).toBeVisible();
    await sheet.getByRole('textbox', { name: ar ? 'حتى' : 'Until' }).fill('2027-04-30');
    await sheet.getByRole('textbox', { name: ar ? 'حتى' : 'Until' }).press('Tab');
    // Above the button, how many sprints it adds and where the first and last fall.
    await expect(sheet.getByTestId('add-sprints-preview')).toHaveText(
      ar ? /^تُضاف 4 دورات: من الدورة\s1، 14\sمارس\s– 25\sمارس، إلى الدورة\s4، 25\s\S+\s– 6\s\S+\s2027\.$/ : 'Adds 4 sprints: Sprint 1, 14 Mar – 25 Mar, to Sprint 4, 25 Apr – 6 May 2027.',
    );
    await expectAccessible(page);
    if (!ar) {
      await sheet.getByRole('button', { name: 'Add sprints until 30 Apr 2027' }).click();
      await expect(page.getByText('4 sprints added.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Plan Sprint 1' })).toBeVisible();
      await expect(page.getByText('The last sprint laid out ends on 6 May 2027; the next starts with the week after it.')).toBeVisible();
    }
    await page.context().close();
  }
  // On Wadi Ghaim, a Mixed project, sprints come from its phases: Yousef, its team lead, is offered no date.
  const yousef = await open(browser, 'yousef', '/run/sprint/next');
  await expect(yousef.getByTestId('planning-guide')).toBeVisible();
  await expect(yousef.getByRole('button', { name: 'Add sprints' })).toHaveCount(0);
  await yousef.context().close();
});

test('Plan → Backlog exports to Excel for the managers, the team lead, the sponsor and the client’s product owner, and not for a team member', async ({ browser }) => {
  test.setTimeout(120_000);
  for (const who of ['layla', 'yousef', 'omar', 'reem'] as const) {
    const page = await open(browser, who, '/plan/backlog');
    const button = page.getByRole('button', { name: 'Export to Excel' });
    await expect(button).toBeVisible();
    const download = page.waitForEvent('download');
    await button.click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('WGR backlog.xlsx');
    // A workbook is a zip archive.
    expect(readFileSync((await file.path())!).subarray(0, 2).toString()).toBe('PK');
    await page.context().close();
  }
  const lina = await open(browser, 'lina', '/plan/backlog');
  await expect(lina.getByTestId('backlog-sentence')).toBeVisible();
  await expect(lina.getByRole('button', { name: 'Export to Excel' })).toHaveCount(0);
  await lina.context().close();
});

test('a client report leaves the releases’ likely dates out until added, flagged, and approved only once included on purpose', async ({ browser }) => {
  test.setTimeout(120_000);
  const setup = await open(browser, 'layla', null);
  const page0 = await trpc<{ parties: { id: string; kind: string }[] }>(setup.request, 'backlog.page', { projectId: project }, 'query');
  const party = page0.parties.find((p) => p.kind === 'client')!.id;
  const report = await trpc<{ id: string }>(setup.request, 'reports.create', { projectId: project, kind: 'client_progress', audience: 'client', partyId: party, language: 'en' }, 'mutation');
  // Deputy's words are drafted as the report is made; the page opens once they are in.
  await expect.poll(async () => (await trpc<{ drafting: boolean }>(setup.request, 'reports.get', { projectId: project, id: report.id, locale: 'en' }, 'query')).drafting, { timeout: 30_000 }).toBe(false);
  await setup.context().close();

  // Arabic first, which only looks: the English pass then adds the part and approves the report.
  for (const look of [...LOOKS].reverse()) {
    const ar = look[0] === 'ar';
    const page = await open(browser, 'layla', `/report/reports/${report.id}`, { look });
    const add = page.getByRole('button', { name: ar ? 'إضافة جزء' : 'Add a part' });
    const likely = ar ? 'المواعيد المتوقَّعة للإصدارات' : 'The releases’ likely dates';
    await expect(add).toBeVisible();
    // The report is written in English, whichever language its page is read in.
    await expect(page.getByRole('article').getByText(/Likely done by/)).toHaveCount(0);
    await expectAccessible(page);
    await add.click();
    const panel = page.getByRole('dialog', { name: ar ? 'إضافة جزء' : 'Add a part' });
    // Offered among what comes of the sprints, and said to be ours alone.
    const offered = panel.getByRole('list', { name: ar ? 'من العمل على دورات' : 'From the work in sprints' }).getByRole('listitem').filter({ hasText: likely });
    await expect(offered).toContainText(ar ? 'لنا وحدنا' : 'Ours alone');
    await expectAccessible(page);
    if (!ar) {
      await offered.getByRole('button').click();
      await expect(page.getByRole('article').getByText(/Likely done by/).first()).toBeVisible();
      await expect(page.getByText('It is in this report only if you say so.').first()).toBeVisible();
      await expect(page.getByRole('button', { name: /^Settle \d+ parts?$/ })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Approve the report', exact: true })).toHaveCount(0);
      await approveOnPage(page, report.id);
      await expect(page.getByText(/^Approved by Layla Haddad, /)).toBeVisible();
    }
    await page.context().close();
  }
});

test('the plan set’s Schedule gains “Releases and sprints”, composed from the records', async ({ browser }) => {
  test.setTimeout(240_000);
  const setup = await open(browser, 'layla', null);
  await readContractInto(setup.request, project);
  await confirmMilestones(setup.request, project);
  type Draft = { version: { content: { language: string } } | null; draftRun: { status: string } | null };
  // Written in English, then again in Arabic.
  for (const language of ['en', 'ar'] as const) {
    await trpc(setup.request, 'plans.draft', { projectId: project, kinds: ['schedule'], language }, 'mutation');
    await expect
      .poll(async () => {
        const page = await trpc<Draft>(setup.request, 'plans.get', { projectId: project, kind: 'schedule' }, 'query');
        return [page.draftRun?.status, page.version?.content.language];
      })
      .toEqual(['succeeded', language]);
    // The page's words follow its reader. The plan keeps the language it is written in, its composed tables too: it is one paper.
    const ar = language === 'ar';
    for (const look of LOOKS) {
      const page = await open(browser, 'layla', '/plan/plans/schedule', { look });
      const sheet = page.getByRole('article');
      await expect(sheet.getByRole('heading', { name: ar ? 'الإصدارات والدورات' : 'Releases and sprints' })).toBeVisible();
      await expect(sheet.getByText(ar ? 'من الدورة 1 إلى الدورة 6' : 'Sprints 1 to 6').first()).toBeVisible();
      await expect(sheet.getByText(ar ? 'الإصدار 2' : 'Release 2').first()).toBeVisible();
      await expectAccessible(page);
      await page.context().close();
    }
  }
  await setup.context().close();
  // The sponsor reads no draft; the project manager's page names the plan Schedule on a Mixed project.
  const check = await open(browser, 'layla', null);
  const plans = await trpc<{ plans: { kind: string; releasePlan: boolean; sprints: boolean }[] }>(check.request, 'plans.list', { projectId: project }, 'query');
  expect(plans.plans.find((p) => p.kind === 'schedule')).toMatchObject({ releasePlan: false, sprints: true });
  await check.context().close();
  expect(DEMO.project).not.toBe(project);
});
