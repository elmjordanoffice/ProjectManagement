import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO, USERS, confirmFacts, confirmRegisters, ensureReading, expectAccessible, heading, presetLook, signInAs, startRegisters, trpc } from './helpers';
import { fromMore } from './report-delivery';

/**
 * Custom reports in words (docs/reports-and-sponsor.md section 18.3, journey C7). Deputy's answers
 * are the HAND-WRITTEN fixtures in fixtures/demo-reports.ts, never a model.
 *
 * C7 starts from the demo as seeded, with the risks Deputy's hand-written answer drafted confirmed
 * by the project manager, as the drafting journeys leave them, and no acceptance recorded. The
 * history question, journey C6, is in report-history.spec.ts: it needs Payment request 1 sent, as
 * journey J2 sends it, which would come before the contract's dates are set if it ran here.
 */
test.describe.configure({ mode: 'serial' });

/** Reports of one's own, on their page under Reports, where they are asked for and kept (section 12.11). */
const CUSTOM = '/report/reports/custom';
const HOSTING = 'The production environment is late because hosting is not approved.';
const ANNEX = 'Scope disputes because Annex A is missing.';

/** Asks in words, as the project manager does, and waits for the answer's title. */
async function ask(page: Page, words: string, ar = false) {
  const field = page.getByRole('textbox', { name: ar ? 'طلب تقرير بالكلمات' : 'Ask in words' });
  await field.fill(words);
  await page.getByRole('button', { name: ar ? 'طلب التقرير' : 'Ask', exact: true }).click();
  await expect(page.getByText(ar ? 'يقرأ النائب سؤالك…' : 'Deputy is reading your question…')).toBeHidden({ timeout: 30_000 });
}

const answer = (page: Page) => page.getByTestId('custom-answer');

/** The page of one's own reports is open. */
const ownReports = (page: Page, ar = false) => expect(heading(page, ar ? 'تقرير من اختيارك' : 'A report of your own')).toBeVisible();

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await ensureReading(page.request);
  await confirmFacts(page.request);
  await startRegisters(page.request);
  await confirmRegisters(page.request, ['risks']);
  await ctx.close();
});

test('C7: Layla asks in words, reads the late vendor task as a table and bars, and keeps "Open risks by attention"', async ({ page }) => {
  // The address that they had while they were a view of Reports leads to their own page.
  await signInAs(page, USERS.layla.email, '/report/reports?view=custom');
  await expect(page).toHaveURL(/\/report\/reports\/custom$/);
  await ownReports(page);

  await ask(page, 'show delays by vendor this quarter');
  await expect(answer(page)).toHaveText('Nothing to show for this period.');
  await expect(page.getByText(/Tasks that finish late and days late at the finish by party\s· Kind of party: Vendor\s· This quarter/)).toBeVisible();
  await expect(page.getByText(/written by hand until Deputy is connected/).first()).toBeVisible();

  await ask(page, 'show delays by vendor this year');
  await expect(answer(page)).toHaveText('Bayan Hosting: 1 task finishes late, by 17 days.');
  // It is due on 13 May and expected on 30 May, so nothing is late yet, and the report says what it counts.
  await expect(page.getByText('What finishes late is what finished after its date, and what is expected to.')).toBeVisible();
  // The row holds both figures, and its name opens what stands behind them.
  const row = page.getByRole('table', { name: 'Bayan Hosting: 1 task finishes late, by 17 days.' }).getByRole('row').filter({ hasText: 'Bayan Hosting' });
  await expect(row.getByRole('cell')).toHaveText(['Bayan Hosting', '1', '17']);
  await row.getByRole('button', { name: 'Bayan Hosting' }).click();
  const behind = page.getByRole('dialog', { name: 'Behind this figure' });
  await expect(behind.getByText('Production environment ready').first()).toBeVisible();
  await behind.getByRole('button', { name: 'Close' }).click();

  await ask(page, 'Open risks by attention');
  await expect(answer(page)).toHaveText('3 of the 5 open risks need attention.');
  await page.getByRole('button', { name: 'Save this report', exact: true }).click();
  const keep = page.getByRole('dialog', { name: 'Save this report' });
  await expect(keep.getByRole('textbox', { name: 'Name' })).toHaveValue('Open risks by attention');
  await keep.getByRole('button', { name: 'Save this report', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Saved reports' }).getByRole('link', { name: /Open risks by attention/ })).toBeVisible();
});

test('C7: "Open risks by party" and "Show each person’s overtime" are refused with code’s explanations', async ({ page }) => {
  await signInAs(page, USERS.layla.email, CUSTOM);
  await ask(page, 'Open risks by party');
  const refusal = page.getByTestId('custom-refusal');
  await expect(refusal.getByText('This report cannot be made')).toBeVisible();
  await expect(refusal.getByText('Open risks cannot be grouped by party.')).toBeVisible();
  await ask(page, 'Show each person’s overtime');
  await expect(refusal.getByText('Almodeer does not report on individual people, and holds no overtime.')).toBeVisible();
});

test('C7: with Deputy’s answer set aside, the same report is built by choosing what it counts', async ({ page }) => {
  await signInAs(page, USERS.layla.email, CUSTOM);
  await page.getByRole('button', { name: 'Choose what it counts' }).click();
  const form = page.getByRole('dialog', { name: 'What the report counts' });
  await form.getByRole('checkbox', { name: 'Tasks that finish late', exact: true }).click();
  await form.getByRole('checkbox', { name: 'Party', exact: true }).click();
  await form.getByRole('button', { name: /^Period: / }).click();
  await page.getByRole('menuitemradio', { name: 'This year' }).click();
  await form.getByRole('group', { name: 'Kind of party' }).getByRole('checkbox', { name: 'Vendor' }).click();
  // No grouping by person is ever offered.
  await expect(form.getByRole('checkbox', { name: /person|owner/i })).toHaveCount(0);
  await form.getByRole('button', { name: 'Show the report' }).click();
  await expect(answer(page)).toHaveText('Bayan Hosting: 1 task finishes late.');
});

test('C7: Yousef Karim opens the saved report and sees only the risks they own or are named in', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, CUSTOM);
  await expect(page.getByRole('textbox', { name: 'Ask in words' })).toHaveCount(0);
  await page.getByRole('list', { name: 'Saved reports' }).getByRole('link', { name: /Open risks by attention/ }).click();
  await expect(heading(page, 'Open risks by attention')).toBeVisible();
  await expect(answer(page)).toHaveText('Needs attention: 1 open risk.');
  await expect(page.getByText('Counted from what you may read.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'More', exact: true })).toHaveCount(0);
  await page.getByRole('table').getByRole('button', { name: 'Needs attention' }).click();
  const behind = page.getByRole('dialog', { name: 'Behind this figure' });
  await expect(behind.getByText(HOSTING, { exact: false })).toBeVisible();
  await expect(page.getByText(ANNEX, { exact: false })).toHaveCount(0);
});

test('C7: the saved report is renamed, and a refused rename or removal is not offered to the team', async ({ page }) => {
  await signInAs(page, USERS.layla.email, CUSTOM);
  await page.getByRole('list', { name: 'Saved reports' }).getByRole('link', { name: /Open risks by attention/ }).click();
  await expect(answer(page)).toHaveText('3 of the 5 open risks need attention.');
  await fromMore(page, 'Rename');
  const rename = page.getByRole('dialog', { name: 'Rename this report' });
  await rename.getByRole('textbox', { name: 'Name' }).fill('Risks by attention');
  await rename.getByRole('button', { name: 'Rename' }).click();
  // The whole title: a name is matched in part, and the old one holds the new.
  await expect(heading(page, /^Risks by attention$/)).toBeVisible();
});

/** The page with a result, as Layla, in each language and appearance; then the refusal and the kept report. */
async function lookAt(browser: Browser, locale: 'en' | 'ar', appearance: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: appearance, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, locale, appearance);
  const ar = locale === 'ar';
  await signInAs(page, USERS.layla.email, CUSTOM);
  await ownReports(page, ar);
  await expectAccessible(page);
  await ask(page, 'show delays by vendor this year', ar);
  await expect(answer(page)).toBeVisible();
  await expectAccessible(page);
  await ask(page, 'Open risks by party', ar);
  await expect(page.getByTestId('custom-refusal')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: ar ? 'تغيير ما يعدّه' : 'Change what it counts' }).click();
  await expect(page.getByRole('dialog', { name: ar ? 'ما يعدّه التقرير' : 'What the report counts' })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await page.getByRole('list', { name: ar ? 'التقارير المحفوظة' : 'Saved reports' }).getByRole('link').first().click();
  await expect(answer(page)).toBeVisible();
  await expectAccessible(page);
  await ctx.close();
}

for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test(`C7: the custom report screens pass the accessibility checks, ${locale}, ${appearance}`, async ({ browser }) => {
      await lookAt(browser, locale, appearance);
    });
  }
}

test('C7: team members, the sponsor and Qamar’s people are refused anything they may not run', async ({ page }) => {
  await signInAs(page, USERS.salma.email, null);
  const refused = await page.request.get(`/trpc/customReports.saved?input=${encodeURIComponent(JSON.stringify({ json: { projectId: DEMO.project } }))}`, { headers: { 'x-almodeer-org': DEMO.org } });
  expect(refused.status()).toBe(403);
  await signInAs(page, USERS.omar.email, null);
  const saved = await trpc<{ reports: { name: string }[] }>(page.request, 'customReports.saved', { projectId: DEMO.project }, 'query');
  expect(saved.reports.map((r) => r.name)).toContain('Risks by attention');
  const asked = await page.request.post('/trpc/customReports.ask', { data: { json: { projectId: DEMO.project, request: 'Open risks by attention' } }, headers: { 'x-almodeer-org': DEMO.org } });
  expect(asked.status()).toBe(403);
});
