import { readFile } from 'node:fs/promises';
import { ar, en, formatDate, interpolate, isolate, taskPanelWords, type Messages } from '@almodeer/i18n';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import {
  CHANGE_QUOTE,
  CONTRACT_ISSUES,
  DEMO,
  FOLLOW_TASKS,
  PLAN_KINDS,
  USERS,
  confirmFacts,
  ensureReading,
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
import { asShown, line, openPhase, openTask as pressTask, panelOf, setState } from './plan-pages';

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
/** The group of confirmed facts nobody has placed: it may turn out that one has no date at all. */
const UNSORTED = 'Not sorted yet: dated, on an event, or always';
const HANDBOOK = 'Operations handbook';
const CHANGE_RULE = 'Assess a requested change';
const SDD = 'Write the solution design document';
const M2 = 'Solution design accepted';
const KICKOFF = 'Project kick-off';
/** The phase that holds it, all of it done. */
const STARTED = 'Start-up';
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

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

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

/** Opens a task from the Schedule. */
async function openTask(page: Page, name: string) {
  await page.goto('/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  if (name === KICKOFF) await openPhase(page, STARTED);
  return pressTask(page, name);
}

/** The way of a milestone to its acceptance, a line for each step. */
const way = (panel: Locator, step: 'Delivered' | 'In review' | 'Accepted' | 'Invoiced') => panel.getByRole('list', { name: 'The way to its acceptance' }).getByRole('listitem').filter({ hasText: new RegExp(`^${step}`) });

/**
 * A press on a button whose form lacks something. It says beside it what that is, before it is pressed too, and stays in reach
 * of the keyboard; the press saves nothing and puts the keyboard where the missing thing is given. Playwright holds back from
 * what says it is not ready, and a person does not, so the press is made as it stands.
 */
async function pressTooSoon(button: Locator, why: string, missing: Locator) {
  await expect(button).toBeDisabled();
  await expect(button).toHaveAccessibleDescription(why);
  await button.click({ force: true });
  await expect(missing).toBeFocused();
  await expect(button).toBeVisible();
}

/** Opens a milestone, with its delivery and acceptance. */
async function openMilestone(page: Page, name: string) {
  const panel = await openTask(page, name);
  await expect(way(panel, 'Delivered')).toBeVisible();
  return panel;
}

/** Opens a milestone from the Schedule in the language of the look, and gives the panel with its words. */
async function openMilestoneIn(page: Page, m: Messages, name: string) {
  const w = taskPanelWords(m === ar ? 'ar' : 'en', '2027-03-10');
  if (name === KICKOFF) await openPhase(page, STARTED);
  await page.getByRole('button', { name: new RegExp(`^${name}\\. `) }).click();
  const panel = page.getByRole('dialog');
  await expect(panel).toHaveCount(1);
  await expect(panel.getByRole('list', { name: w.path.label })).toBeVisible();
  return { panel, w };
}

/** Opens the rule sheet of a confirmed fact that is not sorted yet, once code's proposal has loaded. */
async function setDate(page: Page, label: string) {
  await region(page, UNSORTED).getByRole('button', { name: `Set the date: ${label}` }).click();
  const sheet = page.getByRole('dialog', { name: `Set the date for “${label}”` });
  await expect(sheet.getByRole('textbox', { name: 'What is due' })).toHaveValue(/\S/);
  return sheet;
}

async function confirmRule(sheet: Locator) {
  await sheet.getByRole('button', { name: 'Confirm the rule' }).click();
  await expect(sheet).toBeHidden();
}

/** Stops the rule behind a row of the contract's calendar. */
async function stopRule(page: Page, label: string) {
  await page.getByRole('button', { name: `Actions for ${label}` }).first().click();
  await page.getByRole('menuitem', { name: 'Stop the rule' }).click();
  await page.getByRole('dialog', { name: `Stop the rule for “${label}”?` }).getByRole('button', { name: 'Stop the rule' }).click();
  await expect(page.getByText('The rule is stopped.')).toBeVisible();
}

/** Picks a plan task to count from, found by its name: none is picked for the manager. */
async function pickTask(sheet: Locator, kind: 'A plan task starts' | 'A plan task finishes', task: string) {
  await sheet.getByRole('radio', { name: kind }).click();
  const tasks = sheet.getByRole('radiogroup', { name: 'The plan task' });
  await expect(tasks.getByRole('radio').first()).toBeVisible();
  await expect(tasks.getByRole('radio', { checked: true })).toHaveCount(0);
  await sheet.getByRole('textbox', { name: 'Find a task' }).fill(task);
  await tasks.getByRole('radio', { name: task, exact: true }).click();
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

test('J1: the project manager confirms About the contract and every date the contract sets', async ({ page }) => {
  test.setTimeout(240_000);
  await signInAs(page, USERS.layla.email, '/today');
  // With the reading reviewed and the plans approved, the contract's dates wait for a decision. The
  // next step still leads with Layla's overdue contract milestone (UX-10), so the way in is the row.
  await (await waitingForDecision(page, (list) => list.getByText(/^\d+ dates? to set$/))).click();
  await expect(page).toHaveURL(/\/plan\/contract\?view=dates/);
  await expect(heading(page, 'Contract')).toBeVisible();

  // About the contract: every candidate with its quote; nothing is chosen for the manager but the sole client.
  await expect(page.getByText('Confirm what the contract says about the client, the fee, VAT and the payment period')).toBeVisible();
  await page.getByRole('button', { name: 'About the contract', exact: true }).click();
  const about = page.getByRole('dialog', { name: 'About the contract' });
  await expect(about.getByText('Not confirmed yet.')).toBeVisible();
  await about.getByRole('button', { name: 'Confirm' }).click();
  await expect(about.getByRole('radio', { name: CLIENT, exact: true, checked: true })).toBeVisible();
  await expect(about.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  await about.getByRole('radio', { name: `SAR 4,800,000. “${isolate(FEE_QUOTE)}” · Clause 8.1 · Services agreement: Qamar patient portal`, exact: true }).click();
  await about.getByRole('radio', { name: /^Excluding VAT\./ }).click();
  await about.getByRole('radio', { name: /^Each valid invoice\. 45 days to pay/ }).click();
  await about.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('About the contract is confirmed.')).toBeVisible();
  // What was confirmed reads back, and the project manager can change it later.
  await expect(about.getByRole('button', { name: 'Change' })).toBeVisible();
  for (const value of ['SAR 4,800,000.00', 'Excluding VAT', '45 days to pay']) await expect(about.getByText(value, { exact: true })).toBeVisible();
  // The fee keeps the quote of clause 8.1 it was confirmed from, in the part the fee's heading tops.
  await expect(about.getByRole('heading', { level: 3, name: 'The fee' }).locator('../..').getByText(FEE_QUOTE, { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Confirm what the contract says about the client, the fee, VAT and the payment period')).toHaveCount(0);

  // Two issues of the reading are back with the client: the testing release's two dates and the two
  // reporting rhythms. While they are open, code picks neither date, and each rule relying on them says so.
  await setIssue(page.request, CONTRACT_ISSUES.release, 'open');
  await setIssue(page.request, CONTRACT_ISSUES.rhythms, 'open');
  await page.reload();

  // Rules code read in full, confirmed as proposed. "Within five working days of the Start Date" fell before today.
  let sheet = await setDate(page, SPONSOR_DUTY);
  await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText('Sunday, 17 January 2027');
  await confirmRule(sheet);
  await expect(page.getByText('The rule is confirmed.').first()).toBeVisible();
  await expect(region(page, 'Earlier').getByRole('listitem').filter({ hasText: SPONSOR_DUTY })).toContainText('No reminder: it fell before the rule was confirmed');
  for (const label of [ENVIRONMENTS_DUTY, DESIGN_DOCUMENT, BREACH_DUTY, SECRECY_DUTY]) await confirmRule(await setDate(page, label));
  sheet = await setDate(page, RELEASE);
  await expect(sheet.getByText(`This relies on “${CONTRACT_ISSUES.release}”`)).toBeVisible();
  await confirmRule(sheet);
  const release = region(page, 'Later').getByRole('listitem').filter({ hasText: RELEASE }).filter({ hasText: 'Clause 4.3' });
  // While the issue is open, the reminder starts from the earlier of the two dates.
  await expect(release).toContainText('Reminder from Tuesday, 8 June 2027');

  // Clause 7.3 says silence counts as acceptance: the project manager picks it from the confirmed criteria.
  sheet = await setDate(page, REVIEW_DUTY);
  await sheet.getByRole('radio', { name: 'It counts as accepted' }).click();
  await expect(sheet.getByText('Choose it from the confirmed acceptance criteria. Nothing is chosen for you.')).toBeVisible();
  await sheet.getByRole('radio', { name: /^A deliverable is deemed accepted .*\. Clause 7\.3$/ }).click();
  await confirmRule(sheet);

  // The repeating rules: the manager enters each first date, and code lists the next ones. Both
  // rhythms rest on the open issue, and each sheet says so.
  sheet = await setDate(page, REPORT);
  await expect(sheet.getByText(`This relies on “${CONTRACT_ISSUES.rhythms}”`)).toBeVisible();
  await sheet.getByRole('textbox', { name: 'First date' }).fill('2027-03-11');
  for (const day of ['Thursday, 11 March 2027', 'Thursday, 25 March 2027', 'Thursday, 8 April 2027']) await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText(day);
  await confirmRule(sheet);
  sheet = await setDate(page, STEERING);
  await expect(sheet.getByText(`This relies on “${CONTRACT_ISSUES.rhythms}”`)).toBeVisible();
  await sheet.getByRole('textbox', { name: 'First date' }).fill('2027-03-31');
  for (const day of ['Wednesday, 31 March 2027', 'Friday, 30 April 2027']) await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText(day);
  await confirmRule(sheet);

  // "At least ten working days before testing starts": no fact is called "testing starts", so the sheet
  // says what code could not read and the project manager picks the plan's testing task.
  sheet = await setDate(page, TEST_DATA);
  await expect(sheet.getByText('Almodeer could not read this part:')).toBeVisible();
  await expect(sheet.getByRole('radiogroup', { name: 'Counts from' }).getByRole('radio', { checked: true })).toHaveCount(0);
  await pickTask(sheet, 'A plan task starts', 'User acceptance testing');
  await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText('Monday, 24 May 2027');
  await confirmRule(sheet);

  // The deliverables the contract gives no date follow the finish of the plan tasks that make them:
  // the day is the one the schedule gives the task, whatever it is.
  const tasks = await planTasks(page.request);
  for (const [label, task] of FOLLOW_TASKS) {
    sheet = await setDate(page, label);
    await sheet.getByRole('radio', { name: 'Once', exact: true }).click();
    await sheet.getByRole('textbox', { name: 'How long' }).fill('0');
    await pickTask(sheet, 'A plan task finishes', task);
    await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText(inWords(tasks.get(task)!.finish));
    await confirmRule(sheet);
  }

  // A date from a clause with no fact behind it: the sentence the manager selects is kept word for word.
  await page.getByRole('button', { name: 'Add a date from a clause' }).click();
  const picker = page.getByRole('dialog', { name: 'Add a date from a clause' });
  await picker.getByRole('textbox', { name: 'Filter by clause number or words' }).fill('10.1');
  await picker.getByRole('button', { name: /^Clause 10\.1(?![.\d])/ }).click();
  await picker.getByRole('radio', { name: CHANGE_QUOTE }).click();
  await picker.getByRole('button', { name: 'Use this sentence' }).click();
  sheet = page.getByRole('dialog', { name: 'A date from clause 10.1' });
  await expect(sheet.getByText(CHANGE_QUOTE)).toBeVisible();
  await sheet.getByRole('textbox', { name: 'What is due' }).fill(CHANGE_RULE);
  await sheet.getByRole('radio', { name: 'Us', exact: true }).click();
  await sheet.getByRole('radio', { name: 'When it happens', exact: true }).click();
  await sheet.getByRole('radio', { name: 'A client request received' }).click();
  await sheet.getByRole('textbox', { name: 'How long' }).fill('10');
  await sheet.getByRole('radio', { name: 'Working days' }).click();
  await confirmRule(sheet);

  // Every confirmed fact has its place on the calendar.
  await expect(region(page, UNSORTED)).toHaveCount(0);
  const later = region(page, 'Later');
  await expect(release).toContainText('15 June 2027 (clause 4.3) or 22 June 2027 (Annex B, B.2), not settled');
  await expect(release).toContainText('Open issue');
  await expect(release).toContainText(`This relies on “${CONTRACT_ISSUES.release}”`);
  for (const [label, task] of FOLLOW_TASKS) await expect(later.getByRole('listitem').filter({ hasText: label })).toContainText(inWords(tasks.get(task)!.finish));
  const data = later.getByRole('listitem').filter({ hasText: TEST_DATA });
  await expect(data).toContainText('Monday, 24 May 2027');
  await expect(data).toContainText('Reminder from Monday, 17 May 2027');
  const earlier = region(page, 'Earlier');
  for (const [label, day] of [
    [SPONSOR_DUTY, 'Sunday, 17 January 2027'],
    [ENVIRONMENTS_DUTY, 'Sunday, 7 February 2027'],
    [DESIGN_DOCUMENT, 'Wednesday, 24 February 2027'],
  ] as const) {
    await expect(earlier.getByRole('listitem').filter({ hasText: label })).toContainText(day);
  }
  const when = region(page, 'When it happens');
  for (const duty of [BREACH_DUTY, REVIEW_DUTY]) await expect(when.getByText(duty).first()).toBeVisible();
  const change = when.getByRole('listitem').filter({ hasText: CHANGE_RULE });
  await expect(change).toContainText('Clause 10.1');
  await expect(change).toContainText('10 working days after receiving a request');
  await expect(when.getByRole('listitem').filter({ has: page.getByText('Signature', { exact: true }) })).toContainText('Clause 8.2');
  await expect(region(page, 'Always applies').getByText(SECRECY_DUTY)).toBeVisible();

  // The two reporting rhythms rest on the open issue. The first date of each says so, with both
  // clauses and a way to the issue; every later date keeps the label.
  const rhythms = `This relies on “${CONTRACT_ISSUES.rhythms}” (clauses 6.2 and B.3).`;
  const firstDates = [
    region(page, 'Coming up').getByRole('listitem').filter({ hasText: REPORT }),
    later.getByRole('list', { name: 'March 2027' }).getByRole('listitem').filter({ hasText: STEERING }),
  ];
  for (const row of firstDates) {
    await expect(row).toContainText('Open issue');
    await expect(row).toContainText(rhythms);
    await expect(row.getByRole('button', { name: 'See the issue' })).toBeVisible();
  }
  // The steering committee's April report falls on the last day of the month, a Friday: flagged, never moved.
  const april = later.getByRole('list', { name: 'April 2027' }).getByRole('listitem').filter({ hasText: STEERING });
  await expect(april).toContainText('Friday, 30 April 2027 (a Friday, not a working day)');
  await expect(april).toContainText('Open issue');
  await expect(april).not.toContainText(rhythms);

  // The dates of 5.1 and 5.2 passed before their rules were confirmed: the managers mark them, and the mark is the record.
  const sponsor = earlier.getByRole('listitem').filter({ hasText: SPONSOR_DUTY });
  await earlier.getByRole('button', { name: `Actions for ${SPONSOR_DUTY}` }).click();
  await page.getByRole('menuitem', { name: 'Mark done' }).click();
  const mark = page.getByRole('dialog', { name: `Mark “${SPONSOR_DUTY}” done` });
  await mark.getByRole('textbox', { name: 'Note (optional)' }).fill('Named in the kick-off meeting.');
  await mark.getByRole('button', { name: 'Save the mark' }).click();
  await expect(page.getByText('Marked.')).toBeVisible();
  await expect(sponsor).toContainText('Done');
  await expect(sponsor).toContainText('Named in the kick-off meeting.');
  await earlier.getByRole('button', { name: `Actions for ${ENVIRONMENTS_DUTY}` }).click();
  await page.getByRole('menuitem', { name: 'Mark done' }).click();
  await page.getByRole('dialog', { name: `Mark “${ENVIRONMENTS_DUTY}” done` }).getByRole('button', { name: 'Save the mark' }).click();
  await expect(earlier.getByRole('listitem').filter({ hasText: ENVIRONMENTS_DUTY })).toContainText('Done');

  // The client confirms 15 June and the two reports: both issues are settled, and the confirmed date stands.
  await setIssue(page.request, CONTRACT_ISSUES.release, 'resolved', 'The client confirmed 15 June 2027 by email.');
  await setIssue(page.request, CONTRACT_ISSUES.rhythms, 'resolved', 'The client confirmed these are two reports: one to the client, one to the steering committee.');
  await page.reload();
  await expect(release).toContainText('Tuesday, 15 June 2027');
  await expect(release).not.toContainText('not settled');
  await expect(release).toContainText('Reminder from Tuesday, 8 June 2027');

  // Overview lists what comes up next, worked out by the server, under "Show more".
  await page.goto('/today');
  await showMore(page);
  const coming = page.getByRole('list', { name: 'Coming up' });
  await expect(coming.getByRole('listitem').filter({ hasText: REPORT })).toContainText('Thursday, 11 March 2027');
});

test('J1 in Arabic: the contract’s dates read right to left, under the same groups', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
  await expect(heading(page, 'العقد')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  for (const group of ['المواعيد القادمة', 'لاحقًا', 'سابقًا', 'عند وقوعه', 'سارٍ دائمًا']) await expect(region(page, group)).toBeVisible();
  await expect(region(page, 'لم يُصنَّف بعد: بموعد، أو عند وقوع حدث، أو سارٍ دائمًا')).toHaveCount(0);
  await expect(region(page, 'المواعيد القادمة').getByRole('listitem').filter({ hasText: REPORT })).toContainText('الخميس، 11 مارس 2027');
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
  await page.getByRole('button', { name: `Actions for ${REPORT}` }).first().click();
  await page.getByRole('menuitem', { name: 'Change the rule' }).click();
  const sheet = page.getByRole('dialog', { name: `Change the rule for “${REPORT}”` });
  await expect(sheet.locator('[aria-busy="true"]')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Confirm the rule' })).toBeDisabled();
  // A mark on the open sheet: a second sheet put in its place would not carry it.
  await sheet.evaluate((el) => el.setAttribute('data-opened-first', ''));
  arrive();
  await expect(sheet.getByRole('textbox', { name: 'What is due' })).toHaveValue(REPORT);
  await expect(sheet).toHaveAttribute('data-opened-first', '');
  await expect(sheet.getByRole('button', { name: 'Confirm the rule' })).toBeEnabled();
  await sheet.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(sheet).toBeHidden();
});

test('J2: the client accepts a delivery in Almodeer, and the project manager approves, downloads and marks sent the request it releases', async ({ page, browser }) => {
  test.setTimeout(480_000);
  // The design document is written.
  await signInAs(page, USERS.layla.email, null);
  await setState(page, await openTask(page, SDD), 'Done');

  // Its delivery is recorded on the milestone; code computes when the review ends.
  let panel = await openMilestone(page, M2);
  await panel.getByRole('button', { name: 'Record the delivery' }).click();
  const form = panelOf(page, 'When was it delivered?');
  await form.getByRole('textbox', { name: 'The day' }).fill('2027-03-10');
  await expect(form.getByRole('radio', { name: /^Review each deliverable/, checked: true })).toBeVisible();
  // Every payment term is listed with its clause, and nothing is picked for the manager.
  const instalments = form.getByRole('radiogroup', { name: 'The payment it releases' });
  await expect(instalments.getByRole('radio', { checked: true })).toHaveCount(0);
  await instalments.getByRole('radio', { name: /^Acceptance of the solution design document\b.*Clause 8\.2$/ }).click();
  await form.getByRole('button', { name: 'Save 10 March', exact: true }).click();
  await expect(panel.getByText('The delivery is recorded.')).toBeVisible();
  await expect(way(panel, 'Delivered')).toContainText(/Today, 10\sMarch/);
  await expect(way(panel, 'In review')).toContainText(/Until 24\sMarch/);
  // The contract's own words are one press away from each step that rests on them.
  await way(panel, 'Invoiced').getByRole('button', { name: /Clause 8\.2/ }).click();
  await expect(page.getByText(SHARE_QUOTE).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText(SHARE_QUOTE)).toHaveCount(0);
  // The review is still open, so there is nothing to count as accepted.
  await expect(panel.getByRole('button', { name: 'Count it as accepted' })).toHaveCount(0);

  // Delivered, it is late no longer: it waits for the client, and how late it was is counted to that day (E168).
  await expect(panel).toContainText(/Delivered on 10\sMar, 3\sdays after its date, waiting for the client/);

  // The review window joins the contract's calendar, with its reminder; the milestone's own date is not among those gone by and unmarked.
  await page.goto('/plan/contract?view=dates');
  await expect(region(page, 'Earlier').getByRole('listitem').filter({ hasText: 'waiting for the client' })).toContainText(M2);
  const review = region(page, 'When it happens').getByRole('listitem').filter({ hasText: `Review of ${M2}` });
  await expect(review).toContainText('Wednesday, 24 March 2027');
  await expect(review).toContainText('Reminder from Wednesday, 17 March 2027');

  // Until the project manager asks, the client sees nothing.
  await switchTo(page, 'salma', '/today');
  await expect(heading(page, 'Today')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Waiting for your answer' })).toHaveCount(0);
  expect(await trpc<unknown[]>(page.request, 'acceptance.waiting', { projectId: DEMO.project }, 'query')).toEqual([]);
  await switchTo(page, 'layla', null);
  panel = await openMilestone(page, M2);
  await expect(panel.getByText(`${CLIENT} sees nothing in Almodeer until you ask.`)).toBeVisible();
  await panel.getByRole('button', { name: `Ask ${CLIENT} to answer here` }).click();
  await expect(panel.getByText(`${CLIENT} can answer here now`)).toBeVisible();

  // The vendor's representative is asked nothing.
  await switchTo(page, 'rami', null);
  expect(await trpc<unknown[]>(page.request, 'acceptance.waiting', { projectId: DEMO.project }, 'query')).toEqual([]);

  // The design waits for the client's answer, which the client gives once: the screens of that wait are
  // checked for accessibility now, in each language and appearance. The project manager's panel offers
  // an answer received outside Almodeer and the removal of a delivery recorded in error; each takes the
  // panel's place, with a way back.
  await inEveryLook(browser, 'layla', '/plan/schedule', async (look, m) => {
    const { panel: block, w } = await openMilestoneIn(look, m, M2);
    const back = block.getByRole('button', { name: w.back, exact: true });
    await expect(block.getByText(asShown(w.fill(w.path.asked, { party: w.record(CLIENT) })))).toBeVisible();
    await expectAccessible(look);
    await block.getByRole('button', { name: w.path.record, exact: true }).click();
    await block.getByRole('button', { name: w.path.form.kinds.accepted, exact: true }).click();
    await expect(block.getByRole('textbox', { name: w.path.form.on })).toBeVisible();
    await expectAccessible(look);
    await back.click();
    await block.getByRole('button', { name: w.schedule.more, exact: true }).click();
    await look.getByRole('menuitem', { name: w.path.remove, exact: true }).click();
    await expect(block.getByText(w.path.removeBody)).toBeVisible();
    // The question stands in the one panel, so nothing else claims to be on top.
    await expect(look.getByRole('dialog')).toHaveCount(1);
    await expectAccessible(look);
    await back.click();
    await expect(block.getByRole('list', { name: w.path.label })).toBeVisible();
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
  await page.locator('#main').getByRole('listitem').filter({ hasText: M2 }).first().click();
  await expect(page).toHaveURL(/\/plan\/documents\/outgoing\/[0-9a-f-]+$/);
  requestId = page.url().split('/').pop()!;
  await expect(heading(page, M2)).toBeVisible();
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
    await expect(page.getByText(line).first()).toBeVisible();
  }
  await expect(page.getByText('20%', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByRole('dialog', { name: `Approve “${M2}”` }).getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Approved.', { exact: true })).toBeVisible();
  await expect(page.getByText('Approved on Wednesday, 10 March 2027').first()).toBeVisible();
  await expect(page.getByText('Almodeer sends nothing. You send it from your own email, then mark it as sent here.').first()).toBeVisible();

  // Approved, it downloads as Word or PDF, in English or Arabic, each with its own media type.
  const download = async (format: 'Word document' | 'PDF', language: 'English' | 'Arabic') => {
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: `Download “${M2}”` });
    await sheet.getByRole('radio', { name: format }).click();
    await sheet.getByRole('radio', { name: language }).click();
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
  const wordEn = await download('Word document', 'English');
  const wordAr = await download('Word document', 'Arabic');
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

  // Marked as sent by the project manager, with the invoice's day: code computes the due date.
  await page.getByRole('button', { name: 'Mark as sent', exact: true }).click();
  const sent = page.getByRole('dialog', { name: `Mark “${M2}” as sent` });
  await sent.getByRole('textbox', { name: 'Sent on' }).fill('2027-03-10');
  await sent.getByRole('textbox', { name: 'Invoice received on (optional)' }).fill('2027-03-10');
  await sent.getByRole('checkbox', { name: 'The team' }).click();
  await sent.getByRole('button', { name: 'Mark as sent' }).click();
  await expect(sent).toBeHidden();
  // The document's own "When it is due" and its status both flag the day; neither moves it.
  const due = page.getByRole('heading', { level: 3, name: 'When it is due' }).locator('..');
  await expect(due).toContainText('Due by Saturday, 24 April 2027 (not a working day)');
  const status = page.getByRole('list', { name: 'Status' });
  await expect(status.getByRole('listitem').filter({ hasText: 'Due by Saturday, 24 April 2027 (not a working day)' })).toBeVisible();
  await expect(status.getByRole('listitem').filter({ hasText: 'Sent on Wednesday, 10 March 2027' })).toBeVisible();

  // The due date joins the contract's calendar, under Later in April, flagged, with a reminder counted
  // back from the Thursday before it.
  await page.goto('/plan/contract?view=dates');
  const payment = region(page, 'Later').getByRole('list', { name: 'April 2027' }).getByRole('listitem').filter({ hasText: `Payment for ${M2}` });
  await expect(payment).toContainText('Saturday, 24 April 2027 (a Saturday, not a working day)');
  await expect(payment).toContainText('Reminder from Thursday, 15 April 2027');

  // The client reads the sent request with its clause numbers, never the contract's words.
  await switchTo(page, 'salma', '/plan/documents?view=sent');
  const list = page.getByRole('list', { name: 'Sent' });
  await expect(list.getByRole('listitem').filter({ hasText: M2 })).toContainText('Payment request 1');
  await list.getByRole('link', { name: new RegExp(M2) }).click();
  await expect(heading(page, M2)).toBeVisible();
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
  await line(page, M2).click();
  await panelOf(page, M2).getByRole('button', { name: 'Mark it met', exact: true }).click();
  await expect(panelOf(page, M2).getByText(/^Met on 10\sMarch$/)).toBeVisible();
});

test('the project manager records the payment; the co-manager reads it', async ({ page }) => {
  await signInAs(page, USERS.hana.email, `/plan/documents/outgoing/${requestId}`);
  await expect(page.getByText('Due by Saturday, 24 April 2027').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark paid' })).toHaveCount(0);
  await switchTo(page, 'layla', `/plan/documents/outgoing/${requestId}`);
  await page.getByRole('button', { name: 'Mark paid' }).click();
  const paid = page.getByRole('dialog', { name: `Mark “${M2}” paid` });
  await paid.getByRole('textbox', { name: 'Paid on' }).fill('2027-03-10');
  await paid.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Marked paid.')).toBeVisible();
  await expect(page.getByText('Paid on Wednesday, 10 March 2027').first()).toBeVisible();
});

test('the payment request in the Arabic interface, and shown in Arabic', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, `/plan/documents/outgoing/${requestId}`);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText('طلب دفعة رقم 1').first()).toBeVisible();
  const status = page.getByRole('list', { name: 'الحالة' });
  await expect(status.getByRole('listitem').filter({ hasText: 'يستحق في موعد أقصاه السبت، 24 أبريل 2027 (ليس يوم عمل)' })).toBeVisible();
  // The document keeps the language it was composed in, English, until the project manager shows it in Arabic.
  await expect(page.getByText('SAR 960,000.00').first()).toBeVisible();
  await page.getByRole('radio', { name: 'العربية', exact: true }).click();
  const doc = page.locator('div[lang="ar"][dir="rtl"]').filter({ hasText: '960,000.00 SAR' }).first();
  await expect(doc).toBeVisible();
  await expect(page.getByText('SAR 960,000.00')).toHaveCount(0);
  // Each English quote keeps its own order inside its Arabic line: the share's percent sign stays after
  // its number, and the fee's full stop at the end of its sentence.
  await expect(doc.getByText(`البند 8.2: «${isolate(SHARE_QUOTE)}»`)).toBeVisible();
  await expectLeftToRight(doc.getByText(SHARE_QUOTE).first(), ['20', '%', 'on acceptance']);
  await expectLeftToRight(doc.getByText(FEE_QUOTE).first(), ['excluding VAT', '.']);
  await backToEnglish(page);
});

test('the project manager prepares a payment request for an event, with the day it happened', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
  await page.getByRole('button', { name: 'Prepare the payment request: Signature' }).click();
  const sheet = page.getByRole('dialog', { name: `Prepare the payment request for ${isolate('Signature')}` });
  await expect(sheet.getByRole('button', { name: 'Prepare' })).toBeDisabled();
  await sheet.getByRole('textbox', { name: 'It happened on' }).fill('2027-03-11');
  await expect(sheet.getByText('That day hasn’t come yet. Enter a date no later than today.')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Prepare' })).toBeDisabled();
  await sheet.getByRole('textbox', { name: 'It happened on' }).fill('2027-01-10');
  await sheet.getByRole('textbox', { name: 'What happened' }).fill('The agreement was signed.');
  await sheet.getByRole('button', { name: 'Prepare' }).click();
  await expect(page.getByText('The payment request is composed.')).toBeVisible();
  await page.getByRole('button', { name: 'Open the payment request: Signature' }).click();
  await expect(page).toHaveURL(/\/plan\/documents\/outgoing\/[0-9a-f-]+$/);
  eventRequestId = page.url().split('/').pop()!;
  await expect(page.getByText('Payment request 2').first()).toBeVisible();
  await expect(page.getByText('SAR 480,000.00').first()).toBeVisible();
  await expect(page.getByText('The agreement was signed.').first()).toBeVisible();
});

test('J3: the co-manager changes a rule and edits a draft; approving and marking as sent are the project manager’s', async ({ page }) => {
  // The co-manager changes a rule: one more working day of notice before the steering committee's report.
  await signInAs(page, USERS.hana.email, '/plan/contract?view=dates');
  const march = region(page, 'Later').getByRole('list', { name: 'March 2027' });
  await march.getByRole('button', { name: `Actions for ${STEERING}` }).click();
  await page.getByRole('menuitem', { name: 'Change the rule' }).click();
  const sheet = page.getByRole('dialog', { name: `Change the rule for “${STEERING}”` });
  await sheet.getByRole('button', { name: 'More days' }).click();
  await expect(sheet.getByText('Starts 6 working days before')).toBeVisible();
  await confirmRule(sheet);
  await expect(march.getByRole('listitem').filter({ hasText: STEERING })).toContainText('Reminder from Tuesday, 23 March 2027');
  // A longer reminder leaves the dates as they were, so the rule keeps who confirmed them (docs/living-plans.md 4.2).
  expect((await ruleOf(page, STEERING)).confirmedByName).toBe(USERS.layla.name);

  // A draft payment request: the co-manager edits it, and it stays a draft only the project manager approves.
  await page.goto(`/plan/documents/outgoing/${eventRequestId}`);
  const status = page.getByRole('list', { name: 'Status' });
  await expect(status).toContainText('Draft, not approved');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit the draft' });
  await edit.getByRole('textbox', { name: 'Note', exact: true }).fill(PAYMENT_NOTE);
  await edit.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  await expect(edit).toBeHidden();
  await expect(page.getByText(PAYMENT_NOTE).first()).toBeVisible();
  await expect(status).toContainText('Draft, not approved');
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0);
  let row = (await outgoingList(page.request)).find((r) => r.id === eventRequestId)!;
  expect(await trpcRefusal(page.request, 'outgoing.approve', { id: eventRequestId, version: row.version }, 'mutation')).toEqual(REFUSED);

  // Approved by the project manager, it is still not the co-manager's to mark as sent.
  await switchTo(page, 'layla', `/plan/documents/outgoing/${eventRequestId}`);
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByRole('dialog', { name: 'Approve “The agreement was signed.”' }).getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Approved.', { exact: true })).toBeVisible();
  await switchTo(page, 'hana', `/plan/documents/outgoing/${eventRequestId}`);
  await expect(page.getByText('Approved on Wednesday, 10 March 2027').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark as sent', exact: true })).toHaveCount(0);
  row = (await outgoingList(page.request)).find((r) => r.id === eventRequestId)!;
  expect(await trpcRefusal(page.request, 'outgoing.markSent', { id: eventRequestId, version: row.version, sentOn: '2027-03-10', share: [] }, 'mutation')).toEqual(REFUSED);
});

test('J3: the co-manager records a delivery; asking the client and counting silence as acceptance are the project manager’s', async ({ page, browser }) => {
  test.setTimeout(240_000);
  // The kick-off was delivered on 17 January 2027, and its review under clause 7.1 ended in silence.
  await signInAs(page, USERS.hana.email, null);
  let panel = await openMilestone(page, KICKOFF);
  await panel.getByRole('button', { name: 'Record the delivery' }).click();
  const form = panelOf(page, 'When was it delivered?');
  await form.getByRole('textbox', { name: 'The day' }).fill('2027-01-17');
  await expect(form.getByRole('radio', { name: /^Review each deliverable/, checked: true })).toBeVisible();
  // No payment is chosen for the manager, not even none: the button says what is still to be chosen, and saves nothing.
  const save = form.getByRole('button', { name: 'Save 17 January', exact: true });
  const payment = form.getByRole('radiogroup', { name: 'The payment it releases' });
  await expect(form.getByText('Choose the payment first.')).toBeVisible();
  await pressTooSoon(save, 'Choose the payment first.', payment.getByRole('radio').first());
  await payment.getByRole('radio', { name: 'None', exact: true }).click();
  await expect(form.getByText('Choose the payment first.')).toHaveCount(0);
  await save.click();
  await expect(panel.getByText('The delivery is recorded.')).toBeVisible();

  // Clause 7.3 says silence counts as acceptance: the co-manager sees the prompt, not the decision.
  await expect(way(panel, 'In review')).toContainText(/The review ended on 31\sJanuary with no answer/);
  await expect(panel.getByText(/^Silence counts as acceptance/)).toBeVisible();
  await expect(panel.getByText('the deliverable is deemed accepted')).toBeVisible();
  await expect(panel.getByRole('button', { name: /^Clause\s7\.3$/ })).toBeVisible();
  // An answer that came outside Almodeer is any manager's to record; asking for one and counting silence are not.
  await expect(panel.getByRole('button', { name: 'Record the answer', exact: true })).toBeVisible();
  for (const pm of ['Count it as accepted', `Ask ${CLIENT} to answer here`]) await expect(panel.getByRole('button', { name: pm })).toHaveCount(0);
  await panel.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Delete the milestone' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Remove this delivery' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  type ForTask = { delivery: { id: string; version: number } | null };
  const taskId = (await planTasks(page.request)).get(KICKOFF)!.id;
  const kickoff = (await trpc<ForTask>(page.request, 'acceptance.forTask', { taskId }, 'query')).delivery!;
  expect(await trpcRefusal(page.request, 'acceptance.share', { id: kickoff.id, version: kickoff.version }, 'mutation')).toEqual(REFUSED);
  expect(await trpcRefusal(page.request, 'acceptance.countAsAccepted', { id: kickoff.id, version: kickoff.version, deemedOn: '2027-02-01' }, 'mutation')).toEqual(REFUSED);

  // The kick-off is the demo's only delivery whose review ended in silence, and this journey counts it
  // as accepted, so the project manager's prompt and form are checked for accessibility here first.
  await inEveryLook(browser, 'layla', '/plan/schedule', async (look, m) => {
    const { panel: block, w } = await openMilestoneIn(look, m, KICKOFF);
    // The client was never asked in the app, so the project manager can still ask, beside counting the silence.
    await expect(block.getByRole('button', { name: w.path.ask.replace('{party}', isolate(CLIENT)), exact: true }).or(block.getByRole('button', { name: w.path.ask.replace('{party}', CLIENT), exact: true }))).toBeVisible();
    await block.getByRole('button', { name: w.path.count, exact: true }).click();
    await expect(block.getByRole('textbox', { name: w.path.form.day })).toBeVisible();
    await expectAccessible(look);
  });

  // The project manager counts it as accepted. Code never picks the day: the project manager enters it, after the review ended.
  await switchTo(page, 'layla', null);
  panel = await openMilestone(page, KICKOFF);
  await panel.getByRole('button', { name: 'Count it as accepted' }).click();
  const counting = panelOf(page, 'From which day does it count as accepted?');
  const day = counting.getByRole('textbox', { name: 'The day' });
  await expect(counting.getByText(/^.*This is your decision as the project manager\. The day is after 31\sJanuary, and not after today\.$/)).toBeVisible();
  await day.fill('2027-01-31');
  await expect(counting.getByText(en.contractErrors.reviewNotEnded)).toBeVisible();
  const count = counting.getByRole('button', { name: 'Count it as accepted' });
  await expect(counting.getByText('Choose a day first.')).toBeVisible();
  await pressTooSoon(count, 'Choose a day first.', day);
  await day.fill('2027-02-01');
  await count.click();
  await expect(way(panel, 'Accepted')).toContainText(/Counted as accepted on 1\sFebruary/);
});

test('J3: the co-manager stops a rule and confirms one in its place; keeping a fact off the calendar is the project manager’s', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/plan/contract?view=dates');
  await stopRule(page, HANDBOOK);
  // Its fact needs a date again; the co-manager can set one, not keep it off the calendar.
  const needs = region(page, UNSORTED);
  await expect(needs.getByRole('button', { name: `Set the date: ${HANDBOOK}` })).toBeVisible();
  await expect(needs.getByRole('button', { name: `Keep off the calendar: ${HANDBOOK}` })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Prepare the payment request: / })).toHaveCount(0);
  type Row = { label: string; fact: { id: string } | null };
  const factId = (await trpc<{ groups: { needs_a_date: Row[] } }>(page.request, 'dates.view', { projectId: DEMO.project }, 'query')).groups.needs_a_date.find((r) => r.fact && r.label === HANDBOOK)!.fact!.id;
  expect(await trpcRefusal(page.request, 'dates.keepOff', { projectId: DEMO.project, factId, note: 'Covered by the warranty plan' }, 'mutation')).toEqual(REFUSED);

  // The handbook is now wanted at go-live: the co-manager confirms the new rule, and its dates are theirs.
  const goLive = inWords((await planTasks(page.request)).get('Go-live')!.finish);
  const sheet = await setDate(page, HANDBOOK);
  await sheet.getByRole('radio', { name: 'Once', exact: true }).click();
  await sheet.getByRole('textbox', { name: 'How long' }).fill('0');
  await pickTask(sheet, 'A plan task finishes', 'Go-live');
  await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText(goLive);
  await confirmRule(sheet);
  await expect(region(page, UNSORTED)).toHaveCount(0);
  await expect(region(page, 'Later').getByRole('listitem').filter({ hasText: HANDBOOK })).toContainText(goLive);
  const confirmed = await ruleOf(page, HANDBOOK);
  expect([confirmed.confirmedByName, confirmed.confirmedOn]).toEqual([USERS.hana.name, '2027-03-10']);

  // The project manager settles it with the client: the warranty plan covers the handbook, so it stays off the calendar.
  await switchTo(page, 'layla', '/plan/contract?view=dates');
  await stopRule(page, HANDBOOK);
  await region(page, UNSORTED).getByRole('button', { name: `Keep off the calendar: ${HANDBOOK}` }).click();
  const keepOff = page.getByRole('dialog', { name: `Keep “${HANDBOOK}” off the calendar` });
  await expect(keepOff.getByRole('button', { name: 'Keep off the calendar' })).toBeDisabled();
  await keepOff.getByRole('textbox', { name: 'Why it stays off the calendar' }).fill('Covered by the warranty plan');
  await keepOff.getByRole('button', { name: 'Keep off the calendar' }).click();
  await expect(page.getByText('Kept off the calendar.')).toBeVisible();
  await expect(region(page, UNSORTED)).toHaveCount(0);
  const off = region(page, 'Kept off the calendar');
  await expect(off).toContainText(HANDBOOK);
  await expect(off).toContainText('Covered by the warranty plan');
});

test('J3: only the managers see the contract’s dates', async ({ page }) => {
  for (const who of ['yousef', 'omar'] as const) {
    // Asked for the contract's dates, by their address or by the old one, they open Plan's home, which offers no Contract.
    for (const path of ['/plan/contract?view=dates', '/commitments?view=dates']) {
      await switchTo(page, who, path);
      await expect(heading(page, 'Plan')).toBeVisible();
      await expect(page).toHaveURL(/\/plan$/);
      await expect(page.getByRole('list', { name: 'Pages in Plan' }).getByRole('link', { name: 'Contract', exact: true })).toHaveCount(0);
      await expect(heading(page, 'Contract')).toHaveCount(0);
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
  await expect(page.getByRole('radio', { name: 'Outgoing' })).toHaveCount(0);
  const list = page.getByRole('list', { name: 'Sent' });
  await expect(list.getByRole('listitem').filter({ hasText: M2 })).toContainText('Payment request 1 · SAR 960,000.00 · Paid on Wednesday, 10 March 2027');
  await list.getByRole('link', { name: new RegExp(M2) }).click();
  await expect(page.getByText('The full text is in the copy Layla Haddad sent you.').first()).toBeVisible();
  // Refused, or not found at all: neither says what the project holds.
  expect([403, 404]).toContain(await trpcStatus(page.request, 'outgoing.list', { projectId: DEMO.project, view: 'outgoing' }, 'query'));

  // Shared with the team when it was marked as sent: a team member reads its clause numbers, never the contract's words.
  await switchTo(page, 'yousef', '/plan/documents?view=sent');
  const shared = page.getByRole('list', { name: 'Sent' });
  await expect(shared.getByRole('listitem').filter({ hasText: M2 })).toBeVisible();
  await shared.getByRole('link', { name: new RegExp(M2) }).click();
  await expect(heading(page, M2)).toBeVisible();
  await expect(page.getByText('Clause 8.1', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(SHARE_QUOTE)).toHaveCount(0);
  await expect(page.getByText(FEE_QUOTE)).toHaveCount(0);

  // Not shared with the sponsor, and nothing of it for the vendor's representative.
  for (const who of ['omar', 'rami'] as const) {
    await switchTo(page, who, '/plan/documents?view=sent');
    await expect(page.getByText('Nothing sent to you yet')).toBeVisible();
    expect(await trpc<unknown[]>(page.request, 'outgoing.list', { projectId: DEMO.project, view: 'sent' }, 'query'), who).toEqual([]);
    expect(await trpcStatus(page.request, 'outgoing.get', { projectId: DEMO.project, id: requestId }, 'query'), who).toBe(404);
  }
  // Nor for the organisation's owner, who holds no role on the project: the list is empty and the request is not found.
  await switchTo(page, 'faris', null);
  expect(await trpc<unknown[]>(page.request, 'outgoing.list', { projectId: DEMO.project, view: 'sent' }, 'query')).toEqual([]);
  expect(await trpcStatus(page.request, 'outgoing.get', { projectId: DEMO.project, id: requestId }, 'query')).toBe(404);
});
