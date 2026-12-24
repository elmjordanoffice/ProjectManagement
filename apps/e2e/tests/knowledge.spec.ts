import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { confirmRegisters, DEMO, expectAccessible, expectPage, heading, openSlip, presetLook, signInAs, spareOnToday, startRegisters, trpc, trpcStatus, USERS } from './helpers';
import { onProject } from './new-projects';
import { ensureKnowledge, GUIDE, L1, L2, orgLessonIds } from './knowledge-fixture';

/**
 * Step 3h-b's journeys of lessons across the organisation and the Library (docs/knowledge-and-archive.md
 * section 21.3), on a database made afresh with the seed, Qamar lab results app as its fixture plays it,
 * and its knowledge (apps/server/scripts/knowledge.ts), on Wednesday 10 March 2027:
 *
 * - H12: Hana writes a lesson down on QLR with a cost, tags and "This project only"; QLR's Lessons shows L1 to
 *   L3 shared and L4 and the new one kept to the project.
 * - H13: Lina, who is not on QLR, opens Knowledge: its sentence, the four stage bars, L1's page with "You
 *   are not on this project" on its source; Salma, a guest, is offered no Knowledge and a direct call is refused.
 * - H14: Layla's Qamar patient portal Today offers L1 with why; "Make it a risk" makes a draft risk
 *   naming L1; "Not for this project" on L2 keeps it from being offered again; Yousef's Today has no card.
 * - H15: a slip decided on the Qamar patient portal drafts a lesson whose words code wrote; confirming it
 *   asks who may learn from it, the whole organisation first, with what the organisation will read.
 * - H16: Hana adds one Library item of each kind; Lina reads them and changes nothing of Hana's; the
 *   guide reads "Due for a check" and Hana marks it still right.
 *
 * Each checks the accessibility of the screens section 21.3 names for it: Knowledge, a lesson, the
 * Library, its add form, From other projects, and Today with a lesson offered. They run in order, on one
 * database.
 */
test.describe.configure({ mode: 'serial' });

let qlr = '';

async function open(browser: Browser, who: keyof typeof USERS, at: string, project: string | null = null): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  if (project) await onProject(page, project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  qlr = await ensureKnowledge(page.request);
  // The Qamar patient portal's registers as its managers confirm them, so lessons can be matched against its records.
  await signInAs(page, USERS.layla.email, null);
  await startRegisters(page.request);
  await confirmRegisters(page.request, ['risks', 'assumptions', 'dependencies']);
  await ctx.close();
});

test('H12: Hana writes a lesson down with a cost, tags and "This project only", and QLR’s Lessons shows who may learn from each', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/decisions?view=lessons', qlr);
  await page.getByRole('main').getByRole('button', { name: 'Write a lesson', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Write a lesson' });
  await sheet.getByRole('textbox', { name: 'What should the next project know?' }).fill('Ask for history screens before the design is approved.');
  await sheet.getByRole('textbox', { name: 'What happened' }).fill('CR-2 added a results history screen after the design was approved.');
  // "The whole organisation" is chosen first, and what the organisation reads of it is said under it.
  const who = sheet.getByRole('group', { name: 'Who may learn from it?' });
  await expect(who.getByRole('button', { name: 'The whole organisation' })).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.getByText(/^Every member of the organisation reads it in Knowledge/)).toBeVisible();
  await who.getByRole('button', { name: 'This project only' }).click();
  await expect(sheet.getByText(/^Every member of the organisation reads it in Knowledge/)).toHaveCount(0);
  await sheet.getByRole('button', { name: 'What it cost, and more', exact: true }).click();
  await sheet.getByRole('group', { name: 'Cost or saving' }).getByRole('button', { name: 'Cost', exact: true }).click();
  await sheet.getByRole('textbox', { name: 'Amount' }).fill('22000');
  await sheet.getByRole('textbox', { name: 'Tags' }).fill('scope, change requests');
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Write a lesson', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const row = (title: string) => page.getByRole('list', { name: 'Written down', exact: true }).getByRole('listitem').filter({ hasText: title });
  for (const title of [L1, L2, 'Training clinic staff in groups of eight worked.']) await expect(row(title)).toContainText('Shared with the organisation');
  for (const title of ['We priced the results screen too low.', 'Ask for history screens before the design is approved.']) await expect(row(title)).toContainText('This project only');
  await expect(row('Ask for history screens before the design is approved.')).toContainText('Cost: SAR 22,000.00');
  // How the cost was worked out stands under the amount in the lesson itself.
  await row(L1).getByRole('button').first().click();
  const lesson = page.getByRole('dialog', { name: L1 });
  await expect(lesson.getByText('Cost: SAR 64,000.00', { exact: true })).toBeVisible();
  await expect(lesson.getByText('four weeks of the test environment and the team on standby', { exact: true })).toBeVisible();
  await page.context().close();
});

test('H13: Lina reads the organisation’s lessons, their four bars and L1 with its source closed; Salma is offered no Knowledge', async ({ browser }) => {
  const page = await open(browser, 'lina', '/');
  await page.getByRole('link', { name: 'Knowledge' }).click();
  await expect(page.getByTestId('knowledge-sentence')).toHaveText('3 lessons shared from 1 project; none added in the last 30 days.');
  await expect(page.getByRole('img', { name: /Most were recorded in the management stage|Recorded across the stages/ }).or(page.getByRole('group', { name: /Most were recorded in the management stage|Recorded across the stages/ }))).toBeVisible();
  await expect(page.getByRole('button', { name: /^We priced the results screen too low/ })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('button', { name: new RegExp(`^${L1}`) }).click();
  await expect(page.getByRole('heading', { level: 1, name: L1 })).toBeVisible();
  await expect(page.getByTestId('lesson-source-closed')).toHaveText('You are not on this project');
  // The amount, then how it was worked out on a line of its own.
  await expect(page.getByText('Cost: SAR 64,000.00', { exact: true })).toBeVisible();
  await expect(page.getByText('four weeks of the test environment and the team on standby', { exact: true })).toBeVisible();
  await expect(page.getByText('Hana Aziz')).toHaveCount(0);
  await expectAccessible(page);
  await page.context().close();

  const salma = await open(browser, 'salma', '/knowledge');
  await expect(salma.getByText('Knowledge is for members of the organisation.')).toBeVisible();
  await expect(salma.getByRole('link', { name: 'Knowledge' })).toHaveCount(0);
  expect(await trpcStatus(salma.request, 'lessons.organisation', {}, 'query')).toBe(403);
  expect(await trpcStatus(salma.request, 'knowledge.library', undefined, 'query')).toBe(403);
  await salma.context().close();
});

test('H14: Layla’s Today counts the lessons offered and opens them, L1 with why; "Make it a risk" makes a draft risk naming it; L2 not for this project; Yousef is offered none', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today', DEMO.project);
  const lessons = spareOnToday(page, /^\d+ lessons? from an earlier project$/);
  const offered = parseInt((await lessons.textContent())!, 10);
  expect(offered).toBeGreaterThanOrEqual(2);
  await expectAccessible(page);
  await lessons.click();
  await expect(page).toHaveURL(/\/plan\/decisions\?view=from-others$/);
  await expect(heading(page, /fit\s+this project$/)).toBeVisible();
  const offers = page.getByRole('main').getByRole('list', { name: 'Lessons that fit', exact: true }).getByRole('listitem');
  const card = offers.filter({ hasText: L1 });
  await expect(card).toContainText('From Qamar lab results app');
  await expect(card.getByText('Same client, Qamar Health Cluster.')).toBeVisible();
  await expect(card.getByText('Mentions hosting, like the risk “The production environment is late because hosting is not approved”.')).toBeVisible();
  await card.getByRole('button', { name: 'Make it a risk' }).click();
  await expect(card).toContainText('Made a draft risk');
  const l2 = offers.filter({ hasText: L2 });
  await l2.getByRole('button', { name: 'Not for this project' }).click();
  await expect(l2.getByText('Not for this project', { exact: true })).toBeVisible();
  await expectAccessible(page);

  // Today asks for the ones left alone, or for none.
  await page.goto('/today');
  await expectPage(page, 'Today');
  await expect(lessons).toHaveCount(offered > 2 ? 1 : 0);
  if (offered > 2) await expect(lessons).toHaveText(new RegExp(`^${offered - 2}\\D`));
  await page.goto('/plan/decisions?view=from-others');

  // The risk names the lesson it came from, and L1's own page stays closed to Layla, who is not on QLR.
  await page.getByRole('main').getByRole('listitem').filter({ hasText: L1 }).getByRole('link', { name: 'Open the risk' }).click();
  const risk = page.getByRole('dialog');
  await expect(risk.getByTestId('risk-origin')).toContainText(L1);
  await risk.getByTestId('risk-origin').getByRole('link').click();
  await expect(page.getByTestId('lesson-source-closed')).toHaveText('You are not on this project');
  await page.context().close();

  const yousef = await open(browser, 'yousef', '/today', DEMO.project);
  await expectPage(yousef, 'Today');
  await expect(yousef.getByRole('main')).not.toContainText(/lesson/i);
  expect((await trpc<{ canManage: boolean; offers: unknown[] }>(yousef.request, 'lessons.offers', { projectId: DEMO.project }, 'query')).offers).toEqual([]);
  await yousef.context().close();
});

test('H15: a slip decided drafts a lesson, confirmed with who may learn from it', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/decisions?view=lessons', DEMO.project);
  const slip = await openSlip(page.request);
  const got = await trpc<{ decision: { version: number } }>(page.request, 'decisions.get', { projectId: DEMO.project, id: slip }, 'query');
  await trpc(
    page.request,
    'decisions.decide',
    { id: slip, version: got.decision.version, optionId: 'move_date', reason: 'The hospital’s interface arrives two weeks late.', agreedWith: [], lookBackOn: null, newDueOn: '2027-05-09', language: 'en' },
    'mutation',
  );
  await page.reload();
  const main = page.getByRole('main');
  const draft = main.getByRole('list', { name: 'To confirm', exact: true }).getByRole('listitem').filter({ hasText: /Integration complete moved from .* to 9 May 2027: The hospital’s interface arrives two weeks late\./ });
  await expect(draft).toBeVisible();
  await draft.getByRole('button', { name: /^Confirm it/ }).click();
  const scope = page.getByRole('dialog', { name: 'Confirm the lesson' });
  await expect(scope.getByRole('group', { name: 'Who may learn from it?' }).getByRole('button', { name: 'The whole organisation' })).toHaveAttribute('aria-pressed', 'true');
  await expect(scope).toContainText('Integration complete moved from');
  await expectAccessible(page);
  await scope.getByRole('button', { name: 'Confirm the lesson', exact: true }).click();
  await expect(scope).toHaveCount(0);
  await expect(main.getByRole('list', { name: 'Written down', exact: true }).getByRole('listitem').filter({ hasText: /Integration complete moved from/ })).toContainText('Shared with the organisation');
  // The organisation now reads it too.
  const ids = await orgLessonIds(page.request);
  expect([...ids.keys()].some((t) => t.startsWith('Integration complete moved from'))).toBe(true);
  await page.context().close();
});

test('H16: Hana adds one Library item of each kind; Lina reads them and changes none; the guide is due for a check until Hana marks it still right', async ({ browser }) => {
  const page = await open(browser, 'hana', '/knowledge?view=library');
  await expect(page.getByTestId('library-sentence')).toHaveText('1 guide, 2 terms, 1 contact, 1 client question and 1 template file; 1 due for a check.');
  await expectAccessible(page);
  const add = async (kind: string, fill: (p: Page) => Promise<void>) => {
    await page.goto(`/knowledge/library/new?kind=${kind}`);
    await fill(page);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL(/\/knowledge\/library\/[0-9a-f-]{36}$/);
  };
  await add('guide', async (p) => {
    await expectAccessible(p);
    await p.getByLabel('Title').fill('Booking a clinic for training at Qamar Health Cluster');
    await p.getByLabel('How we do it').fill('Ask the clinic manager two weeks ahead.\n\n# What to send\n- The dates\n- The number of staff');
  });
  await add('term', async (p) => {
    await p.getByLabel('In English').fill('Handover');
    await p.getByLabel('In Arabic').fill('التسليم');
    await p.getByLabel('What it means here').fill('The day the client takes the app over from us.');
  });
  await add('contact', async (p) => {
    await p.getByLabel('Name').fill('Nadia Saeed');
    await p.getByLabel('Organisation', { exact: true }).fill('Qamar Health Cluster');
    await p.getByLabel('Ask them about').fill('Clinic staff training schedules.');
  });
  await add('client_question', async (p) => {
    await p.getByLabel('Question').fill('Can a family member see a patient’s results?');
    await p.getByLabel('Client').fill('Qamar Health Cluster');
    await p.getByLabel('Our usual answer').fill('Only when the patient adds them in the app.');
  });
  await add('template_file', async (p) => {
    const chooser = p.waitForEvent('filechooser');
    await p.getByRole('button', { name: 'Choose a file' }).click();
    await (await chooser).setFiles({ name: 'Training sign-in sheet.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('sign-in sheet') });
    await expect(p.getByText('Training sign-in sheet.docx')).toBeVisible();
    await p.getByLabel('Description').fill('The sheet each trainee signs at a training session.');
  });
  await page.goto('/knowledge?view=library');
  await expect(page.getByTestId('library-sentence')).toHaveText('2 guides, 3 terms, 2 contacts, 2 client questions and 2 template files; 1 due for a check.');
  await page.getByRole('button', { name: new RegExp(`^${GUIDE}`) }).click();
  await expect(page.getByText('Due for a check').first()).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Still right' }).click();
  await expect(page.getByRole('button', { name: 'Still right' })).toHaveCount(0);
  await expect(page.getByText('Review on 10 March 2028')).toBeVisible();
  await page.context().close();

  const lina = await open(browser, 'lina', '/knowledge?view=library');
  await expect(lina.getByTestId('library-sentence')).toHaveText('2 guides, 3 terms, 2 contacts, 2 client questions and 2 template files; none due for a check.');
  await lina.getByRole('button', { name: new RegExp(`^${GUIDE}`) }).click();
  await expect(lina.getByTestId('item-answer')).toHaveText("Send the hosting form to Qamar's IT security office in the first week of the project, not to the project sponsor.");
  // The guide's link to QLR's records reads closed to Lina, who is not on QLR; she changes nothing of Hana's.
  await expect(lina.getByTestId('link-closed').first()).toHaveText('You are not on this project');
  for (const name of ['Edit', 'Retire', 'Hand it on to', 'Still right']) await expect(lina.getByRole('button', { name })).toHaveCount(0);
  await lina.context().close();
});
