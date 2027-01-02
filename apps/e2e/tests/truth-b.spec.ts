import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { confirmFacts, DEMO, drawn, ensureReading, expectPage, heading, preparePlanSet, presetLook, signInAs, startRegisters, trpc, USERS, expectDemo } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';
import { onProject } from './new-projects';
import { approveOnPage, createReport, fromMore, markSentOnPage, reportsSetUp, worded } from './report-delivery';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * What the pages of the truth-first work say (docs/architecture.md section 3.19), on a database made afresh
 * with the demo, Wadi Ghaim refill app and Qamar lab results app with its knowledge, on Wednesday 10 March
 * 2027, Deputy answering from the hand-written fixtures. Each journey opens a page that used to say more, or
 * less, than its record holds, and reads what it says now. The review comes first, before the facts are confirmed.
 */

const PHONE = { width: 390, height: 844 };
const ANSWER = 'Deputy’s answer';
let QLR = '';
let WGR = '';

async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { phone?: boolean; locale?: 'en' | 'ar'; project?: string } = {}): Promise<Page> {
  const ctx = await browser.newContext({ viewport: opts.phone ? PHONE : { width: 1440, height: 900 }, hasTouch: !!opts.phone, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, opts.locale ?? 'en', 'light');
  await onProject(page, opts.project ?? DEMO.project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

/** No two of these boxes share a point. */
async function expectApart(boxes: Locator, count: number): Promise<void> {
  await expect(boxes).toHaveCount(count);
  const at = await Promise.all((await boxes.all()).map(async (b) => (await b.boundingBox())!));
  for (const [i, a] of at.entries()) {
    for (const b of at.slice(i + 1)) {
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, `${JSON.stringify(a)} and ${JSON.stringify(b)}`).toBe(true);
    }
  }
}

/** Signs a request in as someone and gives it back. */
async function as(request: APIRequestContext, who: keyof typeof USERS): Promise<APIRequestContext> {
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS[who].email } });
  return request;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  WGR = await ensureWadiGhaim(page.request);
  QLR = await ensureKnowledge(page.request);
  await moveDay(page.request, '2027-03-10');
  await ensureReading(await as(page.request, 'layla'));
  await ctx.close();
});

test('the review: a rejection waits for a reason someone chooses, and a finished review names what is still open', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/documents/review');
  await expectPage(page, 'Facts');
  await page.getByRole('button', { name: /^More for this fact/ }).first().click();
  await page.getByRole('menuitem', { name: 'It isn’t in the contract' }).click();
  const sheet = page.getByRole('dialog', { name: 'Leave this fact out?' });
  await expect(sheet.getByRole('radio')).toHaveCount(4);
  await expect(sheet.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(sheet.getByRole('button', { name: 'Leave it out' })).toBeDisabled();
  await sheet.getByRole('radio', { name: 'It’s read wrongly' }).click();
  await sheet.getByRole('button', { name: 'Leave it out' }).click();
  await expect(sheet).toBeHidden();
  type Item = { reviewStatus: string; rejectionReason: string | null };
  const rejected = (await trpc<Item[]>(page.request, 'reading.items', { projectId: DEMO.project }, 'query')).filter((i) => i.reviewStatus === 'rejected');
  expect(rejected.map((i) => i.rejectionReason)).toEqual(['wrong_reading']);

  await confirmFacts(page.request);
  await page.reload();
  await expect(heading(page, 'Every fact is checked')).toBeVisible();
  await expect(page.getByText(/The contract still leaves 4 points to settle\.$/)).toBeVisible();
  await expect(page.getByText(/ready for planning/)).toHaveCount(0);
  // They are settled where they stand, and Contract counts the same ones.
  await page.getByRole('link', { name: 'Settle 4 points' }).click();
  await expect(heading(page, '4 points to settle in the contract')).toBeVisible();
  await page.context().close();
});

test('the kick-off: its page says that the meeting was held, while its papers wait for the charter', async ({ browser }) => {
  test.setTimeout(180_000);
  const page = await open(browser, 'layla', '/plan/plans');
  await preparePlanSet(page.request);
  await page.reload();
  // Under the plans it stands as a record: its day, what was written for it, and the way to its page.
  const kickoff = page.getByRole('region', { name: 'Kick-off', exact: true });
  await expect(kickoff.getByText(/^Held on 21\sJanuary\.$/)).toBeVisible();
  await expect(kickoff.getByRole('listitem')).toHaveText(/Slides and first email\s*Not written/);
  await kickoff.getByRole('link', { name: 'Slides and first email', exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/plans\/kickoff$/);
  await expect(page.getByRole('heading', { name: /^Held on 21\sJanuary$/ })).toBeVisible();
  await expect(page.getByText(drawn('Nothing was written here for the kick-off.'))).toBeVisible();
  await expect(page.getByText(/Approve the charter first|Nobody has approved it yet/)).toHaveCount(0);
  await page.context().close();
});

test('the plans: what the scope statement lacks is named before anyone approves it, and test text is never Deputy’s', async ({ browser }) => {
  test.setTimeout(180_000);
  const page = await open(browser, 'layla', '/plan/plans');
  await preparePlanSet(page.request);
  await page.reload();
  // The charter comes first; once it is approved it is the scope statement's turn, and what that lacks is said before anyone approves it.
  await preparePlanSet(page.request, { approve: ['charter'] });
  await page.reload();
  await expect(heading(page, '6 plans are not approved yet')).toBeVisible();
  // The line under the title opens with the page's name, and then says what is missing before it says who can check it.
  await expect(page.getByText(/^Charter and plans\. 5 deliverables have no acceptance criteria\. Before the scope statement is approved, /)).toBeVisible();
  await page.getByRole('list', { name: 'The plans' }).getByRole('link', { name: /^Scope statement/ }).click();
  await expect(page.getByText('5 deliverables have no acceptance criteria.', { exact: true })).toBeVisible();
  await expect(page.getByRole('article').getByText('Not written yet', { exact: true })).toHaveCount(5);
  await page.getByRole('button', { name: 'Approve without a second opinion' }).click();
  await expect(page.getByRole('dialog', { name: 'Approve version 1' })).toContainText('5 deliverables have no acceptance criteria.');
  await page.goto('/plan/plans/charter');
  await expect(heading(page, 'Charter')).toBeVisible();
  await expectDemo(page);
  await expect(page.getByText(/Suggested by Deputy/)).toHaveCount(0);
  await page.context().close();
});

test('the plans as a team member reads them: the sentence counts the plans that are there, and the charter has one name', async ({ browser }) => {
  test.setTimeout(180_000);
  const page = await open(browser, 'layla', '/plan/plans');
  await preparePlanSet(page.request, { approve: ['charter'] });
  await page.context().close();
  const yousef = await open(browser, 'yousef', '/plan/plans');
  await expect(heading(yousef, 'One plan you can read')).toBeVisible();
  const plans = yousef.getByRole('list', { name: 'The plans' }).getByRole('listitem');
  await expect(plans).toHaveCount(1);
  await expect(plans).toContainText('Charter');
  await yousef.context().close();
  // The approved charter has the same name among the documents as on its own page.
  const layla = await open(browser, 'layla', '/plan/documents');
  await expect(layla.locator('#main').getByText('Charter', { exact: true }).first()).toBeVisible();
  await expect(layla.getByText('Project charter')).toHaveCount(0);
  await layla.context().close();
});

test('a report: the approval page draws the charts its readers get, and a reader is never told that a summary is missing', async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await open(browser, 'layla', '/report/reports');
  await reportsSetUp(page.request);
  const steering = await createReport(page.request, 'steering_pack', { audience: 'client' });
  await worded(page.request, steering.id);
  await page.goto(`/report/reports/${steering.id}`);
  // Its milestones stand down one line of dates, which the report's own day crosses; what else is drawn is a chart.
  const paper = (p: Page) => p.getByRole('article').first();
  const drawings = (p: Page) => paper(p).getByRole('table', { name: 'Where the work stands' }).filter({ hasText: 'This report' }).or(paper(p).getByTestId('report-chart'));
  const milestones = (await trpc<{ tasks: { name: string; milestone: boolean }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.filter((t) => t.milestone).map((t) => t.name);
  const named = async (p: Page) => {
    const words = (await paper(p).innerText()).replaceAll('\u2060', '').replace(/\s+/g, ' ');
    return milestones.filter((name) => words.includes(name));
  };
  await expect(drawings(page).first()).toBeVisible();
  const [approvedWith, itsMilestones] = [await drawings(page).count(), await named(page)];
  expect(itsMilestones.length).toBeGreaterThan(1);
  await approveOnPage(page, steering.id);
  await expect(drawings(page)).toHaveCount(approvedWith);
  await fromMore(page, 'Its links');
  const links = page.getByRole('dialog', { name: 'Links to this report' });
  await links.getByRole('button', { name: 'Make a link and copy it' }).click();
  const token = (await links.getByTestId('live-link-url').innerText()).split('/r/')[1]!;
  const anon = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const reader = await anon.newPage();
  await presetLook(reader, 'en', 'light');
  await reader.goto(`/r/${token}`);
  await expect(reader.getByText(/^Approved by Layla Haddad, /)).toBeVisible();
  await expect(drawings(reader)).toHaveCount(approvedWith);
  expect(await named(reader)).toEqual(itsMilestones);
  await anon.close();

  // A report sent without a summary: its readers see no part that tells them so.
  const monthly = await createReport(page.request, 'monthly', { audience: 'sponsor' });
  await worded(page.request, monthly.id);
  const draft = await trpc<{ title: string; version: number }>(page.request, 'reports.get', { projectId: DEMO.project, id: monthly.id, locale: 'en' }, 'query');
  await trpc(page.request, 'reports.editWords', { id: monthly.id, version: draft.version, language: 'en', summary: null, points: [] }, 'mutation');
  await page.goto(`/report/reports/${monthly.id}`);
  await expect(page.getByText('The report has no opening words yet. Until it has, it opens with what the records say.')).toBeVisible();
  await approveOnPage(page, monthly.id);
  await markSentOnPage(page, [{ name: USERS.omar.name, party: 'Sarab Systems' }], ['The sponsor']);
  await page.context().close();
  const omar = await open(browser, 'omar', `/report/reports/${monthly.id}`);
  await expect(omar.getByRole('article', { name: draft.title }).getByRole('heading', { name: draft.title, exact: true })).toBeVisible();
  await expect(omar.getByText(/no opening words/)).toHaveCount(0);
  await omar.context().close();
});

test('the closure pack on a phone: its signature boxes stand apart, in the app and on the link page', async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await open(browser, 'hana', '/report/stages', { project: QLR });
  await page.getByRole('button', { name: /^Prepare the closure pack/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Closure pack' })).toBeVisible();
  const pack = page.url().split('/closure/')[1]!.split('?')[0]!;
  const phone = await open(browser, 'hana', `/report/stages/closure/${pack}`, { project: QLR, phone: true });
  await expectApart(phone.getByTestId('pack-signature'), 2);
  await phone.context().close();

  // Deputy's covering letter goes into the draft first, so that the pack is approved with it.
  await expect(page.getByText('What no record bears out was left out of it.')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Go without it' }).click();
  await page.getByRole('button', { name: 'None to record' }).click();
  await page.getByRole('button', { name: 'Approve the pack' }).click();
  await expect(page.getByRole('heading', { name: 'Give it to Qamar Health Cluster' })).toBeVisible();
  await fromMore(page, 'Its links');
  const links = page.getByRole('dialog', { name: 'Links to this pack' });
  await links.getByRole('button', { name: 'Make a link and copy it' }).click();
  const url = (await links.getByTestId('live-link-url').innerText()).trim();
  const anon = await browser.newContext({ viewport: PHONE, hasTouch: true, reducedMotion: 'reduce' });
  const reader = await anon.newPage();
  await presetLook(reader, 'en', 'light');
  await reader.goto(new URL(url).pathname);
  await expect(reader.getByText('Approved by Hana Aziz, 10 March 2027')).toBeVisible();
  await expectApart(reader.getByTestId('pack-signature'), 2);
  await anon.close();
  await page.context().close();
});

test('planning Sprint 5 on a phone: the two lists stand one over the other, and what may come over from Sprint 4 is named', async ({ browser }) => {
  const page = await open(browser, 'layla', '/run/sprint/next', { project: WGR, phone: true });
  // What the sprint holds lies over the backlog, which is one list for each release.
  const [chosen, backlog] = [page.getByTestId('planning-summary'), page.getByRole('main').getByRole('group')];
  await expect(backlog.first()).toBeVisible();
  const box = (await chosen.boundingBox())!;
  for (const group of await backlog.all()) expect((await group.boundingBox())!.y).toBeGreaterThanOrEqual(box.y + box.height);
  // Opened, it names each item that may come over, and says how much they come to.
  await expect(page.getByText('Dashed: goes back in if Sprint 4 doesn’t finish it')).toBeVisible();
  await chosen.getByRole('button', { name: /^In Sprint 5/ }).click();
  const inside = page.getByRole('dialog', { name: 'In Sprint 5' });
  await expect(inside.getByText('9 may come back from Sprint 4')).toBeVisible();
  await expect(inside.getByRole('list', { name: 'In Sprint 5' }).getByRole('listitem').filter({ hasText: 'If Sprint 4 doesn’t finish it' })).toHaveCount(3);
  await page.context().close();
});

test('a page or a save that failed says why, where the person is looking', async ({ browser }) => {
  const page = await open(browser, 'layla', '/run/decisions/01a2309e-0000-7000-8000-00000000dead');
  await expect(page.getByRole('main').getByText('This isn’t here, or it isn’t shared with you.')).toBeVisible();
  await expect(page.getByText(/did not save/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);

  // The server refuses the entry: the message shows inside the panel, over its button, and what was written stays.
  await startRegisters(page.request);
  await page.goto('/plan/risks');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'A new risk' });
  const add = form.getByRole('button', { name: 'Add the risk', exact: true });
  await add.click();
  await expect(form.getByText('Say it in a few words first')).toBeVisible();
  const title = form.getByRole('textbox', { name: 'What could go wrong?' });
  await title.fill('The rollout has no owner.');
  await page.route('**/trpc/registers.create*', (route) =>
    route.fulfill({ status: 500, json: { error: { json: { message: 'The database did not answer', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: 'registers.create' } } } } }),
  );
  await add.click();
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(title).toHaveValue('The rollout has no owner.');
  await page.unroute('**/trpc/registers.create*');
  // Offline, a save fails at once and says that nothing was saved.
  await page.context().setOffline(true);
  await add.click();
  await expect(form.getByText('You’re offline. Nothing was saved.').first()).toBeVisible();
  await page.context().setOffline(false);
  await page.context().close();

  // An address that is no page answers in the reader's language, inside the app, with a search and a way on.
  const arabic = await open(browser, 'layla', '/no/such/page', { locale: 'ar' });
  await expect(heading(arabic, 'هذه الصفحة غير موجودة')).toBeVisible();
  await expect(arabic.getByRole('main').getByRole('link', { name: 'العودة إلى «اليوم»' })).toBeVisible();
  // After a page of theirs, it offers that one. The page is noted under its project, so the window has named the project first.
  await arabic.goto('/plan/schedule');
  await expect(arabic).toHaveTitle(/^الجدول الزمني · Qamar patient portal/);
  await arabic.goto('/plan/shedule');
  await expect(arabic.getByRole('list', { name: 'آخر ما فُتح' }).getByRole('link')).toHaveText(['الجدول الزمني']);
  await arabic.getByRole('main').getByRole('button', { name: 'البحث عنها' }).click();
  await expect(arabic.getByRole('dialog').getByRole('combobox')).toBeFocused();
  await arabic.context().close();
});

test('search says nothing was found only once it has looked, looks across all projects from Knowledge, and a refusal is not Deputy’s answer', async ({ browser }) => {
  const page = await open(browser, 'hana', '/knowledge', { project: QLR });
  await expect(page.getByRole('heading', { level: 1, name: /^3 lessons/ })).toBeVisible();
  let answer: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/trpc/**search.everywhere**', async (route) => {
    await held;
    await route.continue();
  });
  await page.keyboard.press('Control+k');
  const field = page.getByRole('combobox', { name: 'Search, or ask a question' });
  await expect(page.getByRole('button', { name: 'All my projects', pressed: true })).toBeVisible();
  // The page is about no project, so the one that is open is named.
  await expect(page.getByRole('button', { name: 'Qamar lab results app', exact: true, pressed: false })).toBeVisible();
  await field.fill('zebra crossing');
  const none = page.getByText(/^Nothing .*mentions “zebra crossing”$/);
  await page.waitForTimeout(1500);
  await expect(none).toHaveCount(0);
  answer();
  // It says what it has looked through, since tasks and commitments are looked for in one project at a time.
  await expect(none).toHaveText('Nothing in the documents, the registers or the library mentions “zebra crossing”');
  await field.fill('Who on the team is the slowest?');
  await page.getByRole('option', { name: 'Ask Deputy: Who on the team is the slowest?' }).click();
  const outcome = page.getByRole('region', { name: 'What Ask found' });
  await expect(outcome.getByText('Almodeer doesn’t compare people')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('region', { name: ANSWER })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'It helped' })).toHaveCount(0);
  await page.context().close();
});

test('the organisation’s pages: a withdrawn invitation, a leader with no role, and archived projects kept until an owner deletes them', async ({ browser }) => {
  const maha = await open(browser, 'maha', '/organisation/members');
  await expect(maha.getByRole('listitem').filter({ hasText: USERS.faris.name }).getByText('Sees every project')).toBeVisible();
  const made = await trpc<{ id: string }>(maha.request, 'invitations.create', { email: USERS.lina.email, orgRole: 'member', projectId: DEMO.project, projectRole: 'team' }, 'mutation');
  await trpc(maha.request, 'invitations.revoke', { id: made.id }, 'mutation');
  const lina = await open(browser, 'lina', `/invite/${made.id}`);
  await expect(heading(lina, /^This invitation\s+can’t be opened$/)).toBeVisible();
  await expect(lina.getByText(/^You’re invited/)).toHaveCount(0);
  await expect(lina).not.toHaveTitle(/invited/);
  // They are told which account they are in, since the link may be for another.
  await expect(lina.getByText('You are signed in as')).toBeVisible();
  await expect(lina.getByText(USERS.lina.email)).toBeVisible();
  await lina.getByRole('link', { name: 'Go to Almodeer' }).click();
  await expect(lina).not.toHaveURL(/invite/);
  await lina.context().close();

  // Archived projects speaks of a period only once an owner or admin sets one.
  await maha.goto('/organisation/projects?view=archived');
  await expect(maha.getByText('Archived projects are kept until an owner deletes them.')).toBeVisible();
  await expect(maha.getByText(/this period/)).toHaveCount(0);
  await trpc(maha.request, 'retention.setYears', { years: 5 }, 'mutation');
  await maha.reload();
  await expect(maha.getByText('Archived projects are kept for 5 years. After that, an owner decides whether to delete each one.')).toBeVisible();
  await trpc(maha.request, 'retention.setYears', { years: null }, 'mutation');
  await maha.context().close();
});

test('the Library in Arabic: a term has one name in the list, on its page and in search, and a check that is due says since when', async ({ browser }) => {
  const page = await open(browser, 'hana', '/knowledge?view=library', { locale: 'ar', project: QLR });
  const terms = page.getByRole('list', { name: 'المصطلحات' });
  await expect(terms.getByText('التشغيل', { exact: true })).toBeVisible();
  await expect(page.getByText(drawn('Go-live'), { exact: true })).toHaveCount(0);
  await terms.getByText('التشغيل', { exact: true }).click();
  const term = page.getByRole('dialog', { name: 'التشغيل', exact: true });
  await expect(term.getByRole('heading', { name: 'التشغيل', exact: true })).toBeVisible();
  // The English word stands once, said to be the English one; the Arabic one is the title and isn't repeated.
  await expect(page.getByText(drawn('Go-live'), { exact: true })).toHaveCount(1);
  await expect(term.getByText('بالإنجليزية', { exact: true })).toBeVisible();
  await expect(term.getByText('بالعربية', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').getByRole('combobox').fill('التشغيل');
  await expect(page.getByRole('option').filter({ hasText: 'مصطلح' })).toHaveText(/^التشغيل/);
  await page.context().close();

  // The hosting guide's check fell due on 1 March, nine days before.
  const english = await open(browser, 'hana', '/knowledge?view=library', { project: QLR });
  await english.getByRole('button', { name: 'Getting a hosting environment approved at Qamar Health Cluster' }).click();
  await expect(english.getByRole('dialog').getByText('Due for a check since 1 March')).toBeVisible();
  await expect(english.getByText(/^The next check is on/)).toHaveCount(0);
  await english.context().close();
});
