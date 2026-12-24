import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { E2E_DB, SERVER_ENV } from '../server-env';
import { USERS, expectAccessible, heading, mainNav, openFromSidebar, presetLook, signInAs, tile, todayLink } from './helpers';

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
const PROMISE = 'Section 5 is half written. I will send the interface list by Thursday.';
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
