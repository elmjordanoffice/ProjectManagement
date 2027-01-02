import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, USERS, drawn, expectPage, holdReads, presetLook, signInAs, trpc } from './helpers';
import { panelOf, unfold } from './plan-pages';

/**
 * Who is on a project that is running (docs/delivery-and-agile.md section 4.5), on a desktop and on a 390-wide phone, on a
 * fresh database with the demo seed.
 * - Layla brings a vendor's company onto the project with somebody who won't sign in, gives them a task and writes down how
 *   sure they said they are.
 * - She adds a colleague who will sign in and gives them a task before they accept. They accept, and find it on their tasks.
 * - She looks for somebody on a task, finds that they aren't on the project yet, and adds them there: the task is theirs at once.
 * - She corrects a name, and takes back somebody she has just added.
 * - Maha, an administrator with no part in the project, still invites somebody by their address alone, and adds nobody.
 */

test.describe.configure({ mode: 'serial' });

test.beforeAll(() => {
  test.setTimeout(180_000);
  resetDatabase();
});

const BOOKING = 'Build appointment booking';
const TRAINING = 'Prepare the training materials';

async function open(browser: Browser, email: string, at: string | null, phone: boolean): Promise<Page> {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, email, at);
  return page;
}

/** Somebody's row among the people of their side. */
const rowOf = (page: Page, side: string, name: string) => page.getByRole('list', { name: side, exact: true }).getByRole('listitem').filter({ hasText: name });

/** Opens a task and gives it to one more person, by their name. */
async function give(page: Page, task: string, name: string): Promise<void> {
  const { tasks } = await trpc<{ tasks: { id: string; name: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
  await page.goto(`/run/tasks?task=${tasks.find((t) => t.name === task)!.id}`);
  await panelOf(page, task).getByRole('button', { name: /Press to change who does it|^Nobody has it yet$/ }).click();
  const who = page.getByRole('dialog', { name: 'Who does it' });
  await who.getByRole('button', { name: /^Someone else/ }).click();
  await who.getByRole('searchbox', { name: 'Find a name' }).fill(name);
  await who.getByRole('button', { name: `Give it to ${name}` }).click();
  await expect(who.getByRole('list', { name: 'Does it now' }).getByRole('button', { name: `Take ${name} off it` })).toBeVisible();
  await who.getByRole('button', { name: 'Back to the task' }).click();
}

for (const [where, phone, made] of [
  ['on a desktop', false, { company: 'Nakheel Networks', theirs: 'Zain Haddad', colleague: 'Nada Aziz', email: 'nada.aziz@sarab.example' }],
  ['on a phone', true, { company: 'Rimal Networks', theirs: 'Huda Salem', colleague: 'Majd Saleh', email: 'majd.saleh@sarab.example' }],
] as const) {
  test(`a vendor’s company comes onto the project ${where} with somebody who won’t sign in, who is given a task and has their word written down`, async ({ browser }) => {
    const page = await open(browser, USERS.layla.email, '/plan/team', phone);
    await expectPage(page, 'People');
    const add = async () => {
      await page.getByRole('button', { name: 'Add someone', exact: true }).click();
      const panel = page.getByRole('dialog', { name: 'Add someone' });
      // What isn't needed yet isn't asked: a company's name only once it is another company, an address only once they'll sign in.
      await expect(panel.getByRole('textbox')).toHaveCount(2);
      await panel.getByRole('textbox', { name: 'Name', exact: true }).fill(made.theirs);
      await panel.getByRole('textbox', { name: 'Job title' }).fill('Network engineer');
      await panel.getByRole('radio', { name: /^Another company/ }).click();
      await panel.getByRole('textbox', { name: 'The company’s name' }).fill(made.company);
      await expect(panel.getByRole('group', { name: 'What is the company here?' }).getByRole('button', { name: 'A vendor' })).toHaveAttribute('aria-pressed', 'true');
      await expect(panel.getByText('What they say is written down for them. You can invite them later.')).toBeVisible();
      await panel.getByRole('button', { name: 'Add them', exact: true }).click();
      await expect(panel).toHaveCount(0);
      await expect(rowOf(page, made.company, made.theirs)).toContainText(/Network engineer\s*Can’t sign in yet/);
    };
    await add();
    // Right after, it can be taken back: both of them go.
    await page.getByRole('button', { name: 'Undo', exact: true }).last().click();
    await expect(page.getByRole('heading', { name: made.company })).toHaveCount(0);
    await add();

    await give(page, BOOKING, made.theirs);
    const panel = panelOf(page, BOOKING);
    await panel.getByRole('button', { name: `Record ${made.theirs}’s answer` }).click();
    const record = panelOf(page, `Record ${made.theirs}’s answer`);
    await record.getByRole('group', { name: `How sure is ${made.theirs}?` }).getByRole('button', { name: /^Likely / }).click();
    await expect(record.getByText('Recorded today')).toBeVisible();
    await record.getByRole('button', { name: 'Back to the task' }).click();
    await unfold(panel, 'What was said');
    await expect(panel.getByRole('list', { name: 'What was said' }).getByText(/^Likely, told to Layla\sHaddad on 10\sMar$/).first()).toBeVisible();
    await page.context().close();
  });

  test(`a colleague is added ${where}, has a task before they accept, and finds it once they have`, async ({ browser }) => {
    const page = await open(browser, USERS.layla.email, '/plan/team', phone);
    await page.getByRole('button', { name: 'Add someone', exact: true }).click();
    const panel = page.getByRole('dialog', { name: 'Add someone' });
    await panel.getByRole('textbox', { name: 'Name', exact: true }).fill(made.colleague);
    await panel.getByRole('radio', { name: /^Sarab Systems/ }).click();
    await panel.getByRole('button', { name: 'Yes', exact: true }).click();
    // Pressed too soon, it goes to the field that is missing and takes nothing away.
    await panel.getByRole('button', { name: 'Add them and make the invitation' }).click({ force: true });
    await expect(panel.getByRole('textbox', { name: 'Work email' })).toBeFocused();
    await panel.getByRole('textbox', { name: 'Work email' }).fill(made.email);
    await expect(panel.getByRole('radio', { name: /^Team member/ })).toHaveAttribute('aria-checked', 'true');
    await panel.getByRole('button', { name: 'Add them and make the invitation' }).click();
    // It ends on the link, which is Layla's to send.
    const invitation = page.getByRole('dialog').filter({ hasText: 'Nobody has been told yet.' });
    const link = (await invitation.getByText(/\/invite\//).textContent())!.trim();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await give(page, TRAINING, made.colleague);
    await page.context().close();

    const theirs = await open(browser, made.email, new URL(link).pathname, phone);
    await theirs.getByRole('button', { name: 'Join the project' }).click();
    await expectPage(theirs, 'Today');
    await theirs.goto('/run/tasks?view=mine');
    await expect(theirs.getByRole('button', { name: TRAINING, exact: true })).toBeVisible();
    // They stand on Team once, with the account they came with.
    await theirs.goto('/plan/team');
    await expect(rowOf(theirs, 'Sarab Systems', made.colleague)).toHaveCount(1);
    await expect(rowOf(theirs, 'Sarab Systems', made.colleague)).toContainText(/Team member\s*You/);
    await theirs.context().close();
  });
}

test('somebody who isn’t on the project yet is added from the task they are to do, and has it at once', async ({ browser }) => {
  const page = await open(browser, USERS.layla.email, null, true);
  const { tasks } = await trpc<{ tasks: { id: string; name: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
  await page.goto(`/run/tasks?task=${tasks.find((t) => t.name === BOOKING)!.id}`);
  await panelOf(page, BOOKING).getByRole('button', { name: /Press to change who does it|^Nobody has it yet$/ }).click();
  const who = page.getByRole('dialog', { name: 'Who does it' });
  await who.getByRole('button', { name: /^Someone else/ }).click();
  await who.getByRole('searchbox', { name: 'Find a name' }).fill('Widad Barakat');
  await who.getByRole('button', { name: 'Someone who isn’t on the project yet' }).click();
  // The name they were looked for by is written already, and the way back leads to the task's own people.
  const adding = page.getByRole('dialog', { name: 'Add someone' });
  await expect(adding.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Widad Barakat');
  await adding.getByRole('radio', { name: /^Sarab Systems/ }).click();
  await adding.getByRole('button', { name: 'Add them', exact: true }).click();
  await expect(who.getByRole('list', { name: 'Does it now' }).getByRole('button', { name: 'Take Widad Barakat off it' })).toBeVisible();
  await page.context().close();
});

test('a name written wrongly is corrected, and so is a company’s; whoever has an account changes their own', async ({ browser }) => {
  const page = await open(browser, USERS.layla.email, '/plan/team', false);
  await rowOf(page, 'Nakheel Networks', 'Zain Haddad').getByRole('button', { name: 'Zain Haddad', exact: true }).click();
  await page.getByRole('dialog', { name: 'Zain Haddad' }).getByRole('button', { name: 'Correct the details of Zain Haddad' }).click();
  const correct = page.getByRole('dialog', { name: 'Correct their details' });
  await correct.getByRole('textbox', { name: 'Name', exact: true }).fill('Zein Haddad');
  await correct.getByRole('button', { name: 'Save', exact: true }).click();
  const facts = page.getByRole('dialog', { name: 'Zein Haddad' });
  await expect(facts).toBeVisible();
  // One word to change says one Undo, and it turns the name back.
  const undo = page.getByRole('button', { name: 'Undo', exact: true }).last();
  let arrive = await holdReads(page);
  await undo.click();
  const back = page.getByRole('dialog', { name: 'Zain Haddad' });
  await expect(back).toBeVisible();
  // Corrected again before the page has read either, it is kept: the last change to it was her own.
  await back.getByRole('button', { name: 'Correct the details of Zain Haddad' }).click();
  await correct.getByRole('textbox', { name: 'Job title' }).fill('Network lead');
  await correct.getByRole('button', { name: 'Save', exact: true }).click();
  arrive();
  await expect(back.getByText('Network lead')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await rowOf(page, 'Sarab Systems', 'Yousef Karim').getByRole('button', { name: 'Yousef Karim', exact: true }).click();
  await page.getByRole('dialog', { name: 'Yousef Karim' }).getByRole('button', { name: 'Correct the details of Yousef Karim' }).click();
  await expect(correct.getByText('They have an account, so their name and email are theirs to change.')).toBeVisible();
  await expect(correct.getByRole('textbox')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('link', { name: 'Open their page: Nakheel Networks', exact: true }).click();
  await expectPage(page, 'Nakheel Networks');
  await page.getByRole('button', { name: 'Change the company’s name: Nakheel Networks' }).click();
  const rename = page.getByRole('dialog', { name: 'Change the company’s name' });
  await rename.getByRole('textbox').fill('Bayan Hosting');
  await rename.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(rename.getByText('Another company here has this name.')).toBeVisible();
  await rename.getByRole('textbox').fill('Nakheel Data Networks');
  await rename.getByRole('button', { name: 'Save', exact: true }).click();
  await expectPage(page, 'Nakheel Data Networks');
  arrive = await holdReads(page);
  await undo.click();
  await expectPage(page, 'Nakheel Networks');
  await page.getByRole('button', { name: 'Change the company’s name: Nakheel Networks' }).click();
  await rename.getByRole('textbox').fill('Nakheel Data Centres');
  await rename.getByRole('button', { name: 'Save', exact: true }).click();
  arrive();
  await expect(rename).toHaveCount(0);
  await expectPage(page, 'Nakheel Data Centres');
  await page.context().close();
});

test('an administrator with no part in the project invites by an address alone, and adds nobody', async ({ browser }) => {
  const page = await open(browser, USERS.maha.email, '/plan/team?invite=1', false);
  const invite = page.getByRole('dialog', { name: 'Invite someone' });
  await invite.getByRole('textbox', { name: 'Work email' }).fill('rana.qasem@sarab.example');
  await invite.getByRole('radio', { name: /^Team member/ }).click();
  await invite.getByRole('button', { name: 'Make the invitation' }).click();
  await expect(page.getByRole('dialog', { name: 'rana.qasem@sarab.example' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Invited, not here yet' }).getByRole('listitem').filter({ hasText: 'rana.qasem@sarab.example' })).toContainText(drawn('Team member'));
  await expect(page.getByRole('button', { name: 'Add someone' })).toHaveCount(0);
  await page.context().close();
});
