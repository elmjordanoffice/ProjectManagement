import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DEMO, USERS, heading, showMore, signInAs, trpc, waitingForDecision } from './helpers';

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
const WAITS_FOR_US = 'aits for two deliveries from the project team. Nothing is needed from you yet.';
/** On the piece's own row, and in a sentence that names it. */
const ROW_WAITS = `W${WAITS_FOR_US}`;
const REVIEW_WAITS = `${REVIEW} w${WAITS_FOR_US}`;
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

  // A commitment opens in the task panel with who owns it, what waits on it and its check-ins. Nothing
  // holds it up, so only the direction that has something is headed (UX-56).
  await atRisk.getByRole('button', { name: new RegExp(`^${UX}`) }).click();
  const panel = page.getByRole('dialog', { name: UX });
  await expect(panel.getByRole('heading', { name: 'Commitment' })).toBeVisible();
  await expect(panel.getByRole('list', { name: 'What waits on it' }).getByRole('button', { name: new RegExp(REVIEW) })).toBeVisible();
  await expect(panel.getByRole('list', { name: 'What it waits on' })).toHaveCount(0);
  await expect(panel.getByText('Check-ins', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  // Exactly this name: Coming up, lower on the page, has its own "See all contract dates".
  await page.getByRole('button', { name: 'See all', exact: true }).click();
  await expect(page).toHaveURL(/\/run\/commitments\?view=list&filter=risk/);
  await expect(heading(page, 'Commitments')).toBeVisible();
  // The list says that one filter is on, and its panel which.
  await page.getByRole('button', { name: 'Filter, 1 on', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Filters' }).getByRole('checkbox', { name: 'Late or at risk', checked: true })).toBeVisible();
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
  await expect(page.getByRole('button', { name: 'Holding others up' })).toHaveCount(0);

  // Their review is past its date, but it waits for two pieces of ours: it says how many, not which nor that they are late, and asks nothing.
  await expect(review.getByText(ROW_WAITS)).toBeVisible();
  await expect(review.getByText(/ days? late$/)).toHaveCount(0);
  await expect(review.getByRole('button')).toHaveCount(0);
  const when = page.getByRole('dialog', { name: 'When will it land?' });

  // Once both are done it can start: they are asked when it will land, and their old "Sure" is
  // named as theirs and dated, not offered again.
  const team = await browser.newContext();
  const layla = await team.newPage();
  await signInAs(layla, USERS.layla.email, null);
  const before = [await planTask(layla, SDD), await planTask(layla, UX)];
  try {
    for (const task of before) await trpc(layla.request, 'tasks.updateProgress', { taskId: task.id, version: task.version, status: 'done', percent: 100 }, 'mutation');
    await page.reload();
    await expect(review.getByText('10 days late', { exact: true })).toBeVisible();
    await expect(review.getByText('You said Sure on 17 Feb')).toBeVisible();
    await review.getByRole('button', { name: `Change it: ${REVIEW}` }).click();
    // A day before tomorrow can't be given: a typed one says so and keeps nothing.
    await when.getByRole('button', { name: 'Type a date' }).click();
    const typed = when.getByRole('textbox');
    await typed.first().fill('2027-03-09');
    await typed.first().press('Enter');
    await expect(when.getByRole('button', { name: /^Say 9 March/ })).toHaveCount(0);
    await typed.first().fill('2027-03-24');
    await typed.first().press('Enter');
    await when.getByRole('button', { name: 'Say 24 March' }).click();
    await expect(when).toHaveCount(0);
    await expect(review.getByText('Saved: expected 24 Mar. Layla Haddad will see it.')).toBeVisible();
  } finally {
    for (const task of before) await restoreProgress(layla, task);
    await team.close();
  }

  // Saying early that work not yet due is at risk is thanked by name, never blamed, and they may say
  // in one line what would help; the project manager reads it beside the check-in (UX-57).
  const DATA = 'Anonymised test data from the client';
  const HELP = 'Our data team needs the anonymisation rules by Thursday.';
  const data = owes.getByRole('listitem').filter({ hasText: DATA });
  await data.getByRole('button', { name: /^(Say how sure you are|Change it)/ }).click();
  const how = page.getByRole('dialog', { name: 'How sure are you it lands by 23 May?' });
  await how.getByRole('button', { name: 'At risk', exact: true }).click();
  await expect(how.getByText('Layla Haddad will see it beside your check-in.')).toBeVisible();
  await how.getByRole('textbox', { name: 'What would help? (optional)' }).fill(HELP);
  await how.getByRole('button', { name: 'Save as At risk' }).click();
  // What was said stands on the commitment itself, and so do the thanks.
  await expect(how).toHaveCount(0);
  await expect(data.getByText('Thank you for saying so early. Layla Haddad will see it.')).toBeVisible();
  await expect(data.getByText(`Your note: “${HELP}”`)).toBeVisible();

  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list&filter=risk');
  // On a wide screen the list is a table: the note sits in the commitment's own row, under its name.
  const row = page.getByRole('table', { name: 'Commitments, by cause' }).getByRole('row').filter({ hasText: DATA });
  await expect(row.getByText(`“${HELP}”`)).toBeVisible();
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

test('a co-manager sees their own commitments on the Overview, one tap from their check-ins', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/today');
  await showMore(page);
  // Managers owe work too (UX-38).
  const line = page.getByRole('link', { name: 'Your commitments 2 open · next Train forty client staff as trainers (18 Jul)' });
  await expect(line).toBeVisible();
  await line.click();
  await expect(page).toHaveURL(/\/run\/tasks\?view=mine$/);
  const panel = page.getByRole('region', { name: 'How sure are you?' });
  await expect(panel.getByText('Nothing needs a word from you today.')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Later commitments (2)' })).toBeVisible();
});

test('a client sees how their commitments and ours wait on one another, and never that something of ours is late', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/run/commitments');
  const owes = page.getByRole('list', { name: 'What your side owes' });
  const review = owes.getByRole('listitem').filter({ hasText: REVIEW });
  // Their review waits for our design work, and the milestone owed to them comes after it, with the contract's date.
  await expect(review.getByText(ROW_WAITS)).toBeVisible();
  await expect(review.getByText(/^Waits for this: Solution design accepted \(due 7\s+Mar\)$/)).toBeVisible();
  // What is owed to them names the review as theirs, and says that it waits for us first, so our milestone is not put down to them.
  const owed = page.getByRole('list', { name: 'What is owed to your side' }).getByRole('listitem').filter({ hasText: 'Solution design accepted' });
  await expect(owed.getByText(`After your part: ${REVIEW} (it waits for the project team first)`, { exact: true })).toBeVisible();
  await expect(owed.getByText(/^Due 7\s+Mar$/)).toBeVisible();
  // Two design pieces of ours and that milestone are past their dates: the page names neither piece, nor a person of ours, and calls nothing late.
  const main = page.getByRole('main');
  await expect(main).not.toContainText(/\blate\b|past its date|overdue/i);
  for (const ours of [UX, SDD, 'Layla Haddad', 'Yousef Karim', 'Dana Yassin']) await expect(main).not.toContainText(ours);
  // Our people wait on it, and she reads that the project team does, never who (E165).
  await expect(review.getByText('The project team waits on it.', { exact: true })).toBeVisible();
  await expect(review.getByText(/Waiting on it|Sami Odeh|Tariq Habib/)).toHaveCount(0);
});

test('a vendor’s page shows both groups, and says so when one is empty', async ({ page }) => {
  await signInAs(page, USERS.rami.email, '/run/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  for (const group of ['What your side owes', 'What is owed to your side']) {
    await expect(page.getByRole('heading', { name: group })).toBeVisible();
  }
  await expect(page.getByText('Nothing is owed to Bayan Hosting in the plan yet.')).toBeVisible();
  // The hosting they owe waits for one piece of ours: they read that it does, and neither which it is nor how it stands.
  const hosting = page.getByRole('list', { name: 'What your side owes' }).getByRole('listitem').filter({ hasText: 'Production environment ready' });
  await expect(hosting.getByText('Waits for one delivery from the project team. Nothing is needed from you yet.')).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('Integrate with the hospital information system');
});

test('a client lands on what their side owes most urgently, checks in right there, and sees both sides’ counts', async ({ page }) => {
  await signInAs(page, USERS.salma.email);
  await expect(heading(page, 'Today')).toBeVisible();
  // Their review waits for work of ours, so it is told as waiting; the next step is what they can do now.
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

test('Commitments opens on who waits on whom, and each person shows what they wait for and who waits for them', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments');
  const views = page.getByRole('group', { name: 'How to see it' });
  await expect(views.getByRole('button')).toHaveCount(4);
  for (const [i, name] of ['Who waits on whom', 'Holding others up', 'List', 'By party'].entries()) await expect(views.getByRole('button').nth(i)).toHaveAccessibleName(name);
  await expect(views.getByRole('button', { name: 'Who waits on whom', pressed: true })).toBeVisible();
  // It starts with the reader; another person is one press away, and has an address, so Back works.
  const people = page.getByRole('group', { name: 'Whose promises' });
  await expect(people.getByRole('button', { name: 'Layla Haddad', pressed: true })).toBeVisible();
  await people.getByRole('button', { name: 'Tariq Habib' }).click();
  await expect(page).toHaveURL(/who=/);
  await expect(page.getByRole('heading', { name: 'Tariq Habib' })).toBeVisible();
  // Tariq waits on the design document, which is Yousef's: so it is Yousef who is asked, not Tariq.
  await expect(page.getByRole('button', { name: new RegExp(`^${SDD}`) }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ask Yousef for a date' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Layla Haddad' })).toBeVisible();
});

test('what holds others up names each late piece once, how much waits behind it, and draws all of it on one line of days (UX-56)', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=chains');
  await expect(page.getByRole('button', { name: 'Holding others up', pressed: true })).toBeVisible();
  // Both that hold the path up have a card with how late they are, how much is done and how many wait behind.
  for (const [name, who] of [
    [SDD, 'Yousef Karim'],
    [UX, 'Dana Yassin'],
  ] as const) {
    const card = page.getByRole('group', { name, exact: true });
    await expect(card).toContainText(who);
    await expect(card.getByRole('button', { name, exact: true })).toBeVisible();
    await expect(card).toContainText(/\d+\sdays\slate/);
    await expect(card).toContainText(/\d+%\sdone/);
    await expect(card).toContainText(/\d+\swait\sbehind\sit/);
  }
  // The client's review, where the two paths meet, is drawn once, and opens its commitment.
  await expect(page.getByRole('button', { name: new RegExp(`^${REVIEW}`) })).toHaveCount(1);
  await page.getByRole('button', { name: new RegExp(`^${REVIEW}`) }).click();
  await expect(page.getByRole('dialog', { name: REVIEW })).toBeVisible();
});

test('the Commitments list stands in groups by cause, its words choose what is late or at risk, and its headings sort it', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
  await expect(page.getByRole('button', { name: 'List', pressed: true })).toBeVisible();
  // On a wide screen the list is a table (UX-48), each group headed by why its rows stand where they do.
  const table = page.getByRole('table', { name: 'Commitments, by cause' });
  await expect(table.getByRole('heading')).toHaveText(['Late on their own', 'Held up by earlier work', 'At risk', 'Not due yet', 'Kept']);
  await expect(table.getByRole('columnheader')).toHaveText(['Commitment', 'Owner', 'Due', 'Lands', 'State', 'Owner’s word']);
  const show = page.getByRole('group', { name: 'Show' });
  await show.getByRole('button', { name: 'Late 5' }).click();
  await expect(page).toHaveURL(/show=late/);
  const rows = table.getByRole('row').filter({ has: page.getByRole('cell') });
  await expect(rows).toHaveCount(5);
  // Three can't start on their dates, and Yousef said one of theirs is at risk in the journey before.
  await show.getByRole('button', { name: 'At risk 4' }).click();
  await expect(rows).toHaveCount(4);
  await show.getByRole('button', { name: /^All/ }).click();
  const due = table.getByRole('columnheader', { name: 'Due' });
  await expect(due).toHaveAttribute('aria-sort', 'none');
  await due.getByRole('button', { name: 'Due' }).click();
  await expect(due).toHaveAttribute('aria-sort', 'ascending');
  await due.getByRole('button', { name: 'Due' }).click();
  await expect(due).toHaveAttribute('aria-sort', 'descending');
  // A row opens its commitment from its name, as from anywhere else on it.
  await rows.first().getByRole('button').first().click();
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
  const exportSheet = async (press: Locator) => {
    const download = page.waitForEvent('download');
    await press.click();
    const file = await download;
    return { name: file.suggestedFilename(), bytes: await readFile((await file.path())!) };
  };
  await signInAs(page, USERS.layla.email, '/run/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  const team = await exportSheet(page.getByRole('menuitem', { name: 'Export to Excel', exact: true }));
  expect(team.name).toBe('QPP Commitments.xlsx');
  expect(team.bytes.subarray(0, 2).toString()).toBe('PK');

  // A client's representative gets their own side, from the button on their page.
  await page.context().clearCookies();
  await signInAs(page, USERS.salma.email, '/run/commitments');
  await expect(page.getByRole('list', { name: 'What your side owes' })).toBeVisible();
  const client = await exportSheet(page.getByRole('button', { name: 'Export to Excel', exact: true }));
  expect(client.name).toBe('QPP Commitments.xlsx');
  expect(client.bytes.subarray(0, 2).toString()).toBe('PK');
  expect(client.bytes.equals(team.bytes)).toBe(false);
});

test('on a phone, Export to Excel says that it is preparing the file, and a second tap starts no second export', async ({ page }) => {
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
  const exportIt = async () => {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Export to Excel', exact: true }).click();
  };
  await exportIt();
  const preparing = page.getByRole('region', { name: 'Commitments', exact: true }).getByText('Preparing the file', { exact: true });
  await expect(preparing).toBeVisible();
  await exportIt();
  await expect.poll(() => asked).toBe(1);
  release();
  await expect(page.getByRole('alert').getByText('The file couldn’t be prepared. Try again.')).toBeVisible();
  await expect(preparing).toHaveCount(0);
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
