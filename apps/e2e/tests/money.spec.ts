import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { asHeading } from '@almodeer/i18n';
import { anotherDay, asked, chooseDay, more, option } from './decision-pages';
import { DEMO, USERS, answerTo, confirmDates, darkTile, drawn, expectPage, heading, managersOnly, needing, openFromSidebar, openSpace, setIssue, setLanguage, setUpContract, signInAs, trpc, trpcRefusal, zipEntry, expectDemo } from './helpers';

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
const BUDGET = { final: 'SAR 3,574,500', stands: '25,500 inside the budget', cost: 'SAR 3.57 million', against: 'If the rest is on budget. SAR 25,500 inside the budget', extra: 'No line has cost more than its work is worth', drawn: 'The budget, SAR 3,600,000, cut by its lines. SAR 3,574,500 if the rest is on budget.' };
/** With SAR 64,000 of tools on Build and integrate, whose work hasn't started, each riyal of work has cost more than it is worth. */
const IMPORTED = { final: 'SAR 3,920,833', stands: '320,833 over the budget', cost: 'SAR 3.92 million', against: 'If costs carry on as they have so far. SAR 320,833 over the budget', extra: 'The extra so far is all in Build and integrate', drawn: 'The budget, SAR 3,600,000, cut by its lines. SAR 3,638,500 if the rest is on budget. SAR 3,920,833 if costs carry on as they have so far.' };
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
  // Off the app first: an open page loads itself again once somebody else is signed in, which would break off the way to the next one.
  if (to !== null) await page.goto('about:blank');
  await page.context().clearCookies();
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, 'en');
  if (to !== null) await page.goto(to);
}

/** What the Budget page says: where the cost ends and how that stands to the budget. */
async function expectBudget(page: Page, { final, stands }: typeof BUDGET) {
  await expect(heading(page, 'Budget')).toBeVisible();
  await expect(page.getByText(final, { exact: true })).toBeVisible();
  // What goes over the budget is the heading of the page's first tile, and nothing says it again. What stays inside it is a line under the final cost.
  const [sum, ...words] = stands.split(' ');
  if (stands.endsWith('over the budget')) {
    await expect(page.getByRole('heading', { level: 2, name: new RegExp(`${sum}\\s*${words.join(' ')}`) })).toBeVisible();
    await expect(page.getByRole('main').getByText(sum!)).toHaveCount(1);
  } else await expect(page.getByText(stands, { exact: true })).toBeVisible();
}

/** The page behind the final cost: the same in its first line, where the extra is, and the whole of it drawn. Then back to Budget. */
async function expectForecast(page: Page, { cost, against, extra, drawn }: typeof BUDGET) {
  await page.getByRole('link', { name: 'Open the forecast', exact: true }).click();
  await expect(heading(page, 'Final cost')).toBeVisible();
  await expect(page.getByRole('main').getByText(cost, { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('main').getByText(`${cost} · ${against}`, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: extra, exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: drawn, exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Back to Budget', exact: true }).click();
  await expect(heading(page, 'Budget')).toBeVisible();
}

test('R5: the budget, a finance import left out where it matches no line, and its undo as one change', async ({ page }) => {
  await switchTo(page, 'layla', '/plan/budget');
  await expectBudget(page, BUDGET);
  await expectForecast(page, BUDGET);
  // Every line stands once with what is spent of it, and what is left of all of them; the full table has the rest.
  await expect(page.getByRole('button', { name: /^Design/ })).toHaveText(/288,000 of 480,000/);
  await expect(page.getByText(/3,193,500 is left in all\./)).toBeVisible();
  await page.getByRole('link', { name: 'Full table', exact: true }).click();
  await expect(page.getByRole('table', { name: 'Seven lines' }).getByRole('row', { name: /^Design/ })).toHaveText(/480,000.*288,000.*192,000/);
  await expect(page.getByRole('table', { name: 'Seven lines' }).getByRole('row', { name: /^Total/ })).toHaveText(/3,600,000.*406,500.*3,193,500/);

  await switchTo(page, 'hana', '/today');
  await openFromSidebar(page, 'Plan', 'Budget');
  await expectBudget(page, BUDGET);
  await page.getByRole('button', { name: 'Import costs', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Import costs from finance' });
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: 'Choose a file', exact: true }).click();
  await (await chooser).setFiles(FINANCE);
  // The columns are matched from the headings; the Travel row matches no line, and nothing imports until it is decided.
  await expect(sheet.getByText('Reads 2 rows and keeps 1.')).toBeVisible();
  await expect(sheet.getByRole('listitem').filter({ hasText: 'Developer tools and licences' }).getByText('Build and integrate', { exact: true })).toBeVisible();
  await expect(sheet.getByText(/“Travel” matches no line/)).toBeVisible();
  await expect(sheet.getByText('1 row matches no line. Give it a line or leave it out.')).toBeVisible();
  const importOne = sheet.getByRole('button', { name: 'Import 1 cost', exact: true });
  await expect(importOne).toBeDisabled();
  await sheet.getByRole('button', { name: /Line for this row$/ }).click();
  await page.getByRole('menuitemradio', { name: 'Leave it out', exact: true }).click();
  await expect(importOne).toBeEnabled();
  await importOne.click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('Imported 1 cost', { exact: true })).toBeVisible();
  await expectBudget(page, IMPORTED);
  await expectForecast(page, IMPORTED);

  // The imported cost stands in its month and opens from its name: its line and the file it came from, and nobody's name on the money.
  await page.getByRole('link', { name: 'Every cost, month by month', exact: true }).click();
  await expect(heading(page, 'Costs, month by month')).toBeVisible();
  await expect(page.getByText('Site visit to Qamar')).toHaveCount(0);
  const cost = page.getByRole('button', { name: /^Developer tools and licences/ });
  await cost.click();
  const opened = page.getByRole('dialog', { name: 'Developer tools and licences' });
  await expect(opened.getByText('SAR 64,000', { exact: true })).toBeVisible();
  await expect(opened.getByRole('button', { name: 'Build and integrate', exact: true })).toBeVisible();
  await expect(opened.getByText(/^Imported from finance-costs\.xlsx\./)).toBeVisible();
  await expect(opened.getByRole('button', { name: 'Remove the cost' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(opened).toBeHidden();
  await expect(cost).toBeFocused();

  // The import is kept as one change, and undone as one.
  await page.getByRole('button', { name: 'Import costs', exact: true }).click();
  await expect(sheet.getByText('1 of 2 rows kept, SAR 64,000')).toBeVisible();
  await sheet.getByRole('button', { name: 'Undo this import: finance-costs.xlsx', exact: true }).click();
  await expect(sheet.getByText('Its 1 costs are removed as one change. The file can be imported again.')).toBeVisible();
  await sheet.getByRole('button', { name: 'Undo the import', exact: true }).click();
  await expect(sheet.getByText('Imported before')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(cost).toHaveCount(0);
  await page.getByRole('link', { name: 'Back to Budget', exact: true }).click();
  await expectBudget(page, BUDGET);

  // Omar opens a link to it: he is told that it is for whoever manages the project, and no figure of it stands there.
  await switchTo(page, 'omar', '/plan/budget');
  await expect(managersOnly(page)).toBeVisible();
  await expect(page.getByRole('main').getByText('Budget', { exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByText(/SAR/)).toHaveCount(0);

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

type Line = { id: string; version: number; name: string; category: string | null; role: string | null; plannedMinor: string; taskId: string | null };
type Cost = { id: string; version: number; lineId: string; amountMinor: string; incurredOn: string; description: string; reference: string | null };

test('R5, two managers at once: a name put right leaves a colleague’s new amount alone, and an amount both changed is told before either is lost', async ({ browser }) => {
  const [layla, hana] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];
  await switchTo(layla, 'layla', '/plan/budget');
  await switchTo(hana, 'hana', null);
  const read = () => trpc<{ lines: Line[]; costs: Cost[] }>(hana.request, 'budget.page', { projectId: DEMO.project }, 'query');
  const line = async () => (await read()).lines.find(({ id }) => id === first.id)!;
  const first = (await read()).lines.find(({ name }) => name === 'Design')!;
  /** Hana changes the line from her own window: what she says of it, and the rest as it stands. */
  const hanaSets = async (to: Partial<Line>) => {
    const { id, version, name, category, role, plannedMinor, taskId } = { ...(await line()), ...to };
    await trpc(hana.request, 'budget.updateLine', { id, version, line: { name, category, role, plannedMinor, taskId } }, 'mutation');
  };
  /** Layla comes back to this window from another a while later, and the page is read again. */
  const comesBack = () =>
    layla.evaluate(() => {
      const now = Date.now.bind(Date);
      Date.now = () => now() + 60_000;
      window.dispatchEvent(new Event('visibilitychange'));
    });
  const opens = async (name: RegExp) => {
    await layla.getByRole('main').getByRole('button', { name }).first().click();
    await layla.getByRole('dialog').getByRole('button', { name: 'Change', exact: true }).click();
  };

  // Layla has the line open when Hana raises its budget. What Layla hasn't touched follows it, and what she puts right is all she changes.
  await opens(/^Design/);
  const form = layla.getByRole('dialog', { name: 'Edit the line' });
  await expect(form.getByRole('textbox', { name: 'Budget' })).toHaveValue('480,000');
  await hanaSets({ plannedMinor: '50000000' });
  await comesBack();
  await expect(form.getByRole('textbox', { name: 'Budget' })).toHaveValue('500,000');
  await form.getByRole('textbox', { name: 'Line' }).fill('Design and prototype');
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form).toHaveCount(0);
  expect(await line()).toMatchObject({ name: 'Design and prototype', plannedMinor: '50000000' });

  // Both change the amount, and Layla's window hasn't read Hana's yet. Hers isn't kept over it unseen: she is told, and keeps hers knowing it.
  await opens(/^Design and prototype/);
  await form.getByRole('textbox', { name: 'Budget' }).fill('490000');
  await hanaSets({ plannedMinor: '51000000', category: 'Design' });
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form.getByRole('alert')).toContainText('Someone changed “Budget” while you were writing.');
  await expect(form.getByText(/^Now: SAR\s510,000$/)).toBeVisible();
  await expect(form.getByRole('textbox', { name: 'Category (optional)' })).toHaveValue('Design');
  expect((await line()).plannedMinor).toBe('51000000');
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(form).toHaveCount(0);
  expect(await line()).toMatchObject({ plannedMinor: '49000000', category: 'Design' });

  // A cost the same: its reference is added, and the amount that Hana put right meanwhile stays.
  const { id } = await trpc<{ id: string }>(layla.request, 'budget.addCost', { projectId: DEMO.project, cost: { lineId: first.id, amountMinor: '120000', incurredOn: '2027-03-09', description: 'Printed prototypes', reference: null } }, 'mutation');
  const cost = async () => (await read()).costs.find((one) => one.id === id)!;
  await layla.goto('/plan/budget?view=costs');
  await opens(/^Printed prototypes/);
  const paid = layla.getByRole('dialog', { name: 'Cost', exact: true });
  await expect(paid.getByRole('textbox', { name: 'Amount' })).toHaveValue('1,200');
  const { version, ...was } = await cost();
  await trpc(hana.request, 'budget.updateCost', { id, version, cost: { lineId: was.lineId, amountMinor: '130000', incurredOn: was.incurredOn, description: was.description, reference: null } }, 'mutation');
  await comesBack();
  await expect(paid.getByRole('textbox', { name: 'Amount' })).toHaveValue('1,300');
  await paid.getByRole('textbox', { name: 'Finance’s reference (optional)' }).fill('INV-88');
  await paid.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(paid).toHaveCount(0);
  const kept = await cost();
  expect(kept).toMatchObject({ amountMinor: '130000', reference: 'INV-88' });

  // The budget as it was, for the journeys after this one.
  await trpc(hana.request, 'budget.removeCost', { id, version: kept.version }, 'mutation');
  await hanaSets({ name: first.name, category: first.category, plannedMinor: first.plannedMinor });
  await Promise.all([layla, hana].map((page) => page.context().close()));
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

/** The request itself, which its page is headed by, without its full stop. */
const requested = (page: Page, words: string) => page.getByRole('heading', { level: 1, name: drawn(asHeading(words)), exact: true });
/** How far it has come, in the line under it. */
const stands = (page: Page, words: string) => page.getByRole('main').getByText(words, { exact: true });

/** The project manager's answer to a request, on its page: one of the three, and why. */
async function answerIt(page: Page, words: string, option: RegExp, why: string): Promise<void> {
  await expect(requested(page, words)).toBeVisible();
  await page.getByRole('group', { name: 'Your answer' }).getByRole('button', { name: option }).click();
  await page.getByRole('textbox', { name: 'Why' }).fill(why);
  await page.getByRole('button', { name: 'Record the answer', exact: true }).click();
  await expect(page.getByText('The answer is recorded', { exact: true })).toBeVisible();
}

test('R6: a client request read as a change, decided, approved, sent and signed; and the change log counting three', async ({ page }) => {
  // Deputy reads three requests on the way.
  test.setTimeout(180_000);
  await switchTo(page, 'hana', '/today');
  await openFromSidebar(page, 'Plan', 'Scope and quality');
  // What was asked is Scope and quality's Changes view; the page opens on its deliverables.
  await page.getByRole('button', { name: 'Changes', exact: true }).click();
  await expect(heading(page, 'No change asked for yet')).toBeVisible();
  await page.getByRole('textbox', { name: 'What did they ask for?' }).fill(TRAINING);
  await page.getByRole('button', { name: 'Another day, or who asked', exact: true }).click();
  const record = page.getByRole('dialog', { name: 'What did they ask for?' });
  await expect(record.getByRole('textbox', { name: 'The request' })).toHaveValue(TRAINING);
  await record.getByRole('textbox', { name: 'The day it came' }).fill('2027-03-10');
  await record.getByRole('button', { name: /^Who asked/ }).click();
  await page.getByRole('menuitemradio', { name: USERS.salma.name }).click();
  await record.getByRole('button', { name: 'Record the request', exact: true }).click();

  // The request stands open in its own words, with the day to weigh it by from clause 10.1: ten working days from 10 March 2027.
  await expect(page.getByText(drawn('Recorded as CR-1'), { exact: true })).toBeVisible();
  await expect(page.getByText(/^To be weighed by 24\s+March,\s+10\s+working\s+days\s+from\s+today/)).toBeVisible();
  await page.getByRole('link', { name: 'Answer it', exact: true }).click();
  await expect(requested(page, TRAINING)).toBeVisible();
  await expect(page.getByText(/^Request\s+CR-\u2060?1\.\s+Your\s+answer\s+by\s+24\s+March,\s+10\s+working\s+days\s+left/)).toBeVisible();
  // Deputy's hand-written reading: a change, relying on clauses 2.3 and 2.4, marked as written by hand for the demo.
  await expect(page.getByText('Deputy reads this as a change')).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'The clauses behind it', exact: true }).click();
  await expectDemo(page);
  await expect(page.getByText(drawn('train up to forty (40) Client staff as trainers before Go-live')).first()).toBeVisible();
  await expect(page.getByText('is outside the scope of this Agreement and may be added only through clause 10', { exact: false }).first()).toBeVisible();
  // The co-manager records and reads what the answer can be; only the project manager answers.
  await expect(page.getByRole('list', { name: 'What the answer can be' }).getByRole('listitem')).toHaveCount(3);
  await expect(page.getByText('The project manager answers a request.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Treat it as/ })).toHaveCount(0);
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
  expect([TRAINING, PHARMACY, RENEWALS].map((x) => byText.get(x)?.label)).toEqual(['CR-1', 'CR-2', 'CR-3']);

  // Layla decides the training request as a change, with a reason.
  await switchTo(page, 'layla', `/plan/scope/changes/${trainingId}`);
  await answerIt(page, TRAINING, /^Treat it as a change/, 'Clause 2.3 covers forty trainers; twenty more is new work under clause 10.');

  // The change request is composed at once, and waits for its three effects before approval.
  await expect(stands(page, 'Its change request isn’t whole yet')).toBeVisible();
  await expect(page.getByText('Before it can go: its effect on scope, its effect on dates and its effect on the fee.')).toBeVisible();
  await page.getByRole('button', { name: 'Write what is missing', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'The change request' });
  await expect(edit.getByRole('textbox', { name: 'The change' })).toHaveValue(/Training 60 Client staff as trainers before go-live/);
  await edit.getByRole('textbox', { name: 'Effect on scope' }).fill('Twenty more Client staff trained as trainers, in a second round.');
  await edit.getByRole('textbox', { name: 'Effect on dates' }).fill('The second round ends before go-live. No contract date moves.');
  await edit.getByRole('textbox', { name: 'Effect on the fee' }).fill('SAR 96,000.00, excluding VAT.');
  await edit.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(edit).toBeHidden();
  await expect(stands(page, 'Its change request waits for approval')).toBeVisible();
  await expect(page.getByText('SAR 96,000.00, excluding VAT.')).toBeVisible();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(stands(page, 'Its change request can be sent')).toBeVisible();

  // Taken as a Word file, it holds the change and its effects as approved.
  await page.getByRole('button', { name: 'Take it as a file', exact: true }).click();
  const files = page.getByRole('dialog', { name: 'Take it as a file' });
  await files.getByRole('button', { name: 'Word', exact: true }).click();
  const file = page.waitForEvent('download');
  await files.getByRole('button', { name: 'Download', exact: true }).click();
  const download = await file;
  expect(download.suggestedFilename()).toMatch(/\.docx$/);
  const xml = zipEntry(await readFile((await download.path())!), 'word/document.xml')!;
  expect(xml).toContain('Training 60 Client staff as trainers before go-live');
  expect(xml).toContain('SAR 96,000.00, excluding VAT.');
  await files.getByRole('button', { name: 'Close', exact: true }).click();

  await page.getByRole('button', { name: 'Mark as sent', exact: true }).click();
  const sent = page.getByRole('dialog', { name: 'The day it went' });
  await sent.getByRole('textbox', { name: 'Sent on' }).fill('2027-03-10');
  await sent.getByRole('button', { name: 'Mark as sent', exact: true }).click();
  await expect(stands(page, 'It waits for their signature')).toBeVisible();
  await page.getByRole('button', { name: 'Record the client’s answer', exact: true }).click();
  const answer = page.getByRole('dialog', { name: 'Their answer' });
  await answer.getByRole('button', { name: 'Signed', exact: true }).click();
  await answer.getByRole('textbox', { name: 'The day of their answer' }).fill('2027-03-10');
  await answer.getByRole('button', { name: 'Record the client’s answer', exact: true }).click();
  await expect(stands(page, 'Signed on 10 March')).toBeVisible();

  // Signing it changes nothing by itself: the page has what is left, each with what does it, until it is done or set aside.
  const left = page.getByRole('list', { name: 'What it changes here' });
  await expect(left.getByRole('listitem')).toHaveText([/^The contract’s date/, /^The feeSAR\s96,000\.00, excluding VAT\./, /^The work/]);
  await left.getByRole('link', { name: 'Add the work to the plan', exact: true }).click();
  const added = page.getByRole('dialog', { name: 'Add a task' });
  await expect(added.getByText('Twenty more Client staff trained as trainers, in a second round.')).toBeVisible();
  await added.getByRole('link', { name: 'Open the request', exact: true }).click();
  for (const [part, how, said] of [
    ['The contract’s date', 'Set aside', 'Set aside 10 March'],
    ['The fee', 'Mark as done', 'Done 10 March'],
    ['The work', 'Mark as done', 'Done 10 March'],
  ] as const) {
    await left.getByRole('button', { name: `More: ${part}` }).click();
    await page.getByRole('menuitem', { name: how }).click();
    await expect(left.getByRole('listitem').filter({ hasText: part })).toContainText(said);
  }

  // The pharmacy request reads as unclear and is logged as "Ask the client first"; the renewals request reads as in scope.
  for (const [text, reading, option, reason] of [
    [PHARMACY, 'Deputy reads this as unclear', /^Ask the client first/, 'Annex A is not among the documents; Qamar confirms which interfaces it lists.'],
    [RENEWALS, 'Deputy reads this as in scope', /^Treat it as in scope/, 'Clause 2.1 includes prescription renewal requests.'],
  ] as const) {
    const row = byText.get(text)!;
    await page.goto(`/plan/scope/changes/${row.id}`);
    await expect(page.getByText(reading)).toBeVisible({ timeout: 60_000 });
    await answerIt(page, text, option, reason);
  }
  await expect(stands(page, 'It is in the contract')).toBeVisible();

  await page.goto('/plan/scope?view=changes');
  await expect(heading(page, 'No request is waiting')).toBeVisible();
  const list = page.getByRole('list', { name: 'What was asked for' });
  for (const [text, ...line] of [
    [TRAINING, drawn('CR-1'), 'Signed'],
    [PHARMACY, drawn('CR-2'), 'Client to say more'],
    [RENEWALS, drawn('CR-3'), 'In the contract'],
  ] as const) {
    const row = list.getByRole('listitem').filter({ hasText: drawn(text) });
    for (const part of line) await expect(row).toContainText(part);
  }
  // The filter over them counts each kind.
  const kinds = page.getByRole('group', { name: '3 requests' });
  await expect(kinds.getByRole('button')).toHaveText([/^All/, /^In the contract\s+1/, /^Client to say more\s+1/, /^Signed\s+1/]);
  await kinds.getByRole('button', { name: /^Signed/ }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);

  // The client reads no request, and the team no change log.
  await switchTo(page, 'salma', null);
  expect(await trpcRefusal(page.request, 'changes.list', { projectId: DEMO.project }, 'query')).toEqual(REFUSED);
  await switchTo(page, 'yousef', null);
  expect(await trpcRefusal(page.request, 'changes.list', { projectId: DEMO.project }, 'query')).toEqual(REFUSED);
});

test('R7: looking back on the seeded decision, the hosting decision with Deputy’s options, and who reads it', async ({ page }) => {
  test.setTimeout(120_000);
  // An answer pressed before the decision was read is sent as soon as it is, so nothing of it may come yet, also not from the
  // copy that the device keeps.
  const held = await answerTo(page, 'decisions.get');
  held.hold();
  await switchTo(page, 'layla', '/today');
  // Today asks how it turned out, in one press, and opens the decision itself for a note beside the answer. The journeys before
  // this one leave more that needs Layla than Today has tiles for, so it may wait as a line until it is brought to the front.
  const lookBack = await needing(page, 'How did this decision turn out?', SEEDED);
  await expect(lookBack.getByRole('heading', { level: 2, name: 'How did this decision turn out?', exact: true })).toBeVisible();
  await expect(lookBack).toContainText(SEEDED);
  for (const outcome of ['Better', 'As expected', 'Mixed', 'Worse']) await expect(lookBack.getByRole('button', { name: outcome, exact: true })).toBeVisible();
  // The answer never reaches the server here, and the page says so, once it was sent.
  const sent = (url: URL) => url.pathname.includes('decisions.recordOutcome');
  await page.route(sent, (route) => route.abort());
  await lookBack.getByRole('button', { name: 'Mixed', exact: true }).click();
  await expect(lookBack.getByRole('alert')).toHaveCount(0);
  held.serve();
  await expect(lookBack.getByRole('alert')).toBeVisible();
  await page.unroute(sent);
  await lookBack.getByRole('link', { name: 'Open the decision', exact: true }).click();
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
  await main.getByRole('button', { name: 'Add a question', exact: true }).click();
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
  await expectDemo(page);

  // Open, it needs Layla on Today, with how long there is and the day it is needed by, and stands in Run → Decisions, each
  // opening its page.
  await page.goto('/today');
  const waits = await needing(page, /^A decision to make$|left for your decision$/, HOSTING);
  // On its own tile the button brings it to the front, where it can be made or opened.
  const front = darkTile(page).filter({ hasText: HOSTING });
  if (!(await front.count())) await waits.getByRole('button', { name: `Decide: ${HOSTING}`, exact: true }).click();
  await expect(front.getByRole('heading', { level: 2, name: '5 days left for your decision', exact: true })).toBeVisible();
  await expect(front).toContainText('By 15 March');
  await expect(front.getByRole('button', { name: 'Decide', exact: true })).toBeVisible();
  await front.getByRole('link', { name: 'Open the decision', exact: true }).click();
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
  await switchTo(page, 'yousef', '/run/decisions');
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
  // It stands beside its clause in the contract, where it can be made a decision.
  await page.goto(`/plan/documents/${DEMO.contract}`);
  await page.getByRole('button', { name: /Every two weeks or monthly\?/ }).first().click();
  await page.getByRole('button', { name: 'More ways to settle it: Every two weeks or monthly?' }).click();
  await page.getByRole('menuitem', { name: 'Make it a decision', exact: true }).click();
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
  // Once the slip is open, its part on Today opens the decision, not the task. The journeys before this one may have left more
  // that needs Layla than Today has tiles for, so it may be a line that is brought to the front first.
  const NAME = 'A task will miss its date';
  const misses = await needing(page, NAME, M3);
  await expect(misses.getByRole('heading', { level: 2, name: NAME, exact: true })).toBeVisible();
  await misses.getByRole('link', { name: 'Open the decision', exact: true }).click();
  await expect(asked(page, slipName)).toBeVisible();
  const slipId = page.url().split('/').pop()!;
  await expect(main.getByText(/^Yousef Karim said on 10\sMarch that it will miss its date\.$/)).toBeVisible();
  await expect(main.getByText(/^Its deadline is 30\sApril \(Annex\sB,\sM3\)\.$/)).toBeVisible();
  await expect(main.getByText(/^It (holds|doesn’t hold) go-\u2060?live\.$/)).toBeVisible();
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
  // The button waits for the date and says so beside it, to the eye and to a screen reader.
  await expect(record).toBeDisabled();
  await expect(record).toHaveAccessibleDescription('Write the new date first.');
  await expect(main.getByText('Write the new date first.', { exact: true })).toBeVisible();
  await chooseDay(main, 'The new date', '2027-05-14');
  await record.click();
  await expect(main.getByText(/^Decided on 10\sMarch$/)).toBeVisible();
  await expect(main.getByText(/The new date is 14\sMay\./)).toBeVisible();
  await expect(main.getByText(/^Look back on it on 15\sMay$/)).toBeVisible();
  // Its owner reads it.
  await switchTo(page, 'yousef', `/run/decisions/${slipId}`);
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
