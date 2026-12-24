import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isolate } from '@almodeer/i18n';
import { expect, test, type Page } from '@playwright/test';
import { anotherDay, asked, chooseDay, more, option } from './decision-pages';
import { DEMO, USERS, confirmDates, expectPage, heading, openFromSidebar, openSpace, setIssue, setLanguage, setUpContract, signInAs, trpc, trpcRefusal, zipEntry } from './helpers';

/**
 * Step 3b, the budget, the decision log and the change log (docs/spaces-and-registers.md section
 * 18.3). R5: Plan → Budget reads its sentence from the seed's lines and costs; Hana imports finance's
 * file, leaves out the row that matches no line, and undoes the import as one change. R6: three
 * client requests, read by Deputy's hand-written answers, decided by the project manager, the change
 * among them approved, downloaded, sent and signed, and the change log's sentence counting them. R7:
 * the seeded decision looked back on, with its lesson; the hosting question written down with Deputy's
 * options and decided; open decisions on Run → Decisions and counted on Today; the two reporting
 * rhythms decided from the three options code words, and the issue settled with that decision; a
 * will-miss check-in become a slip decision, its date moved; and a risk raised from a consequence,
 * drafted and confirmed. Each step is the
 * role's own: the co-manager records and prepares; only the project manager decides, approves and
 * sends; the sponsor, a team member and the client read no budget, and a vendor no decision.
 *
 * The file runs after the contract's journeys (the third "journeys" project in playwright.config.ts),
 * once the reading, its facts and the contract's dates exist; on its own, its setup makes them
 * first. Every date and amount is computed by the server from the pinned day, 10 March 2027.
 */
test.describe.configure({ mode: 'serial' });

const here = path.dirname(fileURLToPath(import.meta.url));
const FINANCE = path.resolve(here, '../fixtures/finance-costs.xlsx');
/**
 * The seed's lines and costs, and the work done once the solution design document is written: Design at
 * 65% by the Schedule's duration-weighted roll-up (10 days at 100%, 15 at 100%, 15 at 50%, 10 at 0%), SAR
 * 312,000.00, and Start-up's SAR 120,000.00. On the seed as it stands, with the document at 60%, the work
 * is worth SAR 374,400.00 (docs/spaces-and-registers.md section 18.1).
 */
const BUDGET_SENTENCE = 'SAR 406,500.00 spent of SAR 3,600,000.00, for work worth SAR 432,000.00 by the budget.';
const IMPORTED_SENTENCE = 'SAR 470,500.00 spent of SAR 3,600,000.00, for work worth SAR 432,000.00 by the budget.';
/** The demo's three client requests, as the Deputy fixtures read them (fixtures/demo-decisions.ts). */
const TRAINING = 'Please train 60 of our staff as trainers before go-live.';
const PHARMACY = 'Connect the portal to our pharmacy stock system so patients can see if a medicine is available.';
const RENEWALS = 'Patients should be able to request prescription renewals from the app.';
const SEEDED = 'How do we run the client’s design review?';
const HOSTING = 'Which hosting company runs the production environment?';
const HOSTING_TASK = 'Production environment ready';
/** The reading's open issue Deputy cites for the hosting decision; the reading journey settled it, so R7 reopens it (docs/living-plans.md J1). */
const HOSTING_ISSUE = 'No date for approving the hosting company';
const REFUSED = { status: 403, message: 'notAllowed' };

let trainingId = '';
let hostingId = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  // The reading, its facts, "About the contract" and the contract's rules, among them 10.1's ten working days to assess a request.
  await setUpContract(page.request);
  await confirmDates(page.request);
  // The solution design document is written, as journey J2 marks it before the contract's delivery; on its own, this file marks it here.
  type Task = { id: string; name: string; version: number; status: string };
  const sdd = (await trpc<{ tasks: Task[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((t) => t.name === 'Write the solution design document')!;
  if (sdd.status !== 'done') {
    await trpc(page.request, 'plan.setProgressMany', { projectId: DEMO.project, tasks: [{ taskId: sdd.id, version: sdd.version, status: 'done', percent: 100 }] }, 'mutation');
  }
  await ctx.close();
});

/** Signs out whoever is signed in on this page, then signs someone else in, reading in English. */
async function switchTo(page: Page, who: keyof typeof USERS, to: string | null) {
  await page.context().clearCookies();
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, 'en');
  if (to !== null) await page.goto(to);
}

const sentence = (page: Page) => page.getByTestId('budget-sentence');

test('R5: the budget, a finance import left out where it matches no line, and its undo as one change', async ({ page }) => {
  await switchTo(page, 'layla', '/plan/budget');
  await expect(heading(page, 'Budget')).toBeVisible();
  await expect(sentence(page)).toHaveText(BUDGET_SENTENCE);
  await expect(page.getByText('No line has spent more than its budget so far.')).toBeVisible();
  // The visual states its answer: the bars carry the sentence as their name.
  await expect(page.getByRole('group', { name: `Budget against work done ${BUDGET_SENTENCE}`, exact: true })).toBeVisible();

  await switchTo(page, 'hana', '/today');
  await openFromSidebar(page, 'Plan', 'Budget');
  await expect(sentence(page)).toHaveText(BUDGET_SENTENCE);
  await page.getByRole('button', { name: 'Import costs', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Import costs from finance' });
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: 'Choose a file', exact: true }).click();
  await (await chooser).setFiles(FINANCE);
  // The columns are matched from the headings; the Travel row matches no line, and nothing imports until it is decided.
  await expect(sheet.getByTestId('import-counts')).toHaveText('Reads 2 rows and keeps 1.');
  await expect(sheet.getByText('Line: Build and integrate')).toBeVisible();
  await expect(sheet.getByText('“Travel” matches no line')).toBeVisible();
  await expect(sheet.getByText('1 row matches no line. Give it a line or leave it out.')).toBeVisible();
  const importOne = sheet.getByRole('button', { name: 'Import 1 cost', exact: true });
  await expect(importOne).toBeDisabled();
  await sheet.getByRole('radiogroup', { name: 'Line for this row' }).getByRole('radio', { name: 'Leave it out', exact: true }).click();
  await expect(importOne).toBeEnabled();
  await importOne.click();
  await expect(page.getByText('Imported 1 cost.')).toBeVisible();
  await expect(sheet).toBeHidden();
  await expect(sentence(page)).toHaveText(IMPORTED_SENTENCE);

  // The ledger shows the imported cost under its line, by line and never by person, and the import as one row to undo.
  await page.getByRole('radiogroup', { name: 'Budget' }).getByRole('radio', { name: 'Costs', exact: true }).click();
  await expect(page.getByText('Costs are by line, never by person.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Developer tools and licences/ })).toHaveCount(0);
  await expect(page.getByText('Developer tools and licences')).toBeVisible();
  await expect(page.getByText('Site visit to Qamar')).toHaveCount(0);
  const imported = page.getByRole('button', { name: new RegExp(`^${isolate('finance-costs.xlsx')}: kept 1 of 2 rows, SAR 64,000\\.00`) });
  await expect(imported).toBeVisible();
  await imported.click();
  const undo = page.getByRole('dialog', { name: `Undo the import of ${isolate('finance-costs.xlsx')}` });
  await expect(undo.getByText('Its 1 costs are removed as one change. The file can be imported again.')).toBeVisible();
  await undo.getByRole('button', { name: 'Undo the import', exact: true }).click();
  await expect(page.getByText('The import was undone.')).toBeVisible();
  await expect(page.getByText('Developer tools and licences')).toHaveCount(0);
  await page.getByRole('radiogroup', { name: 'Budget' }).getByRole('radio', { name: 'Lines', exact: true }).click();
  await expect(sentence(page)).toHaveText(BUDGET_SENTENCE);

  // Omar, the sponsor, is offered no Budget; Omar, Yousef and Salma are refused the lines and costs.
  await switchTo(page, 'omar', '/today');
  await openSpace(page, 'Plan');
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Schedule', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Budget', exact: true })).toHaveCount(0);
  for (const who of ['omar', 'yousef', 'salma'] as const) {
    await switchTo(page, who, null);
    expect(await trpcRefusal(page.request, 'budget.page', { projectId: DEMO.project }, 'query'), who).toEqual(REFUSED);
    expect(await trpcRefusal(page.request, 'budget.lines', { projectId: DEMO.project }, 'query'), who).toEqual(REFUSED);
    expect(await trpcRefusal(page.request, 'budget.exportLink', { projectId: DEMO.project, format: 'xlsx', language: 'en' }, 'mutation'), who).toEqual(REFUSED);
  }
});

type ChangePage = {
  request: { id: string; label: string; status: string; assessBy: string | null };
  currentDecisionId: string | null;
  decisions: { id: string; version: number; status: string }[];
  reading: { reading: string; relied: { clauseRef: string | null }[]; handWritten: boolean } | null;
  deputy: { running: boolean };
};

/** A request's page as the managers read it, once Deputy's reading is in. */
async function readRequest(page: Page, id: string): Promise<ChangePage> {
  const get = () => trpc<ChangePage>(page.request, 'changes.get', { projectId: DEMO.project, id }, 'query');
  await expect.poll(async () => (await get()).reading?.reading ?? null, { timeout: 60_000, intervals: [500] }).not.toBeNull();
  return get();
}

test('R6: a client request read as a change, decided, approved, sent and signed; and the change log counting three', async ({ page }) => {
  await switchTo(page, 'hana', '/today');
  await openFromSidebar(page, 'Plan', 'Scope and quality');
  await expect(heading(page, 'Scope and quality')).toBeVisible();
  // The change log is Scope and quality's Changes view; the page opens on its deliverables.
  await page.getByRole('radiogroup', { name: 'Views' }).getByRole('radio', { name: 'Changes', exact: true }).click();
  await expect(page.getByText('No client request recorded.')).toBeVisible();
  await page.getByRole('button', { name: 'Record a client request', exact: true }).click();
  const record = page.getByRole('dialog', { name: 'Record a client request' });
  await record.getByRole('textbox', { name: 'The request, as received' }).fill(TRAINING);
  await record.getByRole('textbox', { name: 'Received on' }).fill('2027-03-10');
  await record.getByRole('checkbox', { name: USERS.salma.name }).click();
  await record.getByRole('button', { name: 'Record a client request', exact: true }).click();
  await expect(page.getByText('Recorded as CR1.')).toBeVisible();

  // The request's page opens, titled with the request. Code sets the date to assess it by from clause 10.1: ten working days from 10 March 2027.
  await expect(heading(page, TRAINING)).toBeVisible();
  await expect(page.getByText('Being assessed').first()).toBeVisible();
  await expect(page.getByText(`24 March 2027 · Set by clause 10.1: ${isolate('Assess a requested change')}`).first()).toBeVisible();
  // Deputy's hand-written reading: a change, relying on clauses 2.3 and 2.4, labelled as a test answer.
  await expect(page.getByText('Deputy reads this as a change')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Hand-written test answer').first()).toBeVisible();
  await expect(page.getByText('train up to forty (40) Client staff as trainers before Go-live', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('is outside the scope of this Agreement and may be added only through clause 10', { exact: false }).first()).toBeVisible();
  // The co-manager records and prepares; only the project manager decides.
  await expect(page.getByRole('button', { name: 'Decide', exact: true })).toHaveCount(0);
  await expect(page.getByText('Only the project manager decides. You can prepare the options.')).toBeVisible();
  trainingId = page.url().split('/').pop()!;
  const prepared = await readRequest(page, trainingId);
  expect(prepared.reading).toMatchObject({ reading: 'change', handWritten: true });
  expect(prepared.reading!.relied.map((q) => q.clauseRef)).toEqual(['2.3', '2.4']);
  const decisionId = prepared.currentDecisionId!;
  expect(
    await trpcRefusal(page.request, 'decisions.decide', { id: decisionId, version: prepared.decisions.at(-1)!.version, optionId: 'change', reason: 'A co-manager tries.', agreedWith: [], lookBackOn: null, language: 'en' }, 'mutation'),
  ).toEqual(REFUSED);

  // The pharmacy and renewals requests, recorded by Hana through the same calls the sheet makes.
  for (const text of [PHARMACY, RENEWALS]) {
    await trpc(page.request, 'changes.record', { projectId: DEMO.project, request: text, receivedOn: '2027-03-10', fromPersonId: null, origin: 'client', language: 'en' }, 'mutation');
  }
  const log = await trpc<{ log: { id: string; label: string; request: string }[] }>(page.request, 'changes.list', { projectId: DEMO.project }, 'query');
  const byText = new Map(log.log.map((r) => [r.request, r]));
  expect([TRAINING, PHARMACY, RENEWALS].map((x) => byText.get(x)?.label)).toEqual(['CR1', 'CR2', 'CR3']);

  // Layla decides the training request as a change, with a reason.
  await switchTo(page, 'layla', `/plan/scope/changes/${trainingId}`);
  await expect(heading(page, TRAINING)).toBeVisible();
  await page.getByRole('button', { name: 'Decide', exact: true }).click();
  const decide = page.getByRole('dialog', { name: 'Decide: CR1' });
  await decide.getByRole('radio', { name: /^Treat it as a change/ }).click();
  await decide.getByRole('textbox', { name: 'Reason' }).fill('Clause 2.3 covers forty trainers; twenty more is new work under clause 10.');
  await decide.getByRole('button', { name: 'Decide', exact: true }).click();
  await expect(page.getByText('Decided.')).toBeVisible();
  await expect(page.getByText('Change drafted').first()).toBeVisible();

  // The change request is composed at once, and waits for its three effects before approval.
  await expect(page.getByText('Before approval, write: its effect on scope, its effect on dates, its effect on the fee.')).toBeVisible();
  await page.getByRole('button', { name: 'Complete the change request', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Complete the change request' });
  await expect(edit.getByRole('textbox', { name: 'The change' })).toHaveValue(/Training 60 Client staff as trainers before go-live/);
  await edit.getByRole('textbox', { name: 'Effect on scope' }).fill('Twenty more Client staff trained as trainers, in a second round.');
  await edit.getByRole('textbox', { name: 'Effect on dates' }).fill('The second round ends before go-live. No contract date moves.');
  await edit.getByRole('textbox', { name: 'Effect on the fee' }).fill('SAR 96,000.00, excluding VAT.');
  await edit.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText(/^Before approval, write/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Approved.')).toBeVisible();

  // Downloaded in Word, it holds the change and its effects as approved.
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download as Word', exact: true }).click();
  const download = await file;
  expect(download.suggestedFilename()).toMatch(/\.docx$/);
  const xml = zipEntry(await readFile((await download.path())!), 'word/document.xml')!;
  expect(xml).toContain('Training 60 Client staff as trainers before go-live');
  expect(xml).toContain('SAR 96,000.00, excluding VAT.');

  await page.getByRole('button', { name: 'Mark as sent', exact: true }).click();
  const sent = page.getByRole('dialog', { name: /^Mark “Change request/ });
  await sent.getByRole('textbox', { name: 'Sent on' }).fill('2027-03-10');
  await sent.getByRole('button', { name: 'Mark as sent', exact: true }).click();
  await expect(page.getByText('Change sent').first()).toBeVisible();
  await page.getByRole('button', { name: 'Record the client’s answer', exact: true }).click();
  const answer = page.getByRole('dialog', { name: 'Record the client’s answer' });
  await answer.getByRole('radio', { name: 'Signed', exact: true }).click();
  await answer.getByRole('textbox', { name: 'On' }).fill('2027-03-10');
  await answer.getByRole('button', { name: 'Record the client’s answer', exact: true }).click();
  await expect(page.getByText('Change signed').first()).toBeVisible();

  // The pharmacy request reads as unclear and is logged as "Ask the client first"; the renewals request reads as in scope.
  for (const [text, reading, option, reason] of [
    [PHARMACY, 'Deputy reads this as unclear', /^Ask the client first/, 'Annex A is not among the documents; Qamar confirms which interfaces it lists.'],
    [RENEWALS, 'Deputy reads this as in scope', /^Treat it as in scope/, 'Clause 2.1 includes prescription renewal requests.'],
  ] as const) {
    const row = byText.get(text)!;
    await page.goto(`/plan/scope/changes/${row.id}`);
    await expect(heading(page, text)).toBeVisible();
    await expect(page.getByText(reading)).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Decide', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: `Decide: ${row.label}` });
    await sheet.getByRole('radio', { name: option }).click();
    await sheet.getByRole('textbox', { name: 'Reason' }).fill(reason);
    await sheet.getByRole('button', { name: 'Decide', exact: true }).click();
    await expect(page.getByText('Decided.')).toBeVisible();
  }
  await expect(page.getByText('In scope').first()).toBeVisible();

  await page.getByRole('button', { name: 'Changes', exact: true }).click();
  await expect(page.getByTestId('changes-sentence')).toHaveText('3 client requests: 1 in scope, 1 waiting for the client, 1 change signed.');
  const list = page.getByRole('list', { name: 'Change log' });
  for (const [text, line] of [
    [TRAINING, 'CR1 · Change signed'],
    [PHARMACY, 'CR2 · Waiting for the client'],
    [RENEWALS, 'CR3 · In scope'],
  ] as const) {
    await expect(list.getByRole('link').filter({ hasText: text })).toContainText(line);
  }
  // The visual names its answer: each part of the bar with its count.
  await expect(page.getByRole('img', { name: /^3 client requests/ }).or(page.getByRole('group', { name: /^3 client requests/ })).first()).toBeVisible();

  // The client reads no request, and the team no change log.
  await switchTo(page, 'salma', null);
  expect(await trpcRefusal(page.request, 'changes.list', { projectId: DEMO.project }, 'query')).toEqual(REFUSED);
  await switchTo(page, 'yousef', null);
  expect(await trpcRefusal(page.request, 'changes.list', { projectId: DEMO.project }, 'query')).toEqual(REFUSED);
});

test('R7: looking back on the seeded decision, the hosting decision with Deputy’s options, and who reads it', async ({ page }) => {
  await switchTo(page, 'layla', '/today');
  // Today asks how it turned out, in one press, and opens the decision itself for a note beside the answer.
  const lookBack = page.getByRole('main').getByRole('region', { name: 'Look back on a decision' });
  await expect(lookBack.getByRole('group', { name: 'How did it turn out?' }).getByRole('button')).toHaveText(['As expected', 'Better', 'Worse', 'Mixed']);
  await lookBack.getByRole('link', { name: SEEDED, exact: true }).click();
  await expect(asked(page, SEEDED)).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByText('One review workshop with the client').first()).toBeVisible();
  await expect(main.getByText('A workshop gathers all comments in one sitting, inside the ten working days clause 7.1 allows.')).toBeVisible();
  await expect(main.getByRole('heading', { name: 'Since then', exact: true })).toBeVisible();
  await main.getByRole('group', { name: 'How did it turn out?' }).getByRole('button', { name: 'Worse', exact: true }).click();
  await main.getByRole('textbox', { name: 'What happened?' }).fill('Comments kept arriving after the workshop, by email.');
  await main.getByRole('button', { name: 'Record it', exact: true }).click();
  await expect(main.getByText('It turned out worse than expected', { exact: true })).toBeVisible();
  // A lesson is drafted from the outcome, and counts only once a manager confirms it.
  await expect(main.getByText(/^Drafted from how it turned out\./)).toBeVisible();
  type Lessons = { entries: { id: string }[]; drafts: { id: string }[] };
  const lessons = () => trpc<Lessons>(page.request, 'registers.entries', { projectId: DEMO.project, view: 'lessons' }, 'query');
  expect((await lessons()).entries).toHaveLength(0);
  await main.getByRole('button', { name: 'Confirm the lesson', exact: true }).click();
  await expect(main.getByRole('link', { name: 'Open the lesson', exact: true })).toBeVisible();
  expect((await lessons()).entries).toHaveLength(1);

  // The hosting decision: written down on Run → Decisions, for its task, involving Yousef.
  await reopenHostingIssue(page);
  await page.goto('/run/decisions');
  await expectPage(page, 'Decisions');
  await main.getByRole('button', { name: 'A question to decide', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'A question to decide' });
  await sheet.getByRole('textbox', { name: 'What has to be decided?' }).fill(HOSTING);
  await anotherDay(sheet, 'By when?', '2027-03-15');
  await sheet.getByRole('button', { name: 'What it is about', exact: true }).click();
  await sheet.getByRole('button', { name: /^A task or a milestone/ }).click();
  await page.getByRole('menuitemradio', { name: HOSTING_TASK, exact: true }).click();
  await sheet.getByRole('button', { name: 'Background, and who to ask', exact: true }).click();
  // The first few of our people are in sight, and the rest are a press away.
  const asks = sheet.getByRole('group', { name: 'Who to ask' });
  await asks.getByRole('button', { name: 'Someone else', exact: true }).click();
  await page.getByRole('menuitem', { name: USERS.yousef.name, exact: true }).click();
  await expect(asks.getByRole('button', { name: USERS.yousef.name, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('button', { name: 'Add the question', exact: true }).click();
  await expect(asked(page, HOSTING)).toBeVisible();
  hostingId = page.url().split('/').pop()!;
  await expect(main.getByText('There is nothing to choose between yet.')).toBeVisible();

  // Deputy lists three options with their consequences and the question worth asking first, and recommends none.
  await main.getByRole('button', { name: 'Ask Deputy for options', exact: true }).click();
  await expect(option(page, /^Wait for Qamar’s written approval of Bayan Hosting/)).toBeVisible({ timeout: 60_000 });
  await expect(option(page, /^Start the environment with Bayan Hosting now/)).toBeVisible();
  await expect(option(page, /^Line up a second hosting company/)).toBeVisible();
  await expect(main.getByText(/^From Deputy\./)).toHaveCount(3);
  await expect(main.getByText('Has the Client already approved Bayan Hosting in writing?')).toBeVisible();
  await expect(main.getByText(/Deputy never recommends an option/)).toBeVisible();
  await expect(page.getByText('Hand-written test answer').first()).toBeVisible();

  // Open, it has its own part on Today with the day it is needed by, and stands in Run → Decisions, each opening its page.
  await page.goto('/today');
  const toMake = page.getByRole('main').getByRole('region', { name: 'A decision to make' }).filter({ hasText: HOSTING });
  await expect(toMake).toContainText('Decide by 15 March');
  await toMake.getByRole('link', { name: 'Open the decision', exact: true }).click();
  await expect(asked(page, HOSTING)).toBeVisible();
  await page.goto('/run/decisions');
  await expectPage(page, 'Decisions');
  await main.getByRole('list', { name: 'To decide', exact: true }).getByRole('link', { name: HOSTING }).click();
  await expect(asked(page, HOSTING)).toBeVisible();

  // Hana prepares but does not decide.
  await switchTo(page, 'hana', `/run/decisions/${hostingId}`);
  await expect(asked(page, HOSTING)).toBeVisible();
  await expect(main.getByText('Only the project manager decides. You can prepare the options.')).toBeVisible();
  await expect(main.getByRole('button', { name: 'Record the decision', exact: true })).toHaveCount(0);

  await switchTo(page, 'layla', `/run/decisions/${hostingId}`);
  await option(page, /^Wait for Qamar’s written approval of Bayan Hosting/).click();
  await main.getByRole('textbox', { name: 'Why?' }).fill('The hosting company needs the Client’s written approval before production data moves.');
  await anotherDay(main, 'Look back on it', '2027-04-15');
  await main.getByRole('button', { name: 'Record the decision', exact: true }).click();
  await expect(main.getByText(/^Decided on 10\sMarch$/)).toBeVisible();
  await expect(main.getByText('The hosting company needs the Client’s written approval before production data moves.')).toBeVisible();
  await expect(main.getByRole('heading', { name: 'Since then', exact: true })).toBeVisible();
  await expect(main.getByText(HOSTING_TASK, { exact: true })).toBeVisible();

  // Yousef, who is involved, reads it; Rami, of the hosting company, reads no decision.
  await switchTo(page, 'yousef', '/plan/decisions');
  await main.getByRole('list', { name: 'Decided', exact: true }).getByRole('link', { name: HOSTING }).click();
  await expect(asked(page, HOSTING)).toBeVisible();
  await expect(main.getByRole('button', { name: 'Record the decision', exact: true })).toHaveCount(0);
  await switchTo(page, 'rami', null);
  const rami = await trpc<{ decisions: unknown[] }>(page.request, 'decisions.list', { projectId: DEMO.project }, 'query');
  expect(rami.decisions).toEqual([]);
  expect((await trpcRefusal(page.request, 'decisions.get', { projectId: DEMO.project, id: hostingId }, 'query')).status).toBe(404);
});

const RHYTHMS = 'Two reporting rhythms';
/** A milestone Yousef owns, owed to the client by Annex B, M3: its owner says it will miss. */
const M3 = 'Integration complete';
const slipName = new RegExp(`^[\\u2068]?${M3}[\\u2069]? will miss its date\\. What now\\?`);

test('R7, continued: the rhythms decided from the options code words, a slip from a will-miss check-in, and a risk raised from a consequence', async ({ page }) => {
  // The reading journey settled the rhythms issue; J7 decides it, so it is opened again first (docs/living-plans.md J1).
  await switchTo(page, 'layla', null);
  await setIssue(page.request, RHYTHMS, 'open');
  await page.goto('/plan/documents/review?tab=issues');
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: RHYTHMS }) });
  await card.getByRole('button', { name: 'Decide this issue', exact: true }).click();
  const main = page.getByRole('main');
  await expect(asked(page, RHYTHMS)).toBeVisible();
  // Three options worded by code, each citing both clauses, none of them Deputy's.
  await expect(main.getByText('Worded by Almodeer. Cites: clause 6.2; clause B.3', { exact: true })).toHaveCount(3);
  await expect(option(page, /^One report every two weeks\./)).toBeVisible();
  await expect(option(page, /^One report each month\./)).toBeVisible();
  await expect(option(page, /^Keep both: a written report every two weeks/)).toBeVisible();
  await expect(main.getByRole('button', { name: 'Ask Deputy for options' })).toBeVisible();
  await option(page, /^One report every two weeks\./).click();
  await main.getByRole('textbox', { name: 'Why?' }).fill('One report every two weeks serves the steering committee too, once Qamar agrees.');
  await main.getByRole('button', { name: 'Record the decision', exact: true }).click();
  await expect(main.getByText(/^Decided on 10\sMarch$/)).toBeVisible();
  // Code fills in the resolution; the manager reads it and settles the issue.
  await main.getByRole('button', { name: 'Settle it with this decision', exact: true }).click();
  const settle = page.getByRole('dialog', { name: 'Settle the issue' });
  await expect(settle).toContainText(RHYTHMS);
  await expect(settle.getByRole('textbox', { name: 'How it was settled' })).toHaveValue(/^Decided on 10 March 2027: One report every two weeks\. One report every two weeks serves/);
  await settle.getByRole('button', { name: 'Settle the issue', exact: true }).click();
  await expect(settle).toHaveCount(0);
  await expect(main.getByRole('list', { name: 'The issue it settles' })).toContainText('Settled in the reading review');
  type Finding = { title: string; status: string; note: string | null };
  const settled = (await trpc<Finding[]>(page.request, 'reading.findings', { projectId: DEMO.project }, 'query')).find((f) => f.title === RHYTHMS)!;
  expect(settled).toMatchObject({ status: 'resolved', note: expect.stringMatching(/^Decided on 10 March 2027: One report every two weeks\./) });

  // Yousef says Integration complete will miss its date; opening Today opens the slip decision, which the part about it opens.
  // Opening the app as Yousef also clears the answers it kept for Layla, so their Today reads afresh.
  await switchTo(page, 'yousef', '/today');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  type Mine = { myPersonId: string; commitments: { taskId: string; name: string }[] };
  const mine = await trpc<Mine>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
  const m3 = mine.commitments.find((c) => c.name === M3)!;
  await trpc(page.request, 'commitments.checkIn', { projectId: DEMO.project, taskId: m3.taskId, personId: mine.myPersonId, confidence: 'will_miss' }, 'mutation');
  await switchTo(page, 'layla', '/today');
  // Once the slip is open, its part on Today opens the decision, not the task.
  const willMiss = page.getByRole('main').getByRole('region', { name: 'A task will miss its date' }).filter({ hasText: M3 });
  await willMiss.getByRole('link', { name: 'Open the decision', exact: true }).click();
  await expect(asked(page, slipName)).toBeVisible();
  const slipId = page.url().split('/').pop()!;
  await expect(main.getByText(/^Yousef Karim said on 10\sMarch that it will miss its date\.$/)).toBeVisible();
  await expect(main.getByText('Its deadline is 30 April 2027 (Annex B, M3).')).toBeVisible();
  await expect(main.getByText(/^(It is|It is not) on the critical path\.$/)).toBeVisible();
  for (const way of [/^Move the date/, /^Change the plan/, /^Accept the slip/]) await expect(option(page, way)).toBeVisible();
  await expect(main.getByRole('button', { name: 'Ask Deputy for options' })).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'Another option' })).toHaveCount(0);

  // Hana prepares; only Layla decides, and moving the date takes the new date.
  await switchTo(page, 'hana', `/run/decisions/${slipId}`);
  await expect(asked(page, slipName)).toBeVisible();
  const record = main.getByRole('button', { name: 'Record the decision', exact: true });
  await expect(record).toHaveCount(0);
  await switchTo(page, 'layla', `/run/decisions/${slipId}`);
  await option(page, /^Move the date/).click();
  await main.getByRole('textbox', { name: 'Why?' }).fill('The interface specification of the hospital information system is two weeks late.');
  await record.click();
  await expect(main.getByText('Write the new date first.')).toBeVisible();
  await chooseDay(main, 'The new date', '2027-05-14');
  await record.click();
  await expect(main.getByText(/^Decided on 10\sMarch$/)).toBeVisible();
  await expect(main.getByText(/The new date is 14\sMay\./)).toBeVisible();
  await expect(main.getByText(/^Look back on it on 15\sMay$/)).toBeVisible();
  // Its owner reads it.
  await switchTo(page, 'yousef', `/plan/decisions/${slipId}`);
  await expect(asked(page, slipName)).toBeVisible();

  // A risk raised from what the hosting decision leads to is a draft until a manager confirms it.
  await switchTo(page, 'layla', `/run/decisions/${hostingId}`);
  await expect(asked(page, HOSTING)).toBeVisible();
  await more(page, 'Raise a risk from it');
  const raise = page.getByRole('dialog', { name: 'Raise a risk from it' });
  await expect(raise.getByRole('textbox', { name: 'The risk' })).toHaveValue('Work on the production environment starts once the Client approves the hosting company in writing.');
  await raise.getByRole('textbox', { name: 'The risk' }).fill('The production environment starts late while the hosting company waits for written approval.');
  await raise.getByRole('button', { name: 'Draft the risk', exact: true }).click();
  await expect(raise).toHaveCount(0);
  const raised = main.getByRole('list', { name: 'Risks raised from it' });
  await expect(raised).toContainText('The production environment starts late while the hosting company waits for written approval.');
  await expect(raised).toContainText('To confirm');
  type Risks = { entries: { title: string; label: string | null }[]; drafts: { title: string; fields: { effect: string | null } }[] };
  const risks = () => trpc<Risks>(page.request, 'registers.entries', { projectId: DEMO.project, view: 'risks' }, 'query');
  expect((await risks()).drafts.find((r) => r.title.startsWith('The production environment starts late'))!.fields.effect).toBe(
    'Work on the production environment starts once the Client approves the hosting company in writing.',
  );
  await raised.getByRole('button', { name: /^Confirm it/ }).click();
  await expect(raised.getByText(/^R\d+$/)).toBeVisible();
  expect((await risks()).entries.some((r) => r.title.startsWith('The production environment starts late'))).toBe(true);
});

/** The reading journey settled every issue; Deputy cites the hosting issue only while it is open. */
async function reopenHostingIssue(page: Page) {
  await setIssue(page.request, HOSTING_ISSUE, 'open');
}
