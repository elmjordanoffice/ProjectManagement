import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DEMO, PLAN_KINDS, USERS, confirmFacts, confirmRegisters, ensureReading, expectPage, heading, openFromSidebar, searchField, setLanguage, settleDocuments, showMore, signInAs, trpc, waitingForDecision } from './helpers';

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

/** Asks for a second opinion on the plan open on the page and waits for Deputy's points. */
async function askForSecondOpinion(page: Page) {
  await page.getByRole('button', { name: /^(Ask for a second opinion|Ask again)$/ }).click();
  await expect(page.getByText('Reviewing the plan').first()).toBeVisible();
  await expect(page.getByText('Reviewing the plan')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByRole('heading', { level: 3, name: 'Deputy’s points' })).toBeVisible();
}

/** Clicks a button matching `name` until none is left, waiting for each answer to reload the list. */
async function answerEach(page: Page, name: RegExp, answer: (button: Locator) => Promise<void>) {
  const buttons = page.getByRole('button', { name });
  while ((await buttons.count()) > 0) {
    const before = await buttons.count();
    await answer(buttons.first());
    await expect(buttons).toHaveCount(before - 1);
  }
}

/** Says how a gap will be handled instead, in the sheet the Adjust button opened. */
async function adjustWith(page: Page, title: RegExp) {
  const sheet = page.getByRole('dialog', { name: title });
  await sheet.getByLabel('How you will fix it instead').fill('Agreed with the client at the kickoff, and written into the next version.');
  await sheet.getByRole('button', { name: /^Adjust( all)?$/ }).click();
  await expect(sheet).toBeHidden();
}

/**
 * Answers every point still waiting. Identical checks are promised a fix together; a gap the journey does
 * not fill in cannot be promised, so it is adjusted with a reason; every other point is promised a fix.
 */
async function acceptAll(page: Page) {
  await answerEach(page, /^I will fix them all: /, (b) => b.click());
  await answerEach(page, /^Adjust all: /, async (b) => {
    await b.click();
    await adjustWith(page, /^Adjust the fix for \d+ points?$/);
  });
  await answerEach(page, /^Fix now: /, async (b) => {
    await b.locator('xpath=ancestor::*[@role="group"][1]').getByRole('button', { name: /^Adjust: / }).click();
    await adjustWith(page, /^Adjust the fix$/);
  });
  await answerEach(page, /^I will fix it: /, (b) => b.click());
  await expect(page.getByText('Every point is answered.').first()).toBeVisible();
}

/**
 * The contract gives acceptance criteria for no deliverable by name, so the second opinion finds all
 * five without one: one group, answered by filling each in (UX-58). It cannot be promised all at
 * once. The contract's general criterion is offered as a start for the first; the rest are typed.
 * The fixes change the plan, so the second opinion is asked again, and the gaps are gone from it.
 */
async function fillAcceptance(page: Page) {
  const group = page.getByRole('group', { name: '5 deliverables have no acceptance criteria' });
  await expect(group.getByText('5 still open')).toBeVisible();
  await expect(group.getByRole('button', { name: /^I will fix them all: / })).toHaveCount(0);
  const fixNow = group.getByRole('button', { name: /^Fix now: / });
  const sheet = page.getByRole('dialog', { name: 'Fill in “Accepted when”' });
  const field = sheet.getByLabel('Accepted when', { exact: true });

  await fixNow.first().click();
  const offered = sheet.getByRole('list', { name: 'From the contract' }).getByRole('listitem');
  await expect(offered).toHaveCount(1);
  await expect(offered).toContainText('For every deliverable');
  // Saving nothing is refused: the gap would still be there.
  await sheet.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(sheet.getByText('Fill it in first. This point is closed once the plan has what it asks for.')).toBeVisible();
  await offered.getByRole('button', { name: /^Use this: / }).click();
  await expect(field).toHaveValue('A deliverable is deemed accepted if the Client does not respond within the review period');
  await field.fill('The client signs the acceptance form within its review period.');
  await sheet.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(group.getByText('4 still open')).toBeVisible();

  for (let open = 4; open > 0; open--) {
    await fixNow.first().click();
    await field.fill('The client signs the acceptance form within its review period.');
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(sheet).toBeHidden();
    await expect(fixNow).toHaveCount(open - 1);
  }
  await expect(page.getByText('The plan changed after this second opinion. Ask again to review the changes.')).toBeVisible();
  await askForSecondOpinion(page);
  await expect(page.getByRole('group', { name: /deliverables? (has|have) no acceptance criteria$/ })).toHaveCount(0);
}

async function approve(page: Page, plan: string) {
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: `Approve ${plan}` });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText(`You approved ${plan}.`)).toBeVisible();
  await expect(page.getByText(/^Approved on .* by Layla Haddad$/)).toBeVisible();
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

  // Every fact is reviewed and every issue settled. Drafting the plans is setup work, which the
  // Overview's next step ranks after the delivery: the two late pieces that hold up the most work still come first (UX-10).
  await settleDocuments(page.request);
  await page.goto('/today');
  await expect(page.getByTestId('next-step')).toHaveText(/^Two pieces are late: Write the solution design document \(Yousef Karim, \d+ days\) and UX design and clickable prototype \(Dana Yassin, \d+ days\)\./);

  // From step 3b the stakeholder register, the matrix, the risk register and the communication plan
  // are drawn from the registers (docs/spaces-and-registers.md section 13), so the registers start
  // first (journey R1). On Plan's home, code composes what comes straight from the contract and the
  // team list, and Deputy drafts the rest (hand-written fixtures/demo-registers.ts). The assumption
  // whose number none of its sources gives is dropped, and nothing counts until it is confirmed.
  await page.goto('/plan');
  const things = page.getByTestId('plan-things');
  await expect(things.getByText('The registers are empty')).toBeVisible();
  await things.getByRole('button', { name: 'Start the registers' }).click();
  await expect(page.getByText('The registers are started. Deputy is drafting the rest.')).toBeVisible();
  await expect(things.getByText('Deputy is drafting the registers')).toHaveCount(0, { timeout: 60_000 });
  await expect(things.getByTestId('kept-dropped-assumption')).toContainText('Kept 4, dropped 1');
  await expect(things.getByTestId('kept-dropped-assumption')).toContainText('Hand-written test answer');
  const waiting = things.getByRole('list', { name: /drafts to confirm$/ });
  await expect(waiting.getByRole('link', { name: /^Assumptions .*4 drafts to confirm$/ })).toBeVisible();
  await expect(waiting.getByRole('link', { name: /^Risks .*5 drafts to confirm$/ })).toBeVisible();
  // Confirming happens in each register; the four plans' rows are confirmed here as the project manager would there.
  await confirmRegisters(page.request, ['risks', 'stakeholders', 'matrix', 'communication']);
  await page.reload();
  await expect(waiting.getByRole('link', { name: /^Risks / })).toHaveCount(0);
  await expect(waiting.getByRole('link', { name: /^Assumptions .*4 drafts to confirm$/ })).toBeVisible();

  await openFromSidebar(page, 'Plan', 'Charter and plans');
  await expect(heading(page, 'Charter and plans')).toBeVisible();
  await expect(page.getByTestId('plans-sentence')).toHaveText('0 of 7 plans approved.');

  // Draft all seven, in English.
  await page.getByRole('button', { name: 'Draft the plans' }).click();
  const sheet = page.getByRole('dialog', { name: 'Draft the plans' });
  await expect(sheet.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByRole('button', { name: 'Draft the plans' }).click();
  await expect(page.getByText('Drafting has started. The sections from the contract and the team are ready now.')).toBeVisible();
  await expect(page.getByText('Deputy is drafting').first()).toBeVisible();
  await expect(page.getByText('Deputy is drafting')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByText('12 of 12 sections written')).toBeVisible();
  // Each card ends in what its plan needs next (UX-50): every draft waits for a second opinion.
  await expect(page.getByTestId('plan-next-charter')).toHaveText('Ask for a second opinion');
  await expect(page.getByTestId('plan-next-risks')).toHaveText('Ask for a second opinion');

  // The charter: Deputy's suggestions show their sources and are labelled as hand-written test text.
  await page.locator('a[href="/plan/plans/charter"]').click();
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(page.getByText(/^Test text: what Deputy would suggest here was written by hand/).first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Purpose' })).toBeVisible();
  await expect(page.getByRole('listitem', { name: 'Fact: Clause 2.1' }).first()).toBeVisible();

  // Edit a section by hand: the entry becomes the manager's.
  await page.getByRole('button', { name: 'Edit: Purpose' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit Purpose' });
  await edit.getByLabel('Purpose', { exact: true }).fill('Give Qamar Health Cluster’s patients one secure portal for appointments, results, prescriptions and messages, live by the go-live date in the contract.');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByText('Give Qamar Health Cluster’s patients one secure portal for appointments')).toBeVisible();
  await expect(page.getByText('Edited by hand').first()).toBeVisible();

  // The second opinion: Almodeer's checks and Deputy's points, each answered.
  await expect(page.getByText('This version hasn’t had a second opinion.').first()).toBeVisible();
  await askForSecondOpinion(page);
  await expect(page.getByText('3 points waiting')).toBeVisible();
  // Under the title, one line says what the points are and what to do with each (UX-24).
  await expect(page.getByText('Points raised by Almodeer’s checks and by Deputy. Say that you will fix each one, adjust the fix, or dismiss it.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeDisabled();
  await expect(page.getByText('Answer the 3 open points in the second opinion first.')).toBeVisible();

  // Each point says where it is, and shows it in the plan (UX-58).
  await page.getByRole('button', { name: /^Show it in / }).first().click();
  await expect(page.locator(':focus')).toBeInViewport();

  // The Overview names the plan with open points and opens it at its second opinion (UX-23).
  await page.goto('/today');
  const row = await waitingForDecision(page, (list) => list.getByRole('link', { name: /^Charter: 3 review points/ }));
  await row.click();
  await expect(page).toHaveURL(/\/plan\/plans\/charter\?focus=second-opinion$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Second opinion' })).toBeInViewport();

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

  await page.getByRole('button', { name: /^I will fix it: Success is not tied to patients/ }).click();
  await expect(page.getByText('2 points waiting')).toBeVisible();

  await page.getByRole('button', { name: /^Dismiss: The risks leave out/ }).click();
  const dismiss = page.getByRole('dialog', { name: 'Dismiss this point' });
  await dismiss.getByRole('button', { name: 'Dismiss' }).click();
  await expect(dismiss.getByText('Say why, so the reason is kept with the plan.')).toBeVisible();
  await dismiss.getByLabel('Why it doesn’t apply').fill('The review periods are already planned as tasks in the Schedule.');
  await dismiss.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByText('Reason: The review periods are already planned as tasks in the Schedule.')).toBeVisible();

  await page.getByRole('button', { name: /^Adjust: A number or date here isn’t in the sources/ }).click();
  const adjust = page.getByRole('dialog', { name: 'Adjust the fix' });
  await adjust.getByLabel('How you will fix it instead').fill('We will confirm the number of testers with the client in the first email.');
  await adjust.getByRole('button', { name: 'Adjust' }).click();
  await expect(page.getByText('Every point is answered.')).toBeVisible();
  await expect(page.getByText(/^Adjusted by Layla Haddad on /)).toBeVisible();

  await approve(page, 'the charter');
  await expect(page.getByRole('button', { name: 'Start a new version' })).toBeVisible();

  // On Charter and plans, the approved charter has nothing left to do, so it moves after the drafts.
  await page.goto('/plan/plans');
  await expect(page.getByTestId('plan-next-charter')).toHaveCount(0);
  const cards = page.locator('a[href^="/plan/plans/"]:not([href="/plan/plans/kickoff"])');
  await expect(cards.last()).toHaveAttribute('href', '/plan/plans/charter');

  // Every other plan is challenged, answered and approved in turn. The contract gives no acceptance
  // criteria, so the project manager writes them into the scope first.
  for (const kind of PLAN_KINDS.filter((k) => k !== 'charter')) {
    await page.goto(`/plan/plans/${kind}`);
    await expect(heading(page, PLAN_TITLES[kind])).toBeVisible();
    await askForSecondOpinion(page);
    if (kind === 'scope') await fillAcceptance(page);
    await acceptAll(page);
    await approve(page, `the ${PLAN_TITLES[kind].toLowerCase()}`);
  }

  await page.goto('/plan/plans');
  await expect(page.getByTestId('plans-sentence')).toHaveText('7 of 7 plans approved.');
  await expect(page.getByText(/^Approved on .* by Layla Haddad$/)).toHaveCount(7);

  // The risk register is found by typing in search (UX-51).
  await page.keyboard.press('Control+k');
  await searchField(page).fill('risk');
  await page.getByRole('option', { name: /^Risk register/ }).click();
  await expect(heading(page, 'Risk register')).toBeVisible();

  // Today's "Risks and issues" reads the live register (UX-51, step 2): the three confirmed risks that
  // need attention, the most serious first, each with its owner and early sign, opening its sheet in the register.
  await page.goto('/today');
  await showMore(page);
  const top = page.getByTestId('overview-risks').getByRole('list', { name: 'Top risks' }).getByRole('listitem');
  await expect(top).toHaveCount(3);
  await expect(top.first()).toContainText('The testing release is planned for the wrong one of its two dates.');
  await expect(top.first()).toContainText('Early sign: ');
  await top.first().getByRole('link').click();
  await expect(page).toHaveURL(/\/plan\/risks\?entry=/);
  await expect(page.getByRole('dialog', { name: /The testing release is planned for the wrong one of its two dates\.$/ })).toBeVisible();

  // Approving the schedule saved a baseline of the Schedule.
  const baselineAfter = (await trpc<Snapshot>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).baseline?.savedOn ?? null;
  expect(baselineAfter).not.toBeNull();
  expect(baselineAfter).not.toEqual(baselineBefore);
});

test('an approved plan exports to Word and PDF, with headings in English or Arabic', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/plans/charter');
  await expect(heading(page, 'Charter')).toBeVisible();
  const exportAs = async (format: 'Word document' | 'PDF', language: 'English' | 'Arabic') => {
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const sheet = page.getByRole('dialog', { name: 'Export the charter' });
    await sheet.getByRole('radio', { name: format }).click();
    await sheet.getByRole('radio', { name: language }).click();
    const download = page.waitForEvent('download');
    await sheet.getByRole('button', { name: 'Download' }).click();
    const file = await download;
    await expect(sheet).toBeHidden();
    return { name: file.suggestedFilename(), bytes: await readFile((await file.path())!) };
  };

  const word = await exportAs('Word document', 'English');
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
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Export the charter' });
  await sheet.getByRole('radio', { name: 'PDF' }).click();
  await sheet.getByRole('button', { name: 'Download' }).click();
  await expect(page.getByText('The file couldn’t be prepared. Try again.')).toBeVisible();
  // The server's answer is not opened in place of the app, and the choice is still there to try again.
  await expect(page).toHaveURL(/\/plan\/plans\/charter$/);
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Download' })).toBeEnabled();
});

test('the kickoff drafts are written from the approved charter, edited, copied and marked as sent', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await signInAs(page, USERS.layla.email, '/plan/plans/kickoff');
  await expect(heading(page, 'Kickoff drafts')).toBeVisible();

  await page.getByRole('button', { name: 'Draft it' }).first().click();
  await expect(page.getByText('Welcome and introductions')).toBeVisible({ timeout: 60_000 });

  await page.getByRole('button', { name: 'Draft it' }).click();
  await expect(page.getByText('Dear Salma,', { exact: false })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Draft. Not sent.')).toHaveCount(2);

  await page.getByRole('button', { name: 'Edit the email' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit the email' });
  await edit.getByLabel('Subject', { exact: true }).fill('Qamar patient portal: our team and the kickoff');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Qamar patient portal: our team and the kickoff')).toBeVisible();

  await page.getByRole('button', { name: 'Copy the email' }).click();
  await expect(page.getByText('Copied.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Qamar patient portal: our team and the kickoff');

  // Almodeer sends nothing: the project manager marks the email as sent from their own mail.
  await page.getByRole('button', { name: 'Mark as sent' }).click();
  await page.getByRole('dialog', { name: 'Mark the email as sent' }).getByRole('button', { name: 'Mark as sent' }).click();
  await expect(page.getByText(/^Marked as sent on .* by Layla Haddad$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit the email' })).toHaveCount(0);
});

type KickoffState = { drafts: { kind: string; draft: { rowVersion: number } | null }[] };

test('drafting a kickoff draft again asks first, since Deputy’s new draft replaces the edited one', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/plans/kickoff');
  await expect(heading(page, 'Kickoff drafts')).toBeVisible();
  await expect(page.getByText('Welcome and introductions')).toBeVisible();
  const outline = async () => (await trpc<KickoffState>(page.request, 'kickoff.state', { projectId: DEMO.project }, 'query')).drafts.find((d) => d.kind === 'kickoff_outline')!.draft!;
  const before = await outline();
  // Deputy answers from fixtures in moments, so the drafting state may never be drawn; what was asked of the server is checked instead.
  const isDraftRequest = (r: { method(): string; url(): string }) => r.method() === 'POST' && r.url().includes('kickoff.draft');
  const asked: string[] = [];
  page.on('request', (r) => {
    if (isDraftRequest(r)) asked.push(r.url());
  });

  // The email is marked as sent, so only the outline can be drafted again.
  await page.getByRole('button', { name: 'Draft again' }).click();
  const ask = page.getByRole('dialog', { name: 'Draft the outline again' });
  await expect(ask.getByText('Deputy’s new draft replaces this one, with any changes you made. The current text isn’t kept.')).toBeVisible();
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(ask).toBeHidden();
  expect(asked).toEqual([]);
  expect((await outline()).rowVersion).toBe(before.rowVersion);

  await page.getByRole('button', { name: 'Draft again' }).click();
  const sent = page.waitForResponse((r) => isDraftRequest(r.request()));
  await ask.getByRole('button', { name: 'Draft again' }).click();
  expect((await sent).ok()).toBe(true);
  await expect(ask).toBeHidden();
  // Deputy's new draft takes the old one's place once the job is done.
  await expect.poll(async () => (await outline()).rowVersion, { timeout: 60_000 }).toBeGreaterThan(before.rowVersion);
  await expect(page.getByText('Welcome and introductions')).toBeVisible();
});

test('readiness follows the approved plans, the manager marks what Almodeer cannot see, and the stage moves', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/report/stages');
  await expectPage(page, 'Stages');
  const path = page.getByRole('group', { name: 'The project’s stages' });
  await expect(path.getByRole('button', { name: 'Starting up, 5 of 5 ready, the management stage now' })).toBeVisible();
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

  // Each stage on the path opens its own list beneath it.
  // From step 3b the communication item reads the live plan, which reaches every party but Bayan
  // Hosting (docs/spaces-and-registers.md sections 17 and 18.2: "nothing reaches Bayan Hosting").
  await path.getByRole('button', { name: 'Planning, 5 of 6 ready' }).click();
  await expect(page.getByText('Every deliverable in the approved scope has acceptance criteria', { exact: true })).toBeVisible();
  await expect(page.getByText('The approved Schedule baseline holds time back before acceptance', { exact: true })).toBeVisible();
  await expect(page.getByText('No message with an owner reaches 1 party', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Stakeholders, for: How and when each party hears from the project' })).toBeVisible();

  // What Almodeer cannot see in delivery waits for the manager's word, with a few words of what shows it. Decisions are read
  // from the decision log from step 3b, where the demo's decided design review is (docs/living-plans.md section 14).
  await path.getByRole('button', { name: /^Delivering, / }).click();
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
  await expect(page.getByText('Owners check in on their commitments every week.')).toBeVisible();
  // What was pressed has gone, so the keyboard stands on the way back.
  const undo = page.getByRole('button', { name: `Undo: ${CHECK}` });
  await expect(undo).toBeFocused();
  await undo.press('Enter');
  await expect(page.getByText('Owners check in on their commitments every week.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: `Mark as ready or not needed: ${CHECK}` })).toBeFocused();
  await expect(shows).toHaveCount(0);

  // The project manager moves the project on to planning, takes it back, and moves it on again.
  await path.getByRole('button', { name: /^Starting up, / }).click();
  const moved = page.getByText(/^The\s+management\s+stage\s+is\s+now\s+Planning$/).first();
  await page.getByRole('button', { name: 'Start Planning', exact: true }).click();
  await expect(moved).toBeVisible();
  await expect(path.getByRole('button', { name: /^Planning, .*, the management stage now$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(path.getByRole('button', { name: /^Starting up, .*, the management stage now$/ })).toBeVisible();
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
  await expect(page.getByRole('group', { name: 'The project’s stages' }).getByRole('button', { name: /^[A-Z][a-z ]+, \d+ of \d+ ready, the management stage now$/ })).toBeVisible();
});

test('the team reads the approved plans without changing them', async ({ page }) => {
  await signInAs(page, USERS.yousef.email);
  // An earlier journey leaves Yousef reading in Arabic; this one reads in English.
  await setLanguage(page.request, 'en');
  await page.goto('/plan/plans');
  await expect(heading(page, 'Charter and plans')).toBeVisible();
  await expect(page.getByText('You are reading the approved version. The project manager and co-manager edit the plans.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Kickoff drafts' })).toHaveCount(0);
  await page.locator('a[href="/plan/plans/charter"]').click();
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Edit: / })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: 'Second opinion' })).toHaveCount(0);
});

test('the responsibility matrix marks where each row came from, and names each mark once above the table (UX-65)', async ({ page }) => {
  await signInAs(page, USERS.yousef.email);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/plans/responsibilities');
  await expect(heading(page, 'Responsibility matrix')).toBeVisible();
  const table = page.getByRole('table', { name: 'Matrix' });
  const rows = table.getByRole('rowheader');
  await expect(rows.first()).toBeVisible();
  const count = await rows.count();
  expect(count).toBeGreaterThan(1);
  // Each row carries one mark, read out by name, beside the activity and level with its first line.
  for (let i = 0; i < count; i++) await expect(rows.nth(i).getByRole('img')).toHaveCount(1);
  const mark = (await rows.first().getByRole('img').boundingBox())!;
  const name = (await rows.first().getByText('Solution design document', { exact: true }).boundingBox())!;
  expect(mark.x + mark.width).toBeLessThanOrEqual(name.x);
  expect(mark.y + mark.height / 2).toBeGreaterThan(name.y);
  expect(mark.y + mark.height / 2).toBeLessThan(name.y + 24);
  // The words for the mark appear once, in the key above the table, not on every row.
  const word = (await rows.first().getByRole('img').getAttribute('aria-label'))!;
  await expect(table.getByText(word, { exact: true })).toHaveCount(0);
  await expect(page.getByText(word, { exact: true })).toHaveCount(1);
  const key = (await page.getByText(word, { exact: true }).boundingBox())!;
  expect(key.y).toBeLessThan((await table.boundingBox())!.y);
});

test('the co-manager starts a new version and edits it, but only the project manager approves', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/plan/plans/scope');
  await expect(heading(page, 'Scope statement')).toBeVisible();
  await page.getByRole('button', { name: 'Start a new version' }).click();
  await expect(page.getByText('Only the project manager approves.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Edit: / }).first()).toBeVisible();
  await page.goto('/plan/plans');
  await expect(page.getByText('Approved, new version in draft')).toBeVisible();
  await expect(page.getByTestId('plan-next-scope')).toHaveText('Ask for a second opinion');
});

test('on a phone, the status card leads to the second opinion below the document', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'en');
  // The co-manager's new version of the scope has not had a second opinion yet.
  await page.goto('/plan/plans/scope');
  await expect(heading(page, 'Scope statement')).toBeVisible();
  const title = page.getByRole('heading', { level: 2, name: 'Second opinion' });
  await expect(title).not.toBeInViewport();
  await page.getByRole('button', { name: 'Go to the second opinion' }).click();
  await expect(title).toBeInViewport();
});

test('a client representative is not shown the plans', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/plan/plans');
  await expect(page.getByText('Not shared with you')).toBeVisible();
  await expect(page.getByText('The charter and plans are kept for the project team.')).toBeVisible();
});

test('the plans read right to left in Arabic', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'ar');
  await page.goto('/plan/plans/charter');
  await expect(heading(page, 'ميثاق المشروع')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 2, name: 'الغاية' })).toBeVisible();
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
  await expect(page.getByText(/^Approved on .* by Layla Haddad$/)).toBeVisible();

  // Hana, signed in on their own computer, starts a new version.
  expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } })).ok()).toBe(true);
  await trpc(request, 'plans.newVersion', { documentId: (await planOf(request, 'charter')).documentId }, 'mutation');
  await expect(page.getByText('Approved, new version in draft')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Version 2/ })).toBeVisible();

  const draft = (await planOf(page.request, 'charter')).version;
  await trpc(page.request, 'plans.approve', { versionId: draft.id, rowVersion: draft.rowVersion, withoutReview: true }, 'mutation');
  await expect(page.getByText('Approved, new version in draft')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start a new version' })).toBeVisible();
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
  await page.getByRole('link', { name: /^Version 1/ }).click();
  await expect(page.getByText('You are looking at version 1.')).toBeVisible();
  await expect(page.getByText('Replaced', { exact: true })).toBeVisible();
  await expect(page.getByText('Not drafted')).toHaveCount(0);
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
    const notice = page.getByText(/^The Schedule’s milestone dates have changed since this draft\./);
    await expect(notice).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeDisabled();
    await expect(page.getByText('The Schedule’s milestone dates have changed. Use them in the Schedule baseline first.')).toBeVisible();

    await page.getByRole('button', { name: 'Use the plan’s dates' }).click();
    await expect(page.getByText('The milestones now show the Schedule’s dates.')).toBeVisible();
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeEnabled();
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
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Approve the charter' });
  await expect(dialog).toBeVisible();

  // While the dialog is open, Hana rewrites the charter's purpose, and the page shows it.
  await asHana(request);
  const draft = (await planOf(request, 'charter')).version;
  const purpose = draft.content.sections.purpose!;
  const rewritten = 'Give Qamar Health Cluster’s patients one secure portal, live by the go-live date in the contract.';
  await trpc(request, 'plans.editSection', { versionId: draft.id, rowVersion: draft.rowVersion, section: 'purpose', value: { ...purpose, text: rewritten } }, 'mutation');
  await expect(page.getByText(rewritten)).toBeVisible();

  await dialog.getByRole('button', { name: 'Approve without one' }).click();
  await expect(page.getByText('Someone else changed this plan. It now shows their version.')).toBeVisible();
  await expect(dialog).toBeHidden();
  expect((await planOf(page.request, 'charter')).version).toMatchObject({ id: draft.id, status: 'draft' });

  // Having seen the change, the project manager approves it.
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await dialog.getByRole('button', { name: 'Approve without one' }).click();
  await expect(page.getByText('You approved the charter.')).toBeVisible();
});

test('a section open for editing keeps what the manager typed when the co-manager saves it, and says so', async ({ page, request }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const scope = await planOf(page.request, 'scope');
  if (scope.version.status !== 'draft') await trpc(page.request, 'plans.newVersion', { documentId: scope.documentId }, 'mutation');
  await page.goto('/plan/plans/scope');
  await expect(heading(page, 'Scope statement')).toBeVisible();
  await page.getByRole('button', { name: 'Edit: Summary' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit Summary' });
  const field = edit.getByLabel('Summary', { exact: true });
  await field.fill('The portal, built in two releases, as half a sentence');
  // The warning arrives while the manager types, so it goes in a live region that is already there:
  // a screen reader announces a change to one, not a region that appears along with its text.
  const region = edit.getByRole('status');
  await expect(region).toBeAttached();
  await expect(region).toHaveText('');

  await asHana(request);
  const draft = (await planOf(request, 'scope')).version;
  await trpc(
    request,
    'plans.editSection',
    { versionId: draft.id, rowVersion: draft.rowVersion, section: 'summary', value: { ...draft.content.sections.summary, text: 'Hana’s summary: the patient portal, delivered in two releases.' } },
    'mutation',
  );

  const notice = region.getByText(/^Someone else saved this section while you were editing it\./);
  await expect(notice).toBeVisible();
  await expect(field).toHaveValue('The portal, built in two releases, as half a sentence');
  await edit.getByRole('button', { name: 'Start from the saved version' }).click();
  await expect(field).toHaveValue('Hana’s summary: the patient portal, delivered in two releases.');
  await expect(notice).toHaveCount(0);
  await edit.getByRole('button', { name: 'Cancel' }).click();
  await expect(edit).toBeHidden();
});

test('an outline the co-manager changes while the project manager edits it is not overwritten unseen', async ({ page, request }) => {
  type Outline = { rowVersion: number; outline: { slides: { title: string }[] } };
  const outlineOf = async (r: APIRequestContext) =>
    (await trpc<{ drafts: { kind: string; draft: Outline | null }[] }>(r, 'kickoff.state', { projectId: DEMO.project }, 'query')).drafts.find((d) => d.kind === 'kickoff_outline')!.draft!;
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/plans/kickoff');
  await expect(heading(page, 'Kickoff drafts')).toBeVisible();
  await page.getByRole('button', { name: 'Edit the outline' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit the outline' });
  await edit.getByLabel('Title', { exact: true }).first().fill('Welcome, and who is who');

  // While the sheet is open, Hana renames the first slide, and the page behind it shows Hana's title.
  await asHana(request);
  const theirs = await outlineOf(request);
  const slides = theirs.outline.slides.map((s, i) => (i === 0 ? { ...s, title: 'Hana’s welcome' } : s));
  await trpc(request, 'kickoff.edit', { projectId: DEMO.project, kind: 'kickoff_outline', rowVersion: theirs.rowVersion, content: { ...theirs.outline, slides } }, 'mutation');
  await expect(page.getByText('Hana’s welcome')).toBeVisible();

  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Someone else changed this plan. It now shows their version.')).toBeVisible();
  expect((await outlineOf(page.request)).outline.slides[0]!.title).toBe('Hana’s welcome');
});

// On a phone (UX-72), once the journeys above have drafted the plan set: the phone checks in
// handheld-plan.spec.ts run before them, and drafting there would leave nothing for them to draft.
test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a plan section’s title takes the full width, with the pencil on the line below', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/plans/scope');
    await expect(heading(page, 'Scope statement')).toBeVisible();
    const edit = page.getByRole('button', { name: /^Edit: / }).first();
    const title = (await edit.getAttribute('aria-label'))!.replace(/^Edit: /, '');
    const head = (await page.getByRole('heading', { level: 2, name: title, exact: true }).boundingBox())!;
    const pencil = (await edit.boundingBox())!;
    expect(pencil.y).toBeGreaterThan(head.y + head.height);
  });
});
