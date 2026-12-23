import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { formatDate } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { REVIEW_LONGER, WHAT_IF_NAMES } from '../fixtures/what-if';
import { confirmRegisters, DEMO, expectAccessible, presetLook, setUpContract, signInAs, startRegisters, trpc, trpcRefusal, USERS } from './helpers';

/**
 * Journey F4, What if (docs/foresight.md sections 1.1 items 8 to 12, 6 and 14.3), on the Qamar
 * patient portal on Wednesday 10 March 2027, with the contract read and "About the contract" confirmed
 * and the dependency log confirmed from step 3b's drafts, as the journeys of steps 3a and 3b leave them:
 *
 * - Layla opens Schedule → More → "What if…" and makes "Hosting approved seven weeks late" with the
 *   client's written approval of the hosting company arriving on 3 May 2027; the result reads answer
 *   first, with each milestone, the commitments, the money and what else moves, and the plan's
 *   fingerprint is the same after as before.
 * - "Start the build while the design is reviewed" and "Holidays from 16 to 20 May 2027"; the holidays
 *   move Go-live, so the penalty's question is asked once and Go-live picked, and the penalty reads both ways.
 * - "Move Build secure messaging to after go-live" offers "Draft a change request", which drafts one and sends nothing.
 * - Compare: a fourth is refused; three side by side with the plan as it is, and the sentence names facts.
 * - Applying "Start the build while the design is reviewed", undo, and the apply refused after Hana changes Build appointment booking.
 * - An applied scenario removed from the list from its own page, its change kept in the Schedule.
 * - On a 390-wide phone, the slider moves Client review of the design from 10 to 15 working days and the
 *   pinned first sentence changes before it is let go; once it rests, the server's figures replace the
 *   app's and read the same; Compare is one card per scenario, swiped.
 */
test.describe.configure({ mode: 'serial' });

const day = (iso: string) => formatDate('en', `${iso}T00:00:00Z`, 'medium');
/** A date as a sentence holds it: never broken across two lines. */
const held = (iso: string) => day(iso).replace(/ /g, '\u00a0');
const ids: Partial<Record<keyof typeof WHAT_IF_NAMES, string>> = {};

async function open(browser: Browser, who: keyof typeof USERS, at: string, viewport = { width: 1440, height: 900 }): Promise<Page> {
  const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', hasTouch: viewport.width < 600 });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS[who].email, at);
  return page;
}

type Snap = { tasks: { id: string; name: string; version: number; start: string; finish: string }[]; links: { id: string; predecessorId: string; successorId: string; type: string; version: number }[] };
const planOf = (request: APIRequestContext) => trpc<Snap>(request, 'plan.get', { projectId: DEMO.project }, 'query');
const fingerprint = (s: Snap) => JSON.stringify([s.tasks.map((t) => [t.id, t.version, t.start, t.finish]), s.links.map((l) => [l.id, l.version, l.type])]);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await setUpContract(page.request);
  await startRegisters(page.request);
  await confirmRegisters(page.request, ['dependencies']);
  await ctx.close();
});

/** Adds a change of a kind from the "Add a change" sheet. */
async function addChange(page: Page, kind: string) {
  await page.getByRole('button', { name: 'Add a change' }).click();
  await page.getByRole('dialog').getByRole('menuitem', { name: kind }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** Picks a record by its name in one of the change's pickers. */
async function pick(page: Page, label: string, name: string) {
  await page.getByRole('button', { name: new RegExp(`^${label}`) }).last().click();
  await page.getByRole('dialog').getByRole('menuitemradio', { name, exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** Waits until the server's figures have replaced the app's (the answer is no longer busy), and gives the first sentence. */
async function rested(page: Page): Promise<string> {
  await expect(page.getByTestId('scenario-answer').first()).toHaveAttribute('aria-busy', 'false');
  return (await page.getByTestId('scenario-sentence').first().textContent()) ?? '';
}

/** Types a date into a change's date field, as a pointer's date picker takes it, and leaves the field. */
async function typeDate(page: Page, label: string, iso: string) {
  const field = page.getByRole('textbox', { name: label, exact: true });
  await field.fill(iso);
  await field.press('Enter');
}

/** "Go-live" as a sentence holds it: kept whole on its line, never broken at its hyphen. */
const GO_LIVE = 'Go-\u2060live';

async function save(page: Page, name: keyof typeof WHAT_IF_NAMES) {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Scenario saved.')).toBeVisible();
  await expect(page).toHaveURL(/\/plan\/what-if\/[0-9a-f-]{36}$/);
  ids[name] = page.url().split('/').at(-1)!;
}

test('F4a: What if changes nothing until applied: "Hosting approved seven weeks late"', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/schedule');
  const before = fingerprint(await planOf(page.request));
  // Offered where the days stand as they would be from today, beside the move they rest on.
  await page.getByRole('button', { name: 'From today', exact: true }).click();
  await page.getByRole('main').getByText('Try something else', { exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'What if…' })).toBeVisible();
  // The plan as it is finishes on the one date every page gives, with what it rests on.
  await expect(page.getByTestId('what-if-answer')).toHaveText(
    `No scenario kept yet. The plan as it is finishes \u2068${GO_LIVE}\u2069 on ${day('2027-09-26')} if the rest goes to plan.`,
  );
  await expectAccessible(page);

  // With none kept, "New scenario" sits under the empty state's words.
  await page.getByRole('button', { name: 'New scenario' }).first().click();
  // With no change yet, nothing is worked out: the page asks for one.
  await expect(page.getByTestId('scenario-empty')).toHaveText('Add a change to see what moves.');
  await expect(page.getByTestId('key-date')).toHaveCount(0);
  await page.getByLabel('Name').fill(WHAT_IF_NAMES.hosting);
  await addChange(page, 'A dependency arrives on a date');
  await typeDate(page, 'Arrives on', '2027-05-03');
  const sentence = await rested(page);
  expect(sentence).toContain(`${GO_LIVE}\u2069 on ${held('2027-09-26')} if the rest goes to plan, the same day as the plan as it is; 24 commitments land after their due dates.`);
  // The key date drawn against the contract date: the plan as it is and the scenario.
  await expect(page.getByTestId('key-date-row')).toHaveCount(2);
  // The result, answer first: the key date, each contract milestone against its date and clause, the commitments, the money and what else moves.
  await expect(page.getByTestId('key-date')).toContainText(`Due ${day('2027-08-31')} (Clause 4.4)`);
  // The forecast's chances for the scenario: QPP has five of the eight four-week stretches they need.
  await expect(page.getByTestId('scenario-chances')).toHaveText('Too early for chances: they need eight four-week stretches of work, and this project has 5.');
  // Every date the contract sets on open work, whether a milestone or a task, beside Go-live's above: the six that Health counts.
  await expect(page.getByTestId('milestone')).toHaveCount(5);
  await expect(page.getByTestId('milestone').first()).toContainText('Solution design accepted');
  // Three of the five instalments have no milestone or no share of the fee to compare, so the page doesn't say that none moves.
  await expect(page.getByTestId('payments-note').first()).toHaveText('No payment that could be compared moves.');
  await expect(page.getByTestId('payments-note').last()).toHaveText(
    '3 instalments could not be compared, because the plan has no milestone for them or the contract gives no share of the fee: \u2068Signature\u2069, \u2068Acceptance of the solution design document\u2069, \u2068End of the warranty period\u2069.',
  );
  // A short name in a sentence is held on one line: its spaces do not break.
  await expect(page.getByText(/hosting company.*Production\senvironment\sready.* starts /)).toContainText(`starts ${day('2027-05-03')}`);
  await expectAccessible(page);
  await save(page, 'hosting');
  // Nothing in the plan changed.
  expect(fingerprint(await planOf(page.request))).toBe(before);
  await page.context().close();
});

test('F4b: two more options, and the penalty read both ways once its date is named', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/what-if/new');
  await page.getByLabel('Name').fill(WHAT_IF_NAMES.overlap);
  await addChange(page, 'Run two tasks side by side');
  await pick(page, 'Link', 'Solution design accepted → Build appointment booking');
  await pick(page, 'Start when', 'UX design and clickable prototype');
  expect(await rested(page)).toContain(`on ${held('2027-08-31')} if the rest goes to plan, 26 days earlier than the plan as it is; 21 commitments land after their due dates.`);
  await expect(page.getByTestId('payment')).toHaveCount(2);
  await expect(page.getByTestId('payment').last()).toContainText('Go-live (Clause 8.2): SAR 1,440,000.00');
  await expect(page.getByTestId('payment').last()).toContainText(`Invoiced when \u2068${GO_LIVE}\u2069 is done: ${day('2027-08-31')} · due by ${day('2027-10-15')}`);
  await expect(page.getByTestId('payment').last()).toContainText('Due 45 days after the invoice arrives (Clause 8.3).');
  await save(page, 'overlap');

  await page.goto('/plan/what-if/new');
  await page.getByLabel('Name').fill(WHAT_IF_NAMES.holidays);
  await addChange(page, 'Days off');
  await typeDate(page, 'From', '2027-05-16');
  await typeDate(page, 'To', '2027-05-20');
  expect(await rested(page)).toContain(`on ${held('2027-10-03')} if the rest goes to plan, 7 days later than the plan as it is`);
  // Go-live moves, so the question is asked, once.
  const question = page.getByTestId('penalty-question');
  await expect(question).toContainText('Which date does the delay penalty count from?');
  await expectAccessible(page);
  await question.getByRole('radio', { name: /^Go-live/ }).click();
  await question.getByRole('button', { name: 'Count from this date' }).click();
  await expect(page.getByText(`Kept: the penalty counts from \u2068${GO_LIVE}\u2069, ${day('2027-08-31')}.`)).toBeVisible();
  const penalty = page.getByTestId('penalty');
  // The terms once, then each date read both ways.
  await expect(penalty).toContainText(`If the delay is ours: SAR 24,000.00 for each full week (Clause 9.1), at most SAR 480,000.00 (Clause 9.2), counted from \u2068${GO_LIVE}\u2069, due ${day('2027-08-31')}.`);
  await expect(penalty).toContainText('Whether a delay is ours is for the contract and the parties to settle.');
  // At the plan as it is, likely 8 December 2027: 14 weeks and 1 day after 31 August 2027; and 26 September 2027, 26 days after.
  const rows = penalty.getByTestId('penalty-table').getByRole('row');
  await expect(rows.filter({ hasText: `As it is: ${day('2027-12-08')}` })).toContainText('SAR 336,000.00');
  await expect(rows.filter({ hasText: `As it is: ${day('2027-12-08')}` })).toContainText('SAR 360,000.00');
  await expect(rows.filter({ hasText: `As it is: ${day('2027-09-26')}` })).toContainText('SAR 72,000.00');
  await expect(rows.filter({ hasText: `As it is: ${day('2027-09-26')}` })).toContainText('SAR 96,000.00');
  await save(page, 'holidays');
  await expect(page.getByTestId('penalty-question')).toHaveCount(0);
  await page.context().close();
});

test('F4c: moving work after go-live drafts a change request and applies nothing', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/what-if/new');
  await page.getByLabel('Name').fill(WHAT_IF_NAMES.messaging);
  await addChange(page, 'Move work after go-live');
  await pick(page, 'Task', 'Build secure messaging');
  await rested(page);
  await save(page, 'messaging');
  await expect(page.getByText('Moving work after go-live changes the scope, so it never applies to the Schedule.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Apply to the Schedule' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Draft a change request' }).click();
  await expect(page.getByText('Change request drafted. Nothing is sent.')).toBeVisible();
  await expect(page).toHaveURL(/\/plan\/scope\/changes\//);
  await expect(page.getByText(/Move Build secure messaging to after go-live: .*Build secure messaging.* moves after go-live\./).first()).toBeVisible();
  const messaging = await trpc<{ scenario: { version: number } }>(page.request, 'whatIf.get', { projectId: DEMO.project, id: ids.messaging }, 'query');
  const refused = await trpcRefusal(page.request, 'whatIf.applyToSchedule', { projectId: DEMO.project, id: ids.messaging, version: messaging.scenario.version }, 'mutation');
  expect(refused).toEqual({ status: 400, message: 'nothingToApply' });
  await page.context().close();
});

test('F4d: up to three compared with the plan as it is; a fourth refused', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/what-if');
  await expect(page.getByTestId('what-if-answer')).toContainText('4 scenarios kept. The plan as it is finishes');
  for (const name of Object.values(WHAT_IF_NAMES)) await page.getByRole('checkbox', { name: `Choose ${name} to compare` }).click();
  await expect(page.getByTestId('compare-refused')).toHaveText('Compare up to three at a time.');
  await expect(page.getByRole('button', { name: 'Compare 4' })).toBeDisabled();
  expect(await trpcRefusal(page.request, 'whatIf.compare', { projectId: DEMO.project, ids: Object.values(ids) }, 'query')).toEqual({ status: 400, message: 'compareThree' });
  await page.getByRole('checkbox', { name: `Choose ${WHAT_IF_NAMES.messaging} to compare` }).click();
  await page.getByRole('button', { name: 'Compare 3' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compare' })).toBeVisible();
  await expect(page.getByTestId('compare-column')).toHaveCount(4);
  await expect(page.getByTestId('compare-column').first()).toContainText('The plan as it is');
  await expect(page.getByTestId('compare-sentence')).toHaveText(
    `If the rest goes to plan, “\u2068${WHAT_IF_NAMES.overlap}\u2069” finishes \u2068${GO_LIVE}\u2069 first, on ${day('2027-08-31')}, and keeps the most commitments on their dates.`,
  );
  // Every option's key date drawn against the contract date, the plan as it is first.
  await expect(page.getByTestId('key-date-row')).toHaveCount(4);
  await expectAccessible(page);
  await page.context().close();
});

test('F4e: applying as one change, undo, and the apply refused once Hana changed a task it touches', async ({ browser }) => {
  const page = await open(browser, 'layla', `/plan/what-if/${ids.overlap}`);
  await page.getByRole('button', { name: 'Apply to the Schedule' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByTestId('apply-task').first()).toBeVisible();
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Applied to the Schedule.')).toBeVisible();
  // Applied, it is a record of what was applied, frozen then: who and when at the top with Undo, its change in words, nothing to edit.
  await expect(page.getByTestId('applied-banner')).toContainText(`Applied to the Schedule on ${day('2027-03-10')} · Layla Haddad.`);
  await expect(page.getByTestId('applied-change')).toContainText('Build appointment booking');
  await expect(page.getByTestId('applied-change')).toContainText('UX design and clickable prototype');
  await expect(page.getByTestId('applied-change')).toContainText('is 50% done');
  await expect(page.getByLabel('Name')).toHaveCount(0);
  await expect(page.getByRole('slider')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add a change' })).toHaveCount(0);
  // Its result is the one worked out when it was applied, not against the plan it changed.
  await expect(page.getByTestId('scenario-sentence').first()).toContainText(`on ${day('2027-08-31')} if the rest goes to plan, 26 days earlier than the plan as it is`);
  const after = await planOf(page.request);
  const booking = after.tasks.find((t) => t.name === 'Build appointment booking')!;
  const ux = after.tasks.find((t) => t.name === 'UX design and clickable prototype')!;
  expect(after.links.filter((l) => l.successorId === booking.id).map((l) => [l.predecessorId, l.type])).toEqual([[ux.id, 'SS']]);
  // Undo on the scenario puts every task back.
  await page.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect(page.getByText('Every task is back as it was.')).toBeVisible();
  const back = await planOf(page.request);
  expect(back.links.filter((l) => l.successorId === booking.id).map((l) => l.type)).toEqual(['FS']);

  // Undone, it offers no Apply until it is worked out again; then Hana changes Build appointment booking before Layla applies it.
  await expect(page.getByTestId('stale-banner')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Apply to the Schedule' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Work it out again' }).click();
  await expect(page.getByText('Scenario saved.')).toBeVisible();
  // Worked out again on the plan as it is now, it offers Apply once more.
  await expect(page.getByRole('button', { name: 'Apply to the Schedule' })).toBeVisible();
  const hana = await browser.newContext();
  const hanaPage = await hana.newPage();
  await signInAs(hanaPage, USERS.hana.email, null);
  const task = (await planOf(hanaPage.request)).tasks.find((t) => t.name === 'Build appointment booking')!;
  await trpc(hanaPage.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: 32 }, 'mutation');
  await hana.close();
  await page.getByRole('button', { name: 'Apply to the Schedule' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByTestId('apply-refused')).toHaveText('Since this was worked out, Hana Aziz changed \u2068Build appointment booking\u2069. Work it out again before applying.');
  await page.context().close();
});

test('F4f: on a 390-wide phone the slider moves the pinned sentence before it is let go, and Compare is swiped', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/what-if/new', { width: 390, height: 844 });
  await page.getByLabel('Name').fill('Client review takes longer');
  await addChange(page, 'A task takes longer or shorter');
  await pick(page, 'Task', REVIEW_LONGER.task);
  const sentence = page.getByTestId('scenario-sentence').first();
  const first = await rested(page);
  expect(first).toContain('the same day as the plan as it is');
  const slider = page.getByTestId('days-0');
  await expect(slider).toHaveAttribute('aria-valuenow', String(REVIEW_LONGER.from));
  const box = (await slider.boundingBox())!;
  const max = Number(await slider.getAttribute('aria-valuemax'));
  const min = Number(await slider.getAttribute('aria-valuemin'));
  const x = (v: number) => box.x + ((v - min) / (max - min)) * box.width;
  await page.mouse.move(x(REVIEW_LONGER.from), box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(x(REVIEW_LONGER.to) + 1, box.y + box.height / 2, { steps: 8 });
  // Before the slider is let go, the app has worked the first sentence out from the plan it holds.
  await expect(slider).toHaveAttribute('aria-valuenow', String(REVIEW_LONGER.to));
  await expect(sentence).not.toHaveText(first);
  const live = (await sentence.textContent()) ?? '';
  await page.mouse.up();
  // Once it rests, the server's figures replace the app's, and read the same.
  expect(await rested(page)).toBe(live);
  await expectAccessible(page);
  await page.context().close();

  const phone = await open(browser, 'layla', `/plan/what-if/compare?ids=${[ids.hosting, ids.overlap, ids.holidays].join(',')}`, { width: 390, height: 844 });
  await expect(phone.getByTestId('compare-place')).toHaveText('1 of 4');
  const cards = phone.getByTestId('compare-column');
  await expect(cards.first()).toContainText('The plan as it is');
  // Next and Previous beside the swipe (WCAG 2.5.7), and the swipe itself.
  await expect(phone.getByRole('button', { name: 'Previous scenario' })).toBeDisabled();
  await phone.getByRole('button', { name: 'Next scenario' }).click();
  await expect(phone.getByTestId('compare-place')).toHaveText('2 of 4');
  await cards.nth(2).scrollIntoViewIfNeeded();
  await expect(phone.getByTestId('compare-place')).toHaveText(/[23] of 4/);
  await expect(cards.nth(2)).toContainText(day('2027-08-31'));
  await expectAccessible(phone);
  await phone.context().close();
});

test('F4g: an applied scenario is removed from the list from its page, and what it applied stays in the Schedule', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/what-if');
  const task = (await planOf(page.request)).tasks.find((t) => t.name === 'Write the operations handbook')!;
  const made = await trpc<{ id: string; version: number }>(
    page.request,
    'whatIf.save',
    { projectId: DEMO.project, id: null, version: null, name: 'A longer handbook', changes: [{ kind: 'duration', taskId: task.id, days: 12 }], base: 'plan' },
    'mutation',
  );
  expect(await trpc(page.request, 'whatIf.applyToSchedule', { projectId: DEMO.project, id: made.id, version: made.version }, 'mutation')).toEqual({ ok: true, tasks: 1 });
  await page.goto(`/plan/what-if/${made.id}`);
  await page.getByRole('button', { name: 'Remove from the list' }).click();
  await page.getByRole('menuitem', { name: 'Remove from the list' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('What it applied stays in the Schedule and the project’s history; What if… can no longer undo it.');
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Remove from the list', exact: true }).click();
  await expect(page.getByText('Scenario removed.')).toBeVisible();
  await expect(page).toHaveURL(/\/plan\/what-if$/);
  await expect(page.getByRole('link', { name: 'A longer handbook' })).toHaveCount(0);
  const after = (await planOf(page.request)).tasks.find((t) => t.id === task.id)!;
  expect(after.version).toBeGreaterThan(task.version);
  await page.context().close();
});
