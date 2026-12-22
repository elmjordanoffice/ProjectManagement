import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, USERS, confirmDates, confirmFacts, confirmRegisters, ensureReading, expectAccessible, mainNav, presetLook, setLanguage, signInAs, startRegisters, trpc, trpcStatus } from './helpers';
import { moveDay } from './wadi-ghaim';
import { resetDatabase } from '../global-setup';

/**
 * Journey F7, Not heard yet (docs/foresight.md section 1.2, items 21 to 25; section 14.3). On QPP on
 * 10 March 2027, with the contract read and its dates confirmed as journey J1 confirms them and the
 * dependency register confirmed from step 3b's hand-written fixtures, Layla Haddad reads Run → Not
 * heard yet: the dependency on the client's written approval of the hosting company and the contract's
 * duty under clause 5.2, and nothing about Client review of the design, which waits for two late designs
 * of ours. Layla answers a line "We heard; nothing to record" and another "Not needed". On 24 March,
 * Layla asks Yousef Karim for word on Write the solution design document, and Yousef reads the ask on
 * Today. Once both designs are done, Qamar Health Cluster has its line with the review beneath it: Layla
 * opens it from the stakeholders ring's "Parties gone quiet", prepares a message to Qamar, approves it
 * and marks it sent. Yousef, Omar Saleh, Salma Rahman and Rami Aoun are offered no Not heard yet, and a
 * direct call is refused.
 */

const QAMAR = 'Qamar Health Cluster';
const REVIEW = 'Client review of the design';
const DEPENDENCY = 'The client’s written approval of the hosting company';
const SDD = 'Write the solution design document';
const UX = 'UX design and clickable prototype';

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
  await expect(page.getByRole('heading', { level: 1, name: 'Not heard yet' })).toBeVisible();
}

/** Marks both designs the client's review waits for as done, and gives the way to put them back as they were. */
async function finishDesigns(request: APIRequestContext): Promise<() => Promise<void>> {
  type Row = { id: string; name: string; version: number; status: 'not_started' | 'in_progress' | 'done'; percentComplete: number };
  const read = async () => (await trpc<{ tasks: Row[] }>(request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.filter((t) => t.name === SDD || t.name === UX);
  const before = await read();
  const set = async (to: (t: Row) => { status: Row['status']; percent?: number }) =>
    void (await trpc(request, 'plan.setProgressMany', { projectId: DEMO.project, tasks: (await read()).map((t) => ({ taskId: t.id, version: t.version, ...to(t) })) }, 'mutation'));
  await set(() => ({ status: 'done' }));
  return () =>
    set((t) => {
      const was = before.find((b) => b.id === t.id)!;
      return { status: was.status, percent: was.percentComplete };
    });
}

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

test('F7: the lines on 10 March 2027 name records, the soonest needed first, and ask no one about work that waits for something late', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await openNotHeard(page);
  await expect(page.getByRole('status').filter({ hasText: '3 things we have not heard about, the soonest needed first.' })).toBeVisible();
  // The client's review cannot start before two late designs of ours are done, so nobody is asked about it, and Qamar has no line of its own.
  await expect(page.getByText(REVIEW)).toHaveCount(0);
  await expect(page.getByText(new RegExp(`Nothing recorded from ${QAMAR}`))).toHaveCount(0);
  // A record is named once: its title, then what has not been heard, with the day of its last word, never today.
  const dependency = page.getByRole('listitem').filter({ hasText: DEPENDENCY });
  await expect(dependency).toContainText('Needed by 15 March 2027; nothing recorded since 24 February 2027.');
  await expect(dependency.getByText(DEPENDENCY)).toHaveCount(1);
  // The duty under clause 5.2 stands alone, so it says who owes it. Its date has passed: it says so in words beside the red.
  const duty = page.getByRole('listitem').filter({ hasText: `Owed by ${QAMAR} under clause 5.2, due by 7 February 2027; nothing records that it was done.` });
  await expect(duty).toBeVisible();
  await expect(duty.getByText('Overdue', { exact: true })).toBeVisible();
  // Each line's answers are buttons with their words, a fingertip tall on a touch screen and never behind a "⋯".
  await expect(dependency.getByRole('button', { name: `We heard; nothing to record: ${DEPENDENCY}.` })).toBeVisible();
  await expect(dependency.getByRole('button', { name: `Not needed: ${DEPENDENCY}.` })).toBeVisible();
  // No control by person: no filter, sort or group by anyone.
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await expectAccessible(page);
});

test('F7: "We heard; nothing to record" and "Not needed" each take their words, and the line goes', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await openNotHeard(page);
  const dependency = page.getByRole('listitem').filter({ hasText: DEPENDENCY });
  await dependency.getByRole('button', { name: /^We heard; nothing to record: / }).click();
  const heard = page.getByRole('dialog', { name: 'We heard; nothing to record' });
  await heard.getByRole('textbox', { name: 'What we heard' }).fill('Salma confirmed by phone that the approval is signed this week.');
  await heard.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(DEPENDENCY)).toHaveCount(0);
  const duty = page.getByRole('listitem').filter({ hasText: /under clause 5\.2/ });
  await duty.getByRole('button', { name: /^Not needed: / }).click();
  const notNeeded = page.getByRole('dialog', { name: 'Not needed' });
  await notNeeded.getByRole('textbox', { name: 'Why it is not needed' }).fill('The test environments were handed over at kick-off.');
  await notNeeded.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(/under clause 5\.2/)).toHaveCount(0);
});

test('F7: on 24 March, Layla asks Yousef for word; Yousef reads it on Today, beside the commitment', async ({ page, browser }) => {
  await signInAs(page, USERS.layla.email, null);
  await moveDay(page.request, '2027-03-24');
  try {
    await openNotHeard(page);
    const line = page.getByRole('listitem').filter({ hasText: SDD }).filter({ hasText: 'No check-in since 2 March 2027.' });
    await line.getByRole('button', { name: `Ask for word: ${SDD}`, exact: true }).click();
    await expect(line).toContainText('Asked on 24 March 2027');
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const yousef = await ctx.newPage();
    await signInAs(yousef, USERS.yousef.email, '/today');
    await expect(yousef.getByText(`${USERS.layla.name} asks for word on ${SDD}.`)).toBeVisible();
    await ctx.close();
  } finally {
    await moveDay(page.request, '2027-03-10');
  }
});

test('F7: once both designs are done, the stakeholders ring counts Qamar among the parties gone quiet, and a message to them waits for Layla’s approval', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  const putBack = await finishDesigns(page.request);
  try {
    // The ring counts the party, and its line opens Not heard yet on it.
    await page.goto('/report/health');
    await expect(page.getByText(/party gone quiet while it owes work soon/)).toBeVisible();
    await page.getByRole('button', { name: /Qamar Health Cluster, nothing recorded since 17 February 2027/ }).click();
    await expect(page).toHaveURL(/\/run\/not-heard\?party=/);
    const party = page.getByRole('listitem').filter({ hasText: `Nothing recorded from ${QAMAR} since 17 February 2027. Needed by 28 February 2027.` });
    await expect(party).toBeVisible();
    await expect(party.getByText('Overdue', { exact: true }).first()).toBeVisible();
    // The party's records stand beneath its line.
    const card = page.locator('div').filter({ has: party }).filter({ hasText: REVIEW }).last();
    await expect(card.getByRole('listitem').filter({ hasText: REVIEW })).toContainText('No check-in since 17 February 2027.');

    // A message to Qamar reaches no one until Layla approves it and marks it sent; then the line reads "Asked on".
    await party.getByRole('button', { name: `Prepare a message: ${QAMAR}`, exact: true }).first().click();
    const sheet = page.getByRole('dialog', { name: `Request for word: ${QAMAR}` });
    await expect(sheet).toContainText('We have not yet had word on the following');
    await expect(sheet).toContainText(REVIEW);
    await expect(sheet).toContainText('Draft');
    await sheet.getByRole('button', { name: 'Approve', exact: true }).click();
    await sheet.getByRole('button', { name: 'Mark as sent today', exact: true }).click();
    await expect(sheet).toContainText('Asked on 10 March 2027');
    await page.keyboard.press('Escape');
    await expect(party).toContainText('Asked on 10 March 2027');
  } finally {
    await putBack();
  }
});

test('F7: no one but the managers is offered Not heard yet, and a direct call is refused', async ({ page }) => {
  for (const who of [USERS.yousef, USERS.omar, USERS.salma, USERS.rami]) {
    await signInAs(page, who.email, '/run');
    await expect(mainNav(page).getByRole('link', { name: 'Not heard yet' })).toHaveCount(0);
    expect(await trpcStatus(page.request, 'notHeard.list', { projectId: DEMO.project }, 'query')).toBe(403);
  }
  await signInAs(page, USERS.yousef.email, '/run/not-heard');
  await expect(page).not.toHaveURL(/not-heard/);
  // The co-manager reads the same lines.
  await signInAs(page, USERS.hana.email, null);
  const lines = await trpc<{ lines: unknown[] }>(page.request, 'notHeard.list', { projectId: DEMO.project }, 'query');
  expect(lines.lines.length).toBeGreaterThan(0);
});
