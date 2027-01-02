import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, confirmDates, confirmFacts, confirmRegisters, ensureReading, expectAccessible, expectPage, finishDesigns, holdReads, mainNav, managersOnly, presetLook, setLanguage, signInAs, startRegisters, trpc, trpcStatus, viewOf } from './helpers';
import { moveDay } from './wadi-ghaim';
import { resetDatabase } from '../global-setup';

/**
 * Journey F7, Not heard yet (docs/foresight.md section 1.2, items 21 to 25; section 14.3). On QPP on
 * 10 March 2027, with the contract read and its dates confirmed as journey J1 confirms them and the
 * dependency register confirmed from step 3b's hand-written fixtures, Layla Haddad reads Run → Not
 * heard yet: the dependency on the client's written approval of the hosting company and the contract's
 * duties under clauses 5.1 and 5.2, and nothing about Client review of the design, which waits for two late
 * designs of ours. Layla says that one was heard, when and what was said, and that another isn't needed and why, and takes the first back once. On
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
  // Two of them were needed by today, the contract's duties under clauses 5.1 and 5.2; the dependency is needed on 15 March.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Two\sanswers\sare\sdue\s*and one more later$/);
  // The days under a record say when it was needed and that nothing says it was done, in the drawing and to whoever listens to the page.
  const days = (of: Locator, words: string) => expect(of.getByRole('img', { name: words, exact: true })).toBeVisible();
  const first = page.getByRole('main').getByRole('group').filter({ hasText: 'Contract duty, clause 5.1' });
  await days(first, 'Needed 17 January. 52 days late. No word yet');
  await expect(first).toContainText('Needed 17 January');
  await expect(first).toContainText('52 days late · No word yet');
  // The client's review cannot start before two late designs of ours are done, so nobody is asked about it, and Qamar has no silence of its own.
  await expect(page.getByText(REVIEW)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: QAMAR })).toHaveCount(0);
  // A record is named once, then what kind of thing it is, the day it is needed, and the day of its last word, never today.
  const dependency = silence(page, DEPENDENCY);
  await expect(dependency.getByRole('heading', { level: 2, name: DEPENDENCY })).toBeVisible();
  await days(dependency, 'Needed 15 March. Last word 24 February, 14 days ago');
  await expect(dependency).toContainText('Needed 15 March');
  await expect(dependency).toContainText('Last word 24 February, 14 days ago');
  // The duty under clause 5.2 stands alone, so it says who owes it. What is late is the thing that was needed, counted from its day.
  await expect(duty(page)).toContainText(QAMAR);
  await days(duty(page), 'Needed 7 February. 31 days late. No word yet');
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

test('F7: "We heard" keeps the day and what was said, "Not needed" can say why; each stays where the silence stood, and can be taken back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await openNotHeard(page);
  // The view beside the headline counts what the headline counts.
  const counts = async (headline: RegExp, view: number) => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(headline);
    await expect(viewOf(page, 'Not heard yet')).toHaveAccessibleName(new RegExp(`^Not heard yet\\s${view}$`));
  };
  await counts(/^Two\sanswers\sare\sdue\s*and one more later$/, 3);
  const dependency = silence(page, DEPENDENCY);
  await dependency.getByRole('button', { name: /^We heard, about / }).click();
  await expect(dependency.getByText('We heard', { exact: true })).toBeFocused();
  // The day starts at today, and nothing has to be written: whoever just hung up presses once.
  const came = dependency.getByRole('textbox', { name: 'The day it came', exact: true });
  await expect(came).toHaveValue('10 March 2027');
  await dependency.getByRole('button', { name: 'By phone', exact: true }).click();
  await expect(dependency).toContainText('Heard today, by phone');
  await expect(dependency.getByRole('button', { name: /^We heard/ })).toHaveCount(0);
  await counts(/^Two\sanswers\s*are due to you$/, 2);
  // Taken back, it stands there again as soon as the server has said yes, though the page has read nothing since.
  const arrive = await holdReads(page);
  await dependency.getByRole('button', { name: /^Undo/ }).click();
  await expect(dependency.getByRole('button', { name: /^We heard, about / })).toBeVisible();
  await counts(/^Two\sanswers\sare\sdue\s*and one more later$/, 3);
  arrive();
  await dependency.getByRole('button', { name: /^We heard, about / }).click();
  // Not a day that hasn't come, nor one before it was raised: what was written stays.
  await came.fill('24 March 2027');
  await expect(dependency.getByRole('alert')).toHaveText('That day hasn’t come yet. Enter a date no later than today.');
  await dependency.getByRole('textbox', { name: 'What was said (optional)', exact: true }).fill('Their board meets on Sunday.');
  await came.fill('1 February 2027');
  await dependency.getByRole('button', { name: 'In a meeting', exact: true }).click();
  await expect(dependency.getByRole('alert')).toContainText('Not all of this had begun by that day.');
  await came.fill('8 March 2027');
  await dependency.getByRole('button', { name: 'In a meeting', exact: true }).click();
  await expect(dependency).toContainText('Heard 8 March, in a meeting');
  // Their words are held apart from the reader's own language, whichever they are in.
  await expect(dependency).toContainText('“\u2068Their board meets on Sunday.\u2069”');

  // Both say so at the press, before the list has been read again.
  let read: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (read = resolve));
  await page.route('**/trpc/**notHeard.list**', async (route) => {
    await held;
    await route.continue();
  });
  await duty(page).getByRole('button', { name: /^Not needed, about / }).click();
  await counts(/^One\sanswer\s*is due to you$/, 1);
  const again = page.waitForResponse(/notHeard\.list/);
  read();
  await again;
  await page.unroute('**/trpc/**notHeard.list**');
  const settled = page.getByRole('main').getByRole('group').filter({ hasText: 'Contract duty, clause 5.2' });
  await expect(settled.getByRole('button', { name: /^Undo/ })).toBeVisible();
  // It holds without a reason, which can be added in its place.
  await settled.getByRole('textbox', { name: 'Why it isn’t needed', exact: true }).fill('The hospital gives access by itself.');
  await settled.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(settled).toContainText('Why it isn’t needed: The hospital gives access by itself.');
  await counts(/^One\sanswer\s*is due to you$/, 1);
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
    await expect(line).toContainText('38 days late · Last word 2 March');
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
    const silences = page.getByRole('main').getByRole('group').filter({ has: page.getByRole('heading', { level: 2 }) });
    const party = silences.first();
    await expect(party.getByRole('heading', { level: 2, name: QAMAR })).toBeVisible();
    await expect(party).toContainText('The client');
    // All that waits for them stands under their name: the duty that is still open, and the review.
    await expect(party).toContainText('2 things wait for their word.');
    await expect(party).toContainText(REVIEW);
    await expect(party).toContainText('Their work. It was due 28 February');
    await expect(party).toContainText('10 days late · Last word 17 February');

    // The message reaches no one until Layla opens it in their own email and says that it went; then the silence says when they asked.
    await party.getByRole('button', { name: `Write to ${QAMAR}, about ${QAMAR}`, exact: true }).click();
    const letter = page.getByRole('dialog', { name: `Message to ${QAMAR}` });
    await expect(letter).toContainText('Qamar patient portal: two things we need from you');
    await expect(letter).toContainText('We are still waiting for the following from your side');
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
  await expect(managersOnly(page)).toBeVisible();
  // The co-manager reads the same lines.
  await signInAs(page, USERS.hana.email, null);
  const lines = await trpc<{ lines: unknown[] }>(page.request, 'notHeard.list', { projectId: DEMO.project }, 'query');
  expect(lines.lines.length).toBeGreaterThan(0);
});
