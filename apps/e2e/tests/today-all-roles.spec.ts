import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, expectAccessible, expectPage, heading, mainNav, presetLook, projectButton, signInAs, trpc, USERS, tile, darkTile, leads, projectsTile, openPrivate } from './helpers';
import { ensureBenefits } from './benefits-fixture';
import { readWhatWasGiven } from './given';
import { onProject } from './new-projects';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * Journey T2, one Today across a person's projects by role (docs/one-today.md sections 1 and 11.3), on a
 * database made afresh with the seed, Wadi Ghaim refill app and Qamar lab results app with its knowledge
 * and benefits, on Wednesday 10 March 2027: Hana Aziz's mixed roles, a co-manager's lines on QPP and WGR
 * and a project manager's on QLR; Yousef Karim's answer in place, which QPP's own Today then counts no
 * longer; “Not this week” for a team member, the sponsor and a client's representative; Omar Saleh's questions across his projects, answered in place; and Salma Rahman's rows, her
 * side's only: a review that waits for our late work asks nothing of her until that work is done.
 */
test.describe.configure({ mode: 'serial' });

async function open(browser: Browser, who: keyof typeof USERS, path: string | null): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS[who].email, path);
  return page;
}

async function allReady(page: Page) {
  await expect(page).toHaveURL(/\/today\/all$/);
  // The page is headed by how many things need the person, once each of their projects has answered.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
  await expectPage(page, 'All my projects');
  await expect(projectsTile(page, /^Your \w+ projects$/).getByRole('button').first()).toBeVisible({ timeout: 30_000 });
  const more = page.getByRole('main').getByRole('button', { name: /^\d+ more$/ });
  if (await more.count()) await more.click();
}

/**
 * What needs the person, whichever project it stands on: the first in the dark tile, then a row for each of the others in the
 * list beside it. Only the first of them show until the rest are asked for.
 */
const rowsOf = (page: Page) =>
  darkTile(page).or(
    page
      .getByRole('main')
      .getByRole('list', { name: /more things? needs? you$/ })
      .locator(':scope > [role="listitem"]'),
  );

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await ensureWadiGhaim(page.request);
  await ensureBenefits(page.request);
  await ctx.close();
});

test('T2: Hana’s QPP and WGR lines are a co-manager’s, her QLR lines a project manager’s', async ({ browser }) => {
  const page = await open(browser, 'hana', '/today/all');
  await allReady(page);
  // The decisions she may look back on are on QPP, where she is co-manager, and on QLR, which she manages.
  await expect(rowsOf(page).filter({ hasText: 'How did a decision turn out?' })).toHaveText([/Decided 14\sSeptember\s2026.*Qamar lab results app/, /Decided 24\sFebruary.*Qamar patient portal/]);
  // What only a project manager reads is her own on QLR alone: no prompt about a person and no private review of the others.
  const own = (await openPrivate(page)).getByRole('listitem').filter({ hasText: /Your private review is ready|Prompts about people/ });
  await expect(own.first()).toBeVisible();
  await expect(own.filter({ hasText: 'Your private review is ready' }).first()).toBeVisible();
  for (const line of await own.all()) await expect(line).toContainText('Qamar lab results app');
  // A QLR row opens as its project manager.
  await own.filter({ hasText: 'Your private review is ready' }).first().getByRole('button').click();
  await expect(page).toHaveURL(/\/today\/review/);
  await expect(projectButton(page, 'Qamar lab results app')).toBeVisible();
  await page.context().close();
});

/** The id of a piece of the Qamar patient portal's plan, as Layla reads it. */
async function taskId(layla: Page, name: string): Promise<string> {
  const { tasks } = await trpc<{ tasks: { id: string; name: string }[] }>(layla.request, 'plan.get', { projectId: DEMO.project }, 'query');
  return tasks.find((t) => t.name === name)!.id;
}

test('T2: “Not this week” lets Yousef’s late work go from what needs him until Layla asks about it', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/today/all');
  await allReady(layla);
  const sdd = 'Write the solution design document';
  const yousef = await open(browser, 'yousef', '/today');
  const own = yousef.getByRole('main');
  await expect(leads(yousef, /^\d+ commitments wait on your late task$/)).toBeVisible();
  await expect(mainNav(yousef).getByRole('link', { name: 'Today, 1 thing needs you', exact: true })).toBeVisible();
  await own.getByRole('button', { name: 'Not this week', exact: true }).click();
  // It says so in its place, with the way back, and needs nobody. Undo asks again.
  await expect(mainNav(yousef).getByRole('link', { name: 'Today', exact: true })).toBeVisible();
  await own.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(mainNav(yousef).getByRole('link', { name: 'Today, 1 thing needs you', exact: true })).toBeVisible();
  await own.getByRole('button', { name: 'Not this week', exact: true }).click();
  await expect(mainNav(yousef).getByRole('link', { name: 'Today', exact: true })).toBeVisible();
  // The page no longer leads with it, and doesn't say that nothing is due: it stands in what comes next, as late as it is.
  await yousef.reload();
  await expect(darkTile(yousef)).toHaveCount(0);
  await expect(yousef.getByRole('main').getByText(/things? needs? you/)).toHaveCount(0);
  const row = tile(yousef, 'Next for you').getByRole('listitem').filter({ hasText: sdd });
  await expect(row).toContainText('24 days late');
  await expectAccessible(yousef);
  // Layla's question is something new in it, so it is back.
  await layla.goto(`/tasks?task=${await taskId(layla, sdd)}`);
  const work = layla.getByRole('dialog', { name: sdd, exact: true });
  await expect(work.getByRole('button', { name: 'Yousef Karim. Press to change who does it', exact: true })).toBeVisible();
  const asks = work.getByRole('button', { name: 'Ask for a date', exact: true });
  await asks.click();
  await expect(work.getByText('Asked today for a date', { exact: true })).toBeVisible();
  await yousef.reload();
  await expect(own.getByText('Layla asked today', { exact: true })).toBeVisible();
  // Taken back, it was never asked, and his work waits as he left it.
  await work.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(asks).toBeVisible();
  await yousef.reload();
  await expect(row).toContainText('24 days late');
  await expect(own.getByText('Layla asked today', { exact: true })).toHaveCount(0);
  await asks.click();
  await expect(work.getByText('Asked today for a date', { exact: true })).toBeVisible();
  await yousef.reload();
  await expect(leads(yousef, /^\d+ commitments wait on your late task$/)).toBeVisible();
  await expect(own.getByText('Layla asked today', { exact: true })).toBeVisible();
  await expect(mainNav(yousef).getByRole('link', { name: 'Today, 1 thing needs you', exact: true })).toBeVisible();
  await yousef.context().close();
  await layla.context().close();
});

test('T2: “Not this week” lets Omar’s question go from what needs him until Layla reminds him', async ({ browser }) => {
  const layla = await open(browser, 'layla', null);
  const omar = await open(browser, 'omar', `/sponsor?project=${DEMO.project}`);
  const his = omar.getByRole('main');
  await expect(heading(omar, '2 things need you')).toBeVisible();
  // One question is asked at a time: this one waits beside it with why and by when, and a press brings it up.
  const waits = tile(omar, 'A decision to make');
  await expect(waits).toContainText('By 24 March');
  await waits.getByRole('button', { name: /^Give your decision: Ask Qamar for the interface specification/ }).click();
  await darkTile(omar)
    .getByRole('button', { name: /^Not this week: Ask Qamar for the interface specification/ })
    .click();
  await expect(heading(omar, '1 thing needs you')).toBeVisible();
  await expect(his.getByText(/^Not this week: Ask Qamar for the interface specification/)).toBeVisible();
  await omar.reload();
  await expect(heading(omar, '1 thing needs you')).toBeVisible();
  await expect(darkTile(omar).getByRole('heading', { name: /^Add a second developer/ })).toBeVisible();
  await expect(waits).toHaveCount(0);
  await expect(his.getByRole('button', { name: /Ask Qamar for the interface specification/ })).toHaveCount(0);
  const { decisions } = await trpc<{ decisions: { id: string; question: string }[] }>(layla.request, 'decisions.list', { projectId: DEMO.project }, 'query');
  await trpc(layla.request, 'decisions.remind', { id: decisions.find((d) => d.question.startsWith('Ask Qamar for the interface specification'))!.id, on: true }, 'mutation');
  await omar.reload();
  await expect(heading(omar, '2 things need you')).toBeVisible();
  await waits.getByRole('button', { name: /^Give your decision: Ask Qamar for the interface specification/ }).click();
  await expect(darkTile(omar)).toContainText('Reminded 10 March');
  await omar.context().close();
  await layla.context().close();
});

test('T2: Yousef says when his late work will be done, over the list, and QPP’s own Today counts one thing fewer too', async ({ browser }) => {
  const page = await open(browser, 'yousef', '/');
  await allReady(page);
  const said = heading(page, /^\d+ things need you on two projects$/);
  const before = Number((await said.innerText()).match(/^(\d+)/)![1]);
  await expect(rowsOf(page)).toHaveCount(before);
  await rowsOf(page).first().getByRole('button', { name: 'Say when it will be done: Write the solution design document' }).click();
  // Past its due date, it is asked when it will be done and how far it is (UX-14).
  const panel = page.getByRole('dialog', { name: 'Write the solution design document' });
  await panel.getByRole('radio', { name: 'Tuesday, 16 March 2027' }).click();
  await panel.getByRole('button', { name: 'Send to Layla', exact: true }).click();
  // The page stays All my projects, and the row says what was sent.
  await expect(page).toHaveURL(/\/today\/all$/);
  await expect(rowsOf(page).filter({ hasText: 'Write the solution design document' })).toContainText('Layla has your answer');
  await expect(heading(page, new RegExp(`^${before - 1} things? needs? you on `))).toBeVisible();
  await expect(mainNav(page).getByRole('link', { name: new RegExp(`^Today, ${before - 1} things? needs? you$`) })).toBeVisible();
  // QPP's own Today has nothing late of his left to ask about.
  await projectButton(page, 'All my projects').click();
  await page.getByRole('menuitemradio', { name: /^Qamar patient portal/ }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expectPage(page, 'Today');
  await expect(heading(page, 'Nothing needs you today')).toBeVisible();
  await expect(mainNav(page).getByRole('link', { name: 'Today', exact: true })).toBeVisible();
  await page.context().close();
});

test('T2: Omar’s Today holds the questions across his projects, the earliest first, answered over the list', async ({ browser }) => {
  const page = await open(browser, 'omar', '/');
  await expect(page).toHaveURL(/\/sponsor$/);
  await expectPage(page, 'All my projects');
  await expect(heading(page, '2 things need you on one project')).toBeVisible();
  const rows = rowsOf(page);
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('Qamar patient portal');
  await expect(rows.nth(0)).toContainText(/15\sMar/);
  await expect(rows.nth(0)).toContainText('Add a second developer');
  await expect(rows.nth(1)).toContainText('Ask Qamar for the interface specification');
  await expect(rows.nth(1)).toContainText('Qamar patient portal');
  await expect(rows.nth(1)).toContainText(/24\sMar/);
  await expectAccessible(page);
  // The answer is given here, over the list. An approval goes without a reason; a decline asks for one.
  await rows.nth(0).getByRole('button', { name: /^Give your answer/ }).click();
  const panel = page.getByRole('dialog', { name: /^Add a second developer/ });
  const send = panel.getByRole('button', { name: /^Send to Layla/ });
  await panel.getByRole('button', { name: 'Decline', exact: true }).click();
  await expect(send).toBeDisabled();
  await panel.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(panel.getByRole('textbox', { name: 'Add a note (optional)' })).toHaveValue('');
  await send.click();
  await expect(page.getByRole('main').getByText('Approved. Sent to Layla', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/sponsor$/);
  await expect(heading(page, 'One thing needs you on one project')).toBeVisible();
  await page.keyboard.press('Escape');
  // Each of his projects opens on its own page.
  await projectsTile(page, 'Your three projects').getByRole('button', { name: /^Qamar patient portal: / }).click();
  await expect(page).toHaveURL(/\/sponsor\?project=/);
  await expect(heading(page, '1 thing needs you')).toBeVisible();
  await page.context().close();
});

test('T2: what needs Salma is her side’s, on QPP and QLR, and nothing is asked of her until our deliveries are in', async ({ browser }) => {
  const page = await open(browser, 'salma', '/');
  await allReady(page);
  // She was given two papers on QLR and has opened neither, so they are for her to read, until she has.
  await expect(heading(page, '2 things need you on one project')).toBeVisible();
  for (const what of ['A new payment request for you to read', 'A new report for you to read']) {
    await readWhatWasGiven(page, what);
    await allReady(page);
  }
  // Her side's review waits for two late tasks of ours, so nothing else is asked of her, and nothing says that ours are late.
  await expect(heading(page, 'Nothing needs you on any project')).toBeVisible();
  await expect(rowsOf(page)).toHaveCount(0);
  await expect(page.getByRole('main')).not.toContainText(/late|risk|pace|Yousef Karim|Dana Yassin/i);
  // Once both are done the review can start, and it is the one thing that needs her.
  const layla = await open(browser, 'layla', '/today/all');
  for (const name of ['Write the solution design document', 'UX design and clickable prototype']) {
    const { tasks } = await trpc<{ tasks: { id: string; name: string; version: number }[] }>(layla.request, 'plan.get', { projectId: DEMO.project }, 'query');
    const { id, version } = tasks.find((t) => t.name === name)!;
    await trpc(layla.request, 'tasks.updateProgress', { taskId: id, version, status: 'done', percent: 100 }, 'mutation');
  }
  await layla.context().close();
  await page.reload();
  await allReady(page);
  await expect(heading(page, 'One thing needs you on one project')).toBeVisible();
  await expect(rowsOf(page)).toHaveCount(1);
  const row = rowsOf(page).first();
  await expect(row).toContainText('10 days late');
  await expect(row).toContainText('Qamar patient portal');
  await expect(row).toContainText('Client review of the design');
  // It is her own side's work, so its row opens that project's Today, where she says when it will be done.
  await row.getByRole('button').first().click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();
  await expect(leads(page, '10 days late')).toBeVisible();
  await expect(darkTile(page).getByRole('heading', { name: 'Client review of the design', exact: true })).toBeVisible();
  await darkTile(page).getByRole('button', { name: 'Say when it will be done', exact: true }).click();
  const asked = page.getByRole('dialog');
  await expect(asked.getByRole('radiogroup', { name: 'The day it will be done' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(asked).toHaveCount(0);
  // Put off, it no longer leads there or needs her, and what comes next does.
  await darkTile(page).getByRole('button', { name: 'Not this week', exact: true }).click();
  await expect(page.getByRole('main').getByText('Not this week: Client review of the design', { exact: true })).toBeVisible();
  await expect(mainNav(page).getByRole('link', { name: 'Today', exact: true })).toBeVisible();
  await page.reload();
  await expect(heading(page, 'Nothing needs you today')).toBeVisible();
  await expect(tile(page, /^74 days to the next date/)).toContainText(/23\sMay/);
  await expect(mainNav(page).getByRole('link', { name: 'Today', exact: true })).toBeVisible();
  await page.context().close();
});

for (const locale of ['en', 'ar'] as const)
  test(`an administrator with no part in the project reads its status, what the portfolio says of it and who to ask, and no reason (${locale})`, async ({ browser }) => {
    const en = locale === 'en';
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await presetLook(page, locale, 'light');
    await signInAs(page, USERS.maha.email, null);
    await onProject(page, DEMO.project);
    await page.goto('/today');
    await expect(heading(page, en ? 'At risk since 8 March' : /^معرّض للخطر منذ 8\sمارس$/)).toBeVisible({ timeout: 30_000 });
    // Why isn't theirs to read, and no reason is offered: the way to it is a message to the project manager. What the portfolio
    // tells them of any project stands here too, how much is past its date and the day it goes live, with none of it named.
    const status = tile(page, en ? 'Status' : 'الحالة');
    await expect(status).toContainText(en ? /\d+ commitments are past their dates/ : /فات موعد/);
    await expect(status.getByRole('button', { name: en ? 'Message Layla Haddad' : /^رسالة إلى .*Layla Haddad/ })).toBeVisible();
    await expect(tile(page, en ? 'Go-live' : 'التشغيل')).toContainText(en ? /days late\s*at the pace so far.*31\sAug,\scontract/s : /من التأخير\s*بالوتيرة الحالية.*31\sأغسطس،\sالعقد/s);
    const kept = en ? /Solution design|Client review|Why it’s|likely|if the rest goes to plan|Last changed/i : /Solution design|Client review|سبب الحالة|المتوقَّع|وفق الخطة|آخر تغيير/;
    await expect(page.getByRole('main')).not.toContainText(kept);
    await expectAccessible(page);
    // What it opens is the rule, by its own name, and no word of this project's work.
    const rule = en ? 'How this status is set' : 'كيف تُحدَّد هذه الحالة';
    await status.getByRole('button', { name: rule, exact: true }).click();
    const panel = page.getByRole('dialog', { name: rule });
    await expect(panel).toContainText(en ? 'Nobody chooses it.' : 'ولا يختارها أحد');
    // The rule speaks of go-live once, for any project; this one's day is not among its words.
    await expect(panel).not.toContainText(en ? /Solution design|Go-\u2060?live|Why it’s|no milestone|31\sAug|December 2027|September 2027/ : /Solution design|(?<!يوصل إلى )التشغيل|سبب الحالة|لا يحمل أي مَعلَم|31\sأغسطس|ديسمبر 2027|سبتمبر 2027/);
    await page.context().close();
  });
