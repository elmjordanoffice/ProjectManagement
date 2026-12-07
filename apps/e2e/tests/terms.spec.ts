import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import {
  CHANGE_QUOTE,
  DEMO,
  PLAN_KINDS,
  USERS,
  confirmContractDates,
  confirmFacts,
  ensureReading,
  heading,
  outgoingList,
  planTasks,
  preparePlanSet,
  presetLook,
  setLanguage,
  settleDocuments,
  signInAs,
  trpc,
  trpcStatus,
} from './helpers';

/**
 * Phase 3a, the contract's dates and money (docs/living-plans.md, journeys J1 to J3 in section 15):
 * the project manager confirms "About the contract" and the contract's dates, a delivery is accepted
 * by the client in Almodeer, and the payment request it releases is approved, downloaded, marked as
 * sent and paid. Each step is the role's own: only the project manager approves, marks as sent,
 * counts a silent client as accepted, keeps a fact off the calendar or prepares a request; the client
 * reads clause numbers without the contract's words; the team reads what was shared with it.
 *
 * The file runs last in the journeys project (files run in name order), after the reading and the
 * plan set; on its own, its setup reads the documents and approves the plans first. Every date is
 * computed by the server from the pinned day, 10 March 2027.
 */
test.describe.configure({ mode: 'serial' });

const SPONSOR_DUTY = 'Name a project sponsor and a single point of contact';
const ENVIRONMENTS_DUTY = 'Give access to test environments of the hospital information system';
const REPORT = 'Send the Client a written progress report';
const M2 = 'Solution design accepted';
const KICKOFF = 'Project kick-off';
const INTEGRATION = 'Integration complete';
/** The reading's issue about the two dates for the testing release (fixtures/demo-reading.ts). */
const RELEASE_ISSUE = 'Two dates for the testing release';
/** The words of clause 8.2 the payment request quotes; readers other than the managers never see them. */
const SHARE_QUOTE = '20% on acceptance of the solution design document';
/** Refused, or not found at all: neither says what the project holds. */
const REFUSED = [403, 404];

let requestId = '';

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

/** Opens a task's panel from the Project plan. */
async function openTask(page: Page, name: string) {
  await page.goto('/plan');
  await expect(heading(page, 'Project plan')).toBeVisible();
  await page.getByRole('button', { name: `Open: ${name}`, exact: true }).click();
  const panel = page.getByRole('dialog', { name });
  await expect(panel.getByText('Delivery and acceptance')).toBeVisible();
  return panel;
}

test('J1: the project manager confirms About the contract and the contract’s dates, from facts and from a clause', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/overview');
  // With the reading reviewed and the plans approved, the next step is the contract's dates.
  await page.getByRole('button', { name: 'Set the contract’s dates' }).click();
  await expect(page).toHaveURL(/\/commitments\?view=dates/);
  await expect(page.getByRole('radio', { name: 'Contract dates', checked: true })).toBeVisible();

  // About the contract: every candidate with its quote; nothing is chosen for the manager but the sole client.
  await expect(page.getByText('Confirm what the contract says about the client, the fee, VAT and the payment period')).toBeVisible();
  await page.getByRole('button', { name: 'About the contract', exact: true }).click();
  const about = page.getByRole('dialog', { name: 'About the contract' });
  await expect(about.getByText('Not confirmed yet.')).toBeVisible();
  await about.getByRole('button', { name: 'Confirm' }).click();
  await expect(about.getByRole('radio', { name: 'Qamar Health Cluster', exact: true, checked: true })).toBeVisible();
  await expect(about.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  await about.getByRole('radio', { name: /^SAR 4,800,000\. “.*” · Clause 8\.1/ }).click();
  await about.getByRole('radio', { name: /^Excluding VAT\./ }).click();
  await about.getByRole('radio', { name: /^Each valid invoice\. 45 days to pay/ }).click();
  await about.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('About the contract is confirmed.')).toBeVisible();
  // What was confirmed reads back, and the project manager can change it later.
  await expect(about.getByText('SAR 4,800,000', { exact: true })).toBeVisible();
  await expect(about.getByText('45 days to pay', { exact: true })).toBeVisible();
  await expect(about.getByRole('button', { name: 'Change' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Confirm what the contract says about the client, the fee, VAT and the payment period')).toHaveCount(0);

  // A rule from a fact: code reads "within five working days of the Start Date"; the date fell before today.
  const needs = region(page, 'Needs a date');
  await needs.getByRole('button', { name: `Set the date: ${SPONSOR_DUTY}` }).click();
  let sheet = page.getByRole('dialog', { name: `Set the date for “${SPONSOR_DUTY}”` });
  await expect(sheet.getByRole('region', { name: 'Next dates' })).toContainText('Sunday, 17 January 2027');
  await sheet.getByRole('button', { name: 'Confirm the rule' }).click();
  await expect(page.getByText('The rule is confirmed.')).toBeVisible();
  const sponsor = region(page, 'Earlier').getByRole('listitem').filter({ hasText: SPONSOR_DUTY });
  await expect(sponsor).toContainText('Sunday, 17 January 2027');
  await expect(sponsor).toContainText('No reminder: it fell before the rule was confirmed');

  // A repeating rule: the manager enters the first date; code lists the next ones.
  await needs.getByRole('button', { name: `Set the date: ${REPORT}` }).click();
  sheet = page.getByRole('dialog', { name: `Set the date for “${REPORT}”` });
  await sheet.getByRole('textbox', { name: 'First date' }).fill('2027-03-11');
  const preview = sheet.getByRole('region', { name: 'Next dates' });
  for (const day of ['Thursday, 11 March 2027', 'Thursday, 25 March 2027', 'Thursday, 8 April 2027']) await expect(preview).toContainText(day);
  await sheet.getByRole('button', { name: 'Confirm the rule' }).click();
  const report = region(page, 'Coming up').getByRole('listitem').filter({ hasText: REPORT });
  await expect(report).toContainText('Thursday, 11 March 2027');
  await expect(report).toContainText('Reminder from Thursday, 4 March 2027');

  // A date from a clause with no fact behind it: the sentence the manager selects is kept word for word.
  await page.getByRole('button', { name: 'Add a date from a clause' }).click();
  const picker = page.getByRole('dialog', { name: 'Add a date from a clause' });
  await picker.getByRole('textbox', { name: 'Filter by clause number or words' }).fill('10.1');
  await picker.getByRole('button', { name: /^Clause 10\.1(?![.\d])/ }).click();
  await picker.getByRole('radio', { name: CHANGE_QUOTE }).click();
  await picker.getByRole('button', { name: 'Use this sentence' }).click();
  sheet = page.getByRole('dialog', { name: 'A date from clause 10.1' });
  await expect(sheet.getByText(CHANGE_QUOTE)).toBeVisible();
  await sheet.getByRole('textbox', { name: 'What is due' }).fill('Assess a requested change');
  await sheet.getByRole('radio', { name: 'Us', exact: true }).click();
  await sheet.getByRole('radio', { name: 'When it happens', exact: true }).click();
  await sheet.getByRole('radio', { name: 'A client request received' }).click();
  await sheet.getByRole('textbox', { name: 'How long' }).fill('10');
  await sheet.getByRole('radio', { name: 'Working days' }).click();
  await sheet.getByRole('button', { name: 'Confirm the rule' }).click();
  const change = region(page, 'When it happens').getByRole('listitem').filter({ hasText: 'Assess a requested change' });
  await expect(change).toContainText('Clause 10.1');
  await expect(change).toContainText('10 working days after receiving a request');

  // The rest of J1 as the managers confirm what code proposes (docs/living-plans.md 4.6).
  await confirmContractDates(page.request);
  await page.reload();
  // 5.3: ten working days before User acceptance testing starts, the task the project manager picked.
  const data = region(page, 'Later').getByRole('listitem').filter({ hasText: 'Provide anonymised test data for user acceptance testing' });
  await expect(data).toContainText('Monday, 24 May 2027');
  await expect(data).toContainText('Reminder from Monday, 17 May 2027');
  await expect(region(page, 'Earlier').getByRole('listitem').filter({ hasText: ENVIRONMENTS_DUTY })).toContainText('Sunday, 7 February 2027');
  await expect(region(page, 'Earlier').getByRole('listitem').filter({ hasText: 'Solution design document' })).toContainText('Wednesday, 24 February 2027');
  // The release, beside the plan's own milestone of the same name. Its date is disputed for as long as
  // the issue about it is open (the setup settled every issue to reach the plans): reopened, both dates
  // show with their clauses and code picks neither; settled again, the confirmed date stands.
  type Finding = { id: string; version: number; title: string };
  const releaseIssue = async () => (await trpc<Finding[]>(page.request, 'reading.findings', { projectId: DEMO.project }, 'query')).find((f) => f.title === RELEASE_ISSUE)!;
  let issue = await releaseIssue();
  await trpc(page.request, 'reading.setFinding', { findingId: issue.id, version: issue.version, status: 'open' }, 'mutation');
  await page.reload();
  const release = region(page, 'Later').getByRole('listitem').filter({ hasText: 'Release for user acceptance testing' }).filter({ hasText: 'Clause 4.3' });
  await expect(release).toContainText('15 June 2027 (clause 4.3) or 22 June 2027 (Annex B, B.2): the issue is open');
  await expect(release).toContainText('Open issue');
  issue = await releaseIssue();
  await trpc(page.request, 'reading.setFinding', { findingId: issue.id, version: issue.version, status: 'resolved', note: 'The client confirmed 15 June 2027 by email.' }, 'mutation');
  await page.reload();
  await expect(release).toContainText('Tuesday, 15 June 2027');
  await expect(release).not.toContainText('the issue is open');
  const when = region(page, 'When it happens');
  for (const duty of ['Review each deliverable and accept it or list its defects in writing', 'Notify the Client of any personal data breach']) await expect(when.getByText(duty).first()).toBeVisible();
  await expect(when.getByRole('listitem').filter({ has: page.getByText('Signature', { exact: true }) })).toContainText('Clause 8.2');
  await expect(region(page, 'Always applies').getByText("Keep the other party's confidential information secret")).toBeVisible();
  await expect(region(page, 'Needs a date').getByRole('listitem')).toHaveCount(1);
  await expect(region(page, 'Needs a date')).toContainText('Operations handbook');

  // A date is marked done by the managers; the mark is the record, with its note.
  await region(page, 'Earlier').getByRole('button', { name: `Actions for ${SPONSOR_DUTY}` }).click();
  await page.getByRole('menuitem', { name: 'Mark done' }).click();
  const mark = page.getByRole('dialog', { name: `Mark “${SPONSOR_DUTY}” done` });
  await mark.getByRole('textbox', { name: 'Note (optional)' }).fill('Named in the kick-off meeting.');
  await mark.getByRole('button', { name: 'Save the mark' }).click();
  await expect(page.getByText('Marked.')).toBeVisible();
  await expect(sponsor).toContainText('Done');
  await expect(sponsor).toContainText('Named in the kick-off meeting.');
  const access = region(page, 'Earlier').getByRole('listitem').filter({ hasText: ENVIRONMENTS_DUTY });
  await region(page, 'Earlier').getByRole('button', { name: `Actions for ${ENVIRONMENTS_DUTY}` }).click();
  await page.getByRole('menuitem', { name: 'Mark done' }).click();
  await page.getByRole('dialog', { name: `Mark “${ENVIRONMENTS_DUTY}” done` }).getByRole('button', { name: 'Save the mark' }).click();
  await expect(access).toContainText('Done');

  // Overview lists what comes up next, worked out by the server.
  await page.goto('/overview');
  const coming = page.getByRole('list', { name: 'Coming up' });
  await expect(coming.getByRole('listitem').filter({ hasText: REPORT })).toContainText('Thursday, 11 March 2027');
});

test('J1: the co-manager shares the dates, but keeping a fact off the calendar and preparing a request are the project manager’s', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/commitments?view=dates');
  const needs = region(page, 'Needs a date');
  await expect(needs.getByRole('button', { name: 'Set the date: Operations handbook' })).toBeVisible();
  await expect(needs.getByRole('button', { name: 'Keep off the calendar: Operations handbook' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Prepare the payment request: Signature' })).toHaveCount(0);
  const factId = (await trpc<{ groups: { needs_a_date: { fact: { id: string } }[] } }>(page.request, 'dates.view', { projectId: DEMO.project }, 'query')).groups.needs_a_date[0]!.fact.id;
  expect(await trpcStatus(page.request, 'dates.keepOff', { projectId: DEMO.project, factId, note: 'Covered by the warranty plan' }, 'mutation')).toBe(403);

  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, '/commitments?view=dates');
  await region(page, 'Needs a date').getByRole('button', { name: 'Keep off the calendar: Operations handbook' }).click();
  const sheet = page.getByRole('dialog', { name: 'Keep “Operations handbook” off the calendar' });
  await expect(sheet.getByRole('button', { name: 'Keep off the calendar' })).toBeDisabled();
  await sheet.getByRole('textbox', { name: 'Why it stays off the calendar' }).fill('Covered by the warranty plan');
  await sheet.getByRole('button', { name: 'Keep off the calendar' }).click();
  await expect(page.getByText('Kept off the calendar.')).toBeVisible();
  await expect(region(page, 'Needs a date')).toHaveCount(0);
  const off = region(page, 'Kept off the calendar');
  await expect(off).toContainText('Operations handbook');
  await expect(off).toContainText('Covered by the warranty plan');
});

test('a silent client counts as accepted only once the review has ended, and only by the project manager', async ({ page }) => {
  await signInAs(page, USERS.hana.email, null);
  const taskId = (await planTasks(page.request)).get(KICKOFF)!;
  const forTask = await trpc<{ rules: { id: string; clause: string | null }[] }>(page.request, 'acceptance.forTask', { taskId }, 'query');
  await trpc(page.request, 'acceptance.deliver', { taskId, deliveredOn: '2027-01-17', reviewRuleId: forTask.rules.find((r) => r.clause === '7.1')!.id, payFactId: null }, 'mutation');

  // Clause 7.3 says silence counts as acceptance; the co-manager sees the prompt, not the decision.
  let panel = await openTask(page, KICKOFF);
  await expect(panel.getByText('Qamar Health Cluster did not answer by Sunday, 31 January 2027.')).toBeVisible();
  await expect(panel.getByText(/^Clause 7\.3: “/)).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Record it' })).toHaveCount(0);

  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, null);
  panel = await openTask(page, KICKOFF);
  await panel.getByRole('button', { name: 'Record it' }).click();
  // Code never picks the day: the project manager enters it, after the review ended.
  const day = panel.getByRole('textbox', { name: 'Counts as accepted on' });
  await day.fill('2027-01-31');
  await expect(panel.getByText('Enter a day after the review ended on Sunday, 31 January 2027.')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Count as accepted' })).toBeDisabled();
  await day.fill('2027-02-01');
  await panel.getByRole('button', { name: 'Count as accepted' }).click();
  await expect(page.getByText('The delivery counts as accepted.')).toBeVisible();
  await expect(panel.getByText('Counted as accepted on Monday, 1 February 2027')).toBeVisible();
});

test('J2: the client accepts a delivery in Almodeer, and the project manager approves, downloads, marks sent and paid the request it releases', async ({ page }) => {
  test.setTimeout(120_000);
  // The co-manager records the delivery; code computes when the review ends.
  await signInAs(page, USERS.hana.email, null);
  let panel = await openTask(page, M2);
  await panel.getByRole('button', { name: 'Record the delivery' }).click();
  await panel.getByRole('textbox', { name: 'Delivered on' }).fill('2027-03-10');
  await expect(panel.getByRole('radio', { name: /^Review each deliverable/, checked: true })).toBeVisible();
  await panel.getByRole('radio', { name: /^Acceptance of the solution design document\./ }).click();
  await panel.getByRole('button', { name: 'Record the delivery' }).click();
  await expect(page.getByText('The delivery is recorded.')).toBeVisible();
  await expect(panel.getByText('Review ends on Wednesday, 24 March 2027')).toBeVisible();
  // The review is still open, so there is nothing to count as accepted; asking the client is the project manager's.
  await expect(panel.getByRole('button', { name: 'Record it' })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Ask Qamar Health Cluster to answer in Almodeer' })).toHaveCount(0);

  // Until the project manager asks, the client sees nothing.
  await page.context().clearCookies();
  await signInAs(page, USERS.salma.email, '/overview');
  expect(await trpc<unknown[]>(page.request, 'acceptance.waiting', { projectId: DEMO.project }, 'query')).toEqual([]);
  await expect(heading(page, 'Overview')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Waiting for your answer' })).toHaveCount(0);

  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, null);
  panel = await openTask(page, M2);
  await panel.getByRole('button', { name: 'Ask Qamar Health Cluster to answer in Almodeer' }).click();
  await expect(page.getByText('The client can answer in Almodeer now.')).toBeVisible();

  // The client representative accepts it, with today's date and their name.
  await page.context().clearCookies();
  await signInAs(page, USERS.salma.email, '/overview');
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

  // Opening the project composes the request once; the next step is to approve it.
  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, '/overview');
  await page.getByRole('button', { name: 'Approve Payment request 1' }).click();
  await expect(page).toHaveURL(/\/documents\/outgoing\/[0-9a-f-]+$/);
  requestId = page.url().split('/').pop()!;
  await expect(heading(page, M2)).toBeVisible();
  for (const line of ['Payment request 1', 'Accepted on 10 March 2027 in Almodeer by Salma Rahman', 'Amount requested', 'SAR 960,000.00', 'Draft, not approved', `“${SHARE_QUOTE}”`]) {
    await expect(page.getByText(line).first()).toBeVisible();
  }

  // The co-manager can edit the draft, never approve it.
  await page.context().clearCookies();
  await signInAs(page, USERS.hana.email, `/documents/outgoing/${requestId}`);
  await expect(heading(page, M2)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0);
  const row = (await outgoingList(page.request)).find((r) => r.id === requestId)!;
  expect(await trpcStatus(page.request, 'outgoing.approve', { id: requestId, version: row.version }, 'mutation')).toBe(403);

  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, `/documents/outgoing/${requestId}`);
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByRole('dialog', { name: `Approve ${M2}` }).getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Approved.', { exact: true })).toBeVisible();
  await expect(page.getByText('Approved on Wednesday, 10 March 2027').first()).toBeVisible();
  await expect(page.getByText('Almodeer sends nothing. You send it from your own email, then mark it as sent here.').first()).toBeVisible();

  // Approved, it downloads as Word or PDF, in English or Arabic.
  const download = async (format: 'Word document' | 'PDF', language: 'English' | 'Arabic') => {
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: `Download ${M2}` });
    await sheet.getByRole('radio', { name: format }).click();
    await sheet.getByRole('radio', { name: language }).click();
    const file = page.waitForEvent('download');
    await sheet.getByRole('button', { name: 'Download', exact: true }).click();
    const done = await file;
    await expect(sheet).toBeHidden();
    return { name: done.suggestedFilename(), bytes: await readFile((await done.path())!) };
  };
  const word = await download('Word document', 'English');
  expect(word.name).toBe('QPP Payment request 1.docx');
  expect(word.bytes.subarray(0, 2).toString()).toBe('PK');
  const pdf = await download('PDF', 'Arabic');
  expect(pdf.name).toBe('QPP طلب دفعة رقم 1.pdf');
  expect(pdf.bytes.subarray(0, 5).toString()).toBe('%PDF-');

  // Marking it sent is the project manager's alone.
  await page.context().clearCookies();
  await signInAs(page, USERS.hana.email, `/documents/outgoing/${requestId}`);
  await expect(page.getByText('Approved on Wednesday, 10 March 2027').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark as sent', exact: true })).toHaveCount(0);
  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, `/documents/outgoing/${requestId}`);

  // Marked as sent by the project manager, with the invoice's day: code computes the due date.
  await page.getByRole('button', { name: 'Mark as sent', exact: true }).click();
  const sent = page.getByRole('dialog', { name: `Mark ${M2} as sent` });
  await sent.getByRole('textbox', { name: 'Sent on' }).fill('2027-03-10');
  await sent.getByRole('textbox', { name: 'Invoice received on (optional)' }).fill('2027-03-10');
  await sent.getByRole('checkbox', { name: 'The team' }).click();
  await sent.getByRole('button', { name: 'Mark as sent' }).click();
  await expect(sent).toBeHidden();
  await expect(page.getByText('Due by Saturday, 24 April 2027 (not a working day)').first()).toBeVisible();
  await expect(page.getByText('Sent on Wednesday, 10 March 2027').first()).toBeVisible();

  // The accepted milestone is still open in the plan: that is the next step now.
  await page.goto('/overview');
  await page.getByRole('button', { name: `Mark ${M2} as done` }).click();
  await expect(page.getByRole('dialog', { name: M2 })).toBeVisible();

  // Paid: the co-manager reads it, the project manager records it.
  await page.context().clearCookies();
  await signInAs(page, USERS.hana.email, `/documents/outgoing/${requestId}`);
  await expect(page.getByText('Due by Saturday, 24 April 2027').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark paid' })).toHaveCount(0);
  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, `/documents/outgoing/${requestId}`);
  await page.getByRole('button', { name: 'Mark paid' }).click();
  const paid = page.getByRole('dialog', { name: `Mark ${M2} paid` });
  await paid.getByRole('textbox', { name: 'Paid on' }).fill('2027-03-10');
  await paid.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Marked paid.')).toBeVisible();
  await expect(page.getByText('Paid on Wednesday, 10 March 2027').first()).toBeVisible();
});

test('J3: the client reads the sent request with clause numbers only, the team reads what was shared with it, and no one else sees it', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/documents?view=sent');
  await expect(page.getByRole('radio', { name: 'Outgoing' })).toHaveCount(0);
  const list = page.getByRole('list', { name: 'Sent' });
  await expect(list.getByRole('listitem').filter({ hasText: M2 })).toContainText('Payment request 1 · SAR 960,000.00 · Paid on Wednesday, 10 March 2027');
  await list.getByRole('link', { name: new RegExp(M2) }).click();
  await expect(heading(page, M2)).toBeVisible();
  await expect(page.getByText('Clause 8.1', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('The full text is in the copy Layla Haddad sent you.').first()).toBeVisible();
  await expect(page.getByText(SHARE_QUOTE)).toHaveCount(0);
  expect(REFUSED).toContain(await trpcStatus(page.request, 'outgoing.list', { projectId: DEMO.project, view: 'outgoing' }, 'query'));

  // Shared with the team when it was marked as sent.
  await page.context().clearCookies();
  await signInAs(page, USERS.yousef.email, '/documents?view=sent');
  await expect(page.getByRole('list', { name: 'Sent' }).getByRole('listitem').filter({ hasText: M2 })).toBeVisible();

  // Not shared with the sponsor, and nothing of it for the vendor's representative.
  for (const who of ['omar', 'rami'] as const) {
    await page.context().clearCookies();
    await signInAs(page, USERS[who].email, '/documents?view=sent');
    await expect(page.getByText('Nothing sent to you yet')).toBeVisible();
    expect(await trpcStatus(page.request, 'outgoing.get', { projectId: DEMO.project, id: requestId }, 'query'), who).toBe(404);
  }
});

test('J3: only the managers see the contract’s dates; the client lists defects for their own side', async ({ page }) => {
  for (const who of ['yousef', 'omar'] as const) {
    await signInAs(page, USERS[who].email, '/commitments?view=dates');
    await expect(heading(page, 'Commitments')).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Contract dates' })).toHaveCount(0);
    expect(REFUSED, who).toContain(await trpcStatus(page.request, 'dates.view', { projectId: DEMO.project }, 'query'));
    await page.context().clearCookies();
  }
  for (const who of ['faris', 'salma', 'rami'] as const) {
    await signInAs(page, USERS[who].email, null);
    expect(REFUSED, who).toContain(await trpcStatus(page.request, 'dates.view', { projectId: DEMO.project }, 'query'));
    await page.context().clearCookies();
  }

  // A delivery the client representative finds wanting: they say what needs to change.
  await signInAs(page, USERS.layla.email, null);
  const taskId = (await planTasks(page.request)).get(INTEGRATION)!;
  const forTask = await trpc<{ rules: { id: string; clause: string | null }[] }>(page.request, 'acceptance.forTask', { taskId }, 'query');
  const d = await trpc<{ id: string; version: number }>(page.request, 'acceptance.deliver', { taskId, deliveredOn: '2027-03-10', reviewRuleId: forTask.rules.find((r) => r.clause === '7.1')!.id, payFactId: null }, 'mutation');
  await trpc(page.request, 'acceptance.share', { id: d.id, version: d.version }, 'mutation');
  await page.context().clearCookies();
  await signInAs(page, USERS.rami.email, null);
  expect(await trpc<unknown[]>(page.request, 'acceptance.waiting', { projectId: DEMO.project }, 'query')).toEqual([]);
  await page.context().clearCookies();
  await signInAs(page, USERS.salma.email, '/overview');
  const waiting = page.getByRole('region', { name: 'Waiting for your answer' });
  await waiting.getByRole('button', { name: `List defects: ${INTEGRATION}` }).click();
  const defects = page.getByRole('dialog', { name: `List defects in ${INTEGRATION}` });
  await defects.getByRole('button', { name: 'Send your answer' }).click();
  await expect(defects.getByRole('alert').filter({ hasText: 'Say what needs to change.' })).toBeVisible();
  await defects.getByRole('textbox', { name: 'What needs to change' }).fill('Two interfaces fail their tests.');
  await defects.getByRole('button', { name: 'Send your answer' }).click();
  await expect(waiting.getByText('Thank you. Your answer is recorded, and the project team can see it.')).toBeVisible();

  await page.context().clearCookies();
  await signInAs(page, USERS.hana.email, null);
  const panel = await openTask(page, INTEGRATION);
  await expect(panel.getByText('Defects listed', { exact: true })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Delivered again' })).toBeVisible();
});

test('J3: the project manager prepares a payment request for an event, with the day it happened', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/commitments?view=dates');
  await page.getByRole('button', { name: 'Prepare the payment request: Signature' }).click();
  const sheet = page.getByRole('dialog', { name: 'Prepare the payment request for Signature' });
  await expect(sheet.getByRole('button', { name: 'Prepare' })).toBeDisabled();
  await sheet.getByRole('textbox', { name: 'It happened on' }).fill('2027-03-11');
  await expect(sheet.getByText('That day hasn’t come yet. Enter a date no later than today.')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Prepare' })).toBeDisabled();
  await sheet.getByRole('textbox', { name: 'It happened on' }).fill('2027-01-10');
  await sheet.getByRole('textbox', { name: 'What happened' }).fill('The agreement was signed.');
  await sheet.getByRole('button', { name: 'Prepare' }).click();
  await expect(page.getByText('The payment request is composed.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open the payment request: Signature' })).toBeVisible();
  await page.getByRole('button', { name: 'Open the payment request: Signature' }).click();
  await expect(page.getByText('Payment request 2').first()).toBeVisible();
  await expect(page.getByText('SAR 480,000.00').first()).toBeVisible();
  await expect(page.getByText('The agreement was signed.').first()).toBeVisible();
});

test('the contract’s dates and a payment request read right to left in Arabic', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  await signInAs(page, USERS.layla.email, '/commitments?view=dates');
  await expect(heading(page, 'الالتزامات')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('radio', { name: 'مواعيد العقد', checked: true })).toBeVisible();
  await expect(region(page, 'المواعيد القادمة')).toBeVisible();
  await expect(region(page, 'سارٍ دائمًا')).toBeVisible();
  await page.goto(`/documents/outgoing/${requestId}`);
  await expect(page.getByText('طلب دفعة رقم 1').first()).toBeVisible();
  // The app keeps the language on the account; the projects after this one read in English.
  await setLanguage(page.request, 'en');
});
