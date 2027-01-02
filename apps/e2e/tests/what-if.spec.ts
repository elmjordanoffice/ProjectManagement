import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import { formatDate } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { REVIEW_LONGER, WHAT_IF_NAMES } from '../fixtures/what-if';
import { confirmRegisters, DEMO, drawn, expectAccessible, presetLook, setUpContract, signInAs, startRegisters, trpc, trpcRefusal, USERS } from './helpers';

/**
 * Journey F4, What if (docs/ui/pages/workbench.md section 7; docs/foresight.md sections 1.1 items 8 to 12, 6 and 14.3),
 * on the Qamar patient portal on Wednesday 10 March 2027, with the contract read and "About the contract" confirmed and
 * the dependency log confirmed from step 3b's drafts, as the journeys of steps 3a and 3b leave them:
 *
 * - Layla opens it from the Schedule's days as they would be from today, and tries the client's written approval of the
 *   hosting company arriving on 3 May 2027. The end date answers the question, and under the drawing stand each contract
 *   date, the commitments, the money and what else moves. The plan's fingerprint is the same after as before.
 * - "Start the build while the design is reviewed" and days off from 16 to 20 May 2027; the days off move Go-live, so the
 *   penalty's question is asked once and Go-live picked, and the penalty reads both ways.
 * - Moving Build secure messaging to after go-live is drafted as a change request, and nothing is sent.
 * - Side by side: three beside the plan as it is; the server refuses a fourth.
 * - Moving the overlap into the Schedule, undo, and the move refused after Hana changes Build appointment booking.
 * - One that was moved is deleted, its change kept in the Schedule.
 * - On a 390-wide phone the handle moves Client review of the design from 10 to 15 working days, and what it gives is on the
 *   page before it is let go; once it rests, the server's figures read the same. Three fit beside each other.
 */
test.describe.configure({ mode: 'serial' });

/** Days from the project's own day, as its calendar counts them for who listens. */
const fromToday = (iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse('2027-03-10T00:00:00Z')) / 86_400_000);
/** What changes elsewhere, said to every page that is open. */
const EVENTS = /\/api\/live\?/;
const long = (iso: string) => formatDate('en', `${iso}T00:00:00Z`, 'long');
const ids: Partial<Record<keyof typeof WHAT_IF_NAMES, string>> = {};
/** "Go-live" as the page writes it, kept whole on its line, and set apart from the words round it. */
const GO_LIVE = 'Go-\u2060?live';
/** Words with their spaces as the page holds them, some of which never break. */
const words = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/([Gg]o)-\u2060?live/g, '\u2068?$1-live\u2069?').replace(/-\u2060?/g, '-\u2060?').replace(/ /g, '\\s'));

async function open(browser: Browser, who: keyof typeof USERS, at: string | null, viewport = { width: 1440, height: 900 }): Promise<Page> {
  const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', hasTouch: viewport.width < 600 });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS[who].email, at);
  return page;
}

type Snap = { tasks: { id: string; name: string; version: number; start: string; finish: string }[]; links: { id: string; predecessorId: string; successorId: string; type: string; version: number }[] };
const planOf = (request: APIRequestContext) => trpc<Snap>(request, 'plan.get', { projectId: DEMO.project }, 'query');
const fingerprint = (s: Snap) => JSON.stringify([s.tasks.map((t) => [t.id, t.version, t.start, t.finish]), s.links.map((l) => [l.id, l.version, l.type])]);
type Kept = { kept: { id: string; name: string; version: number }[]; applied: { id: string }[] };
const keptOf = (request: APIRequestContext) => trpc<Kept>(request, 'whatIf.dates', { projectId: DEMO.project }, 'query');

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

const main = (page: Page) => page.getByRole('main');
const panel = (page: Page, name?: string | RegExp) => page.getByRole('dialog', name === undefined ? {} : { name });
/** The end date the change gives, as the page's answer says it. */
const answer = (page: Page) => main(page).getByRole('heading', { level: 2, name: words('Go-live') }).first();
/** The bar at the foot, which says that nothing of it is in the plan. */
const act = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

/** Tries a change of a kind from "Try a change". */
async function tryOne(page: Page, kind: string) {
  await act(page, 'Try a change').click();
  await panel(page, 'Try a change').getByRole('button', { name: words(kind) }).click();
  await expect(panel(page)).toHaveCount(0);
}

/** Presses a part of the sentence and chooses what it is from its list, looked for by its name where the list is long. */
async function choose(page: Page, part: string, name: string | RegExp, find?: string) {
  await act(page, new RegExp(`^${part}: `)).click();
  if (find) await panel(page).getByRole('searchbox', { name: 'Find a name' }).fill(find);
  await panel(page).getByRole('button', { name }).first().click();
  await expect(panel(page)).toHaveCount(0);
}

/** Gives a slider the day or the figure it is to stand on, by its keys: by weeks first, then by days. */
async function bring(slider: Locator, to: number) {
  await slider.focus();
  for (let left = 200; left; left--) {
    const now = Number(await slider.getAttribute('aria-valuenow'));
    if (now === to) return;
    const far = Math.abs(to - now) >= 7;
    await slider.press(to > now ? (far ? 'PageUp' : 'ArrowRight') : far ? 'PageDown' : 'ArrowLeft');
  }
  await expect(slider).toHaveAttribute('aria-valuenow', String(to));
}

/** Presses a day of the sentence and gives another on the panel's days. */
async function giveDay(page: Page, part: string, iso: string) {
  await act(page, new RegExp(`^${part}: `)).click();
  await bring(panel(page).getByRole('slider'), fromToday(iso));
  await panel(page).getByRole('button', { name: words(long(iso).replace(/ \d{4}$/, '')) }).last().click();
  await expect(panel(page)).toHaveCount(0);
}

/** The end date's line as it stands, with what it was beside it. */
const answerNow = (page: Page) =>
  answer(page)
    .locator('..')
    .evaluate((line) => [...line.children].map((part) => part.textContent).join(' ').replace(/\s+/g, ' '));

/** Waits until the server's own figures stand there, and gives the end date's line. */
async function rested(page: Page): Promise<string> {
  await expect(main(page).locator('[aria-busy="true"]')).toHaveCount(0);
  await expect(answer(page)).toBeVisible();
  return answerNow(page);
}

/** Keeps what is open and gives it the name the journeys know it by. */
async function keep(page: Page, name: keyof typeof WHAT_IF_NAMES) {
  await act(page, 'Save it').click();
  await expect(page).toHaveURL(/\/plan\/what-if\/[0-9a-f-]{36}$/);
  ids[name] = page.url().split('/').at(-1)!;
  await act(page, 'More').click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await panel(page, 'Rename this change').getByRole('textbox', { name: 'Name' }).fill(WHAT_IF_NAMES[name]);
  await panel(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Changes saved' }).getByRole('link', { name: words(WHAT_IF_NAMES[name]) })).toBeVisible();
}

test('F4a: What if changes nothing until it is moved: the hosting approval seven weeks late', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/schedule');
  const before = fingerprint(await planOf(page.request));
  // Offered where the days stand as they would be from today, beside the move they rest on.
  await page.getByRole('button', { name: 'From today', exact: true }).click();
  await main(page).getByText('Try something else', { exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'What if…' })).toBeVisible();
  // Nothing is kept yet, so it asks what might change, from this plan's own work, each question with what that would do.
  await expect(page.getByRole('heading', { name: 'Nothing saved yet' })).toBeVisible();
  await expect(page.getByRole('button', { name: /hosting company.* arrives two weeks late\? .*Go-\u2060?live doesn’t move\.$/ })).toBeVisible();
  await expectAccessible(page);

  await tryOne(page, 'A dependency arrives on another day');
  await choose(page, 'What arrives', /hosting company/);
  await giveDay(page, 'When it arrives', '2027-05-03');
  // The answer first: the end date with its forecast, and what that is by the contract. It is the plan's own day.
  expect(await rested(page)).toMatch(words('Go-live stays on 26 September, 26 days late'));
  // Why it stays, as the plan works it out.
  await expect(main(page).getByText('One task moves, within the room it has before that date.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'If the rest goes to plan', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(main(page).getByText(/^All\s24\scommitments\sland\safter\stheir\sdates/)).toBeVisible();
  // Every date the contract sets on open work, each with how far it lands from its day: the six that Health counts.
  const dates = page.getByRole('list', { name: 'Contract date' }).getByRole('listitem');
  await expect(dates).toHaveCount(0);
  await act(page, /^6\scontract\sdates\swould\sbe\smissed/).click();
  await expect(dates).toHaveCount(6);
  await expect(dates.first()).toContainText('Solution design accepted');
  await expect(dates.filter({ hasText: new RegExp(GO_LIVE) })).toContainText(/26\sSep.*26\sdays\slate/);
  // What would wait for it, with the day it would start.
  await expect(main(page)).toContainText(/Production environment ready/);
  // Not in the plan, for as long as it isn't.
  await expect(main(page).getByText('Not in the plan', { exact: true })).toBeVisible();

  // The forecast's chances stand with the forecast they are of: the project has five of the eight four-week stretches they need.
  await page.getByRole('button', { name: 'At the pace so far', exact: true }).click();
  expect(await rested(page)).toMatch(words('Go-live stays on 8 December'));
  await expect(main(page).getByText(drawn('Too early for chances: they need eight four-week stretches of work, and this project has 5.'))).toBeVisible();
  await page.getByRole('button', { name: 'If the rest goes to plan', exact: true }).click();

  // Three of the five instalments have no milestone or no share of the fee to compare, so the page doesn't say that none moves.
  await act(page, 'Money').click();
  const money = panel(page, 'Money');
  await expect(money.getByText('No payment that could be compared moves.')).toBeVisible();
  await expect(money).toContainText(words('3 instalments could not be compared'));
  for (const name of ['Signature', 'Acceptance of the solution design document', 'End of the warranty period']) await expect(money).toContainText(words(name));
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expectAccessible(page);
  await keep(page, 'hosting');
  // Nothing in the plan changed.
  expect(fingerprint(await planOf(page.request))).toBe(before);
  await page.context().close();
});

test('F4b: two more changes, and the penalty read both ways once its date is named', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/what-if');
  await tryOne(page, 'Run two tasks side by side');
  await choose(page, 'Which task', /Build appointment booking/);
  await choose(page, 'Which task it starts beside', /UX design and clickable prototype/);
  await act(page, /^How much is done: /).click();
  await page.getByRole('menuitemradio', { name: /^50%/ }).click();
  expect(await rested(page)).toMatch(words('Go-live moves to 31 August, its contract date instead of 26 September'));
  await expect(main(page).getByText(/^21\sof\s24\scommitments\sland\safter\stheir\sdates.*was\sall\s24/)).toBeVisible();
  await act(page, 'Money').click();
  // Of the five instalments two are due on a milestone that it moves, 30% of SAR 4,800,000 each.
  const payments = panel(page, 'Money').getByRole('list').first().getByRole('listitem');
  await expect(payments).toHaveCount(2);
  await expect(payments.first()).toContainText(words('Acceptance of the release for user acceptance testing (Clause 8.2): SAR 1,440,000'));
  await expect(payments.first()).toContainText(words('Invoiced when Release for user acceptance testing is done: 15 Jun · due by 30 Jul'));
  await expect(payments.last()).toContainText(words('Go-live (Clause 8.2): SAR 1,440,000'));
  await expect(payments.last()).toContainText(words('Invoiced when Go-live is done: 31 Aug · due by 15 Oct'));
  await expect(payments.last()).toContainText(/Due 45\s(calendar\s)?days after the invoice arrives \(Clause\s8\.3\)\./);
  await page.keyboard.press('Escape');
  await keep(page, 'overlap');

  await tryOne(page, 'Days off');
  await giveDay(page, 'The first day off', '2027-05-16');
  await giveDay(page, 'The last day off', '2027-05-20');
  expect(await rested(page)).toMatch(words('Go-live moves to 3 October, 33 days late instead of 26 September'));
  // Go-live moves, so the question is asked, once.
  await expect(main(page).getByText(/the penalty needs the date it counts from/)).toBeVisible();
  await act(page, 'Money').click();
  const money = panel(page, 'Money');
  await expect(money.getByText('Which date does the delay penalty count from?', { exact: true })).toBeVisible();
  await expectAccessible(page);
  await money.getByRole('radio', { name: words('Go-live') }).click();
  await money.getByRole('button', { name: 'Count from this date' }).click();
  // What the change does to the penalty stands first, with what it comes to on each forecast; how it is counted unfolds.
  await expect(money.getByText(words('If the delay is ours, this change adds SAR 24,000.'))).toBeVisible();
  await expect(money.getByText(words('SAR 96,000 if the rest goes to plan, instead of SAR 72,000.'))).toBeVisible();
  await expect(money.getByText(words('SAR 360,000 at the pace so far, instead of SAR 336,000.'))).toBeVisible();
  await money.getByRole('button', { name: 'How it is counted' }).click();
  // The terms once, then each date read both ways.
  await expect(money.getByText(/^If the delay is ours: SAR\s24,000 for each full week \(Clause\s9\.1\), at most SAR\s480,000 \(Clause\s9\.2\), counted from .*live.*, due 31\sAugust\./)).toBeVisible();
  await expect(money).toContainText('Whether a delay is ours is for the contract and the parties to settle.');
  // At the plan as it is, likely 8 December 2027: 14 weeks and 1 day after 31 August 2027; and 26 September 2027, 26 days after.
  const row = (text: RegExp) => money.getByRole('row').filter({ hasText: text });
  await expect(row(/As it is: 8\sDec/)).toContainText(/SAR\s336,000.*SAR\s360,000/);
  await expect(row(/As it is: 26\sSep/)).toContainText(/SAR\s72,000.*SAR\s96,000/);
  await page.keyboard.press('Escape');
  await expect(main(page).getByText(/the penalty needs the date it counts from/)).toHaveCount(0);
  await keep(page, 'holidays');
  await page.context().close();
});

test('F4c: moving work after go-live drafts a change request and moves nothing', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/what-if');
  await tryOne(page, 'Move work after go-live');
  await choose(page, 'Which task', /^Build secure messaging/, 'secure mess');
  await rested(page);
  await keep(page, 'messaging');
  // They are told so in the answer, and again beside the button, before anything is drafted.
  await expect(main(page).getByText(words('It changes the scope, so it is asked for as a change request.'))).toBeVisible();
  await expect(main(page).getByText(words('Moving work after go-live changes the scope.'))).toBeVisible();
  await expect(page.getByRole('button', { name: /^Move \d+ tasks?$|^Put it in the plan$/ })).toHaveCount(0);
  const before = fingerprint(await planOf(page.request));
  await act(page, 'Draft a change request').click();
  await expect(page).toHaveURL(/\/plan\/scope\/changes\//);
  await expect(page.getByText(/Move Build secure messaging to after go-\u2060?live: .*Build secure messaging.* moves after go-\u2060?live\./).first()).toBeVisible();
  expect(fingerprint(await planOf(page.request))).toBe(before);
  const { version } = (await keptOf(page.request)).kept.find((k) => k.id === ids.messaging)!;
  expect(await trpcRefusal(page.request, 'whatIf.applyToSchedule', { projectId: DEMO.project, id: ids.messaging, version }, 'mutation')).toEqual({ status: 400, message: 'nothingToApply' });
  await page.context().close();
});

test('F4d: up to three beside the plan as it is; a fourth refused', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/what-if');
  await expect(page.getByText('4 changes saved')).toBeVisible();
  await page.getByRole('button', { name: 'Side by side' }).or(page.getByRole('link', { name: 'Side by side' })).first().click();
  await expect(page).toHaveURL(/\/plan\/what-if\/compare/);
  // The first three stand there, and the fourth is named, with the way to change which are shown.
  const names = Object.values(WHAT_IF_NAMES);
  await expect(main(page)).toContainText('Saved but not shown');
  expect(await trpcRefusal(page.request, 'whatIf.compare', { projectId: DEMO.project, ids: Object.values(ids) }, 'query')).toEqual({ status: 400, message: 'compareThree' });
  await page.goto(`/plan/what-if/compare?ids=${[ids.hosting, ids.overlap, ids.holidays].join(',')}`);
  await expect(main(page).getByText('The plan as it is', { exact: true }).first()).toBeVisible();
  for (const name of names.filter((n) => n !== WHAT_IF_NAMES.messaging)) await expect(main(page).getByRole('link', { name: `Open ${name}` }).or(main(page).getByRole('button', { name: `Open ${name}` }))).toBeVisible();
  // Each one's end date against the contract's, the plan as it is first, and nothing is called the best.
  await expect(main(page)).toContainText(/26\sSep[\s\S]*26\sSep[\s\S]*31\sAug[\s\S]*3\sOct/);
  await expect(main(page)).not.toContainText(/best|winner/i);
  // The bar moves the one that is chosen, by its name.
  await expect(main(page).getByText(WHAT_IF_NAMES.hosting).last()).toBeVisible();
  await expect(main(page).getByText(/Not in the plan/).last()).toBeVisible();
  await expectAccessible(page);
  await page.context().close();
});

test('F4e: moving it into the Schedule as one change, undo, and the move refused once Hana changed a task it touches', async ({ browser }) => {
  const page = await open(browser, 'layla', `/plan/what-if/${ids.overlap}`);
  await rested(page);
  const before = await planOf(page.request);
  await act(page, 'Move 14 tasks').click();
  await expect(page.getByText('14 tasks moved in the Schedule')).toBeVisible();
  await expect(page.getByText(/^Moved on 10\sMarch, Layla\sHaddad$/)).toBeVisible();
  // It is a record now, frozen as it was worked out: its change is read, with no handle and no part to press.
  await expect(page.getByRole('slider')).toHaveCount(0);
  await expect(act(page, /^How much is done: /)).toHaveCount(0);
  await expect(page.getByRole('group', { name: /^Start Build appointment booking once UX design and clickable prototype is \u2068?50%\u2069? done$/ })).toBeVisible();
  await expect(main(page).getByText('As worked out when it was moved, on the plan as it was then.')).toBeVisible();
  // Its result is the one worked out when it was moved, not against the plan it changed.
  expect(await rested(page)).toMatch(words('Go-live moved to 31 August, its contract date instead of 26 September'));
  await expectAccessible(page);
  const after = await planOf(page.request);
  const booking = after.tasks.find((t) => t.name === 'Build appointment booking')!;
  const ux = after.tasks.find((t) => t.name === 'UX design and clickable prototype')!;
  expect(after.links.filter((l) => l.successorId === booking.id).map((l) => [l.predecessorId, l.type])).toEqual([[ux.id, 'SS']]);
  // Undo puts every task back, and it can be moved again.
  await act(page, 'Undo').first().click();
  await expect(act(page, 'Move 14 tasks')).toBeVisible();
  const back = await planOf(page.request);
  expect(back.links.filter((l) => l.successorId === booking.id).map((l) => l.type)).toEqual(['FS']);
  expect(back.tasks.map((t) => [t.id, t.start, t.finish])).toEqual(before.tasks.map((t) => [t.id, t.start, t.finish]));

  // Hana changes Build appointment booking while Layla's page can't hear of it; the move is refused, and says who changed what.
  await page.route(EVENTS, (route) => route.abort());
  await page.reload();
  await expect(act(page, 'Move 14 tasks')).toBeVisible();
  const hana = await browser.newContext();
  const hanaPage = await hana.newPage();
  await signInAs(hanaPage, USERS.hana.email, null);
  const task = (await planOf(hanaPage.request)).tasks.find((t) => t.name === 'Build appointment booking')!;
  await trpc(hanaPage.request, 'plan.updateTask', { taskId: task.id, version: task.version, duration: 32 }, 'mutation');
  await hana.close();
  await act(page, 'Move 14 tasks').click();
  await expect(main(page).getByText(/^Since this was worked out, Hana\sAziz changed .*Build\sappointment\sbooking.*\. Work it out again first/)).toBeVisible();
  // The page says that the Schedule has changed, and offers only to work it out again.
  await page.reload();
  await expect(main(page).getByText(/The Schedule has changed since 10\sMarch\./)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Move \d+ tasks?$/ })).toHaveCount(0);
  await act(page, 'Work it out again').click();
  await expect(page.getByRole('button', { name: /^Move \d+ tasks?$/ })).toBeVisible();
  await page.context().close();
});

test('F4f: on a 390-wide phone the answer follows the handle before it is let go, and three fit beside each other', async ({ browser }) => {
  const plan = await open(browser, 'layla', null);
  const review = (await planOf(plan.request)).tasks.find((t) => t.name === REVIEW_LONGER.task)!;
  await plan.context().close();
  const page = await open(browser, 'layla', `/plan/what-if/new?change=duration&task=${review.id}`, { width: 390, height: 844 });
  await rested(page);
  const slider = page.getByRole('slider');
  await bring(slider, REVIEW_LONGER.from);
  const first = await rested(page);
  expect(first).toMatch(words('Go-live stays on 26 September, 26 days late'));
  const track = (await slider.boundingBox())!;
  const at = Number(await slider.getAttribute('aria-valuenow'));
  // A press beside the handle brings it there, so the pointer's place and the days it gives are read from the page.
  const y = track.y + track.height / 2;
  let x = track.x + track.width * 0.1;
  await page.mouse.move(x, y);
  await page.mouse.down();
  while (Number(await slider.getAttribute('aria-valuenow')) !== REVIEW_LONGER.to && x < track.x + track.width) await page.mouse.move((x += 3), y);
  expect(at).toBe(REVIEW_LONGER.from);
  await expect(slider).toHaveAttribute('aria-valuenow', String(REVIEW_LONGER.to));
  // Still held: the answer is the one for the days under the finger already, worked out on the phone.
  await expect.poll(() => answerNow(page)).toMatch(words('Go-live moves to 3 October, 33 days late instead of 26 September'));
  const live = await answerNow(page);
  await page.mouse.up();
  expect(await rested(page)).toBe(live);
  // The same by the two buttons under it.
  await page.getByRole('button', { name: 'A little less' }).click();
  await expect(slider).toHaveAttribute('aria-valuenow', String(REVIEW_LONGER.to - 1));
  await expectAccessible(page);
  await page.context().close();

  const phone = await open(browser, 'layla', `/plan/what-if/compare?ids=${[ids.hosting, ids.overlap, ids.holidays].join(',')}`, { width: 390, height: 844 });
  await expect(main(phone).getByText('The plan as it is', { exact: true }).first()).toBeVisible();
  await expect(main(phone)).toContainText(/31\sAug/);
  await expect(main(phone)).toContainText(/3\sOct/);
  // Nothing is cut off at the phone's edge.
  expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expectAccessible(phone);
  await phone.context().close();
});

test('F4g: one that was moved is deleted, and what it moved stays in the Schedule', async ({ browser }) => {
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
  await expect(page.getByRole('navigation', { name: 'Changes saved' }).getByRole('link', { name: 'A longer handbook' })).toBeVisible();
  await act(page, 'More').click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const asked = panel(page, /^Delete .*A longer handbook/);
  await expect(asked).toContainText('What it moved stays in the Schedule and in the project’s history. What if… can no longer undo it.');
  await expectAccessible(page);
  await asked.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/what-if$/);
  await expect(page.getByRole('link', { name: 'A longer handbook' })).toHaveCount(0);
  const after = (await planOf(page.request)).tasks.find((t) => t.id === task.id)!;
  expect(after.version).toBeGreaterThan(task.version);
  await page.context().close();
});
