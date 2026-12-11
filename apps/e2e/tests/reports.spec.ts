import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEMO, USERS, confirmFacts, confirmRegisters, ensureReading, expectAccessible, presetLook, signInAs, startRegisters, trpc } from './helpers';

/**
 * Reports (docs/reports-and-sponsor.md section 18.3): journey C1, the six ready-made reports drafted
 * from the project's data, and journey C3 up to the project manager's approval. Deputy's words are
 * the HAND-WRITTEN answers in fixtures/demo-reports.ts, served through the real draft_report job and
 * its checks; none is model output, and the page labels them as test text written by hand.
 *
 * The file runs with the contract's and the registers' journeys, and sets up what it needs where it is
 * not there yet: the reading confirmed, the registers Deputy drafted confirmed by the project manager,
 * and "Scope disputes because Annex A is missing." marked safe to share outside, as journey R10 marks it.
 */
test.describe.configure({ mode: 'serial' });

const ANNEX = 'Scope disputes because Annex A is missing.';
const PENALTY = 'A late go-live triggers the delay penalty.';
const KINDS = ['weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'client_progress', 'milestone_closure'] as const;

type Entry = { id: string; title: string; description: string | null; owner: { id: string } | null; named: { id: string }[]; status: string; reviewOn: string | null; closedOn: string | null; sharing: string; fields: Record<string, unknown>; version: number };

/** The reading confirmed, the risks and issues confirmed, and the Annex A risk marked safe to share outside. */
async function setUp(request: APIRequestContext): Promise<void> {
  await ensureReading(request);
  await confirmFacts(request);
  await startRegisters(request);
  await confirmRegisters(request, ['risks', 'issues', 'communication']);
  const risks = (await trpc<{ entries: Entry[] }>(request, 'registers.entries', { projectId: DEMO.project, view: 'risks' }, 'query')).entries;
  const annex = risks.find((e) => e.title === ANNEX)!;
  if (annex.sharing !== 'external_safe') {
    await trpc(
      request,
      'registers.correct',
      {
        entryId: annex.id,
        version: annex.version,
        entry: { title: annex.title, description: annex.description, ownerPersonId: annex.owner?.id ?? null, namedPersonIds: annex.named.map((p) => p.id), reviewOn: annex.reviewOn, sharing: 'external_safe' },
        fields: annex.fields,
        status: annex.status,
        closedOn: annex.closedOn,
      },
      'mutation',
    );
  }
}

type Created = { id: string; drafting: boolean };
const create = (request: APIRequestContext, kind: (typeof KINDS)[number], extra: Record<string, unknown> = {}) =>
  trpc<Created>(request, 'reports.create', { projectId: DEMO.project, kind, language: 'en', ...extra }, 'mutation');

/** Waits until Deputy's words are on the report. */
async function worded(request: APIRequestContext, id: string): Promise<void> {
  await expect
    .poll(async () => (await trpc<{ drafting: boolean }>(request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query')).drafting, { timeout: 30_000, intervals: [500] })
    .toBe(false);
}

const ids: Record<string, string> = {};

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await setUp(page.request);
  await ctx.close();
});

test('C1: Layla prepares each of the six reports, each holding a summary worded with the fixture’s words', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/report/reports');
  await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();
  // The client progress report from "New report", as a person starts one.
  await page.getByRole('button', { name: 'New report' }).click();
  const sheet = page.getByRole('dialog', { name: 'New report' });
  await sheet.getByRole('radio', { name: 'Client progress report' }).click();
  await sheet.getByRole('button', { name: 'Prepare the report' }).click();
  await expect(page).toHaveURL(/\/report\/reports\/[0-9a-f-]{36}$/);
  ids.client_progress = page.url().split('/').at(-1)!;
  await expect(page.getByText('Project kick-off was completed on 17 January 2027. Solution design accepted was due on 7 March 2027 and is not yet accepted.')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('note').filter({ hasText: 'written by hand for the demo' })).toBeVisible();
  await expect(page.getByText('Drafted by Deputy').first()).toBeVisible();
  // The client's report shows due and planned dates, never an expected date.
  await expect(page.getByRole('heading', { name: 'Milestones', level: 2 })).toBeVisible();
  await expect(page.getByText(/expected/i)).toHaveCount(0);
  // The other five, each drafted with the fixture's words.
  for (const kind of KINDS.filter((k) => k !== 'client_progress')) {
    const created = await create(page.request, kind);
    ids[kind] = created.id;
    await worded(page.request, created.id);
  }
  for (const kind of KINDS) {
    await page.goto(`/report/reports/${ids[kind]}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    if (kind === 'sponsor_summary') {
      // The sponsor's one-page summary holds the sponsor home's blocks only, and no words of Deputy's.
      await expect(page.getByRole('heading', { name: 'Status and finish forecast', level: 2 })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Summary', level: 2 })).toHaveCount(0);
      continue;
    }
    await expect(page.getByRole('note').filter({ hasText: 'written by hand for the demo' })).toBeVisible();
    await expect(page.getByText(/^Kept \d+, dropped \d+$/)).toBeVisible();
  }
});

test('C1: a milestone opens its task, the status its reasons, the budget the budget summary; the monthly report holds no ring', async ({ page }) => {
  await signInAs(page, USERS.layla.email, `/report/reports/${ids.monthly}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Monthly report');
  // No ring in any report: the monthly report has no health rings.
  await expect(page.getByText(/\brings?\b/i)).toHaveCount(0);
  const figures = page.getByRole('list', { name: 'The figures of Milestones' });
  await figures.getByRole('link', { name: /Solution design accepted: due/ }).click();
  await expect(page.getByRole('dialog', { name: 'Solution design accepted' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('list', { name: 'The figures of Status and finish forecast' }).getByRole('link', { name: /^Open where it comes from: Status: At risk$/ }).click();
  const why = page.getByRole('dialog', { name: 'Why the status is At risk' });
  await expect(why.getByText('Solution design accepted was due on 7 March 2027 (Annex B, M2) and is not done or accepted.')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('list', { name: 'The figures of Budget against work done' }).getByRole('link', { name: /^Open where it comes from: Budget: SAR 3,600,000\.00$/ }).click();
  await expect(page).toHaveURL(/\/plan\/budget$/);
});

test('C1: Hana edits a figure by hand, and it shows "Edited by hand" with the value Almodeer computed', async ({ page }) => {
  await signInAs(page, USERS.hana.email, `/report/reports/${ids.monthly}`);
  const figures = page.getByRole('list', { name: 'The figures of Milestones' });
  await figures.getByRole('button', { name: 'Change Integration complete: planned' }).click();
  const sheet = page.getByRole('dialog', { name: 'Change Integration complete: planned' });
  await sheet.getByRole('textbox', { name: 'Value' }).fill('2027-05-20');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();
  await expect(figures.getByText('Edited by hand', { exact: true })).toBeVisible();
  await expect(figures.getByText(/^Edited by hand by Hana Aziz\. Almodeer computed 25 April 2027\.$/)).toBeVisible();
  await expect(figures.getByText('20 May 2027')).toBeVisible();
});

test('C3: an internal risk Hana adds to a client progress report is flagged, and Layla approves only by including it on purpose', async ({ page, browser }) => {
  await signInAs(page, USERS.hana.email, null);
  const { id } = await create(page.request, 'client_progress');
  ids.c3 = id;
  await worded(page.request, id);
  await page.goto(`/report/reports/${id}`);
  // Marked safe to share outside, Annex A's risk is on the client's report and not flagged.
  const annex = page.getByRole('listitem').filter({ hasText: ANNEX }).filter({ hasText: 'Likelihood' });
  await expect(annex).toBeVisible();
  await expect(annex.getByText('Flagged')).toHaveCount(0);
  await page.getByRole('button', { name: 'Add to this report' }).click();
  await page.getByRole('button', { name: `Add “${PENALTY}”` }).click();
  const added = page.getByRole('listitem').filter({ hasText: PENALTY }).filter({ hasText: 'Likelihood' });
  await expect(added.getByText('Flagged')).toBeVisible();
  await expect(added.getByText('Internal: not marked safe to share outside.')).toBeVisible();
  // The co-manager prepares; only the project manager approves.
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0);

  const layla = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pm = await layla.newPage();
  await signInAs(pm, USERS.layla.email, `/report/reports/${id}`);
  await pm.getByRole('button', { name: 'Approve', exact: true }).click();
  const dialog = pm.getByRole('dialog', { name: 'Approve this report' });
  await expect(dialog.getByText(PENALTY)).toBeVisible();
  await expect(dialog.getByText(ANNEX)).toHaveCount(0);
  const approve = dialog.getByRole('button', { name: 'Approve', exact: true });
  await expect(approve).toBeDisabled();
  await dialog.getByRole('checkbox', { name: 'Include these on purpose' }).click();
  await approve.click();
  await expect(dialog).toBeHidden();
  await expect(pm.getByText('Approved', { exact: true }).first()).toBeVisible();
  const content = await trpc<{ includedOnPurpose: string[]; status: string }>(pm.request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
  expect(content.status).toBe('approved');
  expect(content.includedOnPurpose).toHaveLength(1);
  await layla.close();
});

/** Every new screen passes axe in both languages and appearances: the reports list, a report with a flag, and the approval dialog. */
for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test(`the report screens are accessible in ${locale}, ${appearance}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: appearance, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await presetLook(page, locale, appearance);
      await signInAs(page, USERS.layla.email, null);
      // A draft with a flag, which the dialog lists.
      const { id } = await create(page.request, 'client_progress');
      await worded(page.request, id);
      const report = await trpc<{ version: number; entryChoices: { id: string; title: string }[] }>(page.request, 'reports.get', { projectId: DEMO.project, id, locale }, 'query');
      const penalty = report.entryChoices.find((e) => e.title === PENALTY)!;
      await trpc(page.request, 'reports.setEntries', { id, version: report.version, add: [penalty.id], remove: [] }, 'mutation');
      await page.goto('/report/reports');
      await expect(page.getByTestId('reports-sentence')).toBeVisible();
      await expectAccessible(page);
      await page.goto(`/report/reports/${id}`);
      await expect(page.getByText(locale === 'ar' ? 'معلَّم' : 'Flagged', { exact: true }).first()).toBeVisible();
      await expectAccessible(page);
      await page.getByRole('button', { name: locale === 'ar' ? 'اعتماد' : 'Approve', exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectAccessible(page);
      await ctx.close();
    });
  }
}
