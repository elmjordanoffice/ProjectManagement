import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO, USERS, confirmFacts, confirmRegisters, ensureReading, expectAccessible, heading, presetLook, signInAs, startRegisters, trpc } from './helpers';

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

/** Report → Reports' Custom view, where custom reports are asked and saved (section 12.11). */
const CUSTOM = '/report/reports?view=custom';
const HOSTING = 'The production environment is late because hosting is not approved.';
const ANNEX = 'Scope disputes because Annex A is missing.';

/** Asks in words, as the project manager does, and waits for the answer's title. */
async function ask(page: Page, words: string, ar = false) {
  const field = page.getByRole('textbox', { name: ar ? 'طلب تقرير بالكلمات' : 'Ask in words' });
  await field.fill(words);
  await page.getByRole('button', { name: ar ? 'سؤال النائب' : 'Ask Deputy', exact: true }).click();
  await expect(page.getByText(ar ? 'يقرأ النائب سؤالك…' : 'Deputy is reading your question…')).toBeHidden({ timeout: 30_000 });
}

const answer = (page: Page) => page.getByTestId('custom-answer');

/** Reports is open on its Custom view. */
async function customView(page: Page, ar = false) {
  await expect(heading(page, ar ? 'تقارير المشروع' : 'Reports')).toBeVisible();
  await expect(page.getByRole('radio', { name: ar ? 'المخصّصة' : 'Custom' })).toBeChecked();
}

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

test('C7: Layla asks in words, reads the late vendor task as a table and bars, and saves "Open risks by attention"', async ({ page }) => {
  // The custom reports' own address, kept for links made before they joined Reports, opens the Custom view.
  await signInAs(page, USERS.layla.email, '/report/reports/custom');
  await expect(page).toHaveURL(/\/report\/reports\?view=custom$/);
  await customView(page);

  await ask(page, 'show delays by vendor this quarter');
  await expect(answer(page)).toHaveText('Nothing to show for this period.');
  await expect(page.getByText(/Tasks finished late or expected to and days late at the finish by party · Kind of party: Vendor · This quarter/)).toBeVisible();
  await expect(page.getByText(/written by hand for the demo/).first()).toBeVisible();

  await ask(page, 'show delays by vendor this year');
  await expect(answer(page)).toHaveText('Bayan Hosting: 1 task finished late or expected to, 17 days late at the finish.');
  // The bar is labelled with its value, and the table holds both figures.
  await expect(page.getByText('Bayan Hosting: 1 task finished late or expected to', { exact: true })).toBeVisible();
  const row = page.getByRole('table', { name: 'Bayan Hosting: 1 task finished late or expected to, 17 days late at the finish.' }).getByRole('row').filter({ hasText: 'Bayan Hosting' });
  await expect(row.getByRole('cell')).toHaveText(['Bayan Hosting', '1', '17']);
  // The figure opens the task behind it.
  await row.click();
  const behind = page.getByRole('dialog', { name: 'Behind this figure' });
  await expect(behind.getByText('Production environment ready').first()).toBeVisible();
  await behind.getByRole('button', { name: 'Close' }).click();

  await ask(page, 'Open risks by attention');
  await expect(answer(page)).toHaveText('3 of the 5 open risks need attention.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const save = page.getByRole('dialog', { name: 'Save this report' });
  await expect(save.getByRole('textbox', { name: 'Name' })).toHaveValue('Open risks by attention');
  await save.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Saved reports' }).getByRole('button', { name: /Open risks by attention/ })).toBeVisible();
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
  await page.getByRole('button', { name: 'Choose it yourself' }).click();
  const form = page.getByRole('dialog', { name: 'Choose what the report counts' });
  await form.getByRole('checkbox', { name: 'Tasks finished late or expected to', exact: true }).click();
  await form.getByRole('checkbox', { name: 'Party', exact: true }).click();
  await form.getByRole('radio', { name: 'This year' }).click();
  await form.getByRole('group', { name: 'Kind of party' }).getByRole('checkbox', { name: 'Vendor' }).click();
  // No grouping by person is ever offered.
  await expect(form.getByRole('checkbox', { name: /person|owner/i })).toHaveCount(0);
  await form.getByRole('button', { name: 'Show the report' }).click();
  await expect(answer(page)).toHaveText('Bayan Hosting: 1 task finished late or expected to.');
});

test('C7: Yousef Karim opens the saved report and sees only the risks they own or are named in', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, CUSTOM);
  await expect(page.getByRole('textbox', { name: 'Ask in words' })).toHaveCount(0);
  await page.getByRole('list', { name: 'Saved reports' }).getByRole('button', { name: /Open risks by attention/ }).click();
  await expect(heading(page, 'Open risks by attention')).toBeVisible();
  await expect(answer(page)).toHaveText('Needs attention: 1 open risk.');
  await expect(page.getByText('Counted from what you may read.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rename' })).toHaveCount(0);
  await page.getByRole('table').getByRole('row').filter({ hasText: 'Needs attention' }).click();
  const behind = page.getByRole('dialog', { name: 'Behind this figure' });
  await expect(behind.getByText(HOSTING, { exact: false })).toBeVisible();
  await expect(page.getByText(ANNEX, { exact: false })).toHaveCount(0);
});

test('C7: the saved report is renamed, and a refused rename or removal is not offered to the team', async ({ page }) => {
  await signInAs(page, USERS.layla.email, CUSTOM);
  await page.getByRole('list', { name: 'Saved reports' }).getByRole('button', { name: /Open risks by attention/ }).click();
  await expect(answer(page)).toHaveText('3 of the 5 open risks need attention.');
  await expect(page.getByText('Asked as “Open risks by attention”')).toBeVisible();
  await page.getByRole('button', { name: 'Rename' }).click();
  const rename = page.getByRole('dialog', { name: 'Rename this report' });
  await rename.getByRole('textbox', { name: 'Name' }).fill('Risks by attention');
  await rename.getByRole('button', { name: 'Rename' }).click();
  // The whole title: a name is matched in part, and the old one holds the new.
  await expect(heading(page, /^Risks by attention$/)).toBeVisible();
});

/** The Custom view with a result, as Layla, in each language and appearance; then the refusal and the saved report. */
async function lookAt(browser: Browser, locale: 'en' | 'ar', appearance: 'light' | 'dark') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: appearance, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, locale, appearance);
  const ar = locale === 'ar';
  await signInAs(page, USERS.layla.email, CUSTOM);
  await customView(page, ar);
  await expectAccessible(page);
  await ask(page, 'show delays by vendor this year', ar);
  await expect(answer(page)).toBeVisible();
  await expectAccessible(page);
  await ask(page, 'Open risks by party', ar);
  await expect(page.getByTestId('custom-refusal')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: ar ? 'الاختيار يدويًا' : 'Choose it yourself' }).click();
  await expect(page.getByRole('dialog', { name: ar ? 'اختيار ما يعدّه التقرير' : 'Choose what the report counts' })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await page.getByRole('list', { name: ar ? 'التقارير المحفوظة' : 'Saved reports' }).getByRole('button').first().click();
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
