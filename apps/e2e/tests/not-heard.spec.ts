import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, confirmDates, confirmFacts, confirmRegisters, ensureReading, expectAccessible, expectPage, finishDesigns, mainNav, presetLook, setLanguage, signInAs, startRegisters, trpc, trpcStatus, viewOf } from './helpers';
import { moveDay } from './wadi-ghaim';
import { resetDatabase } from '../global-setup';

/**
 * Journey F7, Not heard yet (docs/foresight.md section 1.2, items 21 to 25; section 14.3). On QPP on
 * 10 March 2027, with the contract read and its dates confirmed as journey J1 confirms them and the
 * dependency register confirmed from step 3b's hand-written fixtures, Layla Haddad reads Run → Not
 * heard yet: the dependency on the client's written approval of the hosting company and the contract's
 * duties under clauses 5.1 and 5.2, and nothing about Client review of the design, which waits for two late
 * designs of ours. Layla says that one was heard by phone and another isn't needed, and takes the first back. On
 * 24 March, Layla asks Yousef Karim for word on Write the solution design document, and Yousef reads the
 * ask on Today. Once both designs are done, Qamar Health Cluster has its silence with the review in it:
 * Layla opens it from the stakeholders ring's "Parties gone quiet", writes to Qamar, opens the message in
 * their own email and marks it sent. Yousef, Omar Saleh, Salma Rahman and Rami Aoun are offered no Not
 * heard yet, and a direct call is refused.
 */

const QAMAR = 'Qamar Health Cluster';
const REVIEW = 'Client review of the design';
const DEPENDENCY = 'The client’s written approval of the hosting company';
const SDD = 'Write the solution design document';

/** The contract read, its facts and dates confirmed, and the dependencies confirmed, through the routes, as Layla. */
async function prepare(request: APIRequestContext): Promise<void> {
  await ensureReading(request);
  await confirmFacts(request);
  await confirmDates(request);
  await startRegisters(request);
  await confirmRegisters(request, ['dependencies']);
}

async function openNotHeard(page: Page): Promise<void> {
  await page.goto('/run/not-heard');
  await expect(viewOf(page, 'Not heard yet')).toHaveAttribute('aria-pressed', 'true');
}

/** One silence, by its record's or its company's name. */
const silence = (page: Page, name: string) => page.getByRole('main').getByRole('group', { name });
/** The contract's duty, whose name is the contract's own words. */
const duty = (page: Page) => page.getByRole('main').getByRole('group').filter({ hasText: 'Contract duty, clause 5.2' });

test.describe.configure({ mode: 'serial' });

// On a database made afresh, so the journeys run before it in the same project (F6) leave nothing it reads. The
// registers are drafted and confirmed on 24 February 2027, so the dependency is raised then, as the demo's story has it
// (docs/foresight.md section 14.4), and Not heard yet reads it on 10 March.
test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await moveDay(page.request, '2027-02-24');
  await prepare(page.request);
  await moveDay(page.request, '2027-03-10');
  await ctx.close();
});

test('F7: the silences on 10 March 2027 name records, the soonest needed first, and ask no one about work that waits for something late', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await openNotHeard(page);
  // Two of them were needed by today: the contract's duties under clauses 5.1 and 5.2.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Two\sanswers\s*are due to you$/);
  // The days under a record say when it was needed and that nothing says it was done, in the drawing and to whoever listens to the page.
  const days = (of: Locator, words: string) => expect(of.getByRole('img', { name: words, exact: true })).toBeVisible();
  const first = page.getByRole('main').getByRole('group').filter({ hasText: 'Contract duty, clause 5.1' });
  await days(first, 'Needed 17 January. No word yet, 52 days after it was needed');
  await expect(first).toContainText('Needed 17 January');
  await expect(first).toContainText('No word yet, 52 days after it was needed');
  // The client's review cannot start before two late designs of ours are done, so nobody is asked about it, and Qamar has no silence of its own.
  await expect(page.getByText(REVIEW)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: QAMAR })).toHaveCount(0);
  // A record is named once, then what kind of thing it is, the day it is needed, and the day of its last word, never today.
  const dependency = silence(page, DEPENDENCY);
  await expect(dependency.getByRole('heading', { level: 2, name: DEPENDENCY })).toBeVisible();
  await days(dependency, 'Needed 15 March. Last word 24 February, 14 days ago');
  await expect(dependency).toContainText('Needed 15 March');
  await expect(dependency).toContainText('Last word 24 February, 14 days ago');
  // The duty under clause 5.2 stands alone, so it says who owes it. Its silence is counted, and never called late.
  await expect(duty(page)).toContainText(QAMAR);
  await days(duty(page), 'Needed 7 February. No word yet, 31 days after it was needed');
  await expect(page.getByRole('main')).not.toContainText(/overdue/i);
  // The first ask is the page's one lead, and each way to settle a silence is named with it.
  await expect(dependency.getByRole('button', { name: `We heard, about ${DEPENDENCY}` })).toBeVisible();
  await expect(dependency.getByRole('button', { name: `Not needed, about ${DEPENDENCY}` })).toBeVisible();
  // What others owe next stands under them, with its day.
  await expect(page.getByRole('list', { name: 'Expected next' }).getByRole('listitem').first()).toBeVisible();
  // No control by person: no filter, sort or group by anyone.
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await expectAccessible(page);
});

test('F7: "We heard" and "Not needed" each take one press, stay where the silence stood, and can be taken back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await openNotHeard(page);
  const dependency = silence(page, DEPENDENCY);
  await dependency.getByRole('button', { name: /^We heard, about / }).click();
  await expect(dependency.getByText('How did you hear?')).toBeFocused();
  await dependency.getByRole('button', { name: 'By phone', exact: true }).click();
  await expect(dependency).toContainText('Heard today, by phone');
  await expect(dependency.getByRole('button', { name: /^We heard/ })).toHaveCount(0);
  await dependency.getByRole('button', { name: /^Undo/ }).click();
  await expect(dependency.getByRole('button', { name: /^We heard, about / })).toBeVisible();
  await dependency.getByRole('button', { name: /^We heard, about / }).click();
  await dependency.getByRole('button', { name: 'In a meeting', exact: true }).click();
  await expect(dependency).toContainText('Heard today, in a meeting');

  await duty(page).getByRole('button', { name: /^Not needed, about / }).click();
  const settled = page.getByRole('main').getByRole('group').filter({ hasText: 'Contract duty, clause 5.2' });
  await expect(settled.getByRole('button', { name: /^Undo/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^One\sanswer\s*is due to you$/);
  // Read again, neither is there.
  await openNotHeard(page);
  await expect(page.getByRole('list', { name: 'Expected next' })).toBeVisible();
  await expect(silence(page, DEPENDENCY)).toHaveCount(0);
  await expect(duty(page)).toHaveCount(0);
});

test('F7: on 24 March, Layla asks Yousef for word; Yousef reads it on Today, beside the commitment', async ({ page, browser }) => {
  await signInAs(page, USERS.layla.email, null);
  await moveDay(page.request, '2027-03-24');
  try {
    await openNotHeard(page);
    const line = silence(page, SDD);
    await expect(line).toContainText('Our own work');
    await expect(line).toContainText('Last word 2 March, 22 days ago');
    await line.getByRole('button', { name: `Ask for word, about ${SDD}`, exact: true }).click();
    await expect(line).toContainText('Asked today');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const yousef = await ctx.newPage();
    await signInAs(yousef, USERS.yousef.email, '/today');
    // Their own Today opens with the piece Layla asked about, ready to answer.
    const own = yousef.getByRole('main');
    await expect(own.getByText('Layla asked today', { exact: true })).toBeVisible();
    await expect(own.getByText(SDD, { exact: true }).first()).toBeVisible();
    await expect(own.getByRole('button', { name: 'Send to Layla', exact: true })).toBeVisible();
    await ctx.close();
  } finally {
    await moveDay(page.request, '2027-03-10');
  }
});

test('F7: once both designs are done, project health counts Qamar among the parties gone quiet, and a message to them goes from Layla’s own email', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  const putBack = await finishDesigns(page.request);
  try {
    // The page counts the party under Stakeholders, and its row opens Not heard yet with it first.
    await page.goto('/report/health');
    await page.getByRole('link', { name: 'Open Stakeholders', exact: true }).click();
    const stakeholders = page.getByRole('list', { name: 'What needs attention' });
    await expect(stakeholders).toContainText(/Last\s+word\s+on\s+17\s+February/);
    await stakeholders.getByRole('link', { name: /Qamar Health Cluster/ }).first().click();
    await expect(page).toHaveURL(/\/run\/not-heard\?party=/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Client silent\s*for 21\sdays$/);
    // The first of the silences: the page's views, over them, are a group of their own.
    const party = page.getByRole('main').getByRole('group').filter({ has: page.getByRole('heading', { level: 2 }) }).first();
    await expect(party.getByRole('heading', { level: 2, name: QAMAR })).toBeVisible();
    await expect(party).toContainText('The client');
    // All that waits for them stands under their name: the duty that is still open, and the review.
    await expect(party).toContainText('2 things wait for their word.');
    await expect(party).toContainText(REVIEW);
    await expect(party).toContainText('Their work. It was due 28 February');
    await expect(party).toContainText('Last word 17 February, 21 days ago');

    // The message reaches no one until Layla opens it in their own email and says that it went; then the silence says when they asked.
    await party.getByRole('button', { name: `Write to ${QAMAR}, about ${QAMAR}`, exact: true }).click();
    const letter = page.getByRole('dialog', { name: `Message to ${QAMAR}` });
    await expect(letter).toContainText('We have not yet had word on the following');
    await expect(letter).toContainText(REVIEW);
    await expect(letter).toContainText('Almodeer sends nothing.');
    await expect(letter.getByRole('button', { name: 'Mark as sent', exact: true })).toHaveCount(0);
    await letter.getByRole('button', { name: 'Open in your email', exact: true }).click();
    await letter.getByRole('button', { name: 'Mark as sent', exact: true }).click({ delay: 700 });
    await expect(letter).toHaveCount(0);
    await expect(party).toContainText('Asked today');
    await party.getByRole('button', { name: 'Read what was sent', exact: true }).click();
    await expect(letter).toContainText('Sent 10 March');
  } finally {
    await putBack(page.request);
  }
});

test('F7: no one but the managers is offered Not heard yet, and a direct call is refused', async ({ page }) => {
  for (const who of [USERS.yousef, USERS.omar, USERS.salma, USERS.rami]) {
    await signInAs(page, who.email, '/run');
    await expect(mainNav(page).getByRole('link', { name: 'Commitments', exact: true })).toBeVisible();
    // It is a view of Commitments for the managers, and nobody else's Commitments has views.
    await page.goto('/run/commitments');
    await expectPage(page, 'Commitments');
    await expect(page.getByRole('main').getByRole('group', { name: 'Views', exact: true })).toHaveCount(0);
    await expect(page.getByRole('main').getByText('Not heard yet')).toHaveCount(0);
    expect(await trpcStatus(page.request, 'notHeard.list', { projectId: DEMO.project }, 'query')).toBe(403);
  }
  await signInAs(page, USERS.yousef.email, '/run/not-heard');
  await expect(page).not.toHaveURL(/not-heard/);
  // The co-manager reads the same lines.
  await signInAs(page, USERS.hana.email, null);
  const lines = await trpc<{ lines: unknown[] }>(page.request, 'notHeard.list', { projectId: DEMO.project }, 'query');
  expect(lines.lines.length).toBeGreaterThan(0);
});
