import { readFile } from 'node:fs/promises';
import { ar, en, formatDate, interpolate, isolate, type Messages } from '@almodeer/i18n';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import {
  CHANGE_QUOTE,
  CONTRACT_ISSUES,
  DEMO,
  FOLLOW_TASKS,
  PLAN_KINDS,
  USERS,
  confirmFacts,
  drawn,
  ensureReading,
  expectPage,
  expectAccessible,
  heading,
  outgoingList,
  planTasks,
  preparePlanSet,
  presetLook,
  setIssue,
  setLanguage,
  showMore,
  waitingForDecision,
  settleDocuments,
  signInAs,
  trpc,
  trpcRefusal,
  trpcStatus,
  zipEntry,
} from './helpers';

/**
 * Phase 3a, the contract's dates and money (docs/living-plans.md, journeys J1 to J3 in section 15).
 * J1: the project manager confirms "About the contract" and every date the contract sets, in the
 * rule sheets, while two issues of the reading are still open. J2: the solution design, the one
 * delivery the demo has by 10 March 2027, is accepted by the client in Almodeer, and the payment
 * request it releases is approved, downloaded in both languages and both formats, and marked as
 * sent. J3: each step is the role's own. The co-manager changes, stops and confirms rules and records
 * a delivery; only the project manager approves, marks as sent, asks the client, counts a silent
 * client as accepted, keeps a fact off the calendar or prepares a request. The client reads clause
 * numbers without the contract's words; the team reads what was shared with it.
 *
 * Screens the story reaches only once, such as the client's wait for an answer before they give it,
 * are checked for accessibility here, in each language and appearance, while they exist.
 *
 * The file runs after the other journeys (the second "journeys" project in playwright.config.ts),
 * once the reading and the plan set exist; on its own, its setup reads the documents and approves the
 * plans first. Every date is computed by the server from the pinned day, 10 March 2027.
 */
test.describe.configure({ mode: 'serial' });

const SPONSOR_DUTY = 'Name a project sponsor and a single point of contact';
const ENVIRONMENTS_DUTY = 'Give access to test environments of the hospital information system';
const DESIGN_DOCUMENT = 'Solution design document';
const RELEASE = 'Release for user acceptance testing';
const REVIEW_DUTY = 'Review each deliverable and accept it or list its defects in writing';
const BREACH_DUTY = 'Notify the Client of any personal data breach';
const SECRECY_DUTY = "Keep the other party's confidential information secret";
const REPORT = 'Send the Client a written progress report';
const STEERING = 'Report progress to the steering committee';
const TEST_DATA = 'Provide anonymised test data for user acceptance testing';
/** What nothing dates yet, and what is said once nothing is left there. */
const UNDATED = /^\d+ promises? (has|have) no date yet$/;
const ALL_DATED = 'Every promise in the contract has its date';
const HANDBOOK = 'Operations handbook';
const WARRANTY_SHARE = 'End of the warranty period';
const CHANGE_RULE = 'Assess a requested change';
const SDD = 'Write the solution design document';
const M2 = 'Solution design accepted';
const KICKOFF = 'Project kick-off';
const CLIENT = 'Qamar Health Cluster';
/** The words of clause 8.2 the payment request quotes; readers other than the managers never see them. */
const SHARE_QUOTE = '20% on acceptance of the solution design document';
const FEE_QUOTE = 'The total fee is SAR 4,800,000 (four million eight hundred thousand Saudi riyals), excluding VAT.';
const MEDIA = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
} as const;
const REFUSED = { status: 403, message: 'notAllowed' };
/** The co-manager's note on the draft payment request, printed under its own heading. */
const PAYMENT_NOTE = 'Please quote the payment request number with the transfer.';

let requestId = '';
let eventRequestId = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await ensureReading(page.request);
  await confirmFacts(page.request);
  await settleDocuments(page.request);
  await preparePlanSet(page.request, { approve: PLAN_KINDS });
  await ctx.close();
});

/** Signs out whoever is signed in on this page, then signs someone else in. */
async function switchTo(page: Page, who: keyof typeof USERS, path: string | null) {
  await page.context().clearCookies();
  await signInAs(page, USERS[who].email, null);
  // The app keeps the language on the account, and an earlier look in Arabic may have left it there.
  await setLanguage(page.request, 'en');
  if (path !== null) await page.goto(path);
}

/** The app keeps the language on the account: after a look in Arabic, the journeys read in English again. */
async function backToEnglish(page: Page) {
  // Off the app first, so nothing it does afterwards saves the language again.
  await page.goto('about:blank');
  await setLanguage(page.request, 'en');
}

/**
 * A look at a screen as someone signed in, in each language and appearance, each in a fresh browser
 * context with reduced motion, as the accessibility project checks every other screen.
 */
async function inEveryLook(browser: Browser, who: keyof typeof USERS, path: string, look: (page: Page, m: Messages) => Promise<void>) {
  for (const locale of ['en', 'ar'] as const) {
    for (const appearance of ['light', 'dark'] as const) {
      const context = await browser.newContext({ reducedMotion: 'reduce' });
      const page = await context.newPage();
      await presetLook(page, locale, appearance);
      await signInAs(page, USERS[who].email, path);
      await look(page, { en, ar }[locale]);
      await backToEnglish(page);
      await context.close();
    }
  }
}

/** Opens a task's sheet from the Schedule. */
async function openTask(page: Page, name: string) {
  await page.goto('/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await page.getByRole('button', { name: `Open: ${name}`, exact: true }).click();
  const panel = page.getByRole('dialog', { name });
  await expect(panel.getByRole('radiogroup', { name: 'Status' })).toBeVisible();
  return panel;
}

/** Opens a milestone's sheet, with its delivery and acceptance. */
async function openMilestone(page: Page, name: string) {
  const panel = await openTask(page, name);
  await expect(panel.getByText('Delivery and acceptance')).toBeVisible();
  return panel;
}

/** Opens a milestone's sheet from the Schedule in the language of the look. */
async function openMilestoneIn(page: Page, m: Messages, name: string) {
  await page.getByRole('button', { name: `${m.plan.open}: ${name}`, exact: true }).first().click();
  const panel = page.getByRole('dialog', { name });
  await expect(panel.getByText(m.acceptance.title)).toBeVisible();
  return panel;
}

async function markTaskDone(panel: Locator) {
  const status = panel.getByRole('radiogroup', { name: 'Status' });
  await status.getByRole('radio', { name: 'Done' }).click();
  await expect(status.getByRole('radio', { name: 'Done', checked: true })).toBeVisible();
}

/** A promise that no date is set for yet: its own row on Contract, and with it the panel that says what would date it. */
async function openPromise(page: Page, label: string) {
  // A long page keeps so many of a kind and has the rest in its list.
  const row = page.locator('#main').getByRole('button', { name: new RegExp(`^${label}`) });
  await expect(page.getByRole('heading', { level: 2, name: UNDATED })).toBeVisible();
  await row.first().click();
  const panel = page.getByRole('dialog', { name: label });
  await expect(panel.getByRole('button', { name: 'Set the date' })).toBeVisible();
  return panel;
}

/** Opens the rule of a promise that has no date yet, once code's proposal has loaded. */
async function setDate(page: Page, label: string) {
  await (await openPromise(page, label)).getByRole('button', { name: 'Set the date' }).click();
  const sheet = page.getByRole('dialog', { name: `Set the date for “${label}”` });
  await expect(sheet.getByRole('textbox', { name: 'What is due' })).toHaveValue(/\S/);
  return sheet;
}

async function confirmRule(sheet: Locator) {
  await sheet.getByRole('button', { name: 'Confirm the rule' }).click();
  await expect(sheet).toBeHidden();
}

/** The contract's dates as a list beside the page: each group by its name, each date a row that opens its own panel. */
async function datesList(page: Page, words = { show: 'Show as a list', title: 'Dates in the contract' }) {
  const list = page.getByRole('dialog', { name: words.title });
  if (!(await list.isVisible())) await page.locator('#main').getByRole('button', { name: words.show }).first().click();
  await expect(list.getByRole('listitem').first()).toBeVisible();
  return list;
}
/** What comes later is one list, or a list for each month where it is long. */
type Group = string | RegExp;
const datesOf = (list: Locator, group: Group) => list.getByRole('list', typeof group === 'string' ? { name: group, exact: true } : { name: group });
const dateRow = (list: Locator, group: Group, label: string | RegExp) => datesOf(list, group).getByRole('listitem').filter({ hasText: label });

/** Opens one date's own panel from the list. */
async function openDate(page: Page, group: Group, row: string | RegExp, name = String(row)) {
  const list = await datesList(page);
  await dateRow(list, group, row).getByRole('button').first().click();
  const panel = page.getByRole('dialog', { name, exact: true });
  await expect(panel.getByText('Who owes it', { exact: true })).toBeVisible();
  return panel;
}

/** Stops the rule behind a date, once its panel has said what that takes away. */
async function stopRule(page: Page, group: Group, label: string) {
  const panel = await openDate(page, group, label);
  await panel.getByRole('button', { name: 'Stop the rule' }).click();
  await expect(panel.getByText('Its dates leave the calendar and its reminder stops. What was marked stays in its history.')).toBeVisible();
  await panel.getByRole('button', { name: 'Stop the rule' }).click();
  await expect(page.getByText('The rule is stopped.').first()).toBeAttached();
}

/** Picks a plan task to count from, by its name: none is picked for the manager. */
async function pickTask(sheet: Locator, kind: 'A plan task starts' | 'A plan task finishes', task: string) {
  await sheet.getByRole('group', { name: 'Counts from' }).getByRole('button', { name: kind }).click();
  await pick(sheet, 'The plan task', task);
}

/** What each field that opens its choices says while none is chosen. */
const NOT_CHOSEN = { 'The plan task': 'Choose a task', 'The clause that says so': 'Choose a clause', 'Counts from': 'Choose what it counts from' };

/** Chooses from a field that opens its choices, where none was chosen. */
async function pick(sheet: Locator, field: keyof typeof NOT_CHOSEN, choice: string | RegExp) {
  const page = sheet.page();
  // It says to choose, since nothing is chosen for the manager.
  await sheet.getByRole('button', { name: `${field}: ${NOT_CHOSEN[field]}`, exact: true }).click();
  await expect(page.getByRole('menuitemradio', { checked: true })).toHaveCount(0);
  await page.getByRole('menuitemradio', typeof choice === 'string' ? { name: drawn(choice), exact: true } : { name: choice }).click();
}

/** A payment request among the files, by what it asks for. */
async function requestIn(page: Page, about: string) {
  const row = page.locator('#main').getByRole('row').filter({ hasText: about });
  await expect(row).toHaveCount(1);
  return row.getByRole('link', { name: /^Payment request \d+$/ });
}

type ViewRule = { label: string; confirmedByName: string; confirmedOn: string };

/** The live rule behind a label on the contract's calendar, as the managers read it. */
async function ruleOf(page: Page, label: string): Promise<ViewRule> {
  const view = await trpc<{ groups: Record<string, { rule: ViewRule | null }[]> }>(page.request, 'dates.view', { projectId: DEMO.project }, 'query');
  return Object.values(view.groups)
    .flat()
    .find((r) => r.rule?.label === label)!.rule!;
}

/**
 * The left edge of each part of a line as drawn, the parts found one after another in its text. An
 * English quote that keeps its own direction inside an Arabic line draws its parts left to right; one
 * that does not throws its percent sign or its full stop to the other end.
 */
function leftEdges(line: Locator, parts: readonly string[]): Promise<number[]> {
  return line.evaluate((el, ps) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      const lefts: number[] = [];
      let from = 0;
      for (const part of ps) {
        const at = text.indexOf(part, from);
        if (at < 0) break;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + part.length);
        lefts.push(range.getBoundingClientRect().left);
        from = at + part.length;
      }
      if (lefts.length === ps.length) return lefts;
    }
    return [];
  }, [...parts]);
}

async function expectLeftToRight(line: Locator, parts: readonly string[]) {
  const lefts = await leftEdges(line, parts);
  expect(lefts).toHaveLength(parts.length);
  for (let i = 1; i < lefts.length; i++) expect(lefts[i], `“${parts[i]}” after “${parts[i - 1]}”`).toBeGreaterThan(lefts[i - 1]!);
}

/** A calendar date in English words with its weekday, as the app writes it: "Thursday, 26 August 2027". */
const inWords = (iso: string) => formatDate('en', `${iso}T00:00:00Z`, 'full');
/** The same date as a row of dates has it: "26 Aug". */
const shortDay = (iso: string) => inWords(iso).replace(/^\w+, (\d+) (\w{3}).*$/, '$1 $2');
/** The month it is listed under: "August 2027". */
const monthOf = (iso: string) => inWords(iso).replace(/^\w+, \d+ /, '');

/** Closes what is open beside the page: a date's own panel goes back to the list it was opened from. */
async function closePanels(page: Page) {
  while (await page.getByRole('dialog').count()) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
}

test('J1: the project manager confirms About the contract and every date the contract sets', async ({ page }) => {
  test.setTimeout(480_000);
  await signInAs(page, USERS.layla.email, '/today');
  // With the reading reviewed and the plans approved, the contract's dates wait for a decision. The
  // next step still leads with Layla's overdue contract milestone (UX-10), so the way in is the row.
  // What the contract gives for the first payment request is held back for a moment.
  let arrive = () => {};
  const held = new Promise<void>((resolve) => (arrive = resolve));
  await page.route(/\/trpc\/[^?]*contract\.propose/, async (route) => {
    await held;
    await route.continue();
  });
  await (await waitingForDecision(page, (list) => list.getByText(/^\d+ dates? to set$/))).click();
  await expect(page).toHaveURL(/\/plan\/contract\?view=dates/);
  await expectPage(page, 'Contract');

  // What a payment request rests on: every candidate with its quote; nothing is chosen for the manager but the sole client.
  await expect(page.getByRole('heading', { level: 2, name: 'Before the first payment request' })).toBeVisible();
  // Until it has come there is nothing to press, so a press never confirms what wasn't shown.
  await expect(page.getByRole('img', { name: 'Loading' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Choose what isn’t clear|Confirm these four)$/ })).toHaveCount(0);
  arrive();
  await page.getByRole('button', { name: /^(Choose what isn’t clear|Change one)$/ }).click();
  const about = page.getByRole('dialog', { name: 'Before the first payment request' });
  await expect(about.getByRole('radio', { name: CLIENT, exact: true, checked: true })).toBeVisible();
  await expect(about.getByRole('radio', { checked: true })).toHaveCount(1);
  await expect(about.getByRole('button', { name: 'Confirm these four' })).toBeDisabled();
  await expect(about.getByRole('button', { name: 'Confirm these four' })).toHaveAccessibleDescription('Choose one of each.');
  await about.getByRole('radio', { name: new RegExp(`^SAR 4,800,000 .*${FEE_QUOTE.replace(/[().]/g, '\\$&')}.*Clause 8\\.1`) }).click();
  await about.getByRole('radio', { name: /^Excluding VAT / }).click();
  await about.getByRole('radio', { name: /^45 days / }).click();
  await about.getByRole('button', { name: 'Confirm these four' }).click();
  await expect(about).toBeHidden();
  await expect(page.getByText('Confirmed', { exact: true }).first()).toBeAttached();
  // What was confirmed reads back, and the project manager can change it later.
  await expect(page.getByRole('heading', { level: 2, name: 'Before the first payment request' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: 'What payment requests rest on' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change one' })).toBeVisible();
  const rests = (label: string) => page.locator('#main').getByRole('listitem').filter({ hasText: new RegExp(`^${label}`) });
  await expect(rests('The fee')).toContainText('SAR 4,800,000');
  await expect(rests('Value added tax')).toContainText('on top of the fee');
  await expect(rests('Paid within')).toContainText('45 days');
  // The fee keeps the quote of clause 8.1 it was confirmed from.
  await rests('The fee').getByRole('button', { name: 'Clause 8.1' }).click();
  await expect(page.getByRole('dialog', { name: 'Clause 8.1' })).toContainText(FEE_QUOTE);
  await page.keyboard.press('Escape');

  // Two issues of the reading are back with the client: the testing release's two dates and the two
  // reporting rhythms. While they are open, code picks neither date, and each rule relying on them says so.
  await setIssue(page.request, CONTRACT_ISSUES.release, 'open');
  await setIssue(page.request, CONTRACT_ISSUES.rhythms, 'open');
  await page.reload();
  await expect(heading(page, '2 points to settle in the contract')).toBeVisible();

  // Rules code read in full, confirmed as proposed. "Within five working days of the Start Date" fell before today.
  let sheet = await setDate(page, SPONSOR_DUTY);
  await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText('Sunday, 17 January 2027');
  await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText('Already passed');
  await confirmRule(sheet);
  await expect(page.getByText('The rule is confirmed.').first()).toBeAttached();
  await expect(dateRow(await datesList(page), 'Earlier', SPONSOR_DUTY)).toContainText('Passed before its rule was confirmed');
  await page.keyboard.press('Escape');
  // One press keeps a day that follows from the words, and one press takes it back.
  const environments = page.getByRole('list', { name: 'A day follows from the words' }).getByRole('listitem').filter({ hasText: ENVIRONMENTS_DUTY });
  await expect(environments).toContainText('7 Feb');
  await environments.getByRole('button', { name: `Use this day: ${ENVIRONMENTS_DUTY}` }).click();
  await expect(environments).toContainText('Dated');
  await environments.getByRole('button', { name: /^Undo/ }).click();
  await environments.getByRole('button', { name: `Use this day: ${ENVIRONMENTS_DUTY}` }).click();
  await expect(environments).toContainText('Dated');
  for (const label of [DESIGN_DOCUMENT, BREACH_DUTY, SECRECY_DUTY]) await confirmRule(await setDate(page, label));
  // The release waits for the date that the contract gives twice, and says so before its rule is opened.
  await expect((await openPromise(page, RELEASE)).getByText('Waits for the date above')).toBeVisible();
  await page.keyboard.press('Escape');
  await confirmRule(await setDate(page, RELEASE));
  // While the issue is open, the reminder starts from the earlier of the two dates.
  const release = async () => dateRow(await datesList(page), /^(Later|June 2027)/, RELEASE).filter({ hasText: 'Reminder from 8 Jun 2027' });
  await expect(await release()).toHaveCount(1);
  await expect(await release()).toContainText('15 or 22 Jun');
  await page.keyboard.press('Escape');

  // Clause 7.3 says silence counts as acceptance: the project manager picks it from the confirmed criteria.
  sheet = await setDate(page, REVIEW_DUTY);
  await sheet.getByRole('button', { name: 'It counts as accepted' }).click();
  await expect(sheet.getByText('Choose it from the confirmed acceptance criteria. Nothing is chosen for you.')).toBeVisible();
  await pick(sheet, 'The clause that says so', /^A deliverable is deemed accepted /);
  await confirmRule(sheet);

  // The repeating rules: the manager enters each first date, and code lists the next ones. Both
  // rhythms rest on the open issue, and each says so before its rule is opened.
  await expect((await openPromise(page, REPORT)).getByText('Waits for the rhythm above')).toBeVisible();
  await page.keyboard.press('Escape');
  sheet = await setDate(page, REPORT);
  await sheet.getByRole('textbox', { name: 'First date' }).fill('2027-03-11');
  for (const day of ['Thursday, 11 March 2027', 'Thursday, 25 March 2027', 'Thursday, 8 April 2027']) await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText(day);
  await confirmRule(sheet);
  await expect((await openPromise(page, STEERING)).getByText('Waits for the rhythm above')).toBeVisible();
  await page.keyboard.press('Escape');
  sheet = await setDate(page, STEERING);
  await sheet.getByRole('textbox', { name: 'First date' }).fill('2027-03-31');
  for (const day of ['Wednesday, 31 March 2027', 'Friday, 30 April 2027']) await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText(day);
  await confirmRule(sheet);

  // "At least ten working days before testing starts": no fact is called "testing starts", so the sheet
  // says what code could not read and the project manager picks the plan's testing task.
  sheet = await setDate(page, TEST_DATA);
  await expect(sheet.getByText('Almodeer could not read this part:')).toBeVisible();
  await expect(sheet.getByRole('group', { name: 'Counts from' }).getByRole('button', { pressed: true })).toHaveCount(0);
  await pickTask(sheet, 'A plan task starts', 'User acceptance testing');
  await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText('Monday, 24 May 2027');
  await confirmRule(sheet);

  // The deliverables the contract gives no date follow the finish of the plan tasks that make them:
  // the day is the one the schedule gives the task, whatever it is.
  const tasks = await planTasks(page.request);
  for (const [label, task] of FOLLOW_TASKS) {
    sheet = await setDate(page, label);
    await sheet.getByRole('button', { name: 'Once', exact: true }).click();
    await sheet.getByRole('textbox', { name: 'How long' }).fill('0');
    await pickTask(sheet, 'A plan task finishes', task);
    await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText(inWords(tasks.get(task)!.finish));
    await confirmRule(sheet);
  }

  // A date from a clause with no fact behind it: the sentence the manager selects is kept word for word.
  await page.getByRole('button', { name: 'Add a date from a clause' }).click();
  const picker = page.getByRole('dialog', { name: 'Add a date from a clause' });
  await picker.getByRole('searchbox', { name: 'Filter by clause number or words' }).fill('10.1');
  await picker.getByRole('button', { name: 'Clause 10.1', exact: true }).click();
  await picker.getByRole('radio', { name: CHANGE_QUOTE }).click();
  await picker.getByRole('button', { name: 'Use this sentence' }).click();
  sheet = picker;
  await expect(sheet.getByRole('textbox', { name: 'What is due' })).toBeVisible();
  await expect(sheet.getByText('Clause 10.1', { exact: true })).toBeVisible();
  await expect(sheet.getByText(CHANGE_QUOTE)).toBeVisible();
  await sheet.getByRole('textbox', { name: 'What is due' }).fill(CHANGE_RULE);
  await sheet.getByRole('button', { name: 'Us', exact: true }).click();
  await sheet.getByRole('button', { name: 'When it happens', exact: true }).click();
  await pick(sheet, 'Counts from', 'A client request received');
  await sheet.getByRole('textbox', { name: 'How long' }).fill('10');
  // "Ten (10) working days" was read in the sentence.
  await expect(sheet.getByRole('button', { name: 'Counted in: Working days', exact: true })).toBeVisible();
  await confirmRule(sheet);

  // Every promise has its place on the calendar.
  await page.reload();
  await expect(page.getByRole('heading', { level: 2, name: ALL_DATED })).toBeVisible();
  const list = await datesList(page);
  for (const [label, task] of FOLLOW_TASKS) {
    const { finish } = tasks.get(task)!;
    await expect(dateRow(list, monthOf(finish), label)).toContainText(shortDay(finish));
  }
  const data = dateRow(list, 'May 2027', TEST_DATA);
  await expect(data).toContainText('24 May');
  await expect(data).toContainText('Reminder from 17 May 2027');
  for (const [label, day] of [
    [SPONSOR_DUTY, '17 Jan'],
    [ENVIRONMENTS_DUTY, '7 Feb'],
    [DESIGN_DOCUMENT, '24 Feb'],
  ] as const) {
    await expect(dateRow(list, 'Earlier', label)).toContainText(day);
  }
  for (const duty of [BREACH_DUTY, REVIEW_DUTY]) await expect(dateRow(list, 'When something happens', duty)).toBeVisible();
  await expect(dateRow(list, 'When something happens', CHANGE_RULE)).toContainText('10 working days after receiving a request');
  await expect(dateRow(list, 'Holds always', SECRECY_DUTY)).toBeVisible();
  // The shares of the fee stand with what releases each, and none is asked for yet.
  await expect(dateRow(list, 'The fee, share by share', 'Signature')).toHaveText(/fee not requested yet\s*10%/);
  await page.keyboard.press('Escape');
  // Each date's own panel has the whole of it: both days with their clauses while neither is settled, and where it stands in the contract.
  let day = await openDate(page, 'When something happens', CHANGE_RULE);
  await expect(day).toContainText('Clause 10.1');
  await closePanels(page);
  // The two questions stand over the dates that rest on them, each answer with its clause.
  const twice = page.getByRole('group', { name: 'Which of the two dates holds?' }).first();
  await expect(twice).toContainText(RELEASE);
  await expect(twice.getByRole('button', { name: /^15 June/ })).toContainText('Clause 4.3');
  await expect(twice.getByRole('button', { name: /^22 June/ })).toContainText('Annex B, B.2');
  const rhythm = page.getByRole('group', { name: 'How often is a report owed?' }).first();
  await expect(rhythm.getByRole('button', { name: /^Every two weeks/ })).toContainText('Clause 6.2');
  await expect(rhythm.getByRole('button', { name: /^Monthly/ })).toContainText('Annex B, B.3');
  // The steering committee's April report falls on the last day of the month, a Friday: flagged, never moved.
  day = await openDate(page, 'April 2027', STEERING);
  await expect(day).toContainText('Friday, 30 April 2027 (a Friday, not a working day)');
  await closePanels(page);

  // The dates of 5.1 and 5.2 passed before their rules were confirmed: the managers mark them, and the mark is the record.
  day = await openDate(page, 'Earlier', SPONSOR_DUTY);
  await day.getByRole('textbox', { name: 'Note (optional)' }).fill('Named in the kick-off meeting.');
  await day.getByRole('button', { name: 'Mark done' }).click();
  await expect(page.getByText('Marked.').first()).toBeAttached();
  await expect(day).toContainText('Done');
  await expect(day).toContainText('Named in the kick-off meeting.');
  await closePanels(page);
  day = await openDate(page, 'Earlier', ENVIRONMENTS_DUTY);
  await day.getByRole('button', { name: 'Mark done' }).click();
  await expect(day.getByRole('button', { name: 'Mark done' })).toHaveCount(0);
  await closePanels(page);
  for (const duty of [SPONSOR_DUTY, ENVIRONMENTS_DUTY]) await expect(dateRow(await datesList(page), 'Earlier', duty)).toContainText('Done');
  await closePanels(page);

  // The client confirms 15 June and the two reports: both issues are settled, and the confirmed date stands.
  await setIssue(page.request, CONTRACT_ISSUES.release, 'resolved', 'The client confirmed 15 June 2027 by email.');
  await setIssue(page.request, CONTRACT_ISSUES.rhythms, 'resolved', 'The client confirmed these are two reports: one to the client, one to the steering committee.');
  await page.reload();
  await expect(heading(page, 'Nothing is open in the contract')).toBeVisible();
  const settled = page.getByRole('list', { name: 'Settled points' });
  await expect(settled.getByRole('listitem').filter({ hasText: CONTRACT_ISSUES.release })).toContainText('The client confirmed 15 June 2027 by email.');
  await expect(await release()).toHaveCount(1);
  await expect(await release()).toContainText('15 Jun');
  await expect(await release()).not.toContainText('22 Jun');

  // Overview lists what comes up next, worked out by the server, under "Show more".
  await page.goto('/today');
  await showMore(page);
  const coming = page.getByRole('list', { name: 'Coming up' });
  await expect(coming.getByRole('listitem').filter({ hasText: REPORT })).toContainText('Thursday, 11 March 2027');
});

test('J1 in Arabic: the contract’s dates read right to left, under the same groups', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
  await expectPage(page, 'العقد');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 2, name: 'لكل التزام في العقد موعده' })).toBeVisible();
  const list = await datesList(page, { show: 'عرضها كقائمة', title: 'المواعيد في العقد' });
  for (const group of ['المواعيد القادمة', 'يونيو 2027', 'سابقًا', 'عند وقوع أمر ما', 'سارٍ دائمًا']) await expect(datesOf(list, group)).toBeVisible();
  const report = dateRow(list, 'المواعيد القادمة', REPORT);
  await expect(report).toContainText('11 مارس');
  await report.getByRole('button').first().click();
  await expect(page.getByRole('dialog', { name: REPORT, exact: true })).toContainText('الخميس، 11 مارس 2027');
  await page.goto('/today');
  await showMore(page, { more: 'عرض المزيد', less: 'عرض أقل' });
  await expect(page.getByRole('list', { name: 'المواعيد القادمة' }).getByRole('listitem').filter({ hasText: REPORT })).toContainText('الخميس، 11 مارس 2027');
  await backToEnglish(page);
});

test('a rule sheet opens at once and stays the same sheet when code’s proposal arrives', async ({ page }) => {
  // Code's proposal is held back, as on a slow connection, so the sheet is seen before it arrives.
  let arrive = () => {};
  const held = new Promise<void>((resolve) => (arrive = resolve));
  await page.route(/\/trpc\/[^?]*dates\.propose/, async (route) => {
    await held;
    await route.continue();
  });
  await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
  await (await openDate(page, 'Coming up', REPORT)).getByRole('button', { name: 'Change the rule' }).click();
  const sheet = page.getByRole('dialog', { name: `Change the rule for “${REPORT}”` });
  await expect(sheet.getByRole('img', { name: 'Loading' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Confirm the rule' })).toBeDisabled();
  await expect(sheet.getByRole('button', { name: 'Confirm the rule' })).toHaveAccessibleDescription('Reading the clause');
  // A mark on the open sheet: a second sheet put in its place would not carry it.
  await sheet.evaluate((el) => el.setAttribute('data-opened-first', ''));
  arrive();
  await expect(sheet.getByRole('textbox', { name: 'What is due' })).toHaveValue(REPORT);
  await expect(sheet).toHaveAttribute('data-opened-first', '');
  await expect(sheet.getByRole('button', { name: 'Confirm the rule' })).toBeEnabled();
  await sheet.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(sheet).toBeHidden();
});

test('J2: the client accepts a delivery in Almodeer, and the project manager approves, downloads and marks sent the request it releases', async ({ page, browser }) => {
  test.setTimeout(480_000);
  // The design document is written.
  await signInAs(page, USERS.layla.email, null);
  await markTaskDone(await openTask(page, SDD));

  // Its delivery is recorded on the milestone; code computes when the review ends.
  let panel = await openMilestone(page, M2);
  await panel.getByRole('button', { name: 'Record the delivery' }).click();
  await panel.getByRole('textbox', { name: 'Delivered on' }).fill('2027-03-10');
  await expect(panel.getByRole('radio', { name: /^Review each deliverable/, checked: true })).toBeVisible();
  // Every payment term is listed with its quote, and nothing is picked for the manager.
  const instalments = panel.getByRole('radiogroup', { name: 'The instalment it releases' });
  await expect(instalments.getByRole('radio', { checked: true })).toHaveCount(0);
  await instalments.getByRole('radio', { name: `Acceptance of the solution design document. Clause 8.2 · “${isolate(SHARE_QUOTE)}”`, exact: true }).click();
  await panel.getByRole('button', { name: 'Record the delivery' }).click();
  await expect(page.getByText('The delivery is recorded.')).toBeVisible();
  await expect(panel.getByText('Review ends on Wednesday, 24 March 2027')).toBeVisible();
  // The review is still open, so there is nothing to count as accepted.
  await expect(panel.getByRole('button', { name: 'Record it' })).toHaveCount(0);

  // Delivered, it is late no longer: it waits for the client, and how late it was is counted to that day (E168).
  await expect(panel).toContainText('Delivered on 10 March 2027, 3 days after its date, waiting for the client');

  // The review window joins the contract's calendar, with its reminder; the milestone's own date is not among those gone by and unmarked.
  await page.goto('/plan/contract?view=dates');
  await expectPage(page, 'Contract');
  const list = await datesList(page);
  await expect(datesOf(list, 'Passed and not marked')).toHaveCount(0);
  await expect(dateRow(list, 'Earlier', 'waiting for the client')).toContainText(M2);
  await expect(dateRow(list, 'When something happens', `Review of ${M2}`)).toContainText('24 Mar');
  const review = await openDate(page, 'When something happens', `Review of ${M2}`);
  await expect(review).toContainText('Wednesday, 24 March 2027');
  await expect(review).toContainText('from 17 Mar 2027');
  await closePanels(page);
  // The line says of the milestone that it was delivered, and calls it late nowhere.
  const line = page.locator('#main').getByRole('img', { name: /Solution design accepted/ }).first();
  await expect(line).toHaveAccessibleName(/delivered/);

  // Until the project manager asks, the client sees nothing.
  await switchTo(page, 'salma', '/today');
  await expect(heading(page, 'Today')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Waiting for your answer' })).toHaveCount(0);
  expect(await trpc<unknown[]>(page.request, 'acceptance.waiting', { projectId: DEMO.project }, 'query')).toEqual([]);
  await switchTo(page, 'layla', null);
  panel = await openMilestone(page, M2);
  await panel.getByRole('button', { name: `Ask ${CLIENT} to answer in Almodeer` }).click();
  await expect(page.getByText('The client can answer in Almodeer now.')).toBeVisible();
  await expect(panel.getByText(`${CLIENT}’s representatives were asked to answer in Almodeer.`)).toBeVisible();

  // The vendor's representative is asked nothing.
  await switchTo(page, 'rami', null);
  expect(await trpc<unknown[]>(page.request, 'acceptance.waiting', { projectId: DEMO.project }, 'query')).toEqual([]);

  // The design waits for the client's answer, which the client gives once: the screens of that wait are
  // checked for accessibility now, in each language and appearance. The project manager's block offers
  // an answer received outside Almodeer and the removal of a delivery recorded in error; each is left
  // with Cancel.
  await inEveryLook(browser, 'layla', '/plan/schedule', async (look, m) => {
    const block = await openMilestoneIn(look, m, M2);
    await expect(block.getByText(interpolate(m.acceptance.shared, { party: CLIENT }))).toBeVisible();
    await expectAccessible(look);
    await block.getByRole('button', { name: m.acceptance.recordAnswer, exact: true }).click();
    await expect(block.getByRole('textbox', { name: m.acceptance.answerOn })).toBeVisible();
    await expectAccessible(look);
    await block.getByRole('button', { name: m.common.cancel, exact: true }).click();
    await block.getByRole('button', { name: m.acceptance.remove, exact: true }).click();
    const removing = look.getByRole('dialog', { name: interpolate(m.acceptance.removeTitle, { task: isolate(M2) }) });
    await expect(removing.getByText(m.acceptance.removeBody)).toBeVisible();
    // Only the confirmation on top is modal; the task panel under it stops claiming to be.
    await expect(removing).toHaveAttribute('aria-modal', 'true');
    await expect(look.locator('[aria-modal="true"]')).toHaveCount(1);
    await expectAccessible(look);
    await removing.getByRole('button', { name: m.common.cancel, exact: true }).click();
    await expect(removing).toBeHidden();
    await expect(block).toHaveAttribute('aria-modal', 'true');
  });
  // The client's list, the Accept sheet, and the List defects sheet saying what it needs; each sheet is left with Cancel.
  await inEveryLook(browser, 'salma', '/today', async (look, m) => {
    const c = m.acceptance.client;
    const list = look.getByRole('region', { name: c.title });
    await expect(list.getByRole('listitem').filter({ hasText: M2 })).toBeVisible();
    await expectAccessible(look);
    await list.getByRole('button', { name: interpolate(m.common.rowAction, { action: c.accept, label: M2 }) }).click();
    const accept = look.getByRole('dialog', { name: interpolate(c.acceptTitle, { task: M2 }) });
    await expect(accept.getByRole('textbox', { name: c.acceptNote })).toBeVisible();
    await expectAccessible(look);
    await accept.getByRole('button', { name: m.common.cancel, exact: true }).click();
    await expect(accept).toBeHidden();
    await list.getByRole('button', { name: interpolate(m.common.rowAction, { action: c.listDefects, label: M2 }) }).click();
    const defects = look.getByRole('dialog', { name: interpolate(c.defectsTitle, { task: M2 }) });
    await defects.getByRole('button', { name: c.send }).click();
    await expect(defects.getByRole('alert').filter({ hasText: c.defectsNeeded })).toBeVisible();
    await expectAccessible(look);
    await defects.getByRole('button', { name: m.common.cancel, exact: true }).click();
    await expect(defects).toBeHidden();
  });

  // Until it is answered, the client's own page says when it was delivered and by when to answer, and calls it late nowhere.
  await switchTo(page, 'salma', '/run/commitments');
  await expect(page.getByTestId('party-delivered')).toHaveText('Delivered on 10 March 2027, 3 days after its date. Your answer is due by 24 March.');

  // The client representative accepts it, with today's date and their name.
  await page.goto('/today');
  const waiting = page.getByRole('region', { name: 'Waiting for your answer' });
  const item = waiting.getByRole('listitem').filter({ hasText: M2 });
  await expect(item).toContainText('Delivered on Wednesday, 10 March 2027');
  await expect(item).toContainText('Review ends on Wednesday, 24 March 2027');
  await item.getByRole('button', { name: `Accept: ${M2}` }).click();
  const accept = page.getByRole('dialog', { name: `Accept ${M2}` });
  await accept.getByRole('textbox', { name: 'Note (optional)' }).fill('Thank you.');
  await accept.getByRole('button', { name: 'Send your answer' }).click();
  await expect(waiting.getByText('Thank you. Your answer is recorded, and the project team can see it.')).toBeVisible();
  await expect(waiting.getByRole('listitem')).toHaveCount(0);
  // The thanks show only to the person who answered, where they answered, so they are checked here, in English and light.
  await expectAccessible(page);

  // Opening the project composes the request once, and it waits for the project manager's approval.
  // The next step leads with the late work that holds the most up (UX-10), so the way in is the decision row.
  await switchTo(page, 'layla', '/today');
  await (await waitingForDecision(page, (list) => list.getByText('1 document to approve', { exact: true }))).click();
  await expect(page).toHaveURL(/\/plan\/documents\?view=outgoing/);
  await (await requestIn(page, M2)).click();
  await expect(page).toHaveURL(/\/plan\/documents\/outgoing\/[0-9a-f-]+$/);
  requestId = page.url().split('/').pop()!;
  await expect(heading(page, M2)).toBeVisible();
  // It opens with what is asked, and by when.
  await expect(page.getByText('Please pay SAR 960,000, excluding VAT, within 45 days of receiving the valid invoice.')).toBeVisible();
  // Code computed the amount from the confirmed fee and the share of clause 8.2, and quotes the clauses it rests on.
  for (const line of [
    'Payment request 1',
    'Draft, not approved',
    'Accepted on 10 March 2027 in Almodeer by Salma Rahman',
    'Total fee',
    'SAR 4,800,000.00',
    'Amount requested',
    'SAR 960,000.00',
    'Excluding VAT (clause 8.1)',
    `Clause 8.2: “${isolate(SHARE_QUOTE)}”`,
    `Clause 8.1: “${isolate(FEE_QUOTE)}”`,
    'This is a payment request, not a tax invoice. Issue the invoice from your finance system.',
  ]) {
    await expect(page.getByText(line).filter({ visible: true }).first()).toBeVisible();
  }
  await expect(page.getByText('20%', { exact: true }).first()).toBeVisible();
  // Nothing has gone anywhere, and the page says what comes before it does.
  const steps = page.getByRole('list', { name: 'How far it has come' });
  await expect(steps.getByRole('listitem')).toHaveText([/^Prepared/, /^Approve/, /^Send/]);
  await page.getByRole('button', { name: 'Approve the request', exact: true }).click();
  await expect(page.getByText('Approved. It can’t change now.').first()).toBeAttached();
  await expect(steps.getByRole('listitem').nth(1)).toHaveText(/^Approved\s*10\s+Mar/);
  await expect(page.getByText('Approved by Layla Haddad on 10 March 2027').first()).toBeVisible();
  await expect(page.getByText('It can’t change now. Almodeer sends nothing itself.')).toBeVisible();

  // Approved, it downloads as Word or PDF, in English or Arabic, each with its own media type.
  const download = async (format: 'Word' | 'PDF', language: 'English' | 'Arabic') => {
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Download the request' });
    await sheet.getByRole('group', { name: 'Format' }).getByRole('button', { name: format }).click();
    await sheet.getByRole('group', { name: 'Language' }).getByRole('button', { name: language }).click();
    const file = page.waitForEvent('download');
    // On the web the app fetches the signed link and saves the file from memory, so the link is the request's.
    const fetched = page.waitForResponse((r) => r.request().method() === 'GET' && (r.headers()['content-disposition'] ?? '').startsWith('attachment'));
    await sheet.getByRole('button', { name: 'Download', exact: true }).click();
    const [done, link] = await Promise.all([file, fetched]);
    await expect(sheet).toBeHidden();
    // The link is signed for this person and lasts five minutes; asked again, it answers with the file's media type.
    const again = await page.request.get(link.url());
    expect(again.status()).toBe(200);
    return { name: done.suggestedFilename(), bytes: await readFile((await done.path())!), type: again.headers()['content-type'] };
  };
  const wordEn = await download('Word', 'English');
  const wordAr = await download('Word', 'Arabic');
  const pdfEn = await download('PDF', 'English');
  const pdfAr = await download('PDF', 'Arabic');
  expect([wordEn.name, wordAr.name, pdfEn.name, pdfAr.name]).toEqual(['QPP Payment request 1.docx', 'QPP طلب دفعة رقم 1.docx', 'QPP Payment request 1.pdf', 'QPP طلب دفعة رقم 1.pdf']);
  for (const word of [wordEn, wordAr]) {
    expect(word.type).toBe(MEDIA.docx);
    expect(word.bytes.subarray(0, 2).toString()).toBe('PK');
  }
  for (const pdf of [pdfEn, pdfAr]) {
    expect(pdf.type).toBe(MEDIA.pdf);
    expect(pdf.bytes.subarray(0, 5).toString()).toBe('%PDF-');
  }
  // The Arabic document's paragraphs run right to left; the English one's say they do not.
  const rtl = /<w:bidi(?: w:val="(?:true|1|on)")?\/>/;
  const arabicXml = zipEntry(wordAr.bytes, 'word/document.xml')!;
  expect(arabicXml).toMatch(rtl);
  expect(zipEntry(wordEn.bytes, 'word/document.xml')).not.toMatch(rtl);
  // In the Arabic document, the English quote of clause 8.2 is a run of its own, left to right, so it reads in order.
  expect(arabicXml).toMatch(new RegExp(`<w:r>(?:(?!</w:r>).)*<w:t[^>]*>${SHARE_QUOTE}</w:t></w:r>`));
  expect(arabicXml).not.toMatch(new RegExp(`<w:r>(?:(?!</w:r>).)*<w:rtl/>(?:(?!</w:r>).)*<w:t[^>]*>${SHARE_QUOTE}</w:t></w:r>`));

  // Marked as sent by the project manager, with the team among its readers. Approved today, it can't have gone on another day.
  await page.getByRole('button', { name: 'Add readers', exact: true }).click();
  const how = page.getByRole('dialog', { name: 'How it was sent' });
  await expect(how).toContainText('Today, 10 March');
  await how.getByRole('checkbox', { name: 'The team' }).click();
  await how.getByRole('button', { name: 'Keep these' }).click();
  await expect(how).toBeHidden();
  await page.getByRole('button', { name: 'Mark as sent today', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'The client has it' })).toBeVisible();
  await expect(steps.getByRole('listitem').nth(2)).toHaveText(/^Sent\s*10\s+Mar/);
  await expect(page.getByText('the team').filter({ visible: true }).first()).toBeVisible();
  // The days to pay start when the invoice arrives, on the day the project manager says: code computes the due date.
  await expect(page.getByRole('heading', { name: '45 days to pay' })).toBeVisible();
  await page.getByRole('button', { name: 'The invoice arrived' }).click();
  const arrived = page.getByRole('dialog', { name: 'When did the client receive it?' });
  await expect(arrived.getByRole('radio', { checked: true })).toHaveCount(0);
  await arrived.getByRole('radio', { name: /^Today/ }).click();
  await arrived.getByRole('button', { name: 'Save the day' }).click();
  await expect(arrived).toBeHidden();
  // The page and the document both flag the day; neither moves it.
  await expect(page.getByRole('heading', { name: 'Payment is due 24 April' })).toBeVisible();
  await expect(page.getByText('24 April isn’t a working day.')).toBeVisible();
  await expect(page.getByRole('img', { name: 'The invoice arrived 10 March. Payment is due 24 April.' })).toBeVisible();
  await expect(page.getByText('Please pay SAR 960,000, excluding VAT, by 24 April 2027.')).toBeVisible();
  const due = page.getByRole('heading', { level: 3, name: 'When it is due' }).locator('..');
  await expect(due).toContainText('Due by Saturday, 24 April 2027 (not a working day)');
  await expect(page.getByText('Sent on 10 March 2027').filter({ visible: true }).first()).toBeVisible();

  // The due date joins the contract's calendar, under Later in April, flagged, with a reminder counted
  // back from the Thursday before it.
  await page.goto('/plan/contract?view=dates');
  await expect(dateRow(await datesList(page), 'April 2027', `Payment for ${M2}`)).toContainText('24 Apr');
  const payment = await openDate(page, 'April 2027', `Payment for ${M2}`);
  await expect(payment).toContainText('Saturday, 24 April 2027 (a Saturday, not a working day)');
  await expect(payment).toContainText('from 15 Apr 2027');

  // The client reads the sent request with its clause numbers, never the contract's words.
  await switchTo(page, 'salma', '/plan/documents?view=sent');
  await (await requestIn(page, M2)).click();
  await expect(heading(page, M2)).toBeVisible();
  await expect(page.getByText('Payment request 1').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('Clause 8.1', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(SHARE_QUOTE)).toHaveCount(0);
  await expect(page.getByText(FEE_QUOTE)).toHaveCount(0);

  // The client's acceptance makes the milestone done on every page before anyone marks it in the plan, so the late prototype
  // holds up only the client's review now. The next step names the late work that most others wait on, and not the milestone
  // (UX-10). Layla marks it done on the Schedule.
  await switchTo(page, 'layla', '/today');
  await expect(page.getByTestId('next-step')).toContainText('Set up development and test environments');
  await expect(page.getByTestId('next-step')).not.toContainText(M2);
  await page.goto('/plan/schedule');
  await page.getByRole('button', { name: `Open: ${M2}` }).click();
  await markTaskDone(page.getByRole('dialog', { name: M2 }));
});

test('the project manager records the payment; the co-manager reads it', async ({ page }) => {
  await signInAs(page, USERS.hana.email, `/plan/documents/outgoing/${requestId}`);
  await expect(page.getByRole('heading', { name: 'Payment is due 24 April' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'It was paid' })).toHaveCount(0);
  await switchTo(page, 'layla', `/plan/documents/outgoing/${requestId}`);
  await page.getByRole('button', { name: 'It was paid' }).click();
  const paid = page.getByRole('dialog', { name: 'When was it paid?' });
  // No day is taken for granted, and it can't have been paid before it was sent.
  await expect(paid.getByRole('button', { name: 'Save the day' })).toBeDisabled();
  await expect(paid.getByRole('radio')).toHaveCount(1);
  await paid.getByRole('radio', { name: /^Today/ }).click();
  await paid.getByRole('button', { name: 'Save the day' }).click();
  await expect(paid).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Paid 10 March' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'How far it has come' }).getByRole('listitem').last()).toHaveText(/^Paid\s*10\s+Mar/);
  await switchTo(page, 'hana', `/plan/documents/outgoing/${requestId}`);
  await expect(page.getByRole('heading', { name: 'Paid 10 March' })).toBeVisible();
});

test('the payment request in the Arabic interface, and shown in Arabic', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, `/plan/documents/outgoing/${requestId}`);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'تم السداد في 10 مارس' })).toBeVisible();
  await expect(page.getByText('كان مستحقًا في 24 أبريل.')).toBeVisible();
  // The document keeps the language it was composed in, English, until the project manager shows it in Arabic.
  await expect(page.getByText('SAR 960,000.00').first()).toBeVisible();
  await page.getByRole('group', { name: 'لغة الطلب' }).getByRole('button', { name: 'العربية', exact: true }).click();
  const doc = page.locator('[lang="ar"][dir="rtl"]').filter({ hasText: '960,000.00 SAR' }).last();
  await expect(doc).toBeVisible();
  await expect(page.getByText('طلب دفعة رقم 1').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('SAR 960,000.00')).toHaveCount(0);
  await expect(page.getByText('يستحق في موعد أقصاه السبت، 24 أبريل 2027 (ليس يوم عمل)').filter({ visible: true }).first()).toBeVisible();
  // Each English quote keeps its own order inside its Arabic line: the share's percent sign stays after
  // its number, and the fee's full stop at the end of its sentence.
  await expect(page.getByText(`البند 8.2: «${isolate(SHARE_QUOTE)}»`)).toBeVisible();
  await expectLeftToRight(page.getByText(SHARE_QUOTE).first(), ['20', '%', 'on acceptance']);
  await expectLeftToRight(page.getByText(FEE_QUOTE).first(), ['excluding VAT', '.']);
  await backToEnglish(page);
});

test('the project manager prepares a payment request for an event, with the day it happened', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
  await expectPage(page, 'Contract');
  await dateRow(await datesList(page), 'The fee, share by share', 'Signature').getByRole('button').first().click();
  await page.getByRole('dialog', { name: 'Signature', exact: true }).getByRole('button', { name: 'Prepare the payment request' }).click();
  const sheet = page.getByRole('dialog', { name: `Prepare the payment request for ${isolate('Signature')}` });
  await expect(sheet.getByRole('button', { name: 'Prepare' })).toBeDisabled();
  await sheet.getByRole('textbox', { name: 'It happened on' }).fill('2027-03-11');
  await expect(sheet.getByText('That day hasn’t come yet. Enter a date no later than today.')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Prepare' })).toBeDisabled();
  await sheet.getByRole('textbox', { name: 'It happened on' }).fill('2027-01-10');
  await sheet.getByRole('textbox', { name: 'What happened' }).fill('The agreement was signed.');
  await sheet.getByRole('button', { name: 'Prepare' }).click();
  await expect(page.getByText('The payment request is composed.').first()).toBeAttached();
  await sheet.getByRole('button', { name: 'Open it' }).click();
  await expect(page).toHaveURL(/\/plan\/documents\/outgoing\/[0-9a-f-]+$/);
  eventRequestId = page.url().split('/').pop()!;
  await expect(page.getByText('Payment request 2').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('SAR 480,000.00').first()).toBeVisible();
  await expect(page.getByText('The agreement was signed.').filter({ visible: true }).first()).toBeVisible();
});

test('J3: the co-manager changes a rule and edits a draft; approving and marking as sent are the project manager’s', async ({ page }) => {
  // The co-manager changes a rule: one more working day of notice before the steering committee's report.
  await signInAs(page, USERS.hana.email, '/plan/contract?view=dates');
  await (await openDate(page, 'March 2027', STEERING)).getByRole('button', { name: 'Change the rule' }).click();
  const sheet = page.getByRole('dialog', { name: `Change the rule for “${STEERING}”` });
  await sheet.getByRole('button', { name: 'Reminder: higher' }).click();
  await expect(sheet.getByText('Starts 6 working days before')).toBeVisible();
  await confirmRule(sheet);
  await expect(dateRow(await datesList(page), 'March 2027', STEERING)).toContainText('Reminder from 23 Mar 2027');
  // A longer reminder leaves the dates as they were, so the rule keeps who confirmed them (docs/living-plans.md 4.2).
  expect((await ruleOf(page, STEERING)).confirmedByName).toBe(USERS.layla.name);

  // A draft payment request: the co-manager edits it, and it stays a draft only the project manager approves.
  await page.goto(`/plan/documents/outgoing/${eventRequestId}`);
  const steps = page.getByRole('list', { name: 'How far it has come' }).getByRole('listitem');
  await expect(steps).toHaveText([/^Prepared/, /^Approve/, /^Send/]);
  await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByRole('textbox', { name: 'A note to the client' }).fill(PAYMENT_NOTE);
  await page.getByRole('button', { name: 'Keep the note' }).click();
  await expect(page.getByText('Saved', { exact: true }).first()).toBeAttached();
  await expect(page.getByText(PAYMENT_NOTE).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('Draft, not approved').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve the request' })).toHaveCount(0);
  await expect(page.getByText('Layla Haddad approves it')).toBeVisible();
  let row = (await outgoingList(page.request)).find((r) => r.id === eventRequestId)!;
  expect(await trpcRefusal(page.request, 'outgoing.approve', { id: eventRequestId, version: row.version }, 'mutation')).toEqual(REFUSED);

  // Approved by the project manager, it is still not the co-manager's to mark as sent.
  await switchTo(page, 'layla', `/plan/documents/outgoing/${eventRequestId}`);
  await page.getByRole('button', { name: 'Approve the request' }).click();
  await expect(page.getByText('Approved. It can’t change now.').first()).toBeAttached();
  await switchTo(page, 'hana', `/plan/documents/outgoing/${eventRequestId}`);
  await expect(page.getByText('Approved by Layla Haddad on 10 March 2027').first()).toBeVisible();
  await expect(page.getByText('Layla Haddad marks it as sent.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Mark as sent/ })).toHaveCount(0);
  row = (await outgoingList(page.request)).find((r) => r.id === eventRequestId)!;
  expect(await trpcRefusal(page.request, 'outgoing.markSent', { id: eventRequestId, version: row.version, sentOn: '2027-03-10', share: [] }, 'mutation')).toEqual(REFUSED);
});

test('J3: the co-manager records a delivery; asking the client and counting silence as acceptance are the project manager’s', async ({ page, browser }) => {
  test.setTimeout(240_000);
  // The kick-off was delivered on 17 January 2027, and its review under clause 7.1 ended in silence.
  await signInAs(page, USERS.hana.email, null);
  let panel = await openMilestone(page, KICKOFF);
  await panel.getByRole('button', { name: 'Record the delivery' }).click();
  await panel.getByRole('textbox', { name: 'Delivered on' }).fill('2027-01-17');
  await expect(panel.getByRole('radio', { name: /^Review each deliverable/, checked: true })).toBeVisible();
  // No instalment is chosen for the manager, not even none.
  await expect(panel.getByRole('button', { name: 'Record the delivery' })).toBeDisabled();
  await panel.getByRole('radiogroup', { name: 'The instalment it releases' }).getByRole('radio', { name: 'None', exact: true }).click();
  await panel.getByRole('button', { name: 'Record the delivery' }).click();
  await expect(page.getByText('The delivery is recorded.')).toBeVisible();

  // Clause 7.3 says silence counts as acceptance: the co-manager sees the prompt, not the decision.
  await expect(panel.getByText('The review ended on Sunday, 31 January 2027 without an answer')).toBeVisible();
  await expect(panel.getByText(`${CLIENT} did not answer by Sunday, 31 January 2027.`)).toBeVisible();
  await expect(panel.getByText(/^Clause 7\.3: “/)).toBeVisible();
  for (const pm of ['Record it', 'Count as accepted', `Ask ${CLIENT} to answer in Almodeer`, 'Remove this delivery']) await expect(panel.getByRole('button', { name: pm })).toHaveCount(0);
  type ForTask = { delivery: { id: string; version: number } | null };
  const taskId = (await planTasks(page.request)).get(KICKOFF)!.id;
  const kickoff = (await trpc<ForTask>(page.request, 'acceptance.forTask', { taskId }, 'query')).delivery!;
  expect(await trpcRefusal(page.request, 'acceptance.share', { id: kickoff.id, version: kickoff.version }, 'mutation')).toEqual(REFUSED);
  expect(await trpcRefusal(page.request, 'acceptance.countAsAccepted', { id: kickoff.id, version: kickoff.version, deemedOn: '2027-02-01' }, 'mutation')).toEqual(REFUSED);

  // The kick-off is the demo's only delivery whose review ended in silence, and this journey counts it
  // as accepted, so the project manager's prompt and form are checked for accessibility here first.
  await inEveryLook(browser, 'layla', '/plan/schedule', async (look, m) => {
    const block = await openMilestoneIn(look, m, KICKOFF);
    await block.getByRole('button', { name: m.acceptance.recordDeemed, exact: true }).click();
    await expect(block.getByRole('textbox', { name: m.acceptance.deemedField })).toBeVisible();
    await expectAccessible(look);
  });

  // The project manager counts it as accepted. Code never picks the day: the project manager enters it, after the review ended.
  await switchTo(page, 'layla', null);
  panel = await openMilestone(page, KICKOFF);
  await panel.getByRole('button', { name: 'Record it' }).click();
  const day = panel.getByRole('textbox', { name: 'Counts as accepted on' });
  await day.fill('2027-01-31');
  await expect(panel.getByText('Enter a day after the review ended on Sunday, 31 January 2027.')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Count as accepted' })).toBeDisabled();
  await day.fill('2027-02-01');
  await panel.getByRole('button', { name: 'Count as accepted' }).click();
  await expect(page.getByText('The delivery counts as accepted.')).toBeVisible();
  await expect(panel.getByText('Counted as accepted on Monday, 1 February 2027')).toBeVisible();
});

test('J3: the co-manager stops a rule and confirms one in its place; keeping a fact off the calendar is the project manager’s', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/plan/contract?view=dates');
  await expectPage(page, 'Contract');
  // A share of the fee that nobody has asked for yet says so; asking for it is the project manager's.
  await dateRow(await datesList(page), 'The fee, share by share', WARRANTY_SHARE).getByRole('button').first().click();
  await expect(page.getByRole('dialog', { name: WARRANTY_SHARE, exact: true })).toContainText('not requested yet');
  await expect(page.getByRole('button', { name: 'Prepare the payment request' })).toHaveCount(0);
  await closePanels(page);
  const before = (await planTasks(page.request)).get(FOLLOW_TASKS.find(([label]) => label === HANDBOOK)![1])!.finish;
  await stopRule(page, monthOf(before), HANDBOOK);
  // Its fact needs a date again; the co-manager can set one, not keep it off the calendar.
  await closePanels(page);
  const promise = await openPromise(page, HANDBOOK);
  await expect(promise.getByRole('button', { name: 'Keep it off the calendar' })).toHaveCount(0);
  await closePanels(page);
  type Row = { label: string; fact: { id: string } | null };
  const factId = (await trpc<{ groups: { needs_a_date: Row[] } }>(page.request, 'dates.view', { projectId: DEMO.project }, 'query')).groups.needs_a_date.find((r) => r.fact && r.label === HANDBOOK)!.fact!.id;
  expect(await trpcRefusal(page.request, 'dates.keepOff', { projectId: DEMO.project, factId, note: 'Covered by the warranty plan' }, 'mutation')).toEqual(REFUSED);

  // The handbook is now wanted at go-live: the co-manager confirms the new rule, and its dates are theirs.
  const goLive = (await planTasks(page.request)).get('Go-live')!.finish;
  const sheet = await setDate(page, HANDBOOK);
  await sheet.getByRole('button', { name: 'Once', exact: true }).click();
  await sheet.getByRole('textbox', { name: 'How long' }).fill('0');
  await pickTask(sheet, 'A plan task finishes', 'Go-live');
  await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText(inWords(goLive));
  await confirmRule(sheet);
  await expect(page.getByRole('heading', { level: 2, name: ALL_DATED })).toBeVisible();
  await expect(dateRow(await datesList(page), monthOf(goLive), HANDBOOK)).toContainText(shortDay(goLive));
  const confirmed = await ruleOf(page, HANDBOOK);
  expect([confirmed.confirmedByName, confirmed.confirmedOn]).toEqual([USERS.hana.name, '2027-03-10']);

  // The project manager settles it with the client: the warranty plan covers the handbook, so it stays off the calendar.
  await switchTo(page, 'layla', '/plan/contract?view=dates');
  await expectPage(page, 'Contract');
  await stopRule(page, monthOf(goLive), HANDBOOK);
  await closePanels(page);
  await (await openPromise(page, HANDBOOK)).getByRole('button', { name: 'Keep it off the calendar' }).click();
  const keepOff = page.getByRole('dialog', { name: HANDBOOK, exact: true });
  await expect(keepOff.getByRole('button', { name: 'Keep it off the calendar' })).toBeDisabled();
  await keepOff.getByRole('textbox', { name: 'Why it stays off' }).fill('Covered by the warranty plan');
  await keepOff.getByRole('button', { name: 'Keep it off the calendar' }).click();
  await expect(page.getByText('Kept off the calendar.').first()).toBeAttached();
  await expect(page.getByRole('heading', { level: 2, name: ALL_DATED })).toBeVisible();
  await closePanels(page);
  await expect(dateRow(await datesList(page), 'Kept off the calendar', HANDBOOK)).toContainText('Covered by the warranty plan');
});

test('J3: only the managers see the contract’s dates', async ({ page }) => {
  for (const who of ['yousef', 'omar'] as const) {
    // Asked for the contract's dates, by their address or by the old one, they read that it isn't theirs, and Plan offers no Contract.
    for (const path of ['/plan/contract?view=dates', '/commitments?view=dates']) {
      await switchTo(page, who, path);
      await expect(heading(page, 'This isn’t here, or it isn’t shared with you.')).toBeVisible();
      await expect(page.getByRole('list', { name: 'Pages in Plan' }).getByRole('link', { name: 'Contract', exact: true })).toHaveCount(0);
      await expect(page.getByText(M2)).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Show as a list' })).toHaveCount(0);
    }
    expect(await trpcRefusal(page.request, 'dates.view', { projectId: DEMO.project }, 'query'), who).toEqual(REFUSED);
    // Their Today lists no contract dates coming up: the project's status has drawn (UX-12), and the list has not. The
    // sponsor's Today is their own home (docs/reports-and-sponsor.md section 3), which holds no such list either.
    await page.goto('/today');
    if (who === 'omar') {
      await expect(page.getByTestId('sponsor-home')).toBeVisible();
    } else {
      await expect(page.getByRole('list', { name: 'Project status' })).toBeVisible();
      await showMore(page);
    }
    await expect(page.getByRole('heading', { name: 'Coming up' })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Coming up' })).toHaveCount(0);
  }
  // The organisation's owner, who holds no role on the project, and the guests are refused too.
  for (const who of ['faris', 'salma', 'rami'] as const) {
    await switchTo(page, who, null);
    expect(await trpcRefusal(page.request, 'dates.view', { projectId: DEMO.project }, 'query'), who).toEqual(REFUSED);
  }
});

test('J3: a sent request reaches the client and those it was shared with, and no one else', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/plan/documents?view=sent');
  const row = page.locator('#main').getByRole('row').filter({ hasText: M2 });
  // Its number, what it asks for and when it went, in words that are heard too, not only drawn on its small cover.
  await expect(row).toHaveAccessibleName(/^Payment request 1 SAR\s960,000 · .?Solution design accepted.? Payment request Sent 10\sMar$/);
  await (await requestIn(page, M2)).click();
  await expect(page.getByText('Paid today').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('The full text is in the copy Layla Haddad sent you.').first()).toBeVisible();
  // Refused, or not found at all: neither says what the project holds.
  expect([403, 404]).toContain(await trpcStatus(page.request, 'outgoing.list', { projectId: DEMO.project, view: 'outgoing' }, 'query'));

  // Shared with the team when it was marked as sent: a team member reads its clause numbers, never the contract's words.
  await switchTo(page, 'yousef', '/plan/documents?view=sent');
  await (await requestIn(page, M2)).click();
  await expect(heading(page, M2)).toBeVisible();
  await expect(page.getByText('Clause 8.1', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(SHARE_QUOTE)).toHaveCount(0);
  await expect(page.getByText(FEE_QUOTE)).toHaveCount(0);

  // Not shared with the sponsor, and nothing of it for the vendor's representative.
  for (const who of ['omar', 'rami'] as const) {
    await switchTo(page, who, '/plan/documents?view=sent');
    await expectPage(page, 'Documents');
    await expect(page.locator('#main').getByRole('link', { name: new RegExp(`^${M2}`) })).toHaveCount(0);
    expect(await trpc<unknown[]>(page.request, 'outgoing.list', { projectId: DEMO.project, view: 'sent' }, 'query'), who).toEqual([]);
    expect(await trpcStatus(page.request, 'outgoing.get', { projectId: DEMO.project, id: requestId }, 'query'), who).toBe(404);
  }
  // Nor for the organisation's owner, who holds no role on the project: the list is empty and the request is not found.
  await switchTo(page, 'faris', null);
  expect(await trpc<unknown[]>(page.request, 'outgoing.list', { projectId: DEMO.project, view: 'sent' }, 'query')).toEqual([]);
  expect(await trpcStatus(page.request, 'outgoing.get', { projectId: DEMO.project, id: requestId }, 'query')).toBe(404);
});
