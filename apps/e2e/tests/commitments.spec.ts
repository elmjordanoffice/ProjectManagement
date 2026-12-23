import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DEMO, USERS, heading, showMore, signInAs, trpc, waitingForDecision } from './helpers';
import { closePanel, exactly, fact, mine, openTask, panelOf, typeTheDay, unfold } from './plan-pages';

/**
 * Phase 2, promises and daily use (docs/commitments.md): the project manager runs the week from
 * Overview, a team member updates every commitment they own in under a minute, a client
 * representative checks in on their side's commitments, and people prompts reach the project
 * manager alone: not the co-manager, and not whoever signs in next on the same browser.
 *
 * Deputy's meeting topic and progress draft come from the hand-written fixtures (fixtures/index.ts),
 * and the app labels them as such.
 */

const SDD = 'Write the solution design document';
const UX = 'UX design and clickable prototype';
const REVIEW = 'Client review of the design';
/** What Salma's side reads of their review while our two late designs stand before it: nothing is asked of them. */
const REVIEW_WAITS = `${REVIEW} waits for two pieces from the project team: ${UX} and ${SDD}. Nothing is needed from you yet.`;
const HAND_WRITTEN = 'Test text: what Deputy would suggest here was written by hand for the demo.';

type Prompts = { visible: boolean; prompts: { id: string; personId: string; kind: string }[] };
type Commitments = {
  myPersonId: string | null;
  commitments: { taskId: string; name: string; kept: boolean; owners: { personId: string; confidence: string | null }[] }[];
};

/** The offline copy the app keeps in IndexedDB (apps/app/src/lib/kv.ts), as text. */
function keptCopy(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const req = indexedDB.open('almodeer', 1);
        req.onsuccess = () => {
          const get = req.result.transaction('kv', 'readonly').objectStore('kv').get('almodeer.cache');
          get.onsuccess = () => resolve(String(get.result ?? ''));
          get.onerror = () => resolve('');
        };
        req.onerror = () => resolve('');
      }),
  );
}

type PlanTask = { id: string; name: string; version: number; status: string; percentComplete: number };

/** A task of the demo plan as it is now. */
async function planTask(page: Page, name: string): Promise<PlanTask> {
  return (await trpc<{ tasks: PlanTask[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((x) => x.name === name)!;
}

/** Puts a task's progress back as it was, so later journeys see the demo as it is seeded. */
async function restoreProgress(page: Page, before: PlanTask) {
  const now = await planTask(page, before.name);
  if (now.status !== before.status || now.percentComplete !== before.percentComplete) {
    await trpc(page.request, 'tasks.updateProgress', { taskId: now.id, version: now.version, status: before.status, percent: before.percentComplete }, 'mutation');
  }
}

const decisions = (page: Page) => page.getByRole('list', { name: 'Waiting for your decision' });
const prompts = (page: Page) => page.getByRole('region', { name: 'People to talk to' });

test('the project manager runs the week from Overview: decisions, risk, a brief and a person to talk to', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expect(page.getByRole('heading', { name: 'Waiting for your decision' })).toBeVisible();
  await expect(await waitingForDecision(page, (list) => list.getByText('4 people to talk to'))).toBeVisible();
  // The card brings the people prompts into view on the Overview itself, under "Show more", with focus on them (UX-23).
  await decisions(page).getByRole('button', { name: /^4 people to talk to/ }).click();
  await expect(prompts(page)).toBeInViewport();
  await expect(prompts(page)).toBeFocused();
  await page.evaluate(() => window.scrollTo(0, 0));

  // The commitments late or at risk, worst first, and the full list one tap away.
  const atRisk = page.getByRole('list', { name: 'Commitments late or at risk' });
  await expect(atRisk.getByRole('listitem').first()).toContainText(SDD);
  await expect(atRisk.getByRole('listitem')).toHaveCount(5);

  // A commitment opens in the task panel with who owns it, what waits on it and what was said of it. Nothing
  // holds it up, so the panel names nothing that does (UX-56).
  await atRisk.getByRole('button', { name: new RegExp(`^${UX}`) }).click();
  const panel = panelOf(page, UX);
  await expect(panel.getByRole('button', { name: 'Dana Yassin. Press to change who does it' })).toBeVisible();
  await expect(panel.getByRole('list', { name: /^\d+ commitments wait on it$/ }).getByRole('button', { name: REVIEW, exact: true })).toBeVisible();
  await expect(panel.getByRole('heading', { name: /^It can’t move until/ })).toHaveCount(0);
  await unfold(panel, 'What was said');
  await expect(panel.getByRole('list', { name: 'What was said' }).getByText(/^At risk, /).first()).toBeVisible();
  await closePanel(page, panel);

  // Exactly this name: Coming up, lower on the page, has its own "See all contract dates".
  await page.getByRole('button', { name: 'See all', exact: true }).click();
  await expect(page).toHaveURL(/\/run\/commitments\?view=list&filter=risk/);
  await expect(heading(page, 'Commitments')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Filters' }).getByRole('switch', { name: 'Late or at risk', checked: true })).toBeVisible();
  await page.goto('/today');

  // A brief for a meeting with the client, with the one difficult topic chosen by Deputy.
  await page.getByRole('button', { name: 'Prepare for a meeting' }).click();
  const sheet = page.getByRole('dialog', { name: 'Prepare for a meeting' });
  await expect(sheet.getByRole('radio', { name: 'The client', checked: true })).toBeVisible();
  await expect(sheet.getByRole('radio', { name: 'Qamar Health Cluster', checked: true })).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Day of the meeting' }).fill('2027-03-15');
  await sheet.getByRole('button', { name: 'Prepare the brief' }).click();
  await expect(page).toHaveURL(/\/today\/brief\/[0-9a-f-]+$/);
  await expect(heading(page, 'Meeting with Qamar Health Cluster')).toBeVisible();
  const topic = page.getByRole('region', { name: 'The one difficult topic' });
  await expect(topic.getByText(REVIEW)).toBeVisible({ timeout: 30_000 });
  await expect(topic.getByText('Why it is hard')).toBeVisible();
  await expect(topic.getByText('A way to open it')).toBeVisible();
  await expect(topic.getByText(HAND_WRITTEN)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What Qamar Health Cluster is waiting for' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What Qamar Health Cluster owes you' })).toBeVisible();

  // Back on Overview the brief is listed; deleting it takes it away.
  await page.getByRole('button', { name: 'Today' }).click();
  const briefs = page.getByRole('list', { name: 'Meeting briefs' });
  await briefs.getByRole('link', { name: /Meeting with Qamar Health Cluster/ }).click();
  // Delete is not a header button beside Print: it sits in the brief's menu, in red (UX-62).
  await expect(page.getByRole('button', { name: 'Delete brief' })).toHaveCount(0);
  await page.getByRole('button', { name: 'More actions for this brief' }).click();
  await page.getByRole('menu', { name: 'More actions for this brief' }).getByRole('menuitem', { name: 'Delete brief' }).click();
  await page.getByRole('dialog', { name: 'Delete this brief?' }).getByRole('button', { name: 'Delete brief' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByText('Brief deleted.')).toBeVisible();
  await expect(briefs).toHaveCount(0);

  // People prompts are for the project manager alone, and answering one puts it away for that reason.
  await expect(prompts(page).getByText('Only you can see these.')).toBeVisible();
  const dana = prompts(page).getByRole('listitem').filter({ hasText: 'Dana Yassin' });
  await expect(dana.getByText(/Confidence in “UX design and clickable prototype” lowered to “At risk”/)).toBeVisible();
  await dana.getByRole('button', { name: 'We talked' }).click();
  await expect(page.getByText('Done. This will not come back for the same reason.')).toBeVisible();
  await expect(dana).toHaveCount(0);
  await expect(decisions(page).getByText('3 people to talk to')).toBeVisible();
});

test('a team member updates every commitment they own in under a minute, confirming Deputy’s draft', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, '/run/tasks?view=mine');
  const main = page.getByRole('main');
  // Only what needs a word now is asked about: the overdue design document. Work months off that cannot
  // start yet, such as hypercare after go-live, stands under "Later" with where it lands (UX-15).
  await expect(mine(page, SDD)).toBeVisible();
  await expect(main.getByRole('heading', { name: 'When will it land?' })).toHaveCount(1);
  const owned = async () => {
    const data = await trpc<Commitments>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
    return data.commitments.filter((c) => !c.kept && c.owners.some((o) => o.personId === data.myPersonId)).map((c) => ({ ...c, said: c.owners.find((o) => o.personId === data.myPersonId)!.confidence }));
  };
  const names = (await owned()).map((c) => c.name);
  expect(names.length).toBeGreaterThanOrEqual(5);
  const later = main.locator('#mine-later');
  await expect(later.getByRole('heading', { name: 'Later', exact: true })).toBeVisible();
  for (const name of names.filter((n) => n !== SDD)) await expect(later.getByRole('button', { name: new RegExp(`^${exactly(name)}$`) }).first()).toBeVisible();
  // Their integration work waits for the late designs, so it stands there too with what it waits for, and nothing is asked about it.
  await expect(later.getByText(/^Due 18\sApr, lands \d+\s\w+ if the rest goes to plan$/)).toBeVisible();
  await expect(later.getByRole('group')).toHaveCount(0);
  await expect(later.getByRole('slider')).toHaveCount(0);
  await expect(main.getByText('Deputy can write it from what you wrote here')).toBeVisible({ timeout: 30_000 });
  await expect(main.getByText(HAND_WRITTEN)).toBeVisible();

  const started = Date.now();
  // The design document is past its due date, so the question is when it will land, not how sure they
  // are: the drafted update is saved with the day they now expect.
  await expect(main.getByRole('group', { name: 'How sure are you?' })).toHaveCount(0);
  await main.getByRole('button', { name: 'Use this', exact: true }).click();
  await typeTheDay(page, '2027-03-21');
  await main.getByRole('button', { name: 'Say 21 March', exact: true }).click();
  await expect(main.getByText('Deputy can write it from what you wrote here')).toHaveCount(0);
  await expect(main.getByText(/^You expect it on 21\sMarch$/)).toBeVisible();
  for (const name of names.filter((n) => n !== SDD)) {
    await later.getByRole('button', { name: new RegExp(`^${exactly(name)}$`) }).first().click();
    const panel = page.getByRole('dialog', { name: new RegExp(`^${exactly(name)}$`) });
    const sure = panel.getByRole('group', { name: 'How sure are you?' }).getByRole('button', { name: /^Sure / });
    await sure.click();
    await expect(sure).toHaveAttribute('aria-pressed', 'true');
    await closePanel(page, panel);
  }
  expect(Date.now() - started).toBeLessThan(60_000);

  // Every commitment they own now carries their word, and the drafted note is in the record.
  await expect.poll(async () => (await owned()).filter((c) => c.said === null).map((c) => c.name)).toEqual([]);
  const sdd = (await owned()).find((c) => c.name === SDD)!;
  const activity = await trpc<{ items: { kind: string; noteSource?: string | null; confidence?: string; expectedOn?: string | null }[] }>(
    page.request,
    'tasks.activity',
    { taskId: sdd.taskId },
    'query',
  );
  expect(activity.items.filter((i) => i.kind === 'checkin').at(-1)).toMatchObject({ confidence: 'will_miss', noteSource: 'draft', expectedOn: '2027-03-21' });
});

test('a client representative sees the commitments between their side and ours, and checks in on their own', async ({ page, browser }) => {
  await signInAs(page, USERS.salma.email, '/run/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  const owes = page.getByRole('list', { name: 'What your side owes' });
  const review = owes.getByRole('listitem').filter({ hasText: REVIEW });
  await expect(page.getByRole('list', { name: 'What is owed to your side' }).getByText('Solution design accepted')).toBeVisible();
  // The team's own chains and the people map are not theirs to see.
  await expect(page.getByRole('radio', { name: 'Holding others up' })).toHaveCount(0);

  // Their review is past its due date, but it waits for our late designs: it says so, calls nothing overdue and asks nothing.
  await expect(review.getByText(REVIEW_WAITS)).toBeVisible();
  await expect(review.getByText('Late', { exact: true })).toHaveCount(0);
  await expect(review.getByRole('radio', { name: 'At risk' })).toHaveCount(0);
  const when = review.getByRole('group', { name: 'When will it land?' });
  await expect(when).toHaveCount(0);

  // Once both are done it can start: they are asked when it will land, and their old "Sure" is
  // named as theirs and dated, not offered again.
  const team = await browser.newContext();
  const layla = await team.newPage();
  await signInAs(layla, USERS.layla.email, null);
  const before = [await planTask(layla, SDD), await planTask(layla, UX)];
  try {
    for (const task of before) await trpc(layla.request, 'tasks.updateProgress', { taskId: task.id, version: task.version, status: 'done', percent: 100 }, 'mutation');
    await page.reload();
    await expect(review.getByText('Late', { exact: true })).toBeVisible();
    await expect(when.getByText('It was due 28 Feb. Give the day you now expect it, and a note if it helps. You said Sure on 17 Feb.')).toBeVisible();
    await when.getByRole('textbox', { name: 'Expected date' }).fill('2027-03-09');
    await when.getByRole('button', { name: 'Save the date' }).click();
    await expect(when.getByText('Choose today or a later day.')).toBeVisible();
    await when.getByRole('textbox', { name: 'Expected date' }).fill('2027-03-24');
    await when.getByRole('button', { name: 'Save the date' }).click();
    await expect(when.getByText('It was due 28 Feb. Give the day you now expect it, and a note if it helps. Expected 24 Mar.')).toBeVisible();
  } finally {
    for (const task of before) await restoreProgress(layla, task);
    await team.close();
  }

  // Saying early that work not yet due is at risk is thanked by name, never blamed, and they may say
  // in one line what would help; the project manager reads it beside the check-in (UX-57).
  const DATA = 'Anonymised test data from the client';
  const HELP = 'Our data team needs the anonymisation rules by Thursday.';
  const data = owes.getByRole('listitem').filter({ hasText: DATA });
  await data.getByRole('radio', { name: 'At risk' }).click();
  await expect(data.getByText('Layla Haddad will see it beside your check-in.')).toBeVisible();
  await data.getByRole('textbox', { name: 'What would help? (optional)' }).fill(HELP);
  await data.getByRole('button', { name: 'Save as At risk' }).click();
  await expect(page.getByText('Thank you for saying so early. Layla Haddad will see it.', { exact: true })).toBeVisible();
  await expect(data.getByRole('radio', { name: 'At risk', checked: true })).toBeVisible();
  await expect(data.getByText(`Your note: “${HELP}”`)).toBeVisible();

  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list&filter=risk');
  // On a wide screen the list is a table: the note sits in the commitment's own row, under its name.
  const row = page.getByRole('table', { name: 'List' }).getByRole('row').filter({ hasText: DATA });
  await expect(row.getByText(`Salma Rahman: “${HELP}”`)).toBeVisible();
  await row.getByRole('button', { name: new RegExp(DATA) }).click();
  const panel = panelOf(page, DATA);
  await unfold(panel, 'What was said');
  const said = panel.getByRole('list', { name: 'What was said' }).getByRole('listitem').filter({ hasText: HELP });
  await expect(said).toHaveText(/At risk, said on 10\sMar.*Salma\sRahman/);
});

test('how much is done is saved as it is pressed, so nothing set is lost by leaving, and saying again how sure one is keeps it', async ({ page }) => {
  const percentOf = async (name: string) => (await planTask(page, name)).percentComplete;
  const HANDBOOK = 'Write the operations handbook';
  const HYPERCARE = 'Hypercare support';
  await signInAs(page, USERS.yousef.email, null);
  const before = [await planTask(page, HANDBOOK), await planTask(page, HYPERCARE)];
  try {
    // Yousef has said Sure on both before, so each has a last answer that one press says again.
    const list = await trpc<Commitments>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
    for (const name of [HANDBOOK, HYPERCARE]) {
      const taskId = list.commitments.find((c) => c.name === name)!.taskId;
      await trpc(page.request, 'commitments.checkIn', { projectId: DEMO.project, taskId, personId: list.myPersonId, confidence: 'sure' }, 'mutation');
    }
    await page.goto('/run/tasks?view=mine');
    const later = page.locator('#mine-later');
    await later.getByRole('button', { name: HANDBOOK, exact: true }).click();
    let panel = panelOf(page, HANDBOOK);
    const share = panel.getByRole('group', { name: 'How much of it is done' });
    // The figure can be typed as well as moved by tens (UX-54), inside the same control, and either is saved at once.
    await share.getByRole('button', { name: /done\. Press to type it$/ }).click();
    await share.getByRole('textbox', { name: 'Done, in percent' }).fill('50');
    await share.getByRole('textbox', { name: 'Done, in percent' }).press('Enter');
    await expect.poll(() => percentOf(HANDBOOK)).toBe(50);
    // The same answer again is one press, and it leaves the percent as it is.
    const sure = panel.getByRole('group', { name: 'How sure are you?' }).getByRole('button', { name: /^Sure / });
    await expect(sure).toHaveAttribute('aria-pressed', 'true');
    await panel.getByRole('group', { name: 'How sure are you?' }).getByRole('button', { name: /^Likely / }).click();
    await expect(panel.getByText('Saved today')).toBeVisible();
    await sure.click();
    await expect(sure).toHaveAttribute('aria-pressed', 'true');
    expect(await percentOf(HANDBOOK)).toBe(50);
    await closePanel(page, panel);

    // Leaving at once, for another view, loses nothing.
    await later.getByRole('button', { name: HYPERCARE, exact: true }).click();
    panel = panelOf(page, HYPERCARE);
    await panel.getByRole('button', { name: 'More done' }).click();
    await closePanel(page, panel);
    await page.getByRole('group', { name: 'How to see it' }).getByRole('button', { name: 'List' }).click();
    await expect.poll(() => percentOf(HYPERCARE)).toBe(10);
  } finally {
    for (const task of before) await restoreProgress(page, task);
  }
});

test('who waits on a team member is named with what waits, and every row opens it', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, '/run/tasks?view=mine');
  const main = page.getByRole('main');
  await expect(mine(page, SDD)).toBeVisible();
  await expect(main.getByRole('heading', { name: 'Who waits for it' })).toBeVisible();
  // Each row says whose it is, also to someone who hears the page, and opens it (UX-27).
  const waits = main.getByRole('listitem').filter({ has: page.getByRole('button', { name: REVIEW, exact: true }) }).first();
  await expect(waits.getByRole('img', { name: 'Salma Rahman' })).toBeVisible();
  await waits.getByRole('button', { name: REVIEW, exact: true }).click();
  await closePanel(page, panelOf(page, REVIEW));
  // What each of their later pieces comes after stands under it, and opens too.
  const later = main.locator('#mine-later');
  await expect(later.getByRole('img', { name: 'Layla Haddad' }).first()).toBeVisible();
  await later.getByRole('button', { name: 'Solution design accepted', exact: true }).first().click();
  await expect(panelOf(page, 'Solution design accepted')).toBeVisible();
});

test('in the task panel the percent is set in one place, and an answer for someone without an account says whose it is', async ({ page }) => {
  // Due 11 Apr, so the question is how sure they are, not when it will land.
  const BOOKING = 'Build appointment booking';
  await signInAs(page, USERS.layla.email, null);
  const before = await planTask(page, BOOKING);
  try {
    await page.goto('/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    const panel = await openTask(page, BOOKING);
    // One percent control in the whole panel; the question asks only how sure (UX-26).
    const share = panel.getByRole('group', { name: 'How much of it is done' });
    await expect(share).toHaveCount(1);
    await expect(panel.getByRole('button', { name: /%/ })).toHaveCount(1);
    await expect(share.getByRole('button', { name: /%/ })).toHaveText(/0%/);
    // Nothing outside it says a percent, as words or as a field.
    const said = await share.getByText(/%/).count();
    await expect(panel.getByText(/%/)).toHaveCount(said);
    await expect(panel.getByRole('textbox')).toHaveCount(0);
    // Tariq Habib has no account: the panel says plainly that the answer is recorded for him, and as told to whom.
    await panel.getByRole('button', { name: 'Record Tariq Habib’s answer' }).click();
    const record = panelOf(page, 'Record Tariq Habib’s answer');
    await record.getByRole('group', { name: 'How sure is Tariq Habib?' }).getByRole('button', { name: /^Likely / }).click();
    await expect(record.getByText('Recorded today')).toBeVisible();
    await record.getByRole('button', { name: 'Back to the task' }).click();
    await unfold(panel, 'What was said');
    await expect(panel.getByRole('list', { name: 'What was said' }).getByText(/^Likely, told to Layla\sHaddad on 10\sMar$/)).toBeVisible();
    // A few presses are saved a moment later, as one change.
    const version = (await planTask(page, BOOKING)).version;
    for (const _ of [10, 20, 30]) await share.getByRole('button', { name: 'More done' }).click();
    await expect.poll(async () => (await planTask(page, BOOKING)).percentComplete).toBe(30);
    expect((await planTask(page, BOOKING)).version).toBe(version + 1);
  } finally {
    await restoreProgress(page, before);
  }
});

test('a co-manager sees their own commitments on the Overview, one tap from their check-ins', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/today');
  await showMore(page);
  // Managers owe work too (UX-38).
  const line = page.getByRole('link', { name: 'Your commitments 2 open · next Train forty client staff as trainers (18 Jul)' });
  await expect(line).toBeVisible();
  await line.click();
  await expect(page).toHaveURL(/\/run\/tasks\?view=mine$/);
  // Nothing of hers needs a word today, and what comes next stands under Later.
  await expect(page.getByRole('main').getByText('Nothing is waiting for you')).toBeVisible();
  const later = page.locator('#mine-later');
  await expect(later.getByRole('heading', { level: 3 })).toHaveCount(2);
  await expect(later.getByRole('button', { name: 'Train forty client staff as trainers', exact: true })).toBeVisible();
});

test('a client sees how their commitments and ours wait on one another, with both sides of the delay', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/run/commitments');
  const owes = page.getByRole('list', { name: 'What your side owes' });
  const review = owes.getByRole('listitem').filter({ hasText: REVIEW });
  // Their review waits on our late design work, and holds up the milestone owed to them.
  await expect(review.getByText(REVIEW_WAITS)).toBeVisible();
  await expect(review.getByText(/^Holds up: Solution design accepted/)).toBeVisible();
  // What is owed to them names the review as theirs, and says that it waits for us first, so our milestone is not put down to them.
  const owed = page.getByRole('list', { name: 'What is owed to your side' }).getByRole('listitem').filter({ hasText: 'Solution design accepted' });
  await expect(owed.getByText(`Waits on your ${REVIEW} (it waits for the project team first)`, { exact: true })).toBeVisible();
  // Our people wait on it, and she reads that the project team does, never who (E165).
  await expect(review.getByText('The project team waits on it.', { exact: true })).toBeVisible();
  await expect(review.getByText(/Waiting on it|Sami Odeh|Tariq Habib/)).toHaveCount(0);
});

test('a vendor’s page shows all three groups, and says so when one is empty', async ({ page }) => {
  await signInAs(page, USERS.rami.email, '/run/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  for (const group of ['What your side owes', 'What is owed to your side', 'What your people wait on']) {
    await expect(page.getByRole('heading', { name: group })).toBeVisible();
  }
  await expect(page.getByText('Nothing is owed to Bayan Hosting in the plan yet.')).toBeVisible();
  // The hosting they owe waits on our integration work, which is on their page and named there; the late work before it
  // is not on their page, so it is only the project team's, and nothing is asked of them.
  const hosting = page.getByRole('list', { name: 'What your side owes' }).getByRole('listitem').filter({ hasText: 'Production environment ready' });
  await expect(hosting.getByText('Production environment ready waits for the project team. Nothing is needed from you yet.')).toBeVisible();
  await expect(hosting.getByText(/^Waits on: Integrate with the hospital information system/)).toBeVisible();
});

test('a client lands on what their side owes most urgently, checks in right there, and sees both sides’ counts', async ({ page }) => {
  await signInAs(page, USERS.salma.email);
  await expect(heading(page, 'Today')).toBeVisible();
  // Their review waits for our late designs, so it is told as waiting; the next step is what they can do now.
  await expect(page.getByText(REVIEW_WAITS)).toBeVisible();
  await expect(page.getByText(/^Anonymised test data from the client was first agreed for \d+ \w+ 2027\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open Commitments' })).toBeVisible();
  // The check-in is in place, on their own commitment: not due yet, it asks how sure they are.
  await expect(page.getByRole('radio', { name: 'Likely' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'When will it land?' })).toHaveCount(0);
  const sides = page.getByRole('list', { name: 'Between your side and the project team' });
  // Each line is read as its title and its counts; the badge beside it repeats the count for the eye only.
  await expect(sides.getByRole('link', { name: /^What your side owes \d+ open commitments?( · \d+ past (its|their) dates?)?$/ })).toBeVisible();
  await expect(sides.getByRole('link', { name: /^What is owed to your side \d+ open commitments?( · \d+ past (its|their) dates?)?$/ })).toBeVisible();
  // Deputy does nothing for a client yet, so there is no Deputy card here.
  await expect(page.getByText('It does nothing on your behalf on this project, and it never writes to you.')).toHaveCount(0);
  await sides.getByRole('link', { name: /^What your side owes/ }).click();
  await expect(heading(page, 'Commitments')).toBeVisible();
});

test('paths that meet are one chain of avatars: both commitments holding it up first, then the shared path once (UX-56)', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments');
  await expect(page.getByRole('radio', { name: 'Holding others up', checked: true })).toBeVisible();
  const card = page.getByRole('region', { name: `Held up by ${SDD} and ${UX}` });
  // The chain's sentence names both and how much waits on them, and names the drawing beneath it.
  const sentence = new RegExp(`^“${SDD}” and “${UX}” hold up \\d+ commitments\\.$`);
  await expect(card.getByText(sentence)).toBeVisible();
  const chain = card.getByRole('group', { name: sentence });
  // Both are past their dates, so each carries "late"; each opens its commitment.
  for (const name of [SDD, UX]) await expect(chain.getByRole('button', { name: new RegExp(`^${name}, .*: late$`) })).toBeVisible();
  // The client's review, where the two paths meet, is shown once on the whole page.
  await expect(page.getByRole('button', { name: new RegExp(REVIEW) })).toHaveCount(1);
  await chain.getByRole('button', { name: new RegExp(REVIEW) }).click();
  await expect(page.getByRole('dialog', { name: REVIEW })).toBeVisible();
});

test('the Commitments list opens on what is late or at risk, with the same filter words as the plan and All tasks', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
  // The tab is "List": it never was every commitment, so it is not called "All". The contract's dates are Plan → Contract, not a view here.
  await expect(page.getByRole('radiogroup', { name: 'Commitments' }).getByRole('radio')).toHaveText(['Holding others up', 'List', 'By party', 'Who waits on whom']);
  await expect(page.getByRole('radio', { name: 'List', checked: true })).toBeVisible();
  await expect(page.getByText('Each task someone owes, with how sure its owners are and who waits on it.')).toBeVisible();
  // The filter bar of All tasks and the Board (UX-45): its switches combine.
  const bar = page.getByRole('group', { name: 'Filters' });
  await expect(bar.getByRole('switch')).toHaveText(['Late', 'Critical', 'Waiting', 'Late or at risk']);
  await expect(bar.getByRole('switch', { name: 'Late or at risk', checked: true })).toBeVisible();
  await bar.getByRole('switch', { name: 'Late or at risk' }).click();
  await bar.getByRole('switch', { name: 'Late', exact: true }).click();
  await expect(page).toHaveURL(/filter=late(&|$)/);
  // On a wide screen the list is a table, with Owed to in a column of its own, and its headings sort it (UX-48).
  const table = page.getByRole('table', { name: 'List' });
  await expect(table.getByRole('rowgroup').getByRole('row').first()).toBeVisible();
  await expect(table.getByRole('columnheader')).toHaveText(['Commitment', 'Owner', 'Owed to', 'Due', 'Why late or at risk', 'Confidence']);
  const due = table.getByRole('columnheader', { name: 'Due' });
  await expect(due).toHaveAttribute('aria-sort', 'none');
  await due.getByRole('button', { name: 'Due' }).click();
  await expect(due).toHaveAttribute('aria-sort', 'ascending');
  await due.getByRole('button', { name: 'Due' }).click();
  await expect(due).toHaveAttribute('aria-sort', 'descending');
  // A row opens its commitment from its name, as from anywhere else on it.
  await table.getByRole('rowgroup').getByRole('row').first().getByRole('button').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('people prompts reach the project manager alone, never the co-manager', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/today');
  await expect(page.getByRole('heading', { name: 'Waiting for your decision' })).toBeVisible();
  await showMore(page);
  await expect(page.getByRole('heading', { name: 'Commitments late or at risk' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'People to talk to' })).toHaveCount(0);
  await expect(decisions(page).getByText(/people? to talk to/)).toHaveCount(0);

  const answer = await trpc<Prompts>(page.request, 'people.prompts', { projectId: DEMO.project }, 'query');
  expect(answer).toEqual({ visible: false, prompts: [] });
  const refresh = await page.request.post('/trpc/people.refresh', { data: { json: { projectId: DEMO.project } }, headers: { 'x-almodeer-org': DEMO.org } });
  expect(refresh.status()).toBe(403);
});

test('what the project manager saw stays with them when someone else signs in on the same browser', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await showMore(page);
  await expect(prompts(page).getByText('Only you can see these.')).toBeVisible();
  // The app keeps an offline copy of what it read; wait until the prompts are in it.
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('"overloaded"');

  // From here on, note if the private section ever shows, even for a moment.
  await page.addInitScript(() => {
    const w = window as unknown as { sawPrivate: boolean };
    w.sawPrivate = false;
    new MutationObserver(() => {
      if (document.body?.innerText.includes('Only you can see these.')) w.sawPrivate = true;
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.context().clearCookies();
  await signInAs(page, USERS.hana.email, '/today');
  await showMore(page);
  await expect(page.getByRole('heading', { name: 'Commitments late or at risk' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Hana Aziz/ })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { sawPrivate: boolean }).sawPrivate)).toBe(false);
});

test('when commitments do not load, the Overview says so and tries again, never that nothing is waiting', async ({ page }) => {
  // The commitments answer fails; the rest of the same batch is answered as usual.
  let failing = true;
  await page.route(
    (url) => url.pathname.includes('commitments.list'),
    async (route) => {
      const response = await route.fetch();
      if (!failing) return route.fulfill({ response });
      const procedures = decodeURIComponent(new URL(route.request().url()).pathname).split('/trpc/')[1]!.split(',');
      const failed = { error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: 'commitments.list' } } } };
      const body = (await response.json()) as unknown;
      const json = Array.isArray(body) ? body.map((item, i) => (procedures[i] === 'commitments.list' ? failed : item)) : failed;
      await route.fulfill({ response, json });
    },
  );
  await signInAs(page, USERS.layla.email, '/today');
  await expect(page.getByRole('heading', { name: 'Waiting for your decision' })).toBeVisible();
  await showMore(page);
  const alerts = page.getByRole('alert').filter({ hasText: 'This didn’t load' });
  await expect(alerts).toHaveCount(2, { timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Commitments late or at risk' })).toBeVisible();
  await expect(page.getByText('Nothing is waiting for your decision.')).toHaveCount(0);
  // One failure, one way to try again, on the Next step that could not be worked out; the disabled button says why it waits.
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(1);
  const prepareNote = page.getByText('To prepare for a meeting, the commitments need to load first. Try again above.');
  await expect(prepareNote).toBeVisible();

  failing = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(alerts).toHaveCount(0);
  await expect(prepareNote).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Commitments late or at risk' }).getByRole('listitem').first()).toContainText(SDD);
  await expect(await waitingForDecision(page, (list) => list.getByText(/people to talk to/))).toBeVisible();
});

test('every brief for the meetings ahead is listed, and briefs for earlier meetings can still be opened and deleted', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  const create = (meetsOn: string, title: string) =>
    trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'team', meetsOn, title, language: 'en' }, 'mutation');
  const ahead: { id: string }[] = [];
  for (let day = 11; day <= 15; day += 1) ahead.push(await create(`2027-03-${day}`, `Stand-up ${day} March`));
  const earlier = await create('2027-03-01', 'Kick-off review');
  try {
    await page.reload();
    await showMore(page);
    const briefs = page.getByRole('list', { name: 'Meeting briefs' });
    await expect(briefs.getByRole('listitem')).toHaveCount(5);
    await expect(briefs.getByRole('link', { name: /Stand-up 15 March/ })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Earlier meetings' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Show 1 earlier meeting' }).click();
    await expect(page.getByRole('button', { name: 'Hide earlier meetings', expanded: true })).toBeVisible();
    await page.getByRole('list', { name: 'Earlier meetings' }).getByRole('link', { name: /Kick-off review/ }).click();
    await expect(heading(page, 'Kick-off review')).toBeVisible();
    await page.getByRole('button', { name: 'More actions for this brief' }).click();
    await page.getByRole('menuitem', { name: 'Delete brief' }).click();
    await page.getByRole('dialog', { name: 'Delete this brief?' }).getByRole('button', { name: 'Delete brief' }).click();
    await expect(page).toHaveURL(/\/today$/);
    await expect(page.getByRole('button', { name: /earlier meeting/ })).toHaveCount(0);
  } finally {
    // The earlier brief is deleted through the page above; if a step failed first, it is still here.
    const left = await trpc<{ id: string }[]>(page.request, 'briefs.list', { projectId: DEMO.project }, 'query');
    const mine = new Set([...ahead, earlier].map((b) => b.id));
    for (const b of left.filter((x) => mine.has(x.id))) await trpc(page.request, 'briefs.delete', { briefId: b.id }, 'mutation');
  }
});

test('the team and a client each export the commitments they see as a spreadsheet', async ({ page }) => {
  const exportSheet = async () => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export to Excel' }).click();
    const file = await download;
    return { name: file.suggestedFilename(), bytes: await readFile((await file.path())!) };
  };
  await signInAs(page, USERS.layla.email, '/run/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  const team = await exportSheet();
  expect(team.name).toBe('QPP Commitments.xlsx');
  expect(team.bytes.subarray(0, 2).toString()).toBe('PK');

  // A client's representative gets their own side, from the same button on their page.
  await page.context().clearCookies();
  await signInAs(page, USERS.salma.email, '/run/commitments');
  await expect(page.getByRole('list', { name: 'What your side owes' })).toBeVisible();
  const client = await exportSheet();
  expect(client.name).toBe('QPP Commitments.xlsx');
  expect(client.bytes.subarray(0, 2).toString()).toBe('PK');
  expect(client.bytes.equals(team.bytes)).toBe(false);
});

test('on a phone, Export to Excel in the bar shows that it is preparing the file, and a second tap starts no second export', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let asked = 0;
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    (url) => url.pathname.includes('transfer.commitmentsExportLink'),
    async (route) => {
      asked += 1;
      await held;
      await route.abort();
    },
  );
  await signInAs(page, USERS.layla.email, '/run/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  const exportButton = page.getByRole('button', { name: 'Export to Excel' });
  await exportButton.click();
  await expect(exportButton).toHaveAttribute('aria-busy', 'true');
  await exportButton.click({ force: true });
  await expect.poll(() => asked).toBe(1);
  release();
  await expect(page.getByText('The file couldn’t be prepared. Try again.')).toBeVisible();
  await expect(exportButton).not.toHaveAttribute('aria-busy', 'true');
  expect(asked).toBe(1);
});

test('a chosen answer in the task panel is ink, and never the orange of the main action', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
  await page.getByRole('button', { name: new RegExp(SDD) }).first().click();
  const panel = page.getByRole('dialog', { name: SDD });
  await unfold(panel, 'Dates');
  await fact(panel, 'Promised to').click();
  const owedTo = panel.getByRole('radiogroup', { name: 'Promised to' });
  await expect(owedTo.getByRole('radio', { checked: true })).toHaveCount(1);
  // Everything each choice is drawn with: its grounds, its words and its lines.
  const looks = await owedTo.getByRole('radio').evaluateAll((els) =>
    els.map((el) => ({
      chosen: el.getAttribute('aria-checked') === 'true',
      drawn: [el, ...el.querySelectorAll('*')].flatMap((part) => {
        const { backgroundColor, color, borderTopColor, boxShadow } = getComputedStyle(part);
        return [backgroundColor, color, borderTopColor, boxShadow];
      }),
    })),
  );
  expect(looks.length).toBeGreaterThan(1);
  expect(looks.find((l) => l.chosen)!.drawn).toContain('rgb(29, 29, 31)');
  for (const look of looks) expect(look.drawn.join(' ')).not.toContain('255, 95, 26');
});

test('a meeting brief prints and copies as text with Deputy’s coaching line, and without people prompts', async ({ page }) => {
  // The print dialog is replaced in every frame, so the test sees the page that would print.
  await page.addInitScript(() => {
    window.print = () => {
      const top = window.top as Window & { printed?: number };
      top.printed = (top.printed ?? 0) + 1;
    };
  });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await signInAs(page, USERS.layla.email, '/today');
  await showMore(page);
  await page.getByRole('button', { name: 'Prepare for a meeting' }).click();
  const create = page.getByRole('dialog', { name: 'Prepare for a meeting' });
  await create.getByRole('textbox', { name: 'Day of the meeting' }).fill('2027-03-15');
  await create.getByRole('button', { name: 'Prepare the brief' }).click();
  await expect(page).toHaveURL(/\/today\/brief\/[0-9a-f-]+$/);
  const briefId = page.url().split('/').pop()!;
  try {
    await expect(page.getByRole('region', { name: 'The one difficult topic' }).getByText('A way to open it')).toBeVisible({ timeout: 30_000 });

    await page.getByRole('button', { name: 'Copy as text' }).click();
    await expect(page.getByText('The brief is copied as text.')).toBeVisible();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text.startsWith('Meeting with Qamar Health Cluster\nMeeting brief · 15 Mar 2027\n')).toBe(true);
    expect(text).toContain(`The one difficult topic\n${REVIEW}\nWhy it is hard: `);
    expect(text).toContain('Chosen by Deputy. This is coaching for you and is never sent to anyone.');
    expect(text).toContain(HAND_WRITTEN);
    expect(text).toContain('What Qamar Health Cluster is waiting for\n• ');
    expect(text).not.toContain('Only you can see these');
    expect(text).not.toContain('lowered to');

    await page.getByRole('button', { name: 'Print or save as PDF' }).click();
    await expect.poll(() => page.evaluate(() => (window as Window & { printed?: number }).printed ?? 0)).toBe(1);
    const printed = page.frameLocator('#almodeer-print');
    await expect(printed.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(printed.getByRole('heading', { level: 1, name: 'Meeting with Qamar Health Cluster' })).toBeAttached();
    await expect(printed.getByText('Chosen by Deputy. This is coaching for you and is never sent to anyone.')).toBeAttached();
    await expect(printed.getByText('Only you can see these')).toHaveCount(0);
  } finally {
    await trpc(page.request, 'briefs.delete', { briefId }, 'mutation');
  }
});
