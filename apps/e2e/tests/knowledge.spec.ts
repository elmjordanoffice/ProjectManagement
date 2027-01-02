import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { confirmRegisters, DEMO, drawn, expectAccessible, expectPage, heading, openSlip, presetLook, signInAs, spareOnToday, startRegisters, trpc, trpcStatus, USERS } from './helpers';
import { onProject } from './new-projects';
import { ensureKnowledge, GUIDE, L1, L1_RISK, L2, orgLessonIds } from './knowledge-fixture';

/**
 * Step 3h-b's journeys of lessons across the organisation and the Library (docs/knowledge-and-archive.md
 * section 21.3), on a database made afresh with the seed, Qamar lab results app as its fixture plays it,
 * and its knowledge (apps/server/scripts/knowledge.ts), on Wednesday 10 March 2027:
 *
 * - H12: Hana writes a lesson down on QLR with a cost, tags and "This project only"; QLR's Lessons shows L1 to
 *   L3 shared and L4 and the new one kept to the project.
 * - H13: Lina, who is not on QLR, opens Knowledge: how many lessons there are, which project and stage
 *   they came from, and L1's page with its source closed; Salma, a guest, is offered no Knowledge and a direct call is refused.
 * - H14: Layla's Qamar patient portal Today counts the lessons offered and leads to Knowledge, where they are answered; L1's page
 *   says why it fits, and "Make it a new risk" asks what could go wrong there and makes a draft risk of her words naming L1; "Not
 *   for this project" on L2 keeps it from being offered again; Plan's From other projects keeps both answers; Yousef's Today has no card.
 * - H15: a slip decided on the Qamar patient portal drafts a lesson whose words code wrote; confirming it
 *   asks who may learn from it, the whole organisation first, with what the organisation will read.
 * - H16: Hana adds one Library item of each kind; Lina reads them and changes nothing of Hana's; the
 *   guide reads "Due for a check" and Hana marks it still right.
 *
 * Each checks the accessibility of the screens section 21.3 names for it: Knowledge, a lesson, the
 * Library, its add form, From other projects, and Today with a lesson offered. They run in order, on one
 * database.
 */
// A journey goes through several people's pages: two minutes for the whole of it. Each check keeps its own ten seconds.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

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
  const page = await open(browser, 'hana', '/run/lessons', qlr);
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
  await expect(row('Ask for history screens before the design is approved.')).toContainText('Cost: SAR 22,000');
  // How the cost was worked out stands under the amount in the lesson itself.
  await row(L1).getByRole('button').first().click();
  const lesson = page.getByRole('dialog', { name: L1 });
  await expect(lesson.getByText('Cost', { exact: true })).toBeVisible();
  await expect(lesson.getByText('SAR 64,000', { exact: true })).toBeVisible();
  await expect(lesson.getByText('four weeks of the test environment and the team on standby', { exact: true })).toBeVisible();
  await page.context().close();
});

test('H13: Lina reads the organisation’s lessons, where they come from and L1 with its source closed; Salma is offered no Knowledge', async ({ browser }) => {
  const page = await open(browser, 'lina', '/');
  await page.getByRole('link', { name: 'Knowledge' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^3 lessons\s+from past projects$/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'We priced the results screen too low.' })).toHaveCount(0);
  await expectAccessible(page);
  // Which project they came from, and the stage they were recorded in, are counted, and a count shows its own.
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Lessons by project and stage' }).click();
  const by = page.getByRole('dialog', { name: 'Lessons by project and stage' });
  await expect(by.getByRole('list', { name: 'Projects' })).toHaveText(/3\s*Qamar lab results app/);
  await by.getByRole('list', { name: 'Stages' }).getByRole('button', { name: /Delivering/ }).click();
  await expect(by).toHaveCount(0);
  await expect(page).toHaveURL(/kind=lesson/);
  const lessons = page.getByRole('list', { name: 'Lessons', exact: true });
  await expect(lessons.getByRole('link')).toHaveCount(3);
  await expect(lessons).toContainText('SAR\u00a064,000 cost last time');
  await lessons.getByRole('link', { name: new RegExp(`^${L1}`) }).click();
  // The lesson itself first, then what it cost.
  await expect(page.getByRole('heading', { level: 1, name: L1.slice(0, -1) })).toBeVisible();
  await expect(page.getByText('SAR 64,000', { exact: true })).toBeVisible();
  await expect(page.getByText('cost last time', { exact: true })).toBeVisible();
  await expect(page.getByTestId('lesson-source-closed')).toHaveText('You aren’t on that project, so who wrote it, the people in it and its records aren’t shown.');
  await expect(page.getByText('Four weeks of the test environment and the team on standby', { exact: true })).toBeVisible();
  await expect(page.getByText('Hana Aziz')).toHaveCount(0);
  await expectAccessible(page);
  // The way back brings the list as it was left.
  await page.goBack();
  await expect(lessons.getByRole('link')).toHaveCount(3);
  // And what was looked for, however soon after the last letter something was opened.
  const find = page.getByRole('searchbox', { name: 'Find in Knowledge' });
  await find.fill('test environment');
  await page.getByRole('main').getByRole('link', { name: new RegExp(`^${L1}`) }).click();
  await expect(page.getByRole('heading', { level: 1, name: L1.slice(0, -1) })).toBeVisible();
  await page.goBack();
  await expect(find).toHaveValue('test environment');
  await expect(page).toHaveURL(/words=test/);
  await page.context().close();

  const salma = await open(browser, 'salma', '/knowledge');
  await expect(heading(salma, 'Knowledge is for members of the organisation.')).toBeVisible();
  await expect(salma.getByRole('link', { name: 'Knowledge' })).toHaveCount(0);
  expect(await trpcStatus(salma.request, 'lessons.organisation', {}, 'query')).toBe(403);
  expect(await trpcStatus(salma.request, 'knowledge.library', undefined, 'query')).toBe(403);
  await salma.context().close();
});

test('H14: Layla’s Today counts the lessons offered and opens them in Knowledge, L1 with why; "Make it a new risk" makes a draft risk naming it; L2 not for this project; Yousef is offered none', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today', DEMO.project);
  const main = page.getByRole('main');
  const lessons = spareOnToday(page, /^\d+ lessons? from an earlier project$/);
  const offered = parseInt((await lessons.textContent())!, 10);
  expect(offered).toBeGreaterThanOrEqual(2);
  await expectAccessible(page);
  await lessons.click();
  await expect(page).toHaveURL(/\/knowledge$/);
  await expect(heading(page, new RegExp(`^${offered} lessons fit\\s+this project$`))).toBeVisible();
  await expect(main.getByText('From Qamar lab results app, with the same client.')).toBeVisible();
  const offers = main.getByRole('list', { name: /^\d+ lessons? (fits?|used on) this project$/ }).getByRole('listitem');
  await expect(offers).toHaveCount(offered);
  await expectAccessible(page);

  // Decisions names the same ones, and leads there for the answer.
  await page.goto('/run/lessons?view=from-others');
  await expect(heading(page, new RegExp(`^${offered} lessons wait\\s+for an answer$`))).toBeVisible();
  const waits = main.getByRole('list', { name: 'To answer', exact: true }).getByRole('listitem');
  await expect(waits).toHaveCount(offered);
  await expect(waits.filter({ hasText: L1 })).toContainText('From Qamar lab results app');
  await expectAccessible(page);
  await main.getByRole('link', { name: 'Answer in Knowledge', exact: true }).click();
  await expect(page).toHaveURL(/\/knowledge$/);

  // L1's own page says why it fits.
  await offers.getByRole('link', { name: L1, exact: true }).click();
  await expect(heading(page, L1.slice(0, -1))).toBeVisible();
  await expect(main.getByText('Same client, Qamar Health Cluster.')).toBeVisible();
  const why = main.getByRole('list', { name: 'Why it fits this project', exact: true }).getByRole('listitem');
  await expect(why.filter({ hasText: 'The production environment is late because hosting is not approved' })).toContainText('Risk');
  // What happened in the other project isn't written down here as a risk: Layla says what may happen in this one.
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Make it a new risk' }).click();
  const panel = page.getByRole('dialog', { name: 'Make it a risk' });
  await expect(panel.getByText('What Qamar lab results app learned', { exact: true })).toBeVisible();
  const goesWrong = panel.getByRole('textbox', { name: 'What could go wrong?' });
  await expect(goesWrong).toHaveValue(`It could happen here too: ${L1}`);
  await expect(panel.getByRole('textbox', { name: 'What we’ll do about it' })).toHaveValue(/^Send the hosting form/);
  await expectAccessible(page);
  await goesWrong.fill(L1_RISK);
  await panel.getByRole('button', { name: 'Add the risk', exact: true }).click();
  await expect(main.getByText('A draft of the risk waits in Risks', { exact: true })).toBeVisible();
  await page.goto('/knowledge');
  const l2 = offers.filter({ hasText: L2 });
  await l2.getByRole('button', { name: 'Not for this project' }).click();
  await expect(l2.getByText('Not for this project', { exact: true })).toBeVisible();
  await expect(l2.getByRole('button', { name: 'Not for this project' })).toHaveCount(0);
  await expectAccessible(page);

  // Today asks for the ones left alone, or for none.
  await page.goto('/today');
  await expectPage(page, 'Today');
  await expect(lessons).toHaveCount(offered > 2 ? 1 : 0);
  if (offered > 2) await expect(lessons).toHaveText(new RegExp(`^${offered - 2}\\D`));

  // Decisions keeps every answer.
  await page.goto('/run/lessons?view=from-others');
  await expect(heading(page, offered > 2 ? /for an answer$/ : /^1 lesson used\s+on this project$/)).toBeVisible();
  const used = main.getByRole('list', { name: 'Used on this project', exact: true }).getByRole('listitem').filter({ hasText: L1 });
  await expect(used).toContainText('Made a draft risk');
  await expect(main.getByRole('list', { name: 'Not for this project', exact: true }).getByRole('listitem').filter({ hasText: L2 })).toBeVisible();
  await expectAccessible(page);

  // The risk names the lesson it came from, and L1's own page stays closed to Layla, who is not on QLR.
  await used.getByRole('link', { name: 'Open the risk' }).click();
  await expect(heading(page, L1_RISK)).toBeVisible();
  await expect(page.getByText('What Qamar lab results app learned', { exact: true })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: L1, exact: true }).click();
  await expect(page.getByTestId('lesson-source-closed')).toHaveText(/^You aren’t on that project/);
  await page.context().close();

  const yousef = await open(browser, 'yousef', '/today', DEMO.project);
  await expectPage(yousef, 'Today');
  await expect(yousef.getByRole('main')).not.toContainText(/lesson/i);
  expect((await trpc<{ canManage: boolean; offers: unknown[] }>(yousef.request, 'lessons.offers', { projectId: DEMO.project }, 'query')).offers).toEqual([]);
  await yousef.context().close();
});

test('H15: a slip decided drafts a lesson, confirmed with who may learn from it', async ({ browser }) => {
  const page = await open(browser, 'layla', '/run/lessons', DEMO.project);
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
  const draft = main.getByRole('list', { name: 'To confirm', exact: true }).getByRole('listitem').filter({ hasText: /Integration\scomplete\smoved\sfrom\s.*\sto\s9\sMay\s2027:\sThe\shospital’s\sinterface\sarrives\stwo\sweeks\slate\./ });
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
  const kinds = (p: Page) => p.getByRole('group', { name: 'What is kept here' });
  // Each by its name as it is heard: the words of a choice stand twice in the page, once unseen to keep the bolder ones' room.
  const holds = async (p: Page, names: string[]) => {
    const all = kinds(p).getByRole('button');
    await expect(all).toHaveCount(names.length);
    for (const [i, name] of names.entries()) await expect(all.nth(i)).toHaveAccessibleName(name);
  };
  await holds(page, ['Everything', 'Lessons 4', 'Guides 1', 'Terms 2', 'Contacts 1', 'Client questions 1', 'Template files 1', 'Due for a check 1']);
  await expectAccessible(page);
  const add = async (kind: string, fill: (p: Page) => Promise<void>) => {
    await page.goto(`/knowledge/library/new?kind=${kind}`);
    await fill(page);
    await page.getByRole('button', { name: 'Add it' }).click();
    await expect(page).toHaveURL(/\/knowledge\/library\/[0-9a-f-]{36}$/);
  };
  await add('guide', async (p) => {
    await expectAccessible(p);
    await p.getByLabel('Title').fill('Booking a clinic for training at Qamar Health Cluster');
    await p.getByLabel('How we do it').fill('Ask the clinic manager two weeks ahead.\n\n# What to send\n- The dates\n- The number of staff');
    // Its next check is typed as people write a date; what is no day keeps the button waiting and is said beside it.
    const check = p.getByRole('textbox', { name: 'Check it again on' });
    await check.fill('next spring');
    await expect(p.getByRole('button', { name: 'Add it' })).toHaveAccessibleDescription('Enter a date such as 24 March 2027.');
    await check.fill('24 March 2028');
  });
  await expect(page.getByText(/The next check is on 24\sMarch\s2028/)).toBeVisible();
  await add('term', async (p) => {
    // What is still needed is said beside the action, and the action waits for it.
    await expect(p.getByText('Needs the word in English, the word in Arabic and what it means')).toBeVisible();
    await p.getByLabel('In English').fill('Handover');
    await p.getByLabel('In Arabic').fill('التسليم');
    await p.getByLabel('What it means here').fill('The day the client takes the app over from us.');
  });
  await add('contact', async (p) => {
    await p.getByLabel('Name', { exact: true }).fill('Nadia Saeed');
    await p.getByLabel('Organisation', { exact: true }).fill('Qamar Health Cluster');
    await p.getByLabel('What to ask about').fill('Clinic staff training schedules.');
  });
  await add('client_question', async (p) => {
    await p.getByLabel('The question').fill('Can a family member see a patient’s results?');
    await p.getByLabel('The client').fill('Qamar Health Cluster');
    await p.getByLabel('Our usual answer').fill('Only when the patient adds them in the app.');
  });
  await add('template_file', async (p) => {
    const chooser = p.waitForEvent('filechooser');
    await p.getByRole('button', { name: /^Choose a file/ }).click();
    await (await chooser).setFiles({ name: 'Training sign-in sheet.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('sign-in sheet') });
    await expect(p.getByText(drawn('Training sign-in sheet.docx'))).toBeVisible();
    // It is named after its file until somebody names it.
    await expect(p.getByLabel('Title')).toHaveValue('Training sign-in sheet');
    await p.getByLabel('What it is for').fill('The sheet each trainee signs at a training session.');
  });
  await page.goto('/knowledge?view=library');
  await holds(page, ['Everything', 'Lessons 4', 'Guides 2', 'Terms 3', 'Contacts 2', 'Client questions 2', 'Template files 2', 'Due for a check 1']);
  await page.getByRole('list', { name: 'Guides' }).getByRole('button', { name: new RegExp(`^${GUIDE}`) }).click();
  const item = page.getByRole('dialog', { name: GUIDE });
  await expect(item.getByText('Is it still right?')).toBeVisible();
  await expectAccessible(page);
  await item.getByRole('button', { name: 'Still right' }).click();
  await expect(item.getByRole('button', { name: 'Still right' })).toHaveCount(0);
  await expect(item.getByText('The next check is on 10 March 2028')).toBeVisible();
  // A change is undone where it is said.
  await item.getByRole('button', { name: 'Change it' }).click();
  const change = page.getByRole('dialog', { name: 'Change it' });
  await change.getByLabel('Title').fill('Getting hosting approved');
  await change.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog', { name: 'Getting hosting approved' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(item).toBeVisible();
  await page.context().close();

  const lina = await open(browser, 'lina', '/knowledge?view=library');
  await expect(kinds(lina).getByRole('button').last()).toHaveAccessibleName('Template files 2');
  await lina.getByRole('list', { name: 'Guides' }).getByRole('button', { name: new RegExp(`^${GUIDE}`) }).click();
  const read = lina.getByRole('dialog', { name: GUIDE });
  await expect(read).toContainText("Send the hosting form to Qamar's IT security office in the first week of the project, not to the project sponsor.");
  // The guide's link to QLR's records reads closed to Lina, who is not on QLR; she changes nothing of Hana's, and asks her to check it.
  await expect(read.getByTestId('link-closed').first()).toHaveText('You aren’t on this project');
  for (const name of ['Change it', 'More', 'Still right']) await expect(read.getByRole('button', { name, exact: true })).toHaveCount(0);
  await read.getByRole('button', { name: 'Ask Hana to check it' }).click();
  await expect(read.getByText('You asked Hana to check it')).toBeVisible();
  await lina.context().close();

  // Hana's first page says so, and opens it at the question. Once she has answered, the line has gone.
  const asked = new RegExp(`to check in Knowledge: “.?${GUIDE}`);
  const hana = await open(browser, 'hana', '/today');
  await hana.getByRole('main').getByRole('link', { name: asked }).click();
  const answer = hana.getByRole('dialog', { name: GUIDE });
  await expect(answer.getByText('Is it still right?')).toBeVisible();
  await expect(answer).toContainText(/Lina.*\sasked\son\s10\sMarch/);
  await answer.getByRole('button', { name: 'Still right' }).click();
  await expect(answer.getByText('Is it still right?')).toHaveCount(0);
  await hana.goto('/today');
  await expect(hana.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  await expect(hana.getByRole('main').getByRole('link', { name: asked })).toHaveCount(0);
  await hana.context().close();
});
