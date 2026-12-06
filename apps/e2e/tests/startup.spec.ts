import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { DEMO, PLAN_KINDS, USERS, confirmFacts, ensureReading, heading, setLanguage, settleDocuments, signInAs, trpc } from './helpers';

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
  schedule: 'Schedule',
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

/** Accepts every point still waiting, one at a time, as each answer reloads the list. */
async function acceptAll(page: Page) {
  const accept = page.getByRole('button', { name: /^Accept: / });
  while ((await accept.count()) > 0) {
    const before = await accept.count();
    await accept.first().click();
    await expect(accept).toHaveCount(before - 1);
  }
  await expect(page.getByText('Every point is answered.')).toBeVisible();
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
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'en');
  await ensureReading(page.request);
  await confirmFacts(page.request);
  type Snapshot = { baseline: { savedAt: string } | null };
  const baselineBefore = (await trpc<Snapshot>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).baseline?.savedAt ?? null;

  // Every fact is reviewed and every issue settled: the overview's next step is drafting.
  await settleDocuments(page.request);
  await page.goto('/overview');
  await expect(page.getByText('The facts are reviewed. Deputy can draft the charter and the other plans from them.')).toBeVisible();
  await page.getByRole('button', { name: 'Draft the plans' }).click();
  await expect(heading(page, 'Charter and plans')).toBeVisible();
  await expect(page.getByText('0 of 7 approved')).toBeVisible();

  // Draft all seven, in English.
  await page.getByRole('button', { name: 'Draft the plans' }).click();
  const sheet = page.getByRole('dialog', { name: 'Draft the plans' });
  await expect(sheet.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByRole('button', { name: 'Draft the plans' }).click();
  await expect(page.getByText('Drafting has started. The sections from the contract and the team are ready now.')).toBeVisible();
  await expect(page.getByText('Deputy is drafting').first()).toBeVisible();
  await expect(page.getByText('Deputy is drafting')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByText('12 of 12 sections written')).toBeVisible();

  // The charter: Deputy's suggestions show their sources and are labelled as hand-written test text.
  await page.locator('a[href="/plans/charter"]').click();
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
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeDisabled();
  await expect(page.getByText('Answer the 3 open points in the second opinion first.')).toBeVisible();

  await page.getByRole('button', { name: /^Accept: Success is not tied to patients/ }).click();
  await expect(page.getByText('2 points waiting')).toBeVisible();

  await page.getByRole('button', { name: /^Dismiss: The risks leave out/ }).click();
  const dismiss = page.getByRole('dialog', { name: 'Dismiss this point' });
  await dismiss.getByRole('button', { name: 'Dismiss' }).click();
  await expect(dismiss.getByText('Say why, so the reason is kept with the plan.')).toBeVisible();
  await dismiss.getByLabel('Why it doesn’t apply').fill('The review periods are already planned as tasks in the Project plan.');
  await dismiss.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByText('Reason: The review periods are already planned as tasks in the Project plan.')).toBeVisible();

  await page.getByRole('button', { name: /^Adjust: A number or date here isn’t in the sources/ }).click();
  const adjust = page.getByRole('dialog', { name: 'Adjust the fix' });
  await adjust.getByLabel('How you will fix it instead').fill('We will confirm the number of testers with the client in the first email.');
  await adjust.getByRole('button', { name: 'Adjust' }).click();
  await expect(page.getByText('Every point is answered.')).toBeVisible();
  await expect(page.getByText(/^Adjusted by Layla Haddad on /)).toBeVisible();

  await approve(page, 'the charter');
  await expect(page.getByRole('button', { name: 'Start a new version' })).toBeVisible();

  // Every other plan is challenged, answered and approved in turn. The contract gives no acceptance
  // criteria, so the project manager writes them into the scope first.
  for (const kind of PLAN_KINDS.filter((k) => k !== 'charter')) {
    await page.goto(`/plans/${kind}`);
    await expect(heading(page, PLAN_TITLES[kind])).toBeVisible();
    if (kind === 'scope') {
      await page.getByRole('button', { name: 'Edit: Deliverables and acceptance' }).click();
      const table = page.getByRole('dialog', { name: 'Edit Deliverables and acceptance' });
      const fields = table.getByLabel('Accepted when', { exact: true });
      await expect(fields).toHaveCount(5);
      for (let i = 0; i < 5; i++) await fields.nth(i).fill('The client signs the acceptance form within its review period.');
      await table.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByText('Saved.')).toBeVisible();
    }
    await askForSecondOpinion(page);
    await acceptAll(page);
    await approve(page, `the ${PLAN_TITLES[kind].toLowerCase()}`);
  }

  await page.goto('/plans');
  await expect(page.getByText('7 of 7 approved')).toBeVisible();
  await expect(page.getByText(/^Approved on .* by Layla Haddad$/)).toHaveCount(7);

  // Approving the schedule saved a baseline of the Project plan.
  const baselineAfter = (await trpc<Snapshot>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).baseline?.savedAt ?? null;
  expect(baselineAfter).not.toBeNull();
  expect(baselineAfter).not.toEqual(baselineBefore);
});

test('an approved plan exports to Word and PDF, with headings in English or Arabic', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plans/charter');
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
  await signInAs(page, USERS.layla.email, '/plans/charter');
  await expect(heading(page, 'Charter')).toBeVisible();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Export the charter' });
  await sheet.getByRole('radio', { name: 'PDF' }).click();
  await sheet.getByRole('button', { name: 'Download' }).click();
  await expect(page.getByText('The file couldn’t be prepared. Try again.')).toBeVisible();
  // The server's answer is not opened in place of the app, and the choice is still there to try again.
  await expect(page).toHaveURL(/\/plans\/charter$/);
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Download' })).toBeEnabled();
});

test('the kickoff drafts are written from the approved charter, edited, copied and marked as sent', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await signInAs(page, USERS.layla.email, '/plans/kickoff');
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

test('drafting a kickoff draft again asks first, since Deputy’s new draft replaces the edited one', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plans/kickoff');
  await expect(heading(page, 'Kickoff drafts')).toBeVisible();
  await expect(page.getByText('Welcome and introductions')).toBeVisible();
  // The email is marked as sent, so only the outline can be drafted again.
  await page.getByRole('button', { name: 'Draft again' }).click();
  const ask = page.getByRole('dialog', { name: 'Draft the outline again' });
  await expect(ask.getByText('Deputy’s new draft replaces this one, with any changes you made. The current text isn’t kept.')).toBeVisible();
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(ask).toBeHidden();
  await expect(page.getByText('Deputy is drafting')).toHaveCount(0);

  await page.getByRole('button', { name: 'Draft again' }).click();
  await ask.getByRole('button', { name: 'Draft again' }).click();
  await expect(ask).toBeHidden();
  await expect(page.getByText('Deputy is drafting').first()).toBeVisible();
  await expect(page.getByText('Deputy is drafting')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByText('Welcome and introductions')).toBeVisible();
});

test('readiness follows the approved plans, the manager marks what Almodeer cannot see, and the stage moves', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/stages');
  await expect(heading(page, 'Stages')).toBeVisible();
  await expect(page.getByText('5 of 5 ready')).toBeVisible();
  await expect(page.getByText('Every issue and question is settled.')).toBeVisible();

  await page.getByRole('button', { name: /Planning Ahead/ }).click();
  await expect(page.getByText('6 of 6 ready')).toBeVisible();
  await expect(page.getByText('Every deliverable in the approved scope has acceptance criteria.')).toBeVisible();
  await expect(page.getByText('The approved schedule holds time back before acceptance.')).toBeVisible();

  // Delivery items wait for the manager's mark, with a note.
  await page.getByRole('button', { name: /Delivering Ahead/ }).click();
  await page.getByRole('button', { name: 'Actions for Decisions recorded with their reasons' }).click();
  await page.getByRole('menuitem', { name: 'Mark ready' }).click();
  const mark = page.getByRole('dialog', { name: 'Mark as ready' });
  await expect(mark.getByRole('button', { name: 'Mark ready' })).toBeDisabled();
  await mark.getByLabel('Note').fill('Decisions go in the project log with their reasons.');
  await mark.getByRole('button', { name: 'Mark ready' }).click();
  await expect(page.getByText('Note: Decisions go in the project log with their reasons.')).toBeVisible();
  await expect(page.getByText(/^Marked by Layla Haddad on /)).toBeVisible();
  await page.getByRole('button', { name: 'Actions for Decisions recorded with their reasons' }).click();
  await page.getByRole('menuitem', { name: 'Clear the mark' }).click();
  await expect(page.getByText('Note: Decisions go in the project log with their reasons.')).toHaveCount(0);

  // The project manager moves the project on to planning.
  await page.getByRole('button', { name: /Planning Ahead/ }).click();
  await page.getByRole('button', { name: 'Move to Planning' }).click();
  await page.getByRole('dialog', { name: 'Move the project to Planning' }).getByRole('button', { name: 'Move to Planning' }).click();
  await expect(page.getByText('The project is now in Planning.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Planning Now/ })).toBeVisible();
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
  await signInAs(page, USERS.layla.email, '/stages');
  await expect(heading(page, 'Stages')).toBeVisible();
  const alert = page.getByRole('alert').filter({ hasText: 'This didn’t load' });
  await expect(alert).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('This is the project team’s own checklist.')).toHaveCount(0);

  failing = false;
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByText(/^\d+ of \d+ ready$/)).toBeVisible();
});

test('the team reads the approved plans without changing them', async ({ page }) => {
  await signInAs(page, USERS.yousef.email);
  // An earlier journey leaves Yousef reading in Arabic; this one reads in English.
  await setLanguage(page.request, 'en');
  await page.goto('/plans');
  await expect(heading(page, 'Charter and plans')).toBeVisible();
  await expect(page.getByText('You are reading the approved version. The project manager and co-manager edit the plans.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Kickoff drafts' })).toHaveCount(0);
  await page.locator('a[href="/plans/charter"]').click();
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Edit: / })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: 'Second opinion' })).toHaveCount(0);
});

test('the co-manager starts a new version and edits it, but only the project manager approves', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/plans/scope');
  await expect(heading(page, 'Scope statement')).toBeVisible();
  await page.getByRole('button', { name: 'Start a new version' }).click();
  await expect(page.getByText('Only the project manager approves.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Edit: / }).first()).toBeVisible();
  await page.goto('/plans');
  await expect(page.getByText('Approved, new version in draft')).toBeVisible();
});

test('on a phone, the status card leads to the second opinion below the document', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'en');
  // The co-manager's new version of the scope has not had a second opinion yet.
  await page.goto('/plans/scope');
  await expect(heading(page, 'Scope statement')).toBeVisible();
  const title = page.getByRole('heading', { level: 2, name: 'Second opinion' });
  await expect(title).not.toBeInViewport();
  await page.getByRole('button', { name: 'Go to the second opinion' }).click();
  await expect(title).toBeInViewport();
});

test('a client representative is not shown the plans', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/plans');
  await expect(page.getByText('Not shared with you')).toBeVisible();
  await expect(page.getByText('The charter and plans are kept for the project team.')).toBeVisible();
});

test('the plans read right to left in Arabic', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await setLanguage(page.request, 'ar');
  await page.goto('/plans/charter');
  await expect(heading(page, 'ميثاق المشروع')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 2, name: 'الغاية' })).toBeVisible();
  await setLanguage(page.request, 'en');
});

type PlanState = { documentId: string; version: { id: string; status: string; rowVersion: number }; versions: { id: string; number: number; status: string }[] };
const planOf = (request: APIRequestContext, kind: string) => trpc<PlanState>(request, 'plans.get', { projectId: DEMO.project, kind }, 'query');

test('an open plan shows the co-manager’s new version, and its approval, without a reload', async ({ page, request }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/plans/risks');
  await expect(heading(page, 'Risk register')).toBeVisible();
  await expect(page.getByText(/^Approved on .* by Layla Haddad$/)).toBeVisible();

  // Hana, signed in on her own computer, starts a new version.
  expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } })).ok()).toBe(true);
  await trpc(request, 'plans.newVersion', { documentId: (await planOf(request, 'risks')).documentId }, 'mutation');
  await expect(page.getByText('Approved, new version in draft')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Version 2/ })).toBeVisible();

  const draft = (await planOf(page.request, 'risks')).version;
  await trpc(page.request, 'plans.approve', { versionId: draft.id, rowVersion: draft.rowVersion, withoutReview: true }, 'mutation');
  await expect(page.getByText('Approved, new version in draft')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start a new version' })).toBeVisible();
});

test('an older version of a plan says it was replaced, not that it was never drafted', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  let risks = await planOf(page.request, 'risks');
  if (!risks.versions.some((v) => v.status === 'superseded')) {
    if (risks.version.status !== 'draft') {
      await trpc(page.request, 'plans.newVersion', { documentId: risks.documentId }, 'mutation');
      risks = await planOf(page.request, 'risks');
    }
    await trpc(page.request, 'plans.approve', { versionId: risks.version.id, rowVersion: risks.version.rowVersion, withoutReview: true }, 'mutation');
  }
  await page.goto('/plans/risks');
  await expect(heading(page, 'Risk register')).toBeVisible();
  await page.getByRole('link', { name: /^Version 1/ }).click();
  await expect(page.getByText('You are looking at version 1.')).toBeVisible();
  await expect(page.getByText('Replaced', { exact: true })).toBeVisible();
  await expect(page.getByText('Not drafted')).toHaveCount(0);
});

test('a schedule whose milestones have moved in the Project plan is brought up to date before it is approved', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const schedule = await planOf(page.request, 'schedule');
  if (!schedule.versions.some((v) => v.status === 'draft')) await trpc(page.request, 'plans.newVersion', { documentId: schedule.documentId }, 'mutation');
  type Snapshot = { tasks: { id: string; name: string; version: number; deadline: string | null }[] };
  const milestone = async () => (await trpc<Snapshot>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((t) => t.name === 'User acceptance testing complete')!;
  const before = await milestone();
  await trpc(page.request, 'plan.updateTask', { taskId: before.id, version: before.version, deadline: '2027-08-10' }, 'mutation');
  try {
    await page.goto('/plans/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    const notice = page.getByText(/^The Project plan’s milestone dates have changed since they were copied into this schedule\./);
    await expect(notice).toBeVisible();
    await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeDisabled();
    await expect(page.getByText('The milestones no longer show the Project plan’s dates. Update them first.')).toBeVisible();

    await page.getByRole('button', { name: 'Update the milestones' }).click();
    await expect(page.getByText('The milestones now show the Project plan’s dates.')).toBeVisible();
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeEnabled();
  } finally {
    // The Project plan gets its date back, and the schedule is approved showing it, as it was.
    const after = await milestone();
    await trpc(page.request, 'plan.updateTask', { taskId: after.id, version: after.version, deadline: before.deadline }, 'mutation');
    const draft = (await planOf(page.request, 'schedule')).version;
    if (draft.status === 'draft') {
      const refreshed = await trpc<{ rowVersion: number }>(page.request, 'plans.refreshMilestones', { versionId: draft.id, rowVersion: draft.rowVersion }, 'mutation');
      await trpc(page.request, 'plans.approve', { versionId: draft.id, rowVersion: refreshed.rowVersion, withoutReview: true }, 'mutation');
    }
  }
});
