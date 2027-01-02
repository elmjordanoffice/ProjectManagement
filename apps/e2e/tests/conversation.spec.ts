import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { E2E_DB, SERVER_ENV } from '../server-env';
import { answerTo, confirmRegisters, DEMO, USERS, expectAccessible, expectPage, heading, mainNav, openFromSidebar, presetLook, said, signedIn, signInAs, startRegisters, tile, todayLink, trpc } from './helpers';

/**
 * The team's conversation on the Qamar patient portal (docs/conversation.md section 14.3: CV1 to CV3, CV5 and CV6), on
 * Wednesday 10 March 2027. The file makes the database afresh and plays the channel's ten messages through the server's
 * fixture script. Deputy answers from the hand-written fixture. The journeys run in order, each on what the one before leaves:
 * what is new for each person on their own Today, writing and answering, a message that doesn't go, what Deputy found, a promise
 * put into the plan from a phone, what was said elsewhere, and what was recorded.
 */
test.describe.configure({ mode: 'serial' });

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const PHONE = { width: 390, height: 844 };
/** Where a message names a record, its words hold this and the record's title is read in its place. */
const RECORD_MARK = '\uFFFC';
const PROMISE = 'Section 5 is half written. I will send the interface list by Thursday.';
/** The sentence of it that holds the promise, which is all that the commitment made from it quotes. */
const QUOTED = 'I will send the interface list by Thursday.';
const ANNOUNCED = 'The design review has not started. Until the solution design document is complete, please send no draft of it to Qamar.';

/** A new browser signed in as someone, opened at a path. */
async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { phone?: boolean; locale?: 'en' | 'ar'; appearance?: 'light' | 'dark' } = {}): Promise<Page> {
  const ctx = await browser.newContext({ viewport: opts.phone ? PHONE : { width: 1440, height: 900 }, hasTouch: !!opts.phone, colorScheme: opts.appearance ?? 'light', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, opts.locale ?? 'en', opts.appearance ?? 'light');
  await signInAs(page, USERS[who].email, at);
  return page;
}

const message = (page: Page, words: string): Locator => page.getByRole('article').filter({ hasText: words });
/** Yousef's own message with the promise. Hana's answer under it repeats its words. */
const promised = (page: Page): Locator => page.getByRole('article', { name: /^\u2068?Yousef Karim/ }).filter({ hasText: PROMISE });
const box = (page: Page): Locator => page.getByRole('combobox', { name: 'Write to the team' });

test.beforeAll(() => {
  test.setTimeout(300_000);
  resetDatabase();
  execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/fixture-conversation.ts', 'qpp'], { cwd: root, env: { ...process.env, ...SERVER_ENV, PG_DATABASE: E2E_DB }, stdio: 'inherit' });
});

test('CV2: Yousef reads the announcement on their own Today until they say they have it, and Layla’s Today leads to the message that names them', async ({ browser }) => {
  const yousef = await open(browser, 'yousef', '/today');
  const announced = yousef.getByRole('region', { name: 'Announcement' });
  await expect(announced).toContainText(`Layla Haddad, until 14 March`);
  await expect(announced).toContainText(ANNOUNCED);
  // Neither the announcement nor the conversation is one of the things that need them.
  await expect(heading(yousef, '1 thing needs you')).toBeVisible();
  await expect(todayLink(mainNav(yousef))).toHaveAccessibleName('Today, 1 thing needs you');
  await expect(tile(yousef, 'In the conversation').getByRole('link', { name: /message mentions you/ })).toBeVisible();
  await announced.getByRole('button', { name: 'Got it' }).click();
  await expect(announced).toHaveCount(0);
  await yousef.reload();
  await expect(heading(yousef, '1 thing needs you')).toBeVisible();
  await expect(tile(yousef, 'In the conversation')).toBeVisible();
  await expect(announced).toHaveCount(0);
  // In the channel it is one line now, which goes to the message.
  await openFromSidebar(yousef, 'Run', 'Conversation');
  await expect(yousef.getByRole('button', { name: /^Announcement until 14 March/ })).toBeVisible();
  await expect(yousef.getByRole('button', { name: 'Got it' })).toHaveCount(0);
  await yousef.context().close();

  // It is Layla's own announcement, so their page doesn't hold it. A message names them, and reading it takes the line away.
  const layla = await open(browser, 'layla', '/today');
  const mention = tile(layla, 'When you have time').getByRole('link', { name: /message mentions you/ });
  await expect(mention).toBeVisible();
  await expect(layla.getByRole('region', { name: 'Announcement' })).toHaveCount(0);
  await mention.click();
  await expect(heading(layla, 'Conversation')).toBeVisible();
  await expect(message(layla, 'the clinicians can see the booking flow on Thursday too')).toBeInViewport();
  await layla.getByRole('button', { name: 'Go to the newest' }).or(message(layla, 'Does anyone have the list of clinics?')).first().click();
  await expect(message(layla, 'Does anyone have the list of clinics?')).toBeInViewport();
  await todayLink(mainNav(layla)).click();
  await expect(tile(layla, 'When you have time')).toBeVisible();
  await expect(mention).toHaveCount(0);
  await layla.context().close();
});

test('CV1: what Layla writes reaches Hana’s open page, an answer stands under it, and the sponsor and the client are offered no conversation', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/run/conversation');
  const hana = await open(browser, 'hana', '/run/conversation');
  await expect(message(hana, 'Does anyone have the list of clinics?')).toBeVisible();
  await expect(box(layla)).toBeVisible();
  await box(layla).fill('Qamar sent it on Sunday. It is in Documents.');
  await box(layla).press('Enter');
  await expect(message(layla, 'Qamar sent it on Sunday.')).toBeVisible();
  await expect(box(layla)).toHaveValue('');
  // Hana's page hears of it by itself.
  const written = message(hana, 'Qamar sent it on Sunday.');
  await expect(written).toBeVisible();
  await written.hover();
  await written.getByRole('button', { name: 'Reply' }).click();
  await hana.getByRole('combobox', { name: 'Write a reply' }).fill('Found it, thanks.');
  await hana.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(message(layla, 'Found it, thanks.')).toContainText('Qamar sent it on Sunday.');
  // Its writer changes their own words, and everybody reads that they did.
  const own = message(layla, 'Qamar sent it on Sunday.').first();
  await own.hover();
  await own.getByRole('button', { name: 'More' }).click();
  await layla.getByRole('menuitem', { name: 'Edit' }).click();
  await box(layla).fill('Qamar sent it on Monday. It is in Documents.');
  await layla.getByRole('button', { name: 'Save' }).click();
  await expect(message(hana, 'Qamar sent it on Monday.').first()).toContainText('Edited');
  await layla.context().close();
  await hana.context().close();

  for (const who of ['omar', 'salma'] as const) {
    const page = await open(browser, who, '/run/commitments');
    await expect(mainNav(page)).toBeVisible();
    await expect(mainNav(page).getByRole('link', { name: 'Conversation' })).toHaveCount(0);
    await page.goto('/run/conversation');
    await expect(heading(page, 'Conversation')).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('Section 5');
    await expect(page.getByRole('main').getByRole('combobox')).toHaveCount(0);
    await page.context().close();
  }
});

test('a message that didn’t go keeps its words and says so, and words not sent yet are there when the page is come back to', async ({ browser }) => {
  const yousef = await open(browser, 'yousef', '/run/conversation');
  await expect(box(yousef)).toBeVisible();
  await yousef.route('**/trpc/conversation.post**', (route) => route.abort());
  await box(yousef).fill('The list is in the shared folder.');
  await box(yousef).press('Enter');
  const unsent = message(yousef, 'The list is in the shared folder.');
  await expect(unsent).toContainText('Not sent');
  await yousef.unroute('**/trpc/conversation.post**');
  await unsent.getByRole('button', { name: 'Try again' }).click();
  await expect(unsent).not.toContainText('Not sent');
  await expect(unsent).toHaveCount(1);
  await box(yousef).fill('One more thing about');
  await todayLink(mainNav(yousef)).click();
  await expect(heading(yousef, /needs? you/)).toBeVisible();
  await openFromSidebar(yousef, 'Run', 'Conversation');
  await expect(box(yousef)).toHaveValue('One more thing about');
  await yousef.context().close();
});

test('CV5: Deputy finds Yousef’s promise, they say it is right, and Layla puts it into the plan with one press and takes it back', async ({ browser }) => {
  // Opening the page as a manager asks Deputy to read what is new.
  const layla = await open(browser, 'layla', '/run/conversation');
  const card = layla.getByRole('group', { name: 'Send the interface list' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(layla.getByRole('button', { name: '2 things said here are not recorded yet' })).toBeVisible();
  await expectAccessible(layla);

  // It stands under their own message for Yousef, as a question to them alone.
  const yousef = await open(browser, 'yousef', '/today');
  await tile(yousef, 'In the conversation').getByRole('link', { name: /thing you said may be a commitment/ }).click();
  const asked = yousef.getByRole('group', { name: 'Send the interface list' });
  await expect(asked).toContainText('Did you promise this?');
  await asked.getByRole('button', { name: 'That’s right' }).click();
  await expect(asked).toContainText('You said that’s right');
  await yousef.context().close();

  await layla.reload();
  await expect(card).toContainText('Yousef Karim: that’s right');
  await card.getByRole('button', { name: /^Add to the plan/ }).click();
  const promise = promised(layla);
  await expect(card).toHaveCount(0);
  await expect(promise).toContainText('A commitment, due 11 March');
  await promise.getByRole('button', { name: 'Undo' }).click();
  await expect(promise).not.toContainText('A commitment, due 11 March');
  await expect(card).toBeVisible();
  await layla.context().close();
});

test('CV3: on a phone, Layla turns the promise into a commitment, with the day and the person filled in from what was said', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/run/conversation', { phone: true });
  const promise = promised(layla);
  await promise.scrollIntoViewIfNeeded();
  await promise.getByRole('button', { name: /^Turn into a record, reply or pin: Yousef Karim/ }).click();
  await layla.getByRole('menuitem', { name: 'Turn into…' }).click();
  const panel = layla.getByRole('dialog', { name: 'Turn into a record' });
  await expect(panel.getByRole('textbox', { name: 'What is promised' })).toHaveValue('Send the interface list');
  await expectAccessible(layla);
  await panel.getByRole('button', { name: /^Add to the plan, due Thursday 11 March/ }).click();
  await expect(panel).toHaveCount(0);
  await expect(promise).toContainText('A commitment, due 11 March');
  // Its commitment is among the project's, whatever its state, and owed by Yousef.
  await layla.goto('/run/commitments?view=list');
  const owed = layla.getByRole('main').getByRole('listitem').filter({ hasText: 'Send the interface list' });
  await expect(owed).toContainText(/Due 11\sMar\b/);
  await owed.getByRole('button').first().click();
  await expect(layla.getByRole('dialog', { name: 'Send the interface list' })).toContainText('Yousef Karim');
  await layla.context().close();
});

test('CV6: Hana adds what Sami said by phone, finds a message by a word, and reads what was recorded, in English and in Arabic', async ({ browser }) => {
  const hana = await open(browser, 'hana', '/run/conversation');
  await hana.getByRole('main').getByRole('button', { name: 'More' }).first().click();
  await hana.getByRole('menuitem', { name: 'Add what was said elsewhere' }).click();
  const said = hana.getByRole('dialog', { name: 'Add what was said elsewhere' });
  await said.getByRole('combobox', { name: 'What was said' }).fill('The test laboratory opens on Monday.');
  await said.getByRole('button', { name: 'Someone else' }).click();
  await said.getByRole('searchbox', { name: 'Someone else' }).fill('Sami');
  await said.getByRole('button', { name: /^Sami Odeh/ }).click();
  await said.getByRole('button', { name: 'Add to the channel' }).click();
  await expect(said).toHaveCount(0);
  const added = message(hana, 'The test laboratory opens on Monday.');
  await expect(added).toHaveAccessibleName('Added by Hana Aziz, said by Sami Odeh');

  await hana.getByRole('main').getByRole('button', { name: 'More' }).first().click();
  await hana.getByRole('menuitem', { name: 'Find in the conversation' }).click();
  const find = hana.getByRole('dialog', { name: 'Find in the conversation' });
  await find.getByRole('searchbox', { name: 'Search this conversation' }).fill('laboratory');
  await find.getByRole('button', { name: /The test laboratory opens on Monday\./ }).click();
  await expect(added).toBeInViewport();
  await find.getByRole('button', { name: 'Close' }).click();
  await expect(find).toHaveCount(0);

  await hana.getByRole('button', { name: 'Recorded', exact: true }).click();
  await expect(hana.getByRole('main')).toContainText('Send the interface list');
  await expect(hana).toHaveURL(/view=recorded/);
  await hana.getByRole('button', { name: /What was said on 8 March/ }).click();
  await expect(promised(hana)).toBeInViewport();
  await hana.context().close();

  const arabic = await open(browser, 'hana', '/run/conversation', { locale: 'ar', appearance: 'dark' });
  await expect(heading(arabic, 'المحادثة')).toBeVisible();
  await expect(promised(arabic)).toBeAttached();
  await expect(arabic.locator('html')).toHaveAttribute('dir', 'rtl');
  await expectAccessible(arabic);
  await arabic.setViewportSize(PHONE);
  await expect(arabic.getByRole('combobox')).toBeVisible();
  await expectAccessible(arabic);
  await arabic.context().close();
});

test('what the conversation says of a record stands on the record’s own page for who reads both, and its words lead back to the message', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/run/commitments?view=list');
  // The promise CV3 put into the plan names the day it was said, and shows the words it was made from to the managers.
  await layla.getByRole('main').getByRole('button', { name: 'Send the interface list', exact: true }).click();
  const made = layla.getByRole('dialog', { name: 'Send the interface list' });
  await made.getByRole('button', { name: 'In the conversation. From the team channel · 8 March' }).click();
  await expect(made).toContainText('The words it was made from');
  await expect(made).toContainText(QUOTED);
  await expectAccessible(layla);
  await made.getByRole('link', { name: 'From the team channel · 8 March 2027' }).click();
  await expect(layla).toHaveURL(/\/run\/conversation\?message=/);
  await expect(promised(layla)).toBeInViewport();
  await expect(layla.getByRole('dialog')).toHaveCount(0);

  // A task that was only named says who named it, with their words.
  const { tasks } = await trpc<{ tasks: { id: string; name: string }[] }>(layla.request, 'plan.get', { projectId: DEMO.project }, 'query');
  const named = tasks.find((t) => t.name === 'Set up development and test environments')!.id;
  await layla.goto(`/run/tasks?task=${named}`);
  const task = layla.getByRole('dialog', { name: 'Set up development and test environments' });
  await task.getByRole('button', { name: /^In the conversation\. .?Layla Haddad.?, 9\sMarch$/ }).click();
  await task.getByRole('link', { name: /This is what holds messaging up: Set up development and test environments/ }).click();
  await expect(message(layla, 'This is what holds messaging up')).toBeInViewport();

  // Yousef's own risk, linked to Sami's words, says so to Yousef, and nothing at all to the sponsor, who reads it too.
  await startRegisters(layla.request);
  await confirmRegisters(layla.request, ['risks']);
  const { entries } = await trpc<{ entries: { id: string; title: string }[] }>(layla.request, 'registers.entries', { projectId: DEMO.project, view: 'risks' }, 'query');
  const risk = entries.find((e) => e.title === 'The production environment is late because hosting is not approved.')!;
  const { messages } = await trpc<{ messages: { id: string; words: string | null }[] }>(layla.request, 'conversation.page', { projectId: DEMO.project }, 'query');
  const messageId = messages.find((m) => m.words?.startsWith('If the test environments are not open'))!.id;
  const { mark } = await trpc<{ mark: string }>(layla.request, 'conversationRecords.prefill', { projectId: DEMO.project, messageId, kind: 'risk' }, 'query');
  await trpc(layla.request, 'conversationRecords.link', { projectId: DEMO.project, messageId, kind: 'risk', recordId: risk.id, pressId: randomUUID(), mark }, 'mutation');
  await layla.context().close();
  for (const who of ['yousef', 'omar'] as const) {
    const page = await open(browser, who, `/plan/risks?entry=${risk.id}`);
    await expect(page.getByRole('main')).toContainText(risk.title);
    await expect(page.getByRole('main').getByRole('link', { name: 'From the team channel · 8 March 2027' })).toHaveCount(who === 'omar' ? 0 : 1);
    if (who === 'omar') await expect(page.getByRole('main')).not.toContainText(/conversation|team channel|test environments are not open/i);
    await page.context().close();
  }
});

test('Layla takes the words a commitment was made from off it, once she is asked, and the commitment and its way to the message stay', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/run/commitments?view=list');
  const made = layla.getByRole('dialog', { name: 'Send the interface list' });
  const read = async () => {
    await layla.getByRole('main').getByRole('button', { name: 'Send the interface list', exact: true }).click();
    await made.getByRole('button', { name: /^In the conversation/ }).click();
    await expect(made.getByRole('link', { name: 'From the team channel · 8 March 2027' })).toBeVisible();
  };
  await read();
  const takeOff = made.getByRole('button', { name: 'Take the words off' });
  await takeOff.click();
  await expect(made).toContainText('The record and its link to the message stay. The words can’t be brought back.');
  await made.getByRole('button', { name: 'Keep them' }).click();
  await expect(takeOff).toBeFocused();
  await expect(made).toContainText(QUOTED);
  await takeOff.click();
  await made.getByRole('button', { name: 'Take them off' }).click();
  await expect(made.getByText('The words are off this record')).toBeFocused();
  await expect(made).not.toContainText(QUOTED);
  await layla.reload();
  await read();
  await expect(made).not.toContainText(QUOTED);
  await expect(takeOff).toHaveCount(0);
  // The message keeps its own words, and still shows what it became.
  await made.getByRole('link', { name: 'From the team channel · 8 March 2027' }).click();
  await expect(promised(layla)).toContainText('A commitment, due 11 March');
  await layla.context().close();
});

test('a file that goes up is told as it starts and once it is there, and one that couldn’t go up says so', async ({ browser }) => {
  const hana = await open(browser, 'hana', '/run/conversation');
  const told = (words: RegExp) => hana.getByRole('status').filter({ hasText: words });
  const attach = async () => {
    const chooser = hana.waitForEvent('filechooser');
    await hana.getByRole('button', { name: 'Attach a file or a photo' }).click();
    await (await chooser).setFiles({ name: 'clinics.txt', mimeType: 'text/plain', buffer: Buffer.from('Zarqa, Irbid, Amman') });
  };
  await expect(box(hana)).toBeVisible();
  await hana.route('**/conversation/files', (route) => route.abort());
  await attach();
  await expect(hana.getByRole('alert').filter({ hasText: 'couldn’t be sent' })).toContainText('clinics.txt');
  await expect(told(/clinics\.txt/)).toHaveCount(0);
  await hana.unroute('**/conversation/files');

  let go = () => undefined as void;
  const held = new Promise<void>((resolve) => (go = resolve));
  await hana.route('**/conversation/files', async (route) => {
    await held;
    await route.continue();
  });
  await attach();
  await expect(told(/Uploading .?clinics\.txt/)).toHaveCount(1);
  go();
  await expect(told(/clinics\.txt.? is attached\./)).toHaveCount(1);
  await hana.getByRole('button', { name: /^Take .?clinics\.txt.? out$/ }).click();
  await expect(hana.getByRole('main').getByText('clinics.txt')).toHaveCount(0);
  await hana.context().close();
});

test('Layla keeps the whiteboard’s photo with the project from its message, once; its page leads back to the message for who reads both, and tells the sponsor nothing of it', async ({ browser }) => {
  const KEEP = 'Save in the archive';
  const photo = (page: Page) => message(page, 'The whiteboard from this morning');
  const ways = async (page: Page, of: Locator) => {
    await of.hover();
    await of.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('menuitem', { name: 'Copy the link' })).toBeVisible();
  };
  // The team is offered neither.
  const yousef = await open(browser, 'yousef', '/run/conversation');
  await ways(yousef, photo(yousef));
  await expect(yousef.getByRole('menuitem', { name: KEEP })).toHaveCount(0);
  await yousef.keyboard.press('Escape');
  await photo(yousef).getByRole('button', { name: /^Photo: / }).click();
  await expect(yousef.getByRole('dialog').getByRole('button', { name: 'Download' })).toBeVisible();
  // The picture says what it is, once.
  await expect(yousef.getByRole('dialog').getByRole('img', { name: /^Photo: / })).toBeVisible();
  await expect(yousef.getByRole('dialog').getByRole('button', { name: KEEP })).toHaveCount(0);
  await yousef.context().close();

  const layla = await open(browser, 'layla', '/run/conversation');
  await ways(layla, photo(layla));
  await layla.getByRole('menuitem', { name: KEEP }).click();
  const panel = layla.getByRole('dialog', { name: KEEP });
  await expect(panel).toContainText('A copy of its own in Documents, which stays if the message is removed.');
  // A picture is found by what is said of it alone.
  await expect(panel.getByRole('button', { name: 'Save', exact: true })).toHaveAccessibleDescription('Say in a few words what it is first');
  await panel.getByRole('textbox', { name: 'Its name' }).fill('The booking flow on the whiteboard');
  await panel.getByRole('textbox', { name: 'In a few words, what is it?' }).fill('The booking flow as it was drawn with the clinicians.');
  await panel.getByRole('checkbox', { name: 'The sponsor' }).click();
  await expectAccessible(layla);
  await panel.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(panel).toHaveCount(0);
  await expect(said(layla, 'Saved in the archive.').first()).toBeVisible();

  // Asked for again, from the photo itself, it is there already: nothing is filled in, and it opens.
  await photo(layla).getByRole('button', { name: /^Photo: / }).click();
  await layla.getByRole('dialog').getByRole('button', { name: KEEP }).click();
  await expect(panel).toContainText('This file is in the archive already.');
  await expect(panel.getByRole('textbox')).toHaveCount(0);
  await panel.getByRole('link', { name: 'Open it' }).click();
  await expectPage(layla, 'The booking flow on the whiteboard');
  const kept = new URL(layla.url()).pathname;
  const from = (page: Page) => page.getByRole('main').getByRole('link', { name: 'From the team channel · 9 March 2027' });
  await expect(from(layla)).toBeVisible();

  const omar = await open(browser, 'omar', kept);
  await expectPage(omar, 'The booking flow on the whiteboard');
  await expect(omar.getByRole('main')).toContainText('The booking flow as it was drawn with the clinicians.');
  await expect(from(omar)).toHaveCount(0);
  await expect(omar.getByRole('main')).not.toContainText(/conversation|team channel/i);
  await omar.context().close();

  await from(layla).click();
  await expect(layla).toHaveURL(/\/run\/conversation\?message=/);
  await expect(photo(layla)).toBeInViewport();
  await layla.context().close();
});

test('of a message with several files, Layla says which one she keeps', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/run/conversation');
  for (const name of ['clinics', 'wards']) {
    const chooser = layla.waitForEvent('filechooser');
    await layla.getByRole('button', { name: 'Attach a file or a photo' }).click();
    await (await chooser).setFiles({ name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from(`The ${name} of the pilot`) });
    await expect(layla.getByRole('button', { name: new RegExp(`^Take .?${name}\\.txt.? out$`) })).toBeVisible();
  }
  await box(layla).fill('The two lists for the pilot.');
  await layla.getByRole('button', { name: 'Send', exact: true }).click();
  const lists = message(layla, 'The two lists for the pilot.');
  await expect(lists.getByRole('button', { name: /^Download .?wards\.txt/ })).toBeVisible();
  await lists.hover();
  await lists.getByRole('button', { name: 'More' }).click();
  await layla.getByRole('menuitem', { name: 'Save a file in the archive' }).click();
  const panel = layla.getByRole('dialog', { name: 'Save in the archive' });
  await expect(panel.getByRole('textbox', { name: 'Its name' })).toHaveValue('clinics');
  await panel.getByRole('button', { name: /^Which file: / }).click();
  await layla.getByRole('menuitemradio', { name: 'wards.txt' }).click();
  await expect(panel.getByRole('textbox', { name: 'Its name' })).toHaveValue('wards');
  await panel.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(panel).toHaveCount(0);
  const { items, conversationFiles } = await trpc<{ items: { title: string }[]; conversationFiles: { fileName: string | null }[] }>(layla.request, 'archive.items', { projectId: DEMO.project }, 'query');
  expect([items.filter((i) => ['clinics', 'wards'].includes(i.title)).map((i) => i.title), conversationFiles.map((f) => f.fileName).filter((n) => /clinics|wards/.test(n ?? ''))]).toEqual([['wards'], ['clinics.txt']]);
  await layla.context().close();
});

test('an announcement that ends with a record and holds an address is read whole on Today', async ({ browser }) => {
  const yousef = await open(browser, 'yousef', '/today');
  await expect(heading(yousef, /needs? you/)).toBeVisible();
  const ctx = await browser.newContext();
  const layla = await signedIn(ctx.request, USERS.layla.email);
  const { tasks } = await trpc<{ tasks: { id: string; name: string }[] }>(layla, 'plan.get', { projectId: DEMO.project }, 'query');
  const { id, name } = tasks.find((t) => t.name === 'Set up development and test environments')!;
  await trpc(layla, 'conversation.announce', { projectId: DEMO.project, id: randomUUID(), words: `The steps are on https://qamar.example/environments. Everything waits for this: ${RECORD_MARK}`, records: [{ type: 'plan_task', id }] }, 'mutation');
  await ctx.close();
  await yousef.reload();
  const announced = yousef.getByRole('region', { name: 'Announcement' }).filter({ hasText: 'The steps are on' });
  await expect(announced).toContainText(`Everything waits for this: ${name}`);
  await expect(announced.getByRole('link', { name: /^https:\/\/qamar\.example\/environments/ })).toHaveAttribute('href', 'https://qamar.example/environments');
  await yousef.context().close();
});

test('older messages that can’t be read say so where they were asked for, and the same button then reads them without a word of them read out', async ({ browser }) => {
  // One person sends at most twenty in a minute, and a page holds fifty, so what the other journeys read is further back after this one.
  for (const who of ['yousef', 'hana', 'layla'] as const) {
    const ctx = await browser.newContext();
    const request = await signedIn(ctx.request, USERS[who].email);
    for (let n = 1; n <= 16; n += 1) {
      await trpc(request, 'conversation.post', { projectId: DEMO.project, channelId: null, id: randomUUID(), words: `Test environment check ${n}.` }, 'mutation');
    }
    await ctx.close();
  }
  const layla = await open(browser, 'layla', '/run/conversation');
  const log = layla.getByRole('log');
  const line = log.getByText('New', { exact: true });
  // It opens where they left off, at the first message of somebody else that this page hasn't shown them, whatever they wrote from elsewhere since.
  await expect(message(layla, 'Test environment check 1.').first()).toBeInViewport();
  await expect(line).toBeInViewport();
  await expect(message(layla, 'Test environment check 16.').last()).not.toBeInViewport();
  // Writing here goes to the newest, so everything over it has been shown to them, and the next visit opens there with nothing new.
  const shown = layla.waitForResponse((r) => r.url().includes('conversation.keepPlace') && r.ok());
  await box(layla).fill('That is all of them.');
  await box(layla).press('Enter');
  await expect(message(layla, 'That is all of them.')).toBeInViewport();
  await shown;
  await layla.reload();
  await expect(message(layla, 'That is all of them.')).toBeInViewport();
  await expect(message(layla, 'Test environment check 16.').last()).toBeInViewport();
  await expect(line).toHaveCount(0);
  await expect(promised(layla)).toHaveCount(0);

  const pages = await answerTo(layla, 'conversation.page');
  pages.fail();
  const more = log.getByRole('button', { name: 'Show older messages' });
  await more.focus();
  const why = log.getByRole('alert');
  await expect(why).toContainText('This didn’t load');
  await expect(log).not.toHaveAttribute('aria-busy');
  const again = log.getByRole('button', { name: 'Try again' });
  await expect(again).toBeFocused();

  pages.hold();
  await again.press('Enter');
  // Nobody hears the messages that come in above what they read.
  await expect(log).toHaveAttribute('aria-busy', 'true');
  pages.serve();
  await expect(promised(layla)).toBeAttached();
  await expect(why).toHaveCount(0);
  await expect(log).not.toHaveAttribute('aria-busy');
  await layla.context().close();
});

test('on a slow line: what is sent while the page is read again stays on it, though that reading is from before it', async ({ browser }) => {
  const hana = await open(browser, 'hana', '/run/conversation');
  await expect(box(hana)).toBeVisible();
  await todayLink(mainNav(hana)).click();
  await expect(box(hana)).toHaveCount(0);
  // Come back to, the page stands as it was while it is read again. That is answered at once, and arrives only when it is let go.
  let answered!: () => void;
  let arrives!: () => void;
  const read = new Promise<void>((then) => (answered = then));
  const letGo = new Promise<void>((then) => (arrives = then));
  await hana.route(/\/trpc\/[^?]*conversation\.page/, async (route) => {
    const before = await route.fetch();
    answered();
    await letGo;
    await route.fulfill({ response: before });
  });
  await openFromSidebar(hana, 'Run', 'Conversation');
  await read;
  const words = 'The meeting room on the second floor is booked.';
  const posted = hana.waitForResponse('**/trpc/conversation.post**');
  await box(hana).fill(words);
  await box(hana).press('Enter');
  await posted;
  await hana.waitForTimeout(700);
  await expect(message(hana, words)).toHaveCount(1);
  const late = hana.waitForResponse(/conversation\.page/);
  arrives();
  await late;
  await hana.waitForTimeout(700);
  await expect(message(hana, words)).toHaveCount(1);
  await hana.context().close();
});
