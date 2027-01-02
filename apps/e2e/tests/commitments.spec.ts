import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DEMO, USERS, darkTile, drawn, expectDemo, heading, holdReads, signInAs, trpc, expectPage, tile, leads, openPrivate, projectButton, viewOf } from './helpers';
import { closePanel, exactly, fact, mine, openTask, panelOf, typeTheDay, unfold } from './plan-pages';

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
const ROW_WAITS = 'Waits for two deliveries from the project team. Nothing is needed from you yet.';
/** The two lists of a client's or a vendor's own page. */
const OWES = 'What is the project team waiting for?';
const OWED = 'What are we waiting for?';
/** What a brief holds for its manager alone, and never leaves the page. */
const PRIVATE = ['The one difficult topic', 'Chosen by Deputy', 'Demo', 'Not for them', 'Bring back', 'Yousef Karim', 'Dana Yassin', 'days late', '% done', 'At risk', 'Only you can see these', 'lowered to'];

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
  await (await openPrivate(page)).getByRole('button', { name: 'Prompts about people', exact: true }).click();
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
  await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: new RegExp(`^${SDD} Yousef Karim \\d+ days late$`) })).toBeVisible();

  // A commitment opens in the task panel with who owns it, what waits on it and what was said of it. Nothing
  // holds it up, so the panel names nothing that does (UX-56).
  await main.getByRole('button', { name: new RegExp(`^${UX} Dana Yassin \\d+ days late$`) }).click();
  const panel = panelOf(page, UX);
  await expect(panel.getByRole('button', { name: 'Dana Yassin. Press to change who does it' })).toBeVisible();
  await expect(panel.getByRole('list', { name: /^\d+ commitments wait on it$/ }).getByRole('button', { name: REVIEW, exact: true })).toBeVisible();
  await expect(panel.getByRole('heading', { name: /^It can’t move until/ })).toHaveCount(0);
  await unfold(panel, 'What was said');
  await expect(panel.getByRole('list', { name: 'What was said' }).getByText(/^At risk, /).first()).toBeVisible();
  await closePanel(page, panel);

  // The dark tile has the two buttons that ask, and no more: a late task opens from its row, and all that waits from the line that says who does.
  await expect(main.getByRole('button', { name: 'Open the tasks', exact: true })).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'See what waits', exact: true })).toHaveCount(0);
  // The list behind that line leads to everything late or at risk, worst first.
  await main.getByRole('button', { name: /See what waits$/ }).click();
  await page.getByRole('dialog', { name: 'What waits on two late tasks' }).getByRole('link', { name: 'Open Commitments', exact: true }).click();
  await expect(page).toHaveURL(/\/run\/commitments\?view=list&filter=risk/);
  await expect(heading(page, 'All commitments')).toBeVisible();
  // The list says that one filter is on, and its panel which.
  await page.getByRole('button', { name: 'Filter, 1 on', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Filters' }).getByRole('checkbox', { name: 'Late or at risk', checked: true })).toBeVisible();
  await page.goto('/today');

  // A brief for a meeting with the client, with the one difficult topic chosen by Deputy.
  let meeting = await openMeeting(page);
  await expect(meeting.getByRole('button', { name: 'The client', pressed: true })).toBeVisible();
  await meeting.getByRole('textbox', { name: 'The day' }).fill('15 March 2027');
  await meeting.getByRole('button', { name: 'Prepare it', exact: true }).click();
  await expect(page).toHaveURL(/\/today\/brief\/[0-9a-f-]+$/);
  await expectPage(page, 'Meeting with Qamar Health Cluster');
  // It opens on what is theirs alone: the hard thing, what is hard about it and a sentence to say, then whose each piece is and how late.
  await expect(main.getByRole('heading', { level: 2, name: REVIEW })).toBeVisible({ timeout: 30_000 });
  await expect(main.getByText('The one difficult topic', { exact: true })).toBeVisible();
  await expect(main.getByText('Say', { exact: true })).toBeVisible();
  await expect(main.getByText(/^“.+”$/)).toBeVisible();
  await expectDemo(main);
  // Nothing is to be brought back from this client: their questions come from the contract, which nobody has had read here.
  await expect(main.getByRole('heading', { level: 2, name: 'Bring back', exact: true })).toHaveCount(0);
  const ourWork = main.getByRole('region', { name: 'Where our work stands' }).getByRole('listitem');
  await expect(ourWork.filter({ has: page.getByRole('button', { name: new RegExp(`^${SDD}, 14\\sFeb$`) }) })).toContainText(/Yousef Karim.*days late/);
  await expect(main.getByRole('region', { name: 'Where their work stands' }).getByRole('button', { name: new RegExp(REVIEW) })).toBeVisible();
  // The other half may lie on the table: what each side owes, by which day, and nobody's name, lateness or share done. Loaded again, it is still that half.
  await viewOf(page, 'For the table').click();
  const owed = main.getByRole('heading', { level: 2, name: /^\d+ things we owe, (one|two|three) owed to us$/ });
  await expect(owed).toBeVisible();
  await expect(page).toHaveURL(/\?half=table$/);
  await page.reload();
  await expect(owed).toBeVisible();
  await expect(main.getByRole('region', { name: 'What we owe Qamar Health Cluster' }).getByRole('button', { name: /^Solution design accepted, 7\sMar$/ })).toBeVisible();
  await expect(main.getByRole('region', { name: 'What Qamar Health Cluster owes us' }).getByRole('button', { name: /^Anonymised test data from the client, 23\sMay$/ })).toBeVisible();
  for (const ours of [/days late/, /% done/, 'Yousef Karim', 'Dana Yassin', 'The one difficult topic']) await expect(main.getByText(ours)).toHaveCount(0);

  // Back on Today the brief stands with those prepared before; deleting it takes it away.
  await main.getByRole('link', { name: 'Back to Today', exact: true }).click();
  meeting = await openMeeting(page);
  await expect(meeting.getByRole('heading', { name: 'Already prepared' })).toBeVisible();
  await meeting.getByRole('link', { name: 'Meeting with Qamar Health Cluster', exact: true }).click();
  await deleteBrief(page);
  meeting = await openMeeting(page);
  await expect(meeting.getByRole('button', { name: 'Prepare it', exact: true })).toBeVisible();
  await expect(meeting.getByRole('link', { name: 'Meeting with Qamar Health Cluster', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // From a meeting with the sponsor there are decisions to come back with, and each opens.
  const { id: briefId } = await trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'sponsor', meetsOn: '2027-03-15', language: 'en' }, 'mutation');
  try {
    await page.goto(`/today/brief/${briefId}`);
    await expect(main.getByRole('heading', { level: 2, name: 'Bring back', exact: true })).toBeVisible();
    await expect(main.getByRole('link', { name: /^Ask Qamar for the interface specification.*, 24\sMar$/ })).toBeVisible();
    await main.getByRole('link', { name: /^Add a second developer to the integration.*, 15\sMar$/ }).click();
    await expect(page).toHaveURL(/\/run\/decisions\/[0-9a-f-]+$/);
  } finally {
    await trpc(page.request, 'briefs.delete', { briefId }, 'mutation');
  }
  await page.goto('/today');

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

const asksOf = (page: Page) => trpc<{ taskId: string; answerId: string | null }[]>(page.request, 'notHeard.askedForDate', { projectId: DEMO.project }, 'query');
/** Where a step failed first, somebody still stands asked, and the journeys after it ask Yousef themselves. */
async function askNobody(page: Page): Promise<void> {
  const answerIds = (await asksOf(page)).flatMap((ask) => ask.answerId ?? []);
  if (answerIds.length) await trpc(page.request, 'notHeard.takeBack', { projectId: DEMO.project, answerIds }, 'mutation');
}

test('two owners asked in one press are both unasked by one step back, though one of the two was taken back before it', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  type Assignees = { personId: string; allocation: number }[];
  type Owned = { people: { id: string; name: string }[]; tasks: { id: string; name: string; assignees: Assignees }[] };
  const plan = () => trpc<Owned>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
  const before = await plan();
  const design = before.tasks.find((t) => t.name === UX)!;
  const give = async (to: Assignees) => {
    const now = (await plan()).tasks.find((t) => t.id === design.id)!;
    await trpc(page.request, 'plan.assign', { taskId: design.id, assignees: to, expected: now.assignees }, 'mutation');
  };
  const asks = () => asksOf(page);
  // Dana has no account, so for this once the second late piece is Hana's, who can be asked in the app as Yousef can.
  await give([{ personId: before.people.find((p) => p.name === USERS.hana.name)!.id, allocation: 100 }]);
  try {
    await page.goto('/run');
    const main = page.getByRole('main');
    await main.getByRole('button', { name: 'Ask both for a date', exact: true }).click();
    await expect(main.getByText('Asked Hana and Yousef today', { exact: true })).toBeVisible();

    // Each stands asked on Commitments, and one of them is taken back there by itself.
    await main.getByRole('link', { name: 'Open Commitments', exact: true }).first().click();
    await expect(page).toHaveURL(/\/run\/commitments/);
    // The first of them stands on the dark tile and the other in the list under it.
    const card = (name: string) => main.getByTestId('tile-lead').or(main.getByRole('listitem')).filter({ has: page.getByRole('button', { name, exact: true }) });
    const asked = main.getByText('Asked today', { exact: true });
    await expect(card(SDD).getByText('Asked today', { exact: true })).toBeVisible();
    // Its words go as soon as the server has said yes, though the page has read nothing since.
    const arrive = await holdReads(page);
    await card(UX).getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(card(UX).getByRole('button', { name: `Ask Hana for a date: ${UX}`, exact: true })).toBeVisible();
    await expect(asked).toHaveCount(1);
    arrive();

    // The press on Run was the last step. It is taken back from here once the page has said where it was made, and takes back what is left of it.
    await page.keyboard.press('Control+z');
    await page.getByRole('button', { name: 'Undo it', exact: true }).click();
    await expect(page.getByText('Undone: Asked Hana and Yousef today', { exact: true }).first()).toBeVisible();
    await expect(card(SDD).getByRole('button', { name: `Ask Yousef for a date: ${SDD}`, exact: true })).toBeVisible();
    await expect(asked).toHaveCount(0);
    expect(await asks()).toEqual([]);
  } finally {
    await askNobody(page);
    await give(design.assignees);
  }
});

test('on Run whoever the app reaches is asked with one press and whoever it can’t is written to, and the tile says which was which', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run');
  const main = page.getByRole('main');
  const ask = main.getByRole('button', { name: 'Ask Yousef for a date', exact: true });
  const write = main.getByRole('button', { name: 'Write to Dana', exact: true });
  const row = (name: string, says: string) => main.getByRole('button', { name: new RegExp(`^${name}\\s*(Dana Yassin|Yousef Karim)\\W*${says}`) });
  await expect(ask).toBeVisible();
  try {
    // Dana has no account: the letter that Commitments has for her opens at once, and says why it is one.
    await write.click();
    const letter = page.getByRole('dialog', { name: 'Write to Dana Yassin' });
    await expect(letter.getByRole('textbox', { name: 'Subject' })).toHaveValue(new RegExp(UX));
    await expect(letter.getByText('Dana can’t be reached in the app, so ask in person.', { exact: true })).toBeVisible();
    await letter.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(letter).toHaveCount(0);
    expect(await asksOf(page)).toEqual([]);

    await write.click();
    await letter.getByRole('button', { name: 'Open in your email', exact: true }).click();
    // The app sends nothing, so she was written to once Layla says that it went.
    await letter.getByRole('button', { name: 'Mark as sent', exact: true }).click({ delay: 700 });
    await expect(main.getByText('Wrote to Dana today', { exact: true })).toBeVisible();
    await expect(write).toHaveCount(0);
    await expect(row(UX, 'Written to today')).toBeVisible();
    await ask.click();
    await expect(main.getByText('Asked Yousef today', { exact: true })).toBeVisible();
    await expect(row(SDD, 'Asked today')).toBeVisible();
    await expect(main.getByText('Wrote to Dana today', { exact: true })).toBeVisible();

    // It is still said apart after the page is read again, and each is taken back by itself.
    await page.reload();
    await expect(main.getByText('Wrote to Dana today', { exact: true })).toBeVisible();
    await expect(main.getByText('Asked Yousef today', { exact: true })).toBeVisible();
    const undo = main.getByRole('button', { name: 'Undo', exact: true });
    await expect(undo.first()).toHaveAccessibleDescription('Asked Yousef today');
    await expect(undo.last()).toHaveAccessibleDescription('Wrote to Dana today');
    await undo.first().click();
    await expect(ask).toBeVisible();
    await expect(main.getByText('Wrote to Dana today', { exact: true })).toBeVisible();
    await undo.click();
    await expect(write).toBeVisible();
    expect(await asksOf(page)).toEqual([]);
  } finally {
    await askNobody(page);
  }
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
  await expect(later.getByText(/^Due 18\sApr, lands \d+\s\w+, \d+\sdays\slate if the rest goes to plan$/)).toBeVisible();
  await expect(later.getByRole('group')).toHaveCount(0);
  await expect(later.getByRole('slider')).toHaveCount(0);
  await expect(main.getByText('Deputy’s words to send with your answer, from what you wrote here')).toBeVisible({ timeout: 30_000 });
  await expectDemo(main);

  const started = Date.now();
  // The design document is past its due date, so the question is when it will land, not how sure they
  // are: the drafted update is saved with the day they now expect.
  await expect(main.getByRole('group', { name: 'How sure are you?' })).toHaveCount(0);
  await main.getByRole('button', { name: 'Use this', exact: true }).click();
  await typeTheDay(page, '2027-03-21');
  await main.getByRole('button', { name: 'Give 21 March', exact: true }).click();
  await expect(main.getByText('Deputy’s words to send with your answer, from what you wrote here')).toHaveCount(0);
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
  const owes = page.getByRole('list', { name: OWES });
  const review = owes.getByRole('listitem').filter({ hasText: REVIEW });
  await expect(page.getByRole('list', { name: OWED }).getByText('Solution design accepted')).toBeVisible();
  // Anybody else's lists, the table of all of it and what waits behind each piece are not theirs to see.
  await expect(page.getByRole('button', { name: /^Whose lists/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'All commitments' })).toHaveCount(0);
  await expect(page.getByText(/ tasks? waits? for this$/)).toHaveCount(0);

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
    // Late and theirs to answer, it leads the page.
    await expect(leads(page, OWES)).toBeVisible();
    const late = darkTile(page);
    await expect(late.getByRole('heading', { name: REVIEW, exact: true })).toBeVisible();
    await expect(late.getByText('10 days late', { exact: true })).toBeVisible();
    await expect(late.getByText('You said Sure on 17 Feb')).toBeVisible();
    await late.getByRole('button', { name: `Change it: ${REVIEW}` }).click();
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
    await expect(late.getByText('Saved: expected 24 Mar. Layla Haddad will see it.')).toBeVisible();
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
  await expect(how.getByText(drawn('Layla Haddad will see it beside your check-in.'))).toBeVisible();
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

test('a co-manager’s own commitments are on My tasks, with nothing asked of them today', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/today');
  await expectPage(page, 'Today');
  // Managers owe work too (UX-38). Neither piece is theirs to act on yet, so Today asks nothing of them.
  await expect(page.getByText('Train forty client staff as trainers')).toHaveCount(0);
  await page.goto('/run/tasks?view=mine');
  // Nothing of hers needs a word today, and what comes next stands under Later.
  await expect(page.getByRole('main').getByText('Nothing is waiting for you')).toBeVisible();
  const later = page.locator('#mine-later');
  await expect(later.getByRole('heading', { level: 3 })).toHaveCount(2);
  await expect(later.getByRole('button', { name: 'Train forty client staff as trainers', exact: true })).toBeVisible();
});

test('a client sees how their commitments and ours wait on one another, and never that something of ours is late', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/run/commitments');
  const owes = page.getByRole('list', { name: OWES });
  const review = owes.getByRole('listitem').filter({ hasText: REVIEW });
  // Their review waits for our design work, and the milestone owed to them comes after it, with the contract's date.
  await expect(review.getByText(ROW_WAITS)).toBeVisible();
  // What is owed to them names the review as theirs, and says that it waits for us first, so our milestone is not put down to them. It is said there alone: which of theirs a piece of ours comes after is one thing, and the page says it once.
  const owed = page.getByRole('list', { name: OWED }).getByRole('listitem').filter({ hasText: 'Solution design accepted' });
  await expect(owed.getByText('Your part comes first, once the project team has delivered:', { exact: true })).toBeVisible();
  await expect(owed.getByText(REVIEW, { exact: true })).toBeVisible();
  await expect(owed.getByText(/^Due 7\s+Mar$/)).toBeVisible();
  // Two design pieces of ours and that milestone are past their dates: the page names neither piece, nor a person of ours, and calls nothing late.
  const main = page.getByRole('main');
  await expect(main).not.toContainText(/\blate\b|past its date|overdue/i);
  for (const ours of [UX, SDD, 'Layla Haddad', 'Yousef Karim', 'Dana Yassin']) await expect(main).not.toContainText(ours);
  // Nothing is needed of them for it yet, and its row says so. Of what we do wait on, she reads that the project team does, never who (E165).
  await expect(tile(page, OWES).getByRole('listitem').filter({ hasText: 'Anonymised test data from the client' })).toBeVisible();
  await expect(main).not.toContainText(/Sami Odeh|Tariq Habib/);
});

test('a vendor’s page shows both lists, and what their own piece waits for stands in the second', async ({ page }) => {
  await signInAs(page, USERS.rami.email, '/run/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  for (const list of [OWES, OWED]) await expect(page.getByRole('heading', { name: list })).toBeVisible();
  const first = page.getByRole('list', { name: OWED }).getByRole('listitem');
  await expect(first).toHaveText(/The delivery you need first\s*For Production environment ready/);
  await expect(page.getByText('You aren’t waiting for the project team')).toHaveCount(0);
  // The hosting they owe waits for one piece of ours: they read that it does, and neither which it is nor how it stands. They have
  // said how sure they are of it, which can still be changed, so it isn't said that nothing is needed of them.
  const hosting = page.getByRole('list', { name: OWES }).getByRole('listitem').filter({ hasText: 'Production environment ready' });
  await expect(hosting.getByText('Waits for one delivery from the project team.', { exact: true })).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('Integrate with the hospital information system');
  // The annex they can read gives a Saturday, so they are told that day and the working day before it. The contract itself isn't
  // shared with them, so nothing says that it sets the day of go-live.
  await expect(hosting.getByText(/^Due 15\s+May \(a\s+Saturday, so\s+by\s+13\s+May\)$/)).toBeVisible();
  await expect(projectButton(page, 'Qamar patient portal')).toHaveAccessibleName(/^Qamar patient portal, Go-\u2060?live 31\sAug$/);
});

test('a client lands on what their side is waiting for, with what each side owes the other, and nothing of ours called late', async ({ page }) => {
  await signInAs(page, USERS.salma.email);
  await expectPage(page, 'Today');
  const main = page.getByRole('main');
  // Their review waits for our two late designs. That it waits is said; that ours are late, whose they are and what they are called is not.
  await expect(leads(page, 'Your next step waits for two deliveries')).toBeVisible();
  await expect(main.getByRole('listitem').filter({ hasText: REVIEW }).first()).toContainText('28 February, as first agreed');
  await expect(main.getByRole('button', { name: 'Ask Layla when to expect them', exact: true })).toBeVisible();
  // What they last said of it, with a way to change it: nothing asks them again. It is the day an earlier journey gave, where that ran.
  const said = tile(page, 'What you last said');
  await expect(said).toContainText(/24\sMarch, said on 10\sMarch|Sure, on 17\sFebruary/);
  await expect(said.getByRole('button', { name: /^Change your answer/ })).toBeVisible();
  const sides = tile(page, 'Two from you, seven from Sarab Systems');
  await expect(sides.getByRole('img', { name: /^Between you and Sarab Systems\./ })).toBeVisible();
  const text = await main.innerText();
  for (const ours of [UX, SDD, 'Dana Yassin', 'late', 'risk', 'forecast', 'pace']) expect(text, ours).not.toContain(ours);
  // Deputy does nothing for a client yet, so there is no Deputy card here.
  await expect(page.getByText('It does nothing on your behalf on this project, and it never writes to you.')).toHaveCount(0);
  await sides.getByRole('link', { name: 'Open Commitments', exact: true }).click();
  await expect(heading(page, 'Commitments')).toBeVisible();
});

test('Commitments opens on whom the reader waits for and who waits for them, and shows anybody else’s two lists at an address of their own', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments');
  // Whoever runs the project reads first whom they wait for, and who it is before anything else.
  await expect(leads(page, 'Who am I waiting for?')).toBeVisible();
  await expect(tile(page, 'Who is waiting for me?')).toBeVisible();
  // Of the late work that holds up the same path, the latest comes first, as on Today.
  await expect(darkTile(page)).toContainText(/Dana\sYassin/);
  await expect(darkTile(page)).toContainText(/\d+\sdays\slate/);
  // It starts with the reader; another person is two presses away, and has an address, so Back works.
  await page.getByRole('button', { name: 'Whose lists: Layla', exact: true }).click();
  const people = page.getByRole('menu', { name: 'Whose lists' });
  await expect(people.getByRole('menuitemradio', { checked: true })).toHaveAccessibleName('Layla Haddad');
  await people.getByRole('menuitemradio', { name: 'Tariq Habib' }).click();
  await expect(page).toHaveURL(/who=/);
  await expect(tile(page, 'Who is Tariq waiting for?')).toBeVisible();
  await expect(tile(page, 'Who is waiting for Tariq?')).toBeVisible();
  // Tariq waits on the design document, which is Yousef's, so it is Yousef who is named, and not Tariq. In the journey before he
  // gave a day for it: that is what is expected, in his own word, and nothing is left to ask him about it.
  await expect(tile(page, 'Who is Tariq waiting for?').getByRole('button', { name: UX, exact: true })).toBeVisible();
  const row = (name: string | RegExp) => page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('button', { name, exact: true }) });
  await expect(row(SDD)).toContainText('Yousef Karim');
  await expect(row(SDD)).toContainText(/expected\s21\sMar/);
  await expect(page.getByRole('button', { name: `Ask Yousef for a date: ${SDD}`, exact: true })).toHaveCount(0);
  // Of what nobody gave a day for, the row says the earliest there is, and its owner can be asked.
  const MOVE = 'Migrate data and rehearse go-live';
  await expect(row(drawn(MOVE))).toContainText(/Due\s22\sAug, earliest\s26\sSep/);
  const ask = page.getByRole('button', { name: `Ask Yousef for a date: ${MOVE}`, exact: true });
  await expect(ask).toBeVisible();
  // One press asks. Taken back on the same day, he was never asked, and the button is there again under the keyboard.
  await ask.click();
  await expect(page.getByText('Asked today', { exact: true }).first()).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect(ask).toBeFocused();
  await expect(page.getByText('Asked today', { exact: true })).toHaveCount(0);
  await page.goBack();
  await expect(leads(page, 'Who am I waiting for?')).toBeVisible();
});

test('each late piece is named once, with whose it is, how late, and how much waits for it, which one press lists (UX-56)', async ({ page }) => {
  // An address of the chains there were leads to the same answer.
  await signInAs(page, USERS.layla.email, '/run/commitments?view=chains');
  const mine = page.getByRole('main');
  for (const [name, who] of [
    [SDD, 'Yousef Karim'],
    [UX, 'Dana Yassin'],
  ] as const) {
    // The first stands on the dark tile and the other in the list under it.
    const at = mine.getByTestId('tile-lead').or(mine.getByRole('listitem')).filter({ has: page.getByRole('button', { name, exact: true }) });
    await expect(at).toHaveCount(1);
    await expect(at).toContainText(who);
    await expect(at).toContainText(/\d+\sdays\slate/);
    await expect(at.getByRole('button', { name: /^\d+\scommitments wait for this$/ })).toBeVisible();
  }
  // The client's review, where the two paths meet, is named once behind the first, and opens its commitment.
  const behind = darkTile(page).getByRole('button', { name: /^\d+\scommitments wait for this$/ });
  await expect(behind).toHaveAttribute('aria-expanded', 'false');
  await behind.click();
  await expect(behind).toHaveAttribute('aria-expanded', 'true');
  const review = page.getByRole('button', { name: new RegExp(`^${REVIEW}`) });
  await expect(review).toHaveCount(1);
  await review.click();
  await closePanel(page, panelOf(page, REVIEW));

  // How much of each is done, what a piece waits for and the day it is expected stand in the table of all of it.
  await page.getByRole('link', { name: 'All commitments', exact: true }).click();
  await expect(heading(page, 'All commitments')).toBeVisible();
  const row = (name: string) => page.getByRole('table', { name: 'Commitments, by cause' }).getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) });
  for (const name of [SDD, UX]) await expect(row(name)).toContainText(/\d+%\sdone/);
  await expect(row(REVIEW)).toContainText(/Waits for/);
  await page.getByRole('main').getByRole('link', { name: 'Commitments' }).click();
  await expect(leads(page, 'Who am I waiting for?')).toBeVisible();
});

test('the Commitments list stands in groups by cause, its words choose what is late or at risk, and its headings sort it', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
  await expect(heading(page, 'All commitments')).toBeVisible();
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
  await expectPage(page, 'Today');
  await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  await expect(page.getByText(/people to talk to|Prompts about people/i)).toHaveCount(0);
  // A co-manager may hold a private review, so the way to what is theirs alone can stand there: it says nothing of people.
  const own = page.getByRole('main').getByRole('button', { name: 'Private to you', exact: true });
  if (await own.isVisible()) {
    await expect((await openPrivate(page)).getByRole('link', { name: 'Private reviews', exact: true })).toBeVisible();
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
  await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByText(/^\d+\sthings need you$/)).toBeVisible();
  const alerts = main.getByRole('alert').filter({ hasText: 'This didn’t load' });
  await expect(alerts).toHaveCount(2, { timeout: 20_000 });
  await expect(main.getByText(/Nothing needs you|Nothing is waiting/)).toHaveCount(0);

  // It is one failure, so either way of trying again brings both back.
  failing = false;
  await alerts.first().getByRole('button', { name: 'Try again' }).click();
  await expect(alerts).toHaveCount(0);
  await expect(main.getByRole('button', { name: new RegExp(`^${SDD} Yousef Karim`) })).toBeVisible();
  // A read that is still on its way when the test ends would be told as the next test's failure.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('an offer to move work that comes with no work is asked for once more, and then has its work, says so or is gone', async ({ page }) => {
  // How often the server's answer is given with no work to move in it, as one that was read before the rest of the page is, and whether the move is still among what needs her.
  let without = 1;
  let needed = true;
  await page.route(
    (url) => /plan\.moveUnfinishedPreview|matters\.list/.test(url.pathname),
    async (route) => {
      const response = await route.fetch();
      const procedures = decodeURIComponent(new URL(route.request().url()).pathname).split('/trpc/')[1]!.split(',');
      const body = (await response.json()) as { result?: { data: { json: { offered?: boolean; updates?: unknown[]; matters?: { kind: string }[] } } } }[];
      for (const [i, one] of body.entries()) {
        const answer = one.result?.data.json;
        if (procedures[i] === 'plan.moveUnfinishedPreview' && answer && without-- > 0) Object.assign(answer, { offered: false, updates: [] });
        if (procedures[i] === 'matters.list' && answer?.matters && !needed) answer.matters = answer.matters.filter((matter) => matter.kind !== 'replan');
      }
      await route.fulfill({ response, json: body });
    },
  );
  await signInAs(page, USERS.layla.email, '/today');
  const main = page.getByRole('main');
  const offer = tile(page, /^\d+ tasks are still planned before today$/);
  const moves = offer.getByRole('button', { name: /^Move \d+ tasks$/ });
  await expect(moves).toBeVisible();
  const things = async () => Number((await main.getByText(/^\d+\sthings need you$/).innerText()).match(/\d+/)![0]);
  const before = await things();

  // The same again and again while the move still needs her: nobody waits for what doesn't come, and there is one way on.
  without = Infinity;
  await page.reload();
  await expect(offer.getByRole('alert')).toContainText('This didn’t load', { timeout: 20_000 });
  await expect(offer.getByTestId('loading')).toHaveCount(0);
  without = 0;
  await offer.getByRole('button', { name: 'Try again' }).click();
  await expect(moves).toBeVisible();

  // Moved elsewhere meanwhile: once what needs her is read again there is nothing to offer, and it isn't counted.
  without = Infinity;
  await page.reload();
  await expect(offer.getByRole('alert')).toBeVisible({ timeout: 20_000 });
  needed = false;
  await offer.getByRole('button', { name: 'Try again' }).click();
  await expect(offer).toHaveCount(0);
  await expect.poll(things).toBe(before - 1);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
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
    await expect(briefs.getByRole('link', { name: drawn('Stand-up 15 March'), exact: true })).toBeVisible();
    // Those ahead come first, the nearest of them at the top, and the one that was held is last, with its day.
    await expect(briefs.getByRole('listitem').first()).toContainText(drawn('Stand-up 11 March'));
    await expect(briefs.getByRole('listitem').last()).toContainText(drawn('Kick-off review'));
    await expect(briefs.getByRole('listitem').last()).toContainText('1 March');
    await briefs.getByRole('link', { name: drawn('Kick-off review'), exact: true }).click();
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
  const exportSheet = async (press: Locator) => {
    const download = page.waitForEvent('download');
    await press.click();
    const file = await download;
    return { name: file.suggestedFilename(), bytes: await readFile((await file.path())!) };
  };
  await signInAs(page, USERS.layla.email, '/run/commitments');
  await page.getByRole('link', { name: 'All commitments', exact: true }).click();
  await expect(heading(page, 'All commitments')).toBeVisible();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  const team = await exportSheet(page.getByRole('menuitem', { name: 'Export to Excel', exact: true }));
  expect(team.name).toBe('QPP Commitments.xlsx');
  expect(team.bytes.subarray(0, 2).toString()).toBe('PK');

  // A client's representative gets their own side, from the button on their page.
  await page.context().clearCookies();
  await signInAs(page, USERS.salma.email, '/run/commitments');
  await expect(page.getByRole('list', { name: OWES })).toBeVisible();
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
  await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
  await expect(heading(page, 'All commitments')).toBeVisible();
  const exportIt = async () => {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Export to Excel', exact: true }).click();
  };
  await exportIt();
  const preparing = page.getByRole('region', { name: 'All commitments', exact: true }).getByText('Preparing the file', { exact: true });
  await expect(preparing).toBeVisible();
  await exportIt();
  await expect.poll(() => asked).toBe(1);
  release();
  await expect(page.getByRole('alert').getByText('The file couldn’t be prepared. Try again.')).toBeVisible();
  await expect(preparing).toHaveCount(0);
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

test('a meeting brief prints and copies as its sheet alone, without Deputy’s coaching, a colleague, a lateness or a people prompt', async ({ page }) => {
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
    // The manager's own half has neither: both stand over the sheet, and take only that.
    await expect(page.getByRole('main').getByText('Say', { exact: true })).toBeVisible({ timeout: 30_000 });
    for (const name of ['Copy as text', 'Print']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    await viewOf(page, 'For the table').click();

    await page.getByRole('button', { name: 'Copy as text' }).click();
    await expect(page.getByRole('main').getByText('Copied', { exact: true })).toBeVisible();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text.startsWith('Meeting with Qamar Health Cluster\nMonday 15 March\nAs it stands on 10 March\n\nWhat we owe Qamar Health Cluster\n7 March  Solution design accepted. In the contract (Annex B, M2)\n')).toBe(true);
    expect(text).toContain('15 or 22 June  Release for user acceptance testing. The contract holds both dates');
    expect(text).toContain('What Qamar Health Cluster owes us\n');
    expect(text).toContain('23 May  Anonymised test data from the client. As first agreed');
    for (const ours of PRIVATE) expect(text).not.toContain(ours);

    await page.getByRole('button', { name: 'Print', exact: true }).click();
    await expect.poll(() => page.evaluate(() => (window as Window & { printed?: number }).printed ?? 0)).toBe(1);
    const printed = page.frameLocator('#almodeer-print');
    await expect(printed.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(printed.getByRole('heading', { level: 1, name: 'Meeting with Qamar Health Cluster' })).toBeAttached();
    await expect(printed.getByRole('heading', { level: 2, name: 'What we owe Qamar Health Cluster' })).toBeAttached();
    await expect(printed.getByText('Release for user acceptance testing')).toBeAttached();
    for (const ours of PRIVATE) await expect(printed.getByText(ours)).toHaveCount(0);
  } finally {
    await trpc(page.request, 'briefs.delete', { briefId }, 'mutation');
  }
});
