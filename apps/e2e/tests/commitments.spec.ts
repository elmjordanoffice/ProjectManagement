import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DEMO, USERS, expectPage, heading, signInAs, trpc } from './helpers';

/**
 * Phase 2, promises and daily use (docs/commitments.md): the project manager runs the week from
 * Today, a team member updates every commitment they own in under a minute, a client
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

/** What only the project manager may see, opened from their Today, and the people to talk to within it. */
async function openPrompts(page: Page): Promise<Locator> {
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Private to you', exact: true }).click();
  await main.getByRole('button', { name: 'Prompts about people', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'People to talk to' });
  await expect(panel.getByText('Only you can see these.')).toBeVisible();
  return panel;
}

/** The panel that prepares a brief for a meeting, and lists those prepared before. */
async function openMeeting(page: Page): Promise<Locator> {
  await page.getByRole('main').getByRole('button', { name: 'Prepare another meeting', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Prepare a meeting' });
  await expect(panel).toBeVisible();
  return panel;
}

/** Deletes the brief that is open, from its foot, asked once more in its own place. */
async function deleteBrief(page: Page) {
  await page.getByRole('main').getByRole('button', { name: 'Delete this brief', exact: true }).click();
  await page.getByRole('group', { name: 'Delete this brief?' }).getByRole('button', { name: 'Delete brief', exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expectPage(page, 'Today');
}

test('the project manager runs the week from Today: the late work others wait on, a brief and a person to talk to', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expectPage(page, 'Today');
  // The late work that holds the most up is what the page says first, each piece with its owner and how late it is.
  await expect(heading(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: new RegExp(`^${SDD}, Yousef Karim, .+ late, due 14 February$`) })).toBeVisible();

  // A commitment opens in the task panel with who owns it, what waits on it and its check-ins. Nothing
  // holds it up, so only the direction that has something is headed (UX-56).
  await main.getByRole('button', { name: new RegExp(`^${UX}, Dana Yassin, .+ late, due 10 February$`) }).click();
  const panel = page.getByRole('dialog', { name: UX });
  await expect(panel.getByRole('heading', { name: 'Commitment' })).toBeVisible();
  await expect(panel.getByRole('list', { name: 'What waits on it' }).getByRole('button', { name: new RegExp(REVIEW) })).toBeVisible();
  await expect(panel.getByRole('list', { name: 'What it waits on' })).toHaveCount(0);
  await expect(panel.getByText('Check-ins', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  // Everything late or at risk, worst first, is one press away.
  await main.getByRole('link', { name: 'Open the tasks', exact: true }).click();
  await expect(page).toHaveURL(/\/run\/commitments\?view=list&filter=risk/);
  await expect(heading(page, 'Commitments')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Filters' }).getByRole('switch', { name: 'Late or at risk', checked: true })).toBeVisible();
  await page.goto('/today');

  // A brief for a meeting with the client, with the one difficult topic chosen by Deputy.
  let meeting = await openMeeting(page);
  await expect(meeting.getByRole('button', { name: 'The client', pressed: true })).toBeVisible();
  await meeting.getByRole('textbox', { name: 'The day' }).fill('15 March 2027');
  await meeting.getByRole('button', { name: 'Prepare it', exact: true }).click();
  await expect(page).toHaveURL(/\/today\/brief\/[0-9a-f-]+$/);
  await expectPage(page, 'Meeting with Qamar Health Cluster');
  // It leads with the topic: what it is about, why it is hard, and words to open it with.
  await expect(heading(page, 'One hard topic to open with')).toBeVisible();
  await expect(main.getByRole('heading', { level: 2, name: REVIEW })).toBeVisible({ timeout: 30_000 });
  await expect(main.getByText('Why it is hard')).toBeVisible();
  await expect(main.getByText('A way to open it')).toBeVisible();
  await expect(main.getByText(HAND_WRITTEN)).toBeVisible();
  await expect(main.getByRole('region', { name: 'What Qamar Health Cluster is waiting for' })).toBeVisible();
  await expect(main.getByRole('region', { name: 'What Qamar Health Cluster owes you' })).toBeVisible();

  // Back on Today the brief stands with those prepared before; deleting it takes it away.
  await main.getByRole('link', { name: 'Back to Today', exact: true }).click();
  meeting = await openMeeting(page);
  await expect(meeting.getByRole('heading', { name: 'Prepared before' })).toBeVisible();
  await meeting.getByRole('link', { name: 'Meeting with Qamar Health Cluster', exact: true }).click();
  await deleteBrief(page);
  meeting = await openMeeting(page);
  await expect(meeting.getByRole('button', { name: 'Prepare it', exact: true })).toBeVisible();
  await expect(meeting.getByRole('link', { name: 'Meeting with Qamar Health Cluster', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // People prompts are for the project manager alone, and answering one puts it away for that reason.
  let people = await openPrompts(page);
  await expect(people.getByRole('listitem')).toHaveCount(4);
  const dana = people.getByRole('listitem').filter({ hasText: 'Dana Yassin' });
  await expect(dana.getByText(/Confidence in “UX design and clickable prototype” lowered to “At risk”/)).toBeVisible();
  await dana.getByRole('button', { name: 'We talked' }).click();
  await expect(dana.getByRole('button')).toHaveCount(0);
  await page.reload();
  people = await openPrompts(page);
  await expect(people.getByRole('listitem')).toHaveCount(3);
  await expect(people.getByRole('listitem').filter({ hasText: 'Dana Yassin' })).toHaveCount(0);
});

test('a team member updates every commitment they own in under a minute, confirming Deputy’s draft', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, '/run/tasks?view=mine');
  const panel = page.getByRole('region', { name: 'How sure are you?' });
  await expect(panel).toBeVisible();
  // Only what needs a word now is open: the overdue design document. Work months off that cannot
  // start yet, such as hypercare after go-live, is folded under "Later commitments" (UX-15).
  const later = panel.getByRole('button', { name: /^Later commitments \(\d+\)$/ });
  await expect(later).toHaveAttribute('aria-expanded', 'false');
  await expect(panel.getByRole('button', { name: SDD, exact: true })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Hypercare support', exact: true })).toHaveCount(0);
  await later.click();
  await expect(later).toHaveAttribute('aria-expanded', 'true');
  // Their integration work waits for the late designs, so it stands apart and nothing is asked about it. Others wait on some of the rest, so nothing says that nobody does.
  const held = panel.getByRole('list', { name: 'Waiting for earlier work, so nothing is asked of you yet.' });
  await expect(held.getByRole('listitem')).toHaveCount(1);
  await expect(held.getByRole('button', { name: 'Integrate with the hospital information system', exact: true })).toBeVisible();
  await expect(panel.getByText('Not due for four weeks or more. Answer any of them whenever you like.')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Hypercare support', exact: true })).toBeVisible();
  const items = panel.getByRole('listitem');
  const names = (await items.allInnerTexts()).map((text) => text.split('\n').map((l) => l.trim()).filter(Boolean)[0]!);
  expect(names.length).toBeGreaterThanOrEqual(5);
  // Found by its own name: the integration work's row names the design document too, as what it waits for.
  const draft = items.filter({ has: page.getByRole('button', { name: SDD, exact: true }) });
  await expect(draft.getByText('Deputy drafted this from your comments')).toBeVisible({ timeout: 30_000 });
  await expect(draft.getByText(HAND_WRITTEN)).toBeVisible();

  const started = Date.now();
  // The design document is past its due date, so the question is when it will land, not how sure they
  // are: the drafted update is saved with the day they now expect.
  await expect(draft.getByRole('group', { name: 'When will it land?' })).toBeVisible();
  await expect(draft.getByRole('radio', { name: 'Likely' })).toHaveCount(0);
  await draft.getByRole('textbox', { name: 'Expected date' }).fill('2027-03-21');
  await draft.getByRole('button', { name: 'Save the date' }).click();
  await expect(draft.getByText('Deputy drafted this from your comments')).toHaveCount(0);
  await expect(draft.getByText(/Expected 21 Mar/)).toBeVisible();
  for (const name of names.filter((n) => n !== SDD)) {
    const item = items.filter({ has: page.getByRole('button', { name, exact: true }) });
    await item.getByRole('radio', { name: 'Sure' }).click();
    await expect(item.getByRole('radio', { name: 'Sure', checked: true })).toBeVisible();
  }
  expect(Date.now() - started).toBeLessThan(60_000);

  // Every commitment they own now carries their word, and the drafted note is in the record.
  const data = await trpc<Commitments>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
  const mine = data.commitments.filter((c) => !c.kept && c.owners.some((o) => o.personId === data.myPersonId));
  expect(mine.map((c) => c.name).sort()).toEqual([...names].sort());
  for (const c of mine) expect(c.owners.find((o) => o.personId === data.myPersonId)!.confidence).not.toBeNull();
  const sdd = mine.find((c) => c.name === SDD)!;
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
  await expect(page.getByRole('dialog', { name: DATA }).getByText(`Salma Rahman: “${HELP}”`)).toBeVisible();
});

test('a percent set on a check-in is never lost unsaid: it asks for the tap, and leaving offers to save it', async ({ page }) => {
  const percentOf = async (name: string) => (await planTask(page, name)).percentComplete;
  const HANDBOOK = 'Write the operations handbook';
  const HYPERCARE = 'Hypercare support';
  await signInAs(page, USERS.yousef.email, null);
  const before = [await planTask(page, HANDBOOK), await planTask(page, HYPERCARE)];
  try {
    // Yousef has said Sure on both before, so each offers "Still sure" and has a last answer to save with.
    const list = await trpc<Commitments>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
    for (const name of [HANDBOOK, HYPERCARE]) {
      const taskId = list.commitments.find((c) => c.name === name)!.taskId;
      await trpc(page.request, 'commitments.checkIn', { projectId: DEMO.project, taskId, personId: list.myPersonId, confidence: 'sure' }, 'mutation');
    }
    await page.goto('/run/tasks?view=mine');
    const panel = page.getByRole('region', { name: 'How sure are you?' });
    await panel.getByRole('button', { name: /^Later commitments/ }).click();
    const handbook = panel.getByRole('listitem').filter({ has: page.getByRole('button', { name: HANDBOOK, exact: true }) });
    await expect(handbook.getByText('One tap saves it.')).toBeVisible();
    // A quick value sets it in one tap; the line under the choices and the chosen level then ask for the tap (UX-05).
    await handbook.getByRole('button', { name: 'Set to 50%' }).click();
    await expect(handbook.getByText(/Tap how sure you are to save 50%\.$/)).toBeVisible();
    await expect(handbook.getByRole('radio', { name: 'Sure, tap to save 50%', checked: true })).toBeVisible();
    await expect(handbook.getByText(/Tap to save$/)).toBeVisible();
    // The same answer again is one tap, and it saves the percent with it.
    await handbook.getByRole('button', { name: 'Still sure' }).click();
    await expect(page.getByText('Saved: Sure.')).toBeVisible();
    await expect.poll(() => percentOf(HANDBOOK)).toBe(50);
    await expect(handbook.getByText(/You said Sure on 10 Mar · One tap saves it\.$/)).toBeVisible();

    // Moving on with a changed percent says it was not saved, and offers to save it with the last answer.
    const hypercare = panel.getByRole('listitem').filter({ has: page.getByRole('button', { name: HYPERCARE, exact: true }) });
    await hypercare.getByRole('button', { name: 'Raise to 10%' }).click();
    await expect(hypercare.getByText(/Tap how sure you are to save 10%\.$/)).toBeVisible();
    await page.getByRole('radiogroup', { name: 'Tasks' }).getByRole('radio', { name: 'All tasks' }).click();
    await expect(page.getByText(`Not saved: 10% done on ${HYPERCARE}.`)).toBeVisible();
    await page.getByRole('button', { name: 'Save as Sure' }).click();
    await expect.poll(() => percentOf(HYPERCARE)).toBe(10);
  } finally {
    for (const task of before) await restoreProgress(page, task);
  }
});

test('who waits on a team member is named with what they wait on, and every row opens it', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, '/run/tasks?view=mine');
  const now = page.getByRole('region', { name: 'What matters now' });
  await expect(now.getByRole('heading', { name: 'Waiting on you' })).toBeVisible();
  await expect(now.getByRole('heading', { name: 'You’re waiting on' })).toBeVisible();
  // Waiting on one commitment, the row names it and opens it (UX-27).
  await now.getByRole('button', { name: `Salma Rahman Waits on ${SDD}`, exact: true }).click();
  await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: SDD })).toHaveCount(0);
  // Waiting on two, it opens a short list by due date, and each one opens.
  const layla = now.getByRole('button', { name: 'Layla Haddad Waits on 2 of yours' });
  await expect(layla).toHaveAttribute('aria-expanded', 'false');
  await layla.click();
  const theirs = now.getByRole('list', { name: 'Layla Haddad: what they wait on from you' });
  await expect(theirs.getByRole('button')).toHaveCount(2);
  await expect(theirs.getByRole('button').first()).toContainText('Migrate data and rehearse go-live');
  await theirs.getByRole('button', { name: /^Hypercare support/ }).click();
  await expect(page.getByRole('dialog', { name: 'Hypercare support' })).toBeVisible();
});

test('in the task panel the percent is set once, beside Status, and an update for someone without an account says whose it is', async ({ page }) => {
  // Due 11 Apr, so the check-in asks how sure, not when it will land.
  const BOOKING = 'Build appointment booking';
  await signInAs(page, USERS.layla.email, null);
  const before = await planTask(page, BOOKING);
  try {
    await page.goto('/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    await page.getByRole('button', { name: `Open: ${BOOKING}` }).click();
    const panel = page.getByRole('dialog', { name: BOOKING });
    // One percent control, beside Status; the commitment's check-in asks only how sure (UX-26).
    await expect(panel.getByRole('group', { name: 'Percent done' })).toBeVisible();
    await expect(panel.getByRole('group', { name: 'Done so far' })).toHaveCount(0);
    // Its number can be typed on the number keyboard too (UX-54), inside the same control.
    await expect(panel.getByRole('textbox', { name: 'Percent done' })).toHaveCount(1);
    await expect(panel.getByRole('group', { name: 'Percent done' }).getByRole('textbox', { name: 'Percent done' })).toBeVisible();
    // Tariq Habib has no account: the panel says plainly the update is recorded for them, and as told to whom.
    await expect(panel.getByText('Record an update for Tariq Habib', { exact: true })).toBeVisible();
    await expect(panel.getByText('One tap records it for Tariq Habib.')).toBeVisible();
    await panel.getByRole('radio', { name: 'Likely' }).click();
    await expect(page.getByText('Saved for Tariq Habib: Likely, as told to you today.')).toBeVisible();
    await expect(panel.getByText('Checked in 10 Mar, as told to Layla Haddad', { exact: true })).toBeVisible();
    // A quick value is saved a moment later, as one change.
    await panel.getByRole('button', { name: 'Set to 75%' }).click();
    await expect.poll(async () => (await planTask(page, BOOKING)).percentComplete).toBe(75);
  } finally {
    await restoreProgress(page, before);
  }
});

test('a co-manager’s own commitments are on My tasks, with nothing asked of them today', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/today');
  await expectPage(page, 'Today');
  // Managers owe work too (UX-38). Neither piece is theirs to act on yet, so Today asks nothing of them.
  await expect(page.getByText('Train forty client staff as trainers')).toHaveCount(0);
  await page.goto('/run/tasks?view=mine');
  const panel = page.getByRole('region', { name: 'How sure are you?' });
  await expect(panel.getByText('Nothing needs a word from you today.')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Later commitments (2)' })).toBeVisible();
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

test('a client lands on what their side is waiting for, with what each side owes the other, and nothing of ours called late', async ({ page }) => {
  await signInAs(page, USERS.salma.email);
  await expectPage(page, 'Today');
  const main = page.getByRole('main');
  // Their review waits for our two late designs. That it waits is said; that ours are late, whose they are and what they are called is not.
  await expect(heading(page, 'Your next step waits for two deliveries')).toBeVisible();
  await expect(main.getByRole('listitem').filter({ hasText: REVIEW }).first()).toContainText('28 February, as first agreed');
  await expect(main.getByRole('button', { name: 'Ask Layla when to expect them', exact: true })).toBeVisible();
  // What they last said of it, with a way to change it: nothing asks them again. It is the day an earlier journey gave, where that ran.
  const said = main.getByRole('region', { name: 'What you last said' });
  await expect(said).toContainText(/24\sMarch, said on 10\sMarch|Sure, on 17\sFebruary/);
  await expect(said.getByRole('button', { name: 'Change your answer' })).toBeVisible();
  const sides = main.getByRole('region', { name: 'You owe two, Sarab Systems owes you seven' });
  await expect(sides.getByRole('img', { name: /^Between you and Sarab Systems\./ })).toBeVisible();
  const text = await main.innerText();
  for (const ours of [UX, SDD, 'Dana Yassin', 'late', 'risk', 'forecast', 'pace']) expect(text, ours).not.toContain(ours);
  // Deputy does nothing for a client yet, so there is no Deputy card here.
  await expect(page.getByText('It does nothing on your behalf on this project, and it never writes to you.')).toHaveCount(0);
  await sides.getByRole('link', { name: 'Open Commitments', exact: true }).click();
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
  await expectPage(page, 'Today');
  await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  await expect(page.getByText(/people to talk to|Prompts about people/i)).toHaveCount(0);
  // A co-manager may hold a private review, so the way to what is theirs alone can stand there: it says nothing of people.
  const own = page.getByRole('main').getByRole('button', { name: 'Private to you', exact: true });
  if (await own.isVisible()) {
    await own.click();
    await expect(page.getByRole('main').getByRole('link', { name: 'Private reviews', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Prompts about people' })).toHaveCount(0);
  }

  const answer = await trpc<Prompts>(page.request, 'people.prompts', { projectId: DEMO.project }, 'query');
  expect(answer).toEqual({ visible: false, prompts: [] });
  const refresh = await page.request.post('/trpc/people.refresh', { data: { json: { projectId: DEMO.project } }, headers: { 'x-almodeer-org': DEMO.org } });
  expect(refresh.status()).toBe(403);
});

test('what the project manager saw stays with them when someone else signs in on the same browser', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await expectPage(page, 'Today');
  await openPrompts(page);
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
  await expectPage(page, 'Today');
  await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Hana Aziz/ })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { sawPrivate: boolean }).sawPrivate)).toBe(false);
});

test('when commitments do not load, Today says so and tries again, never that nothing is waiting', async ({ page }) => {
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
  // What needs them is still said and counted. The two drawings that rest on the commitments each say that they didn’t load.
  await expect(heading(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByText(/^\d+\sthings need you$/)).toBeVisible();
  const alerts = main.getByRole('alert').filter({ hasText: 'This didn’t load' });
  await expect(alerts).toHaveCount(2, { timeout: 20_000 });
  await expect(main.getByText(/Nothing needs you|Nothing is waiting/)).toHaveCount(0);

  // It is one failure, so either way of trying again brings both back.
  failing = false;
  await alerts.first().getByRole('button', { name: 'Try again' }).click();
  await expect(alerts).toHaveCount(0);
  await expect(main.getByRole('button', { name: new RegExp(`^${SDD}, Yousef Karim`) })).toBeVisible();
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
    const meeting = await openMeeting(page);
    const briefs = meeting.getByRole('list');
    await expect(briefs.getByRole('listitem')).toHaveCount(6);
    await expect(briefs.getByRole('link', { name: 'Stand-up 15 March', exact: true })).toBeVisible();
    // Those ahead come first, the nearest of them at the top, and the one that was held is last, with its day.
    await expect(briefs.getByRole('listitem').first()).toContainText('Stand-up 11 March');
    await expect(briefs.getByRole('listitem').last()).toContainText('Kick-off review');
    await expect(briefs.getByRole('listitem').last()).toContainText('1 March');
    await briefs.getByRole('link', { name: 'Kick-off review', exact: true }).click();
    await expectPage(page, 'Kick-off review');
    await deleteBrief(page);
    await expect((await openMeeting(page)).getByRole('listitem')).toHaveCount(5);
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

test('a chosen chip is neutral, raised as the chosen segment is, and never the orange of the main action', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
  await page.getByRole('button', { name: new RegExp(SDD) }).first().click();
  const owedTo = page.getByRole('dialog', { name: SDD }).getByRole('radiogroup', { name: 'Owed to' });
  const chips = owedTo.getByRole('radio');
  await expect(owedTo.getByRole('radio', { checked: true })).toHaveCount(1);
  const looks = await chips.evaluateAll((els) => els.map((el) => ({ chosen: el.getAttribute('aria-checked') === 'true', fill: getComputedStyle(el).backgroundColor })));
  // White, the chosen segment's fill in the light appearance; the others sit on the grey fill.
  expect(looks.filter((l) => l.chosen).map((l) => l.fill)).toEqual(['rgb(255, 255, 255)']);
  for (const look of looks) expect(look.fill).not.toBe('rgb(255, 95, 26)');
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
  const create = await openMeeting(page);
  await create.getByRole('textbox', { name: 'The day' }).fill('15 March 2027');
  await create.getByRole('button', { name: 'Prepare it', exact: true }).click();
  await expect(page).toHaveURL(/\/today\/brief\/[0-9a-f-]+$/);
  const briefId = page.url().split('/').pop()!;
  try {
    await expect(page.getByRole('main').getByText('A way to open it')).toBeVisible({ timeout: 30_000 });

    await page.getByRole('button', { name: 'Copy as text' }).click();
    await expect(page.getByRole('main').getByText('Copied', { exact: true })).toBeVisible();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text.startsWith('Meeting with Qamar Health Cluster\nMeeting brief · 15 Mar 2027\n')).toBe(true);
    expect(text).toContain(`The one difficult topic\n${REVIEW}\nWhy it is hard: `);
    expect(text).toContain('Chosen by Deputy. This is coaching for you and is never sent to anyone.');
    expect(text).toContain(HAND_WRITTEN);
    expect(text).toContain('What Qamar Health Cluster is waiting for\n• ');
    expect(text).not.toContain('Only you can see these');
    expect(text).not.toContain('lowered to');

    await page.getByRole('button', { name: 'Print', exact: true }).click();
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
