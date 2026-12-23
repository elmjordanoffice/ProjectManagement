import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { expectAccessible, presetLook, signInAs, trpc, USERS } from './helpers';
import { ensureBenefits } from './benefits-fixture';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * Journeys PF1 to PF3, the portfolio (docs/closure-and-portfolio.md sections 6 and 12.3; gate items 24
 * to 26 and 29 to 31), on a database made afresh with the seed, Wadi Ghaim refill app and Qamar lab
 * results app with its knowledge and its benefits, as `pnpm db:seed` leaves them, on Wednesday 10 March
 * 2027. Noura Al-Faisal, the portfolio lead, lands on Organisation → Projects, reads its sentence and the
 * finish of each project against its contract date, filters by stage, opens the Qamar patient portal's
 * page in counts and Qamar lab results app's with its closure work and benefits (Phase 5's join), reads
 * it on a phone, exports the portfolio in English and Arabic, and, once Qamar lab results app is
 * archived, reads its benefits in the Archived view. Layla Haddad, Yousef Karim, Omar Saleh and Salma
 * Rahman are offered no portfolio. Each screen passes axe.
 */
test.describe.configure({ mode: 'serial' });

async function open(browser: Browser, who: keyof typeof USERS, path: string, opts: { phone?: boolean; locale?: 'en' | 'ar'; dark?: boolean } = {}): Promise<Page> {
  const ctx = await browser.newContext(opts.phone ? { viewport: { width: 390, height: 844 }, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, opts.locale ?? 'en', opts.dark ? 'dark' : 'light');
  await signInAs(page, USERS[who].email, path);
  return page;
}

const rows = (page: Page) => page.getByTestId('finish-row');
let QLR = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await ensureWadiGhaim(page.request);
  // Qamar lab results app with its knowledge and its benefits, as `pnpm db:seed` leaves it; on 10 March 2027.
  QLR = (await ensureBenefits(page.request)).project;
  await ctx.close();
});

test('PF1: Noura lands on the portfolio, reads its sentence and each finish against its contract date, and filters by stage', async ({ browser }) => {
  const page = await open(browser, 'noura', '/');
  await expect(page).toHaveURL(/\/organisation\/projects$/);
  await expect(page.getByTestId('organisation-sentence')).toHaveText('3 projects: 1 at risk; 1 likely to finish after its contract date; 1 finished after it.', { timeout: 30_000 });
  await expect(page.getByTestId('finish-title')).toHaveText('1 likely to finish after its contract date; 1 finished after it.');
  // Worst first, as the sponsor's list orders them: at risk, then on track by the nearest contract date.
  await expect(rows(page)).toHaveCount(3);
  // Each row is named by what it shows: the project, its status and its dates in words.
  // Spaces may be kept unbroken inside a date, so any space matches.
  const named = (text: string) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}$`);
  await expect(rows(page).nth(0)).toHaveAccessibleName(named('Qamar patient portal At risk Likely 8 Dec 2027 at the pace so far · contract 31 Aug 2027 · After its contract date'));
  await expect(rows(page).nth(1)).toHaveAccessibleName(named('Qamar lab results app Finished Finished 28 Oct 2026 · contract 30 Sep 2026 · After its contract date'));
  await expect(rows(page).nth(2)).toHaveAccessibleName(named('Wadi Ghaim refill app On track Likely 15 Jul 2027 at the pace so far · contract 29 Jul 2027'));
  // The desktop's columns beside each row: open commitments late by their dates, risks needing attention, open decisions.
  await expect(page.getByRole('group', { name: 'Late by their dates: 5' })).toHaveCount(1);
  await expect(page.getByRole('group', { name: 'Open decisions: 2' })).toHaveCount(1);
  await expect(page.getByText('Late by their dates', { exact: true })).toBeVisible();
  await expect(page.getByTestId('portfolio-worked-out')).toHaveText(/^Worked out on 10 March 2027, \d\d:\d\d\.$/);
  await expectAccessible(page);

  // Filters by stage, status, client and how the work runs; none by person.
  const filters = page.getByRole('group', { name: 'Filter the projects' });
  await expect(filters.getByRole('button')).toHaveText(['Management stage', 'Status', 'Client', 'How the work runs']);
  await filters.getByRole('button', { name: 'Management stage' }).click();
  await page.getByRole('menuitemradio', { name: 'Closing' }).click();
  await expect(page).toHaveURL(/stage=closing/);
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByText('Showing 1 of 3 projects.')).toBeVisible();
  // The project in Closing is Qamar lab results app, finished past its contract date: the sentence says so, as its row does (E144).
  await expect(page.getByTestId('organisation-sentence')).toHaveText('1 project: 1 finished after its contract date.');
  await page.getByRole('button', { name: 'Clear the filters' }).click();
  await expect(rows(page)).toHaveCount(3);
  await page.context().close();
});

test('PF1: Layla, Yousef, Omar and Salma are offered no portfolio, and land on their Today or home', async ({ browser }) => {
  for (const who of ['layla', 'yousef', 'omar', 'salma'] as const) {
    const page = await open(browser, who, '/');
    // The three who work on several projects land on Today across them (docs/one-today.md); the sponsor on theirs.
    await expect(page).toHaveURL(who === 'omar' ? /\/sponsor$/ : /\/today\/all$/);
    await page.goto('/organisation/projects');
    await expect(page.getByText('Only the organisation’s owners, admins and portfolio leads open this page.')).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
    await page.context().close();
  }
});

test('PF2: the Qamar patient portal’s page, in counts, with its project manager as who to ask', async ({ browser }) => {
  const page = await open(browser, 'noura', '/organisation/projects');
  await rows(page).first().click();
  await expect(page).toHaveURL(/\/organisation\/projects\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Qamar patient portal' })).toBeVisible();
  await expect(page.getByTestId('portfolio-project-sentence')).toHaveText(
    'At risk since 8 March 2027. Likely to finish on 8 December 2027 at the pace so far, after its contract date, 31 August 2027.',
    { timeout: 30_000 },
  );
  // Under the sentence, only when it was worked out; the commitments' card is titled with its answer.
  await expect(page.getByTestId('portfolio-status')).toHaveText(/^Last changed 10 March 2027, \d\d:\d\d$/);
  await expect(page.getByTestId('commitments-title')).toHaveText('5 of 24 open commitments are late by their dates; 3 at risk.');
  await expect(page.getByTestId('portfolio-commitments')).toContainText('Late is past the due date; at risk is planned to finish after it, held up by late work, or behind the plan. Counted from the dates only, never from anyone’s check-in.');
  await expect(page.getByTestId('portfolio-registers')).toContainText('No register entry confirmed yet.');
  await expect(page.getByTestId('portfolio-decisions')).toContainText('2 open decisions, none past its decide-by date.');
  // Three blocks under the visual; the budget, the stage and who to ask under "Show more".
  await expect(page.getByTestId('portfolio-budget')).toHaveCount(0);
  await page.getByTestId('portfolio-more').click();
  await expect(page.getByTestId('portfolio-budget')).toContainText('SAR 406,500.00');
  await expect(page.getByTestId('portfolio-budget')).toContainText('SAR 3,908,653.85');
  await expect(page.getByTestId('portfolio-stage')).toContainText('Management stage: Starting up. 1 of 5 readiness items are ready.');
  await expect(page.getByTestId('portfolio-ask')).toContainText('Project manager: Layla Haddad');
  // Phase 5's join: no closure block in Starting up with no pack sent; on the seed alone no benefit is confirmed.
  await expect(page.getByTestId('portfolio-closure')).toHaveCount(0);
  await expect(page.getByTestId('portfolio-benefits')).toContainText('No benefit confirmed yet.');
  // Nothing on it names anyone else on the project.
  for (const name of ['Hana Aziz', 'Yousef Karim', 'Omar Saleh', 'Dana Yassin', 'Tariq Habib']) await expect(page.getByText(name)).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Projects', exact: true }).click();
  await expect(page).toHaveURL(/\/organisation\/projects$/);
  await page.context().close();
});

test('PF2: Qamar lab results app’s page, in Closing: closure work and its packs, and its benefits counted by state', async ({ browser }) => {
  const page = await open(browser, 'noura', '/organisation/projects');
  await rows(page).nth(1).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Qamar lab results app' })).toBeVisible();
  await expect(page.getByTestId('portfolio-project-sentence')).toHaveText(
    // A finished project reads the day it was delivered against its contract date, never "On track" (E144, E164).
    'Finished on 28 October 2026, 28 days after its contract date, 30 September 2026.',
    { timeout: 30_000 },
  );
  const closure = page.getByTestId('portfolio-closure');
  await expect(closure).toContainText('Closure work');
  await expect(closure).toContainText('2 of 4 done');
  await expect(closure).toContainText('None sent yet');
  await expect(page.getByTestId('portfolio-benefits')).toContainText('3 benefits: 1 realised, 1 short of its target, 1 too early to say.');
  // In Closing, closure, benefits and the register entries come first; who to ask is under "Show more".
  await expect(page.getByTestId('portfolio-registers')).toContainText('Lessons');
  await page.getByTestId('portfolio-more').click();
  // Counts only: no benefit's title, and no one but the project manager.
  for (const text of ['Fewer calls to clinics', 'Patients see their results sooner', 'Omar Saleh', 'Salma Rahman', 'Yousef Karim']) await expect(page.getByText(text)).toHaveCount(0);
  await expect(page.getByTestId('portfolio-ask')).toContainText('Project manager: Hana Aziz');
  await expectAccessible(page);
  await page.context().close();
});

test('PF2: on a phone, one block per project with its dates in words, and the project’s page; in Arabic too', async ({ browser }) => {
  const page = await open(browser, 'noura', '/', { phone: true });
  await expect(page).toHaveURL(/\/organisation\/projects$/);
  await expect(rows(page).first()).toContainText('Likely 8 Dec 2027 at the pace so far · contract 31 Aug 2027');
  await expect(rows(page).first()).toContainText('After its contract date');
  await expectAccessible(page);
  await rows(page).first().click();
  await expect(page.getByTestId('commitments-title')).toHaveText('5 of 24 open commitments are late by their dates; 3 at risk.', { timeout: 30_000 });
  await expectAccessible(page);
  await page.context().close();

  const ar = await open(browser, 'noura', '/', { locale: 'ar', dark: true });
  await expect(ar.getByTestId('organisation-sentence')).toHaveText('3 مشاريع: مشروع واحد معرّض للخطر؛ ويُتوقَّع الانتهاء بعد موعد العقد في مشروع واحد؛ وانتهى مشروع واحد بعده.', { timeout: 30_000 });
  await expect(ar.getByTestId('finish-title')).toHaveText('يُتوقَّع الانتهاء بعد موعد العقد في مشروع واحد؛ وانتهى مشروع واحد بعده.');
  await expectAccessible(ar);
  await ar.context().close();
});

test('PF3: Noura exports the portfolio as Excel in English and as PDF in Arabic', async ({ browser }) => {
  const page = await open(browser, 'noura', '/organisation/projects');
  await expect(rows(page)).toHaveCount(3, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Export the projects' }).click();
  const sheet = page.getByRole('dialog', { name: 'Export the projects' });
  await expect(sheet).toContainText('It holds no person’s name, no entry’s title and no amount of money.');
  await expectAccessible(page);
  const excel = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Download' }).click();
  expect((await excel).suggestedFilename()).toBe('Projects 2027-03-10 EN.xlsx');
  await page.getByRole('button', { name: 'Export the projects' }).click();
  await sheet.getByRole('radio', { name: 'PDF' }).click();
  await sheet.getByRole('radio', { name: 'العربية' }).click();
  const pdf = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Download' }).click();
  expect((await pdf).suggestedFilename()).toBe('المشاريع 2027-03-10 AR.pdf');
  await page.context().close();
});

test('PF3: once Qamar lab results app is archived, the Archived view counts its benefits by state, in English and Arabic', async ({ browser }) => {
  const ctx = await browser.newContext();
  const hana = await ctx.newPage();
  await signInAs(hana, USERS.hana.email, null);
  await trpc(hana.request, 'archive.archive', { projectId: QLR, note: 'Handed over; closing the project.' }, 'mutation');
  await ctx.close();
  const page = await open(browser, 'noura', '/organisation/projects?view=archived');
  const card = page.getByRole('listitem').filter({ hasText: 'Qamar lab results app (QLR)' });
  await expect(card.getByTestId('archived-benefits')).toHaveText('3 benefits: 1 realised, 1 short of its target, 1 too early to say.', { timeout: 30_000 });
  await expectAccessible(page);
  await page.context().close();
  const ar = await open(browser, 'noura', '/organisation/projects?view=archived', { locale: 'ar' });
  const benefits = ar.getByTestId('archived-benefits').first();
  await expect(benefits).toContainText('3 منافع', { timeout: 30_000 });
  for (const part of ['منفعة واحدة تحققت', 'ومنفعة واحدة دون المستهدف', 'ومنفعة واحدة من السابق لأوانه الحكم عليها']) await expect(benefits).toContainText(part);
  await expectAccessible(ar);
  await ar.context().close();
});
