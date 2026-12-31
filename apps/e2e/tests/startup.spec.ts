import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DEMO, PLAN_KINDS, USERS, confirmFacts, confirmRegisters, drawn, ensureReading, expectPage, heading, listedEntry, openFromSidebar, searchField, setLanguage, settleDocuments, signInAs, spareOnToday, trpc, twoLateLead, tile } from './helpers';

/**
 * Phase 1b journeys: the demo contract becomes an approved plan set. The project manager drafts the
 * plans from the confirmed facts, edits a section, answers the second opinion on every plan and
 * approves each one, exports the charter, drafts and sends the kickoff email, and sees readiness
 * follow. Deputy's parts are HAND-WRITTEN fixtures (fixtures/demo-plans.ts), never a model.
 *
 * It runs after the reading journeys (files run in name order), which leave facts waiting.
 */

const PLAN_TITLES: Record<(typeof PLAN_KINDS)[number], string> = {
  charter: 'Charter',
  scope: 'Scope statement',
  schedule: 'Schedule baseline',
  stakeholders: 'Stakeholder register',
  responsibilities: 'Responsibility matrix',
  risks: 'Risk register',
  communication: 'Communication plan',
};

/** Asks for a second opinion on the plan open on the page and waits until Deputy has given it. While points of the one before it are open, another is asked for in the page's menu. */
async function askForSecondOpinion(page: Page, { open = false } = {}) {
  if (open) await fromMore(page, 'Ask for a new opinion');
  else await page.getByRole('button', { name: /^(Ask for a second opinion|Ask again)$/ }).click();
  // From fixtures it comes in moments, so that Deputy is checking may never be drawn: what stood before it is gone, and so is that.
  await expect(page.getByText(/^(No second opinion yet|Something here changed since\.)$/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Deputy is checking it' })).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByRole('button', { name: /^(Settle|Approve version) / })).toBeVisible();
}

/** The points still to be answered, each on its note beside the words it is about. */
const openPoints = (page: Page) => page.getByRole('note').filter({ has: page.getByRole('button', { name: 'Doesn’t apply' }) });

/** Every point still open is kept as it is, with the reason why; the count goes down with each. */
async function settleTheRest(page: Page) {
  while ((await openPoints(page).count()) > 0) {
    const before = await openPoints(page).count();
    await page.getByRole('button', { name: 'Doesn’t apply' }).first().click();
    await page.getByLabel('Why doesn’t it apply?').fill('Agreed with the client at the kick-off, and written into the next version.');
    await page.getByRole('button', { name: 'Save the reason' }).click();
    await expect(openPoints(page)).toHaveCount(before - 1);
    await expect(page.getByLabel('Why doesn’t it apply?')).toHaveCount(0);
  }
  await expect(page.getByRole('heading', { name: 'Every point is settled' })).toBeVisible();
}

/**
 * The contract gives acceptance criteria for no deliverable by name, so the second opinion finds all
 * five without one: one note, answered by filling each in (UX-58). It cannot be marked as done without
 * that. The contract's general criterion is offered as a start for each; the words are the manager's.
 * What was filled in changes the plan, so the second opinion is asked again, and the gaps are gone from it.
 */
async function fillAcceptance(page: Page) {
  const note = page.getByRole('note').filter({ hasText: '5 deliverables have no acceptance criteria' });
  await expect(note.getByRole('button')).toHaveText(['Fill them in', 'Doesn’t apply']);
  await expect(page.getByRole('button', { name: 'Settle 6 points' })).toBeVisible();
  await note.getByRole('button', { name: 'Fill them in' }).click();
  const panel = page.getByRole('dialog', { name: 'Fill them in' });
  await expect(panel.getByRole('heading', { level: 3 })).toHaveText(['Solution design document', 'Release for user acceptance testing', 'Production release', 'Training materials', 'Operations handbook']);
  const fields = panel.getByRole('textbox', { name: 'Accepted when', exact: true });
  await expect(fields).toHaveCount(5);
  // Keeping nothing isn't offered: the gaps would still be there. The button says what it waits for.
  await expect(panel.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await expect(panel.getByRole('button', { name: 'Save', exact: true })).toHaveAccessibleDescription('Write at least one first.');
  // The contract's own words are offered, and say where they stand.
  await expect(panel.getByText(/^The contract says, /).first()).toBeVisible();
  await panel.getByRole('button', { name: 'Use these words: Solution design document' }).click();
  await expect(fields.first()).toHaveValue('A deliverable is deemed accepted if the Client does not respond within the review period');
  for (let i = 0; i < 5; i++) await fields.nth(i).fill('The client signs the acceptance form within its review period.');
  await panel.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: 'Settle the last point' })).toBeVisible();
  await expect(page.getByRole('article').getByText('The client signs the acceptance form within its review period.')).toHaveCount(5);
  await settleTheRest(page);
  await expect(page.getByText('Something here changed since.')).toBeVisible();
  await askForSecondOpinion(page);
  await expect(page.getByText(/deliverables? (has|have) no acceptance criteria$/)).toHaveCount(0);
}

async function approve(page: Page, number = 1) {
  await page.getByRole('button', { name: `Approve version ${number}` }).click();
  const panel = page.getByRole('dialog', { name: `Approve version ${number}` });
  await expect(panel.getByText('Nothing is sent to the client.')).toBeVisible();
  await panel.getByRole('button', { name: 'Approve it' }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByText('Approved. The team and the sponsor can read it').first()).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Approved', exact: true })).toBeVisible();
  await expect(page.getByText('10 March, by Layla Haddad')).toBeVisible();
}

test('the project manager drafts the plan set, answers each second opinion and approves every plan', async ({ page }) => {
  test.setTimeout(240_000);
  // The app opens only once the setup below is done: the shell reads the plan list on every page
  // (for Deputy's count), and an answer read before the facts were confirmed would still be fresh.
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await ensureReading(page.request);
  await confirmFacts(page.request);
  type Snapshot = { baseline: { savedOn: string } | null };
  const baselineBefore = (await trpc<Snapshot>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).baseline?.savedOn ?? null;

  // Every fact is reviewed and every issue settled. Drafting the plans is setup work, which Today
  // ranks after the delivery: the two late pieces that hold up the most work still lead the page (UX-10).
  await settleDocuments(page.request);
  await page.goto('/today');
  await twoLateLead(page);

  // From step 3b the stakeholder register, the matrix, the risk register and the communication plan
  // are drawn from the registers (docs/spaces-and-registers.md section 13), so the registers start
  // first (journey R1). On Plan's own page, code composes what comes straight from the contract and the
  // team list, and Deputy drafts the rest (hand-written fixtures/demo-registers.ts). The assumption
  // whose number none of its sources gives is dropped, and nothing counts until it is confirmed.
  await page.goto('/plan');
  const empty = tile(page, 'The registers are empty');
  await expect(empty).toBeVisible();
  await empty.getByRole('button', { name: 'Start the registers' }).click();
  await expect(page.getByText('The registers are started. Deputy is drafting the rest.')).toBeVisible();
  await expect(empty).toHaveCount(0);
  // What waits is counted over the pages the plan rests on, and opens over the page.
  const waits = page.getByRole('main').getByRole('button', { name: /^(\d+ drafts to confirm|Drafts to confirm)$/ });
  await waits.click();
  const drafts = page.getByRole('dialog', { name: 'Drafts to confirm' });
  await expect(drafts.getByText('Deputy is drafting the registers')).toHaveCount(0, { timeout: 60_000 });
  await expect(drafts.getByTestId('kept-dropped-assumption')).toContainText('Kept 4, dropped 1');
  await expect(drafts.getByTestId('kept-dropped-assumption')).toContainText(/Hand-\u2060?written test answer/);
  const waiting = drafts.getByRole('list', { name: /drafts to confirm$/ });
  /** The row of one kind of draft, with how many of it wait. */
  const kind = (name: string) => waiting.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) });
  await expect(kind('Assumptions')).toHaveText(/\D4$/);
  await expect(kind('Risks')).toHaveText(/\D5$/);
  // Confirming happens in each register; the four plans' rows are confirmed here as the project manager would there.
  await confirmRegisters(page.request, ['risks', 'stakeholders', 'matrix', 'communication']);
  await page.reload();
  await waits.click();
  await expect(kind('Assumptions')).toHaveText(/\D4$/);
  await expect(kind('Risks')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(drafts).toHaveCount(0);

  await openFromSidebar(page, 'Plan', 'Charter and plans');
  await expectPage(page, 'Charter and plans');
  await expect(heading(page, '7 plans are not written yet')).toBeVisible();

  // Have all seven written, in English.
  await page.getByRole('button', { name: 'Have Deputy write them' }).click();
  const write = page.getByRole('dialog', { name: 'Write 7 plans' });
  await expect(write.getByRole('radio', { name: 'English' })).toBeChecked();
  await expect(write.getByRole('list', { name: 'The plans' }).getByRole('listitem')).toHaveCount(7);
  // The page says that they are being written while they are, which is a moment on a quick machine: so it is watched from before the press.
  const said = page.waitForFunction(() => document.querySelector<HTMLElement>('#main')?.innerText.includes('Deputy is writing it'), undefined, { polling: 'raf', timeout: 10_000 });
  await write.getByRole('button', { name: 'Have Deputy write them' }).click();
  await expect(write).toBeHidden();
  await said;
  await expect(page.getByText('Deputy is writing it')).toHaveCount(0, { timeout: 60_000 });
  // The page says how far the whole set is, and each plan what it needs next (UX-50): every draft waits for a second opinion.
  await expect(heading(page, '7 plans are not approved yet')).toBeVisible();
  const plans = page.getByRole('list', { name: 'The plans' });
  await expect(plans.getByRole('link')).toHaveCount(7);
  await expect(plans.getByRole('link', { name: 'Charter Drafted 10 Mar No second opinion yet' })).toBeVisible();
  await expect(plans.getByRole('link', { name: 'Risk register Drafted 10 Mar No second opinion yet' })).toBeVisible();

  // The charter: its lines show their clauses, and what Deputy would suggest is labelled as hand-written test text.
  await plans.getByRole('link', { name: /^Charter / }).click();
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(page.getByText(/^Test text: what Deputy would suggest here was written by hand/)).toBeVisible();
  const charter = page.getByRole('article', { name: 'Charter' });
  await expect(charter.getByRole('heading', { name: 'Purpose' })).toBeVisible();
  await expect(charter.getByRole('heading', { level: 3 })).toHaveCount(11);
  await expect(charter.getByRole('button', { name: 'Clause 2.1' }).first()).toBeVisible();

  // The plan is written where it stands, and kept without being asked: it is there when the page is opened again.
  const purpose = charter.getByRole('textbox', { name: 'Purpose, the words' });
  const written = 'Give Qamar Health Cluster’s patients one secure portal for appointments, results, prescriptions and messages, live by the go-live date in the contract.';
  await purpose.fill(written);
  await expect.poll(async () => (await planOf(page.request, 'charter')).version.content.sections.purpose!.text).toBe(written);
  await expect(page.getByText('Changes save as you type')).toBeVisible();
  await page.reload();
  await expect(purpose).toHaveValue(written);

  // The second opinion: Almodeer's checks and Deputy's points, each beside the words it is about.
  await expect(page.getByRole('heading', { name: 'No second opinion yet' })).toBeVisible();
  // What it is for stands with it in one sentence (UX-24).
  await expect(page.getByText('Deputy reads the charter against the contract and says what it leaves out. You decide on each point.')).toBeVisible();
  await askForSecondOpinion(page);
  // While points wait, the page's one action goes to them and nothing approves the plan.
  await expect(page.getByRole('button', { name: 'Settle 3 points' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Approve/ })).toHaveCount(0);

  // It goes from one point to the next, and shows each in the plan (UX-58).
  await page.getByRole('button', { name: 'Settle 3 points' }).click();
  await expect(page.getByRole('heading', { name: 'Success is not tied to patients using the portal' })).toBeFocused();
  await expect(page.locator(':focus')).toBeInViewport();
  await page.getByRole('button', { name: 'Settle 3 points' }).click();
  await expect(page.getByRole('heading', { name: 'Clause 5.3 doesn’t say 12' })).toBeFocused();
  await expect(page.locator(':focus')).toBeInViewport();

  // Charter and plans says so too, and leads to the first of them.
  await page.goto('/plan/plans');
  await expect(plans.getByRole('link', { name: 'Charter Drafted 10 Mar 3 points to settle' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Settle 3 points' })).toBeVisible();

  // Today names the plan with open points and opens it at the first of them (UX-23).
  await page.goto('/today');
  await spareOnToday(page, '3 points to answer on the charter').click();
  await expect(page).toHaveURL(/\/plan\/plans\/charter\?focus=second-opinion$/);
  await expect(page.getByRole('heading', { name: 'Success is not tied to patients using the portal' })).toBeInViewport();

  // Deputy's button counts what waits from Deputy, and its panel lists the same points with a way to them (UX-16).
  const toggle = page.getByRole('button', { name: /^Deputy/ });
  await expect(toggle).toHaveAccessibleName(/^Deputy, \d+ things? waiting for you$/);
  await toggle.click();
  const panel = page.getByRole('complementary', { name: 'Deputy' });
  // What is on the open page comes first, and what waits elsewhere after it.
  const item = panel.getByRole('list', { name: 'Drafted for you' }).getByRole('listitem').first();
  await expect(item).toContainText('Second opinion on the charter');
  await expect(item).toContainText('3 points in the second opinion are still open, and the charter can’t be approved until each has an answer.');
  await expect(panel.getByRole('button', { name: 'How Deputy works' })).toBeVisible();
  await page.getByRole('button', { name: 'Close Deputy' }).click();

  // Deputy's line is ready to add. The figure that no record gives is asked for in its own place.
  const success = page.getByRole('note').filter({ hasText: 'Success is not tied to patients using the portal' });
  await success.getByRole('button', { name: 'Add it' }).click();
  await expect(success.getByText('Fill the gap first.')).toBeVisible();
  await success.getByRole('textbox', { name: 'What stands in the gap' }).fill('40%');
  await success.getByRole('button', { name: 'Add it' }).click();
  await expect(page.getByRole('button', { name: 'Settle 2 points' })).toBeVisible();
  await expect(charter.getByRole('textbox', { name: 'How success is judged, line 4' })).toHaveValue(/40%/);
  // Taken back, the line leaves the plan again and the point is open. Then it is added for good.
  await page.getByRole('note').filter({ hasText: 'Added' }).getByRole('button', { name: /^Undo/ }).click();
  await expect(page.getByRole('button', { name: 'Settle 3 points' })).toBeVisible();
  await expect(charter.getByRole('textbox', { name: 'How success is judged, line 4' })).toHaveCount(0);
  await success.getByRole('textbox', { name: 'What stands in the gap' }).fill('40%');
  await success.getByRole('button', { name: 'Add it' }).click();
  await expect(page.getByRole('button', { name: 'Settle 2 points' })).toBeVisible();

  // One that doesn't apply needs its reason, which is kept with the plan.
  const risks = page.getByRole('note').filter({ hasText: 'The risks leave out the client’s review periods' });
  await risks.getByRole('button', { name: 'Doesn’t apply' }).click();
  const asked = page.getByLabel('Why doesn’t it apply?');
  await page.getByRole('button', { name: 'Save the reason' }).click();
  await expect(page.getByText('Say why, so the reason is kept with the plan.')).toBeVisible();
  await asked.fill('The review periods are already planned as tasks in the Schedule.');
  await page.getByRole('button', { name: 'Save the reason' }).click();
  await expect(asked).toHaveCount(0);
  await expect(page.getByRole('note').filter({ hasText: 'The review periods are already planned as tasks in the Schedule.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Settle the last point' })).toBeVisible();

  // The number that its clause doesn't give: its line is changed where it stands, and the point is settled by that.
  await page.getByRole('note').filter({ hasText: 'Clause 5.3 doesn’t say 12' }).getByRole('button', { name: 'Change the line' }).click();
  const testers = charter.getByRole('textbox', { name: 'Assumptions, line 3' });
  await expect(testers).toBeFocused();
  await testers.fill('The client names its testers for user acceptance testing in answer to the first email.');
  await expect(page.getByRole('heading', { name: 'Every point is settled' })).toBeVisible();

  await approve(page);
  await expect(page.getByRole('button', { name: 'Start version 2' })).toBeVisible();
  await expect(charter.getByRole('textbox')).toHaveCount(0);

  // On Charter and plans, the plan whose turn it is stands first, and the approved charter waits for nothing.
  await page.goto('/plan/plans');
  await expect(heading(page, '6 plans are not approved yet')).toBeVisible();
  await expect(plans.getByRole('link', { name: 'Charter Approved 10 Mar', exact: true })).toBeVisible();
  await expect(plans.getByRole('link').first()).not.toHaveAccessibleName(/^Charter /);

  // Every other plan is checked, answered and approved in turn. The contract gives no acceptance
  // criteria, so the project manager writes them into the scope first.
  for (const kind of PLAN_KINDS.filter((k) => k !== 'charter')) {
    await page.goto(`/plan/plans/${kind}`);
    await expect(heading(page, PLAN_TITLES[kind])).toBeVisible();
    await askForSecondOpinion(page);
    if (kind === 'scope') await fillAcceptance(page);
    await settleTheRest(page);
    await approve(page);
  }

  await page.goto('/plan/plans');
  await expect(heading(page, 'Every plan is approved')).toBeVisible();
  await expect(plans.getByRole('link', { name: / Approved 10 Mar$/ })).toHaveCount(7);

  // The risk register is found by typing in search (UX-51).
  await page.keyboard.press('Control+k');
  await searchField(page).fill('risk');
  await page.getByRole('option', { name: /^Risk register/ }).click();
  await expect(heading(page, 'Risk register')).toBeVisible();

  // The live register (UX-51, step 2) names every confirmed risk, and the most serious opens with its owner and
  // its early sign. Today counts a risk only once a day to look at it again has passed.
  await page.goto('/plan/risks');
  await listedEntry(page, 'The testing release is planned for the wrong one of its two dates.').click();
  await expect(page).toHaveURL(/\/plan\/risks\?entry=/);
  await expect(heading(page, 'The testing release is planned for the wrong one of its two dates.')).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Early sign');
  await expect(page.getByRole('main')).toContainText(/Layla\sHaddad, owner/);
  await page.goto('/today');
  await twoLateLead(page);
  await expect(page.getByRole('main')).not.toContainText('The testing release is planned for the wrong one of its two dates');

  // Approving the schedule saved a baseline of the Schedule.
  const baselineAfter = (await trpc<Snapshot>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).baseline?.savedOn ?? null;
  expect(baselineAfter).not.toBeNull();
  expect(baselineAfter).not.toEqual(baselineBefore);
});

test('an approved plan exports to Word and PDF, with headings in English or Arabic', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/plans/charter');
  await expect(heading(page, 'Charter')).toBeVisible();
  const exportAs = async (format: 'Word' | 'PDF', language: 'English' | 'Arabic') => {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Download' }).click();
    const sheet = page.getByRole('dialog', { name: 'Download the charter' });
    await sheet.getByRole('group', { name: 'Format' }).getByRole('button', { name: format }).click();
    await sheet.getByRole('group', { name: 'Language' }).getByRole('button', { name: language }).click();
    const download = page.waitForEvent('download');
    await sheet.getByRole('button', { name: 'Download' }).click();
    const file = await download;
    await expect(sheet).toBeHidden();
    return { name: file.suggestedFilename(), bytes: await readFile((await file.path())!) };
  };

  const word = await exportAs('Word', 'English');
  expect(word.name).toBe('QPP Charter v1.docx');
  expect(word.bytes.subarray(0, 2).toString()).toBe('PK');
  expect(word.bytes.includes(Buffer.from('word/document.xml'))).toBe(true);

  const pdf = await exportAs('PDF', 'Arabic');
  expect(pdf.name).toBe('QPP ميثاق المشروع v1.pdf');
  expect(pdf.bytes.subarray(0, 5).toString()).toBe('%PDF-');
  // The Arabic face is embedded, so the headings render without fonts on the reader's machine.
  expect(pdf.bytes.includes(Buffer.from('IBMPlexSansArabic'))).toBe(true);
});

test('when the file can’t be prepared, the plan stays open and says so', async ({ page }) => {
  await page.route('**/api/plans/*/export?*', (route) => route.fulfill({ status: 500, json: { error: 'export_failed' } }));
  await signInAs(page, USERS.layla.email, '/plan/plans/charter');
  await expect(heading(page, 'Charter')).toBeVisible();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Download' }).click();
  const sheet = page.getByRole('dialog', { name: 'Download the charter' });
  await sheet.getByRole('group', { name: 'Format' }).getByRole('button', { name: 'PDF' }).click();
  await sheet.getByRole('button', { name: 'Download' }).click();
  await expect(page.getByText('The file couldn’t be prepared. Try again.')).toBeVisible();
  // The server's answer is not opened in place of the app, and the choice is still there to try again.
  await expect(page).toHaveURL(/\/plan\/plans\/charter$/);
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Download' })).toBeEnabled();
});

/** The kick-off's page shows one of its two papers at a time. */
const chooseKickoff = (page: Page, which: 'Slides' | 'First email') => page.getByRole('group', { name: 'Which paper' }).getByRole('button', { name: which }).click();
/** What is rarely needed, and everything there is to do with these papers once the kick-off was held. */
const fromMore = async (page: Page, way: string) => {
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: way, exact: true }).click();
};
const ORANGE = ['Have both written', 'Have it written', 'Copy the slides', 'Open in your email', 'Mark as sent'];

/**
 * The demo's kick-off was held on 21 January, so its papers are a record: nothing on the page asks for them, and what may
 * still be wanted of them is under More. The page before the kick-off is in the sheet (p4-kickoff/slides, email).
 */
test('after the kick-off its page is a record: the drafts are still written, edited, copied and marked as sent, and nothing asks for them', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await signInAs(page, USERS.layla.email, '/plan/plans/kickoff');
  await expect(heading(page, 'Kick-off')).toBeVisible();

  await expect(page.getByRole('heading', { name: /^Held on 21\sJanuary$/ })).toBeVisible();
  await expect(page.getByText(drawn('No slides were written here for the kick-off.'))).toBeVisible();
  for (const name of ORANGE) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  await fromMore(page, 'Have both written');
  const slides = page.getByRole('article', { name: 'Outline for the slides' });
  await expect(slides.getByText('Welcome and introductions')).toBeVisible({ timeout: 60_000 });
  await expect(slides.getByRole('textbox')).toHaveCount(0);
  for (const name of ORANGE) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);

  await chooseKickoff(page, 'First email');
  const email = page.getByRole('article', { name: 'First email to the client' });
  await expect(email.getByText(/^Dear Salma,/)).toBeVisible({ timeout: 60_000 });
  // The page says that it never went, in one line with the way to say that it did, and offers no letter about a meeting that is over.
  await expect(page.getByText('Nobody marked this email as sent.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark as sent', exact: true })).toBeVisible();
  await expect(email.getByRole('textbox')).toHaveCount(0);

  // It is still written where it stands once someone asks to change it, and kept without being asked.
  await fromMore(page, 'Change the email');
  const subject = email.getByRole('textbox', { name: 'Subject' });
  await subject.fill('Qamar patient portal: our team and the kickoff');
  type Drafts = { drafts: { kind: string; draft: { email: { subject: string } | null } | null }[] };
  await expect
    .poll(async () => (await trpc<Drafts>(page.request, 'kickoff.state', { projectId: DEMO.project }, 'query')).drafts.find((d) => d.kind === 'client_email')!.draft!.email!.subject)
    .toBe('Qamar patient portal: our team and the kickoff');

  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(email.getByRole('textbox')).toHaveCount(0);
  await fromMore(page, 'Copy the email');
  await expect(page.getByText('Copied').first()).toBeAttached();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Qamar patient portal: our team and the kickoff');

  // Almodeer sends nothing: the project manager marks the email as sent from their own mail.
  await page.getByRole('button', { name: 'Mark as sent', exact: true }).click();
  const mark = page.getByRole('dialog', { name: 'Mark the email as sent' });
  await expect(mark.getByText('Do this once it has gone from your own email.')).toBeVisible();
  await mark.getByRole('button', { name: 'Mark as sent' }).click();
  await expect(mark).toBeHidden();
  await expect(page.getByText(/^Sent on 10\sMarch by .?Layla Haddad.?\. It stays as the client got it\.$/)).toBeVisible();
  await expect(email.getByRole('textbox')).toHaveCount(0);
  await expect(email).toContainText('Qamar patient portal: our team and the kickoff');

  await page.goto('/plan/plans');
  const both = page.getByRole('region', { name: 'Kick-off' });
  await expect(both.getByText(/^Held on 21\sJanuary\.$/)).toBeVisible();
  await expect(both.getByRole('link', { name: 'First email to the client Sent 10 March' })).toBeVisible();
  await expect(both.getByRole('link', { name: 'Outline for the slides Written for it', exact: true })).toBeVisible();
});

type KickoffState = { drafts: { kind: string; draft: { rowVersion: number } | null }[] };

test('drafting a kickoff draft again asks first, since Deputy’s new draft replaces the edited one', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/plans/kickoff');
  await expect(heading(page, 'Kick-off')).toBeVisible();
  const first = page.getByRole('article', { name: 'Outline for the slides' }).getByText('Welcome and introductions');
  await expect(first).toBeVisible();
  const outline = async () => (await trpc<KickoffState>(page.request, 'kickoff.state', { projectId: DEMO.project }, 'query')).drafts.find((d) => d.kind === 'kickoff_outline')!.draft!;
  const before = await outline();
  // Deputy answers from fixtures in moments, so the drafting state may never be drawn; what was asked of the server is checked instead.
  const isDraftRequest = (r: { method(): string; url(): string }) => r.method() === 'POST' && r.url().includes('kickoff.draft');
  const asked: string[] = [];
  page.on('request', (r) => {
    if (isDraftRequest(r)) asked.push(r.url());
  });

  // The email is marked as sent, so only the outline can be written again.
  await chooseKickoff(page, 'First email');
  await expect(page.getByText(/^Sent on 10\sMarch by/)).toBeVisible();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Copy the email']);
  await page.keyboard.press('Escape');
  await chooseKickoff(page, 'Slides');
  const askAgain = () => fromMore(page, 'Have it written again');
  await askAgain();
  const ask = page.getByRole('dialog', { name: 'Have it written again' });
  await expect(ask.getByText('Deputy writes it anew from the approved charter. What you changed in this one isn’t kept.')).toBeVisible();
  await ask.getByRole('button', { name: 'Go back' }).click();
  await expect(ask).toBeHidden();
  expect(asked).toEqual([]);
  expect((await outline()).rowVersion).toBe(before.rowVersion);

  await askAgain();
  const sent = page.waitForResponse((r) => isDraftRequest(r.request()));
  await ask.getByRole('button', { name: 'Write it again' }).click();
  expect((await sent).ok()).toBe(true);
  await expect(ask).toBeHidden();
  // Deputy's new draft takes the old one's place once the job is done.
  await expect.poll(async () => (await outline()).rowVersion, { timeout: 60_000 }).toBeGreaterThan(before.rowVersion);
  await expect(first).toBeVisible();

  // It stands in one language at a time, so the other one is asked for the same way.
  await page.getByRole('group', { name: 'The language it is written in' }).getByRole('button', { name: 'العربية' }).click();
  const inArabic = page.getByRole('dialog', { name: 'Have it written in Arabic' });
  await expect(inArabic.getByText('Deputy writes it anew in Arabic, from the approved charter. This one isn’t kept.')).toBeVisible();
  await inArabic.getByRole('button', { name: 'Write it in Arabic' }).click();
  await expect(inArabic).toBeHidden();
  await expect(first).toBeHidden({ timeout: 60_000 });
  await expect(page.getByRole('article', { name: 'Outline for the slides' }).getByText(/[\u0600-\u06ff]/).first()).toBeVisible();
  await page.getByRole('group', { name: 'The language it is written in' }).getByRole('button', { name: 'English' }).click();
  await page.getByRole('dialog', { name: 'Have it written in English' }).getByRole('button', { name: 'Write it in English' }).click();
  await expect(first).toBeVisible({ timeout: 60_000 });
});

test('readiness follows the approved plans, the manager marks what Almodeer cannot see, and the stage moves', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/report/stages');
  await expectPage(page, 'Stages');
  const path = page.getByRole('group', { name: 'The project’s stages' });
  await expect(path.getByRole('img', { name: 'Starting up, 5 of 5 ready, the management stage now' })).toBeVisible();
  // Nothing is open, so the page says so first and going on is its main action (UX-25).
  await expect(page.getByText(/^Nothing\s+is\s+open\s+in\s+this\s+stage$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start Planning', exact: true })).toBeVisible();
  // The reading's issues and questions are settled and the first email raised the gaps, but the
  // contract still gives two dates for the release for user acceptance testing. That is open with the
  // client, so readiness says the gaps were raised, never that everything is settled.
  await expect(page.getByText('Raised in the first email to the client', { exact: true })).toBeVisible();
  await expect(page.getByText('Every issue and question is settled', { exact: true })).toHaveCount(0);
  // Once the manager keeps one date, nothing is open. The second date is put back afterwards.
  type Release = { id: string; name: string; version: number; altDeadline: { date: string; source: string | null } | null };
  const release = (await trpc<{ tasks: Release[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find(
    (x) => x.name === 'Release for user acceptance testing',
  )!;
  expect(release.altDeadline).toEqual({ date: '2027-06-22', source: 'Annex B, M4' });
  const kept = await trpc<{ version: number }>(page.request, 'plan.updateTask', { taskId: release.id, version: release.version, altDeadline: null }, 'mutation');
  try {
    await page.reload();
    await expect(page.getByText('Every issue and question is settled', { exact: true })).toBeVisible();
  } finally {
    await trpc(page.request, 'plan.updateTask', { taskId: release.id, version: kept.version, altDeadline: release.altDeadline }, 'mutation');
  }
  await page.reload();
  await expect(page.getByText('Raised in the first email to the client', { exact: true })).toBeVisible();

  // Each other stage on the path opens a page of its own checks.
  // From step 3b the communication item reads the live plan, which reaches every party but Bayan
  // Hosting (docs/spaces-and-registers.md sections 17 and 18.2: "nothing reaches Bayan Hosting").
  await path.getByRole('link', { name: 'Planning, 5 of 6 ready' }).click();
  await expect(page.getByText('Every deliverable in the approved scope has acceptance criteria', { exact: true })).toBeVisible();
  await expect(page.getByText('The approved Schedule baseline holds time back before acceptance', { exact: true })).toBeVisible();
  await expect(page.getByText('No message with an owner reaches 1 party', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Stakeholders, for: How and when each party hears from the project' })).toBeVisible();

  // What Almodeer cannot see in delivery waits for the manager's word, with a few words of what shows it. Decisions are read
  // from the decision log from step 3b, where the demo's decided design review is (docs/living-plans.md section 14).
  await page.goBack();
  await path.getByRole('link', { name: /^Delivering, / }).click();
  await expect(page.getByText('1 decision recorded with its reason, and none is past its date', { exact: true })).toBeVisible();
  const CHECK = 'Commitments tracked with honest confidence';
  await page.getByRole('button', { name: `Mark as ready or not needed: ${CHECK}` }).click();
  await page.getByRole('button', { name: 'Ready', exact: true }).click();
  const shows = page.getByRole('textbox', { name: 'What shows that it is ready?' });
  await page.getByRole('button', { name: 'Mark it ready' }).click();
  await expect(page.getByText('A few words first')).toBeVisible();
  await expect(shows).toBeFocused();
  await shows.fill('Owners check in on their commitments every week.');
  await page.getByRole('button', { name: 'Mark it ready' }).click();
  // On its row; whoever can't see the row hears the same words once more.
  await expect(page.getByRole('list', { name: 'Delivering' }).getByText('Marked ready by you today', { exact: true })).toBeVisible();
  // Its form folds away, and the words stay on the row.
  await expect(page.getByLabel('What shows that it is ready?')).toHaveCount(0);
  await expect(page.getByText('Owners check in on their commitments every week.')).toBeVisible();
  // What was pressed has gone, so the keyboard stands on the way back.
  const undo = page.getByRole('button', { name: `Undo: ${CHECK}` });
  await expect(undo).toBeFocused();
  await undo.press('Enter');
  await expect(page.getByText('Owners check in on their commitments every week.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Mark as ready or not needed: ${CHECK}` })).toBeFocused();
  await expect(shows).toHaveCount(0);

  // The project manager moves the project on to planning, takes it back, and moves it on again.
  await page.goBack();
  const moved = page.getByText(/^The\s+management\s+stage\s+is\s+now\s+Planning$/).first();
  await page.getByRole('button', { name: 'Start Planning', exact: true }).click();
  await expect(moved).toBeVisible();
  await expect(path.getByRole('img', { name: /^Planning, .*, the management stage now$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(path.getByRole('img', { name: /^Starting up, .*, the management stage now$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Start Planning', exact: true }).click();
  await expect(moved).toBeVisible();
});

test('when readiness doesn’t load, the project manager is told and can try again, not shown the guest checklist', async ({ page }) => {
  // The readiness answer fails; the rest of the same batch is answered as usual.
  let failing = true;
  await page.route(
    (url) => url.pathname.includes('readiness.get'),
    async (route) => {
      const response = await route.fetch();
      if (!failing) return route.fulfill({ response });
      const procedures = decodeURIComponent(new URL(route.request().url()).pathname).split('/trpc/')[1]!.split(',');
      const failed = { error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: 'readiness.get' } } } };
      const body = (await response.json()) as unknown;
      const json = Array.isArray(body) ? body.map((item, i) => (procedures[i] === 'readiness.get' ? failed : item)) : failed;
      await route.fulfill({ response, json });
    },
  );
  await signInAs(page, USERS.layla.email, '/report/stages');
  await expectPage(page, 'Stages');
  const alert = page.getByRole('alert').filter({ hasText: 'This didn’t load' });
  await expect(alert).toBeVisible({ timeout: 20_000 });
  // The path still says where the project is, with nothing said of what is ready.
  await expect(page.getByText(/^The\s+management\s+stage\s+is\s/)).toBeVisible();

  failing = false;
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'The project’s stages' }).getByRole('img', { name: /^[A-Z][a-z ]+, \d+ of \d+ ready, the management stage now$/ })).toBeVisible();
});

test('the team reads the approved plans without changing them', async ({ page }) => {
  await signInAs(page, USERS.yousef.email);
  // An earlier journey leaves Yousef reading in Arabic; this one reads in English.
  await setLanguage(page.request, 'en');
  await page.goto('/plan/plans');
  await expectPage(page, 'Charter and plans');
  await expect(heading(page, '4 plans you can read')).toBeVisible();
  // Nothing of the drafts, the second opinions or the kick-off is theirs to see.
  await expect(page.getByRole('link', { name: /slides|First email/ })).toHaveCount(0);
  await expect(page.getByRole('main')).not.toContainText(/second opinion|draft/i);
  await page.getByRole('link', { name: 'Charter Approved 10 Mar' }).click();
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(page.getByText('Version 1, approved 10 March')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Charter' }).getByRole('heading', { name: 'Purpose' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Change|Approve|Start|Settle|Ask)/ })).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('note')).toHaveCount(0);
});

test('the responsibility matrix names its activities and people by column, and says once where its rows come from (UX-65)', async ({ page }) => {
  await signInAs(page, USERS.yousef.email);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/plans/responsibilities');
  await expect(heading(page, 'Responsibility matrix')).toBeVisible();
  const table = page.getByRole('article', { name: 'Responsibility matrix' }).getByRole('table');
  await expect(table.getByRole('columnheader')).toHaveText(['Deliverable or activity', 'Responsible', 'Accountable', 'Consulted', 'Informed']);
  const rows = table.getByRole('rowheader');
  await expect(rows.first()).toHaveText('Solution design document');
  const count = await rows.count();
  expect(count).toBeGreaterThan(1);
  await expect(table.getByRole('row', { name: /^Solution design document / }).getByRole('cell')).toHaveText([/Yousef Karim/, 'Layla Haddad', 'Salma Rahman', 'Omar Saleh']);
  // The people of a row start level with its activity, each under their column's name.
  const name = (await rows.first().boundingBox())!;
  const accountable = (await table.getByRole('row', { name: /^Solution design document / }).getByRole('cell', { name: 'Layla Haddad' }).boundingBox())!;
  const column = (await table.getByRole('columnheader', { name: 'Accountable' }).boundingBox())!;
  expect(Math.abs(accountable.y - name.y)).toBeLessThan(24);
  expect(Math.abs(accountable.x - column.x)).toBeLessThan(2);
  // Where the rows come from is said once beside the plan, not on every row, with the way there.
  await expect(table.getByRole('img')).toHaveCount(0);
  await expect(page.getByText('It is a copy of the register as it was that day.')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Open the register' })).toHaveAttribute('href', '/plan/team?view=responsibilities');
});

test('the co-manager starts a new version and edits it, but only the project manager approves', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/plan/plans/scope');
  await expect(heading(page, 'Scope statement')).toBeVisible();
  await page.getByRole('button', { name: 'Start version 2' }).click();
  await expect(page.getByText('Layla Haddad approves it')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Approve/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Change / }).first()).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Summary, the words' })).toBeEditable();
  await page.goto('/plan/plans');
  await expect(heading(page, 'One plan has a newer draft')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Scope statement Approved 10 Mar Version 2 is a draft No second opinion yet' })).toBeVisible();
});

test('on a phone, the second opinion stands before the document, and what it finds is gone to one by one', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'en');
  // The co-manager's new version of the scope has not had a second opinion yet.
  await page.goto('/plan/plans/scope');
  await expect(heading(page, 'Scope statement')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No second opinion yet' })).toBeInViewport();
  await askForSecondOpinion(page);
  await page.getByRole('button', { name: /^Settle / }).click();
  const point = page.getByRole('note').getByRole('heading').first();
  await expect(point).toBeFocused();
  await expect(point).toBeInViewport();
});

test('a client representative is not shown the plans, and is sent nothing of them', async ({ page }) => {
  // Every approved plan by its ids, and the words of the charter.
  await signInAs(page, USERS.layla.email, null);
  const { plans } = await trpc<{ plans: { kind: string; documentId: string; current: { id: string } | null }[] }>(page.request, 'plans.list', { projectId: DEMO.project }, 'query');
  const ids = plans.flatMap((plan) => [plan.documentId, plan.current!.id]);
  expect(ids).toHaveLength(2 * PLAN_KINDS.length);
  const purpose = (await planOf(page.request, 'charter')).version.content.sections.purpose!.text as string;
  expect(purpose.length).toBeGreaterThan(20);

  await signInAs(page, USERS.salma.email, null);
  await setLanguage(page.request, 'en');
  const answers: Promise<string>[] = [];
  let asked = 0;
  page.on('request', (request) => void (request.url().includes('/trpc/') && (asked += 1)));
  page.on('response', (response) => void (response.url().includes('/trpc/') && answers.push(response.text())));
  // Neither on the list of the plans, nor on a plan's own page, nor among the documents, which have a shelf for them.
  for (const [path, says] of [
    ['/plan/plans', 'This isn’t here, or it isn’t shared with you.'],
    ['/plan/plans/charter', 'This isn’t here, or it isn’t shared with you.'],
    ['/plan/documents', null],
  ] as const) {
    await page.goto(path);
    if (says) await expect(heading(page, says)).toBeVisible();
    else await expectPage(page, 'Documents');
    await expect(page.getByText(/Charter Approved|Scope statement/)).toHaveCount(0);
    // Everything the page asked for is answered, and read before the next page is opened.
    await expect.poll(async () => (await Promise.all(answers)).length - asked).toBe(0);
  }
  const sent = (await Promise.all(answers)).join('\n');
  expect(sent).toContain(DEMO.project);
  for (const id of ids) expect(sent).not.toContain(id);
  expect(sent).not.toContain(JSON.stringify(purpose).slice(1, -1));
});

test('the plans read right to left in Arabic', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'ar');
  await page.goto('/plan/plans/charter');
  await expect(heading(page, 'ميثاق المشروع')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('button', { name: 'النسخ: النسخة 1، اعتُمدت في 10 مارس' })).toBeVisible();
  // The plan itself was written in English, so it is set left to right for reading.
  const sheet = page.getByRole('article', { name: 'ميثاق المشروع' });
  await expect(sheet).toHaveAttribute('dir', 'ltr');
  await expect(sheet).toHaveAttribute('lang', 'en');
  await expect(sheet.getByRole('heading', { name: 'Purpose' })).toBeVisible();
  await setLanguage(page.request, 'en');
});

type PlanState = {
  documentId: string;
  version: { id: string; status: string; rowVersion: number; content: { sections: Record<string, Record<string, unknown>> } };
  versions: { id: string; number: number; status: string }[];
};
const planOf = (request: APIRequestContext, kind: string) => trpc<PlanState>(request, 'plans.get', { projectId: DEMO.project, kind }, 'query');

test('an open plan shows the co-manager’s new version, and its approval, without a reload', async ({ page, request }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/plans/charter');
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(page.getByText('10 March, by Layla Haddad')).toBeVisible();

  // Hana, signed in on their own computer, starts a new version.
  expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } })).ok()).toBe(true);
  await trpc(request, 'plans.newVersion', { documentId: (await planOf(request, 'charter')).documentId }, 'mutation');
  const chip = page.getByRole('button', { name: /^Versions: / });
  await expect(chip).toHaveAccessibleName('Versions: Draft, version 2');
  await chip.click();
  await expect(page.getByRole('menuitemradio', { name: 'Version 1, approved 10 March' })).toBeVisible();
  await page.keyboard.press('Escape');

  const draft = (await planOf(page.request, 'charter')).version;
  await trpc(page.request, 'plans.approve', { versionId: draft.id, rowVersion: draft.rowVersion, withoutReview: true }, 'mutation');
  await expect(chip).toHaveAccessibleName('Versions: Version 2, approved 10 March');
  await expect(page.getByRole('button', { name: 'Start version 3' })).toBeVisible();
});

test('an older version of a plan says it was replaced, not that it was never drafted', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  let charter = await planOf(page.request, 'charter');
  if (!charter.versions.some((v) => v.status === 'superseded')) {
    if (charter.version.status !== 'draft') {
      await trpc(page.request, 'plans.newVersion', { documentId: charter.documentId }, 'mutation');
      charter = await planOf(page.request, 'charter');
    }
    await trpc(page.request, 'plans.approve', { versionId: charter.version.id, rowVersion: charter.version.rowVersion, withoutReview: true }, 'mutation');
  }
  await page.goto('/plan/plans/charter');
  await expect(heading(page, 'Charter')).toBeVisible();
  await page.getByRole('button', { name: /^Versions: / }).click();
  await page.getByRole('menuitemradio', { name: 'Version 1, replaced' }).click();
  await expect(page.getByText('A newer version took its place.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Versions: Version 1, replaced' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Charter' }).getByRole('heading', { name: 'Purpose' })).toBeVisible();
  await expect(page.getByText(/isn’t written yet|Not written yet/)).toHaveCount(0);
});

test('a schedule whose milestones have moved in the Schedule is brought up to date before it is approved', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const schedule = await planOf(page.request, 'schedule');
  if (!schedule.versions.some((v) => v.status === 'draft')) await trpc(page.request, 'plans.newVersion', { documentId: schedule.documentId }, 'mutation');
  type Snapshot = { tasks: { id: string; name: string; version: number; deadline: string | null }[] };
  const milestone = async () => (await trpc<Snapshot>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((t) => t.name === 'User acceptance testing complete')!;
  const before = await milestone();
  await trpc(page.request, 'plan.updateTask', { taskId: before.id, version: before.version, deadline: '2027-08-10' }, 'mutation');
  try {
    await page.goto('/plan/plans/schedule');
    await expect(heading(page, 'Schedule baseline')).toBeVisible();
    const notice = page.getByRole('heading', { name: 'The Schedule’s dates have moved' });
    await expect(notice).toBeVisible();
    await expect(page.getByText('This draft still shows the ones before.')).toBeVisible();
    // Until that is settled the page leads to it, and nothing approves the plan.
    await expect(page.getByRole('button', { name: 'Settle the point' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Approve/ })).toHaveCount(0);

    await page.getByRole('button', { name: 'Use the Schedule’s dates' }).click();
    await expect(page.getByText('The milestones show the Schedule’s dates').first()).toBeAttached();
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole('article')).toContainText('10 August');
    await expect(page.getByRole('button', { name: 'Approve without a second opinion' })).toBeEnabled();
  } finally {
    // The Schedule gets its date back, and the schedule is approved showing it, as it was.
    const after = await milestone();
    await trpc(page.request, 'plan.updateTask', { taskId: after.id, version: after.version, deadline: before.deadline }, 'mutation');
    const draft = (await planOf(page.request, 'schedule')).version;
    if (draft.status === 'draft') {
      const refreshed = await trpc<{ rowVersion: number }>(page.request, 'plans.refreshMilestones', { versionId: draft.id, rowVersion: draft.rowVersion }, 'mutation');
      await trpc(page.request, 'plans.approve', { versionId: draft.id, rowVersion: refreshed.rowVersion, withoutReview: true }, 'mutation');
    }
  }
});

/** Signs the test's own request context in as Hana, the co-manager, working on their own computer. */
async function asHana(request: APIRequestContext) {
  expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } })).ok()).toBe(true);
}

test('an edit the co-manager saves while the project manager confirms the approval stops it, so nothing unseen is approved', async ({ page, request }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const plan = await planOf(page.request, 'charter');
  if (plan.version.status !== 'draft') await trpc(page.request, 'plans.newVersion', { documentId: plan.documentId }, 'mutation');
  await page.goto('/plan/plans/charter');
  await expect(heading(page, 'Charter')).toBeVisible();
  await page.getByRole('button', { name: 'Approve without a second opinion' }).click();
  const dialog = page.getByRole('dialog', { name: /^Approve version \d+$/ });
  await expect(dialog.getByText('It hasn’t had a second opinion.')).toBeVisible();

  // While the panel is open, Hana rewrites the charter's purpose, and the page shows it.
  await asHana(request);
  const draft = (await planOf(request, 'charter')).version;
  const purpose = draft.content.sections.purpose!;
  const rewritten = 'Give Qamar Health Cluster’s patients one secure portal, live by the go-live date in the contract.';
  await trpc(request, 'plans.editSection', { versionId: draft.id, rowVersion: draft.rowVersion, section: 'purpose', value: { ...purpose, text: rewritten } }, 'mutation');
  const words = page.getByRole('textbox', { name: 'Purpose, the words', includeHidden: true });
  await expect(words).toHaveValue(rewritten);

  await dialog.getByRole('button', { name: 'Approve it' }).click();
  await expect(dialog.getByText('Someone else changed this plan. It now shows their version.')).toBeVisible();
  expect((await planOf(page.request, 'charter')).version).toMatchObject({ id: draft.id, status: 'draft' });

  // Having seen the change, the project manager approves it.
  await dialog.getByRole('button', { name: 'Go back' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Approve without a second opinion' }).click();
  await dialog.getByRole('button', { name: 'Approve it' }).click();
  await expect(page.getByText('Approved. The team and the sponsor can read it').first()).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Approved', exact: true })).toBeVisible();
});

test('a section open for editing keeps what the manager typed when the co-manager saves it, and says so', async ({ page, request }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const scope = await planOf(page.request, 'scope');
  if (scope.version.status !== 'draft') await trpc(page.request, 'plans.newVersion', { documentId: scope.documentId }, 'mutation');
  await page.goto('/plan/plans/scope');
  await expect(heading(page, 'Scope statement')).toBeVisible();
  const field = page.getByRole('textbox', { name: 'Summary, the words' });
  await expect(field).toBeEditable();

  // Hana's words reach the server while the project manager is still typing over the ones from before.
  let hold = true;
  await page.route(
    (url) => url.pathname.includes('plans.get'),
    async (route) => {
      while (hold) await new Promise((done) => setTimeout(done, 50));
      await route.continue();
    },
  );
  await asHana(request);
  const draft = (await planOf(request, 'scope')).version;
  const theirs = 'Hana’s summary: the patient portal, delivered in two releases.';
  await trpc(request, 'plans.editSection', { versionId: draft.id, rowVersion: draft.rowVersion, section: 'summary', value: { ...draft.content.sections.summary, text: theirs } }, 'mutation');
  const yours = 'The portal, built in two releases, as half a sentence';
  await field.fill(yours);
  hold = false;

  // Neither is written over the other: the page says so, and both stand until one is kept.
  await expect(page.getByText('Someone else changed “Summary” while you were writing in it.')).toBeVisible();
  await expect(page.getByText('Not saved yet')).toBeVisible();
  await expect(field).toHaveValue(yours);
  expect((await planOf(request, 'scope')).version.content.sections.summary!.text).toBe(theirs);
  await page.getByRole('button', { name: new RegExp(`^From someone else.*${theirs}`) }).click();
  await expect(field).toHaveValue(theirs);
  await expect(page.getByText('Someone else changed “Summary” while you were writing in it.')).toHaveCount(0);
  await expect(page.getByText('Changes save as you type')).toBeVisible();
});

test('what a colleague writes in a plan meanwhile is shown under a gap that is filled in here, and under the words on a point’s card, and stands until it was seen', async ({ page, request }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await asHana(request);
  const scope = await planOf(request, 'scope');
  if (scope.version.status !== 'draft') await trpc(request, 'plans.newVersion', { documentId: scope.documentId }, 'mutation');
  type Table = { rows: { cells: Record<string, string> }[] };
  const sections = async () => (await planOf(request, 'scope')).version.content.sections;
  const accepted = async () => ((await sections()).deliverables as unknown as Table).rows.slice(0, 2).map((r) => r.cells.acceptance ?? '');
  const elsewhere = async (section: string, change: (was: never) => object) => {
    const { version } = await planOf(request, 'scope');
    await trpc(request, 'plans.editSection', { versionId: version.id, rowVersion: version.rowVersion, section, value: change(version.content.sections[section] as never) }, 'mutation');
  };
  const fill = (words: readonly string[]) => elsewhere('deliverables', (was: Table) => ({ ...was, rows: was.rows.map((r, i) => (i < words.length ? { ...r, cells: { ...r.cells, acceptance: words[i] } } : r)) }));
  // Two deliverables lose their criteria, so that the second opinion finds them.
  await fill(['', '']);
  await page.goto('/plan/plans/scope');
  await expect(heading(page, 'Scope statement')).toBeVisible();
  // The one it had on the phone, before this, has open points still.
  await askForSecondOpinion(page, { open: true });

  // Hana's words for the first reach the server before the page has heard of them.
  const [mine, theirs] = ['The client signs the acceptance form within its review period.', 'Hana’s criteria: both sides sign the design.'];
  await page.getByRole('note').filter({ hasText: '2 deliverables have no acceptance criteria' }).getByRole('button', { name: 'Fill them in' }).click();
  const panel = page.getByRole('dialog', { name: 'Fill them in' });
  const fields = panel.getByRole('textbox', { name: 'Accepted when', exact: true });
  for (const i of [0, 1]) await fields.nth(i).fill(mine);
  let hold = true;
  await page.route(
    (url) => url.pathname.includes('plans.get'),
    async (route) => {
      while (hold) await new Promise((done) => setTimeout(done, 50));
      await route.continue();
    },
  );
  await fill([theirs, '']);
  const keep = panel.getByRole('button', { name: 'Save', exact: true });
  await keep.click();
  hold = false;
  await expect(panel.getByRole('alert')).toContainText('Someone changed “Solution design document” while you were writing.');
  await expect(panel.getByText(`Now: ${theirs}`, { exact: true })).toBeVisible();
  await expect(fields.first()).toHaveValue(mine);
  expect(await accepted()).toEqual([theirs, '']);
  await keep.click();
  await expect(panel).toBeHidden();
  expect(await accepted()).toEqual([mine, mine]);

  // On a point's card, where the page has heard of Hana's words by the time these are kept.
  const card = page.getByRole('note').filter({ hasText: 'It does not say which of the two testing dates the plan follows' });
  const was = (await sections()).acceptance!.text as string;
  await card.getByRole('button', { name: 'Change it' }).click();
  const words = card.getByRole('textbox', { name: 'In “How acceptance works”, write' });
  await expect(words).toHaveValue(was);
  const here = `${was} Testing follows the 15 June release.`;
  await words.fill(here);
  const there = `${was} Hana’s: the date the client confirms holds.`;
  await elsewhere('acceptance', (now: object) => ({ ...now, text: there }));
  await expect(card.getByText(`Now: ${there}`, { exact: true })).toBeVisible();
  const change = card.getByRole('button', { name: 'Save the words' });
  await change.click();
  await expect(card.getByRole('alert')).toContainText('Someone changed “How acceptance works” while you were writing.');
  expect((await sections()).acceptance!.text).toBe(there);
  await change.click();
  await expect(words).toHaveCount(0);
  await expect.poll(async () => (await sections()).acceptance!.text).toBe(here);
});

test('what a plan couldn’t save before its page was left is back when the manager is, is saved then, and the page says so', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const scope = await planOf(page.request, 'scope');
  if (scope.version.status !== 'draft') await trpc(page.request, 'plans.newVersion', { documentId: scope.documentId }, 'mutation');
  await page.goto('/plan/plans/scope');
  const field = page.getByRole('textbox', { name: 'Summary, the words' });
  await expect(field).toBeEditable();
  const saves = (url: URL) => url.pathname.includes('plans.editSection');
  await page.route(saves, (route) => route.abort());
  const typed = 'The portal in two releases, typed while nothing could be saved.';
  await field.fill(typed);
  await expect(page.getByText('Not saved yet')).toBeVisible();

  // Beside a paper the navigation is folded to its spaces.
  await page.getByRole('navigation').getByRole('link', { name: 'Plan', exact: true }).click();
  await expectPage(page, 'Plan');
  await expect(field).toHaveCount(0);
  await page.unroute(saves);
  expect((await planOf(page.request, 'scope')).version.content.sections.summary!.text).not.toBe(typed);

  await page.goBack();
  await expect(field).toHaveValue(typed);
  await expect(page.getByText('Your unsaved words are back, and saved now')).toBeVisible();
  expect((await planOf(page.request, 'scope')).version.content.sections.summary!.text).toBe(typed);
});

test('an outline the co-manager changes while the project manager edits it is not overwritten unseen', async ({ page, request }) => {
  type Outline = { rowVersion: number; outline: { slides: { title: string }[] } };
  const outlineOf = async (r: APIRequestContext) =>
    (await trpc<{ drafts: { kind: string; draft: Outline | null }[] }>(r, 'kickoff.state', { projectId: DEMO.project }, 'query')).drafts.find((d) => d.kind === 'kickoff_outline')!.draft!;
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/plans/kickoff');
  await expect(heading(page, 'Kick-off')).toBeVisible();
  // The demo's kick-off was held, so its slides are a record until someone asks to change them.
  await fromMore(page, 'Change the slides');
  const title = page.getByRole('textbox', { name: 'Title of slide 1' });
  await expect(title).toBeEditable();

  // Hana renames the first slide on their own computer, and the page hasn't heard of it when the project manager types.
  let hold = true;
  await page.route(
    (url) => url.pathname.includes('kickoff.state'),
    async (route) => {
      while (hold) await new Promise((done) => setTimeout(done, 50));
      await route.continue();
    },
  );
  await asHana(request);
  const theirs = await outlineOf(request);
  const slides = theirs.outline.slides.map((s, i) => (i === 0 ? { ...s, title: 'Hana’s welcome' } : s));
  await trpc(request, 'kickoff.edit', { projectId: DEMO.project, kind: 'kickoff_outline', rowVersion: theirs.rowVersion, content: { ...theirs.outline, slides } }, 'mutation');
  await title.fill('Welcome, and who is who');
  hold = false;

  await expect(page.getByText('Someone else changed “The slides” while you were writing in it.')).toBeVisible();
  await expect(title).toHaveValue('Welcome, and who is who');
  await expect(page.getByRole('button', { name: /Hana’s welcome/ })).toBeVisible();
  expect((await outlineOf(page.request)).outline.slides[0]!.title).toBe('Hana’s welcome');
});

// On a phone (UX-72), once the journeys above have drafted the plan set: the phone checks in
// handheld-plan.spec.ts run before them, and drafting there would leave nothing for them to draft.
test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a plan section’s title keeps its words whole, with its pencil at its end, large enough to press', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/plans/scope');
    await expect(heading(page, 'Scope statement')).toBeVisible();
    const titles = ['Summary', 'Included', 'Excluded', 'Deliverables and acceptance', 'How acceptance works', 'Assumptions', 'Constraints', 'How changes are agreed'];
    for (const title of titles) {
      const pencil = page.getByRole('button', { name: `Change ${title}`, exact: true });
      await expect(pencil).toBeVisible();
      const head = (await page.getByRole('heading', { level: 3, name: title, exact: true }).boundingBox())!;
      const at = (await pencil.boundingBox())!;
      expect(at.width).toBeGreaterThanOrEqual(44);
      expect(at.height).toBeGreaterThanOrEqual(44);
      // The title has at least two thirds of the sheet to itself, so none breaks inside a word, and nothing stands on it.
      expect(at.x).toBeGreaterThanOrEqual(head.x + head.width - 1);
      expect(at.x - head.x).toBeGreaterThan(230);
      expect(at.y).toBeLessThan(head.y + head.height);
    }
  });
});
