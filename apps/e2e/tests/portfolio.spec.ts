import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { expectAccessible, presetLook, signInAs, tile, trpc, USERS } from './helpers';
import { ensureBenefits } from './benefits-fixture';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * Journeys PF1 to PF3, the portfolio (docs/closure-and-portfolio.md sections 6 and 12.3; gate items 24
 * to 26 and 29 to 31), on a database made afresh with the seed, Wadi Ghaim refill app and Qamar lab
 * results app with its knowledge and its benefits, as `pnpm db:seed` leaves them, on Wednesday 10 March
 * 2027. Noura Al-Faisal, the portfolio lead, lands on Organisation → Projects, reads what needs attention and
 * where each project finishes against its contract date, filters by stage, opens the Qamar patient portal's
 * page in counts and Qamar lab results app's with its closure work and benefits (Phase 5's join), reads
 * it on a phone, exports the portfolio in English and Arabic, and, once Qamar lab results app is
 * archived, reads what is kept of its benefits. Layla Haddad, Yousef Karim, Omar Saleh and Salma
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

/** A project where it finishes: its name first, then how it stands and its dates. */
const rows = (page: Page) => page.getByRole('main').getByRole('link', { name: /(In the contract|Went live|الموعد في العقد|بدأ التشغيل)/ });
const heading = (page: Page, name: string, level?: number) => page.getByRole('main').getByRole('heading', { name: spaced(name), level });
/** Dates and names keep to one line by spaces that don't break. */
const spaced = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'));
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

test('PF1: Noura lands on the portfolio, reads what needs attention and where each project finishes, and filters by stage', async ({ browser }) => {
  const page = await open(browser, 'noura', '/');
  await expect(page).toHaveURL(/\/organisation\/projects$/);
  await expect(heading(page, 'One project needs attention', 1)).toBeVisible({ timeout: 30_000 });
  // The one that does stands first, with how late it is heading and what of that only waits.
  await expect(heading(page, 'Qamar patient portal')).toBeVisible();
  await expect(heading(page, '99 days late at the pace so far')).toBeVisible();
  // Worst first, as the sponsor's list orders them: at risk, then on track by the nearest contract date.
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).nth(0)).toHaveAccessibleName(spaced('Qamar patient portal: At risk, 8 December 99 days late at the pace so far, In the contract: 31 August'));
  await expect(rows(page).nth(1)).toHaveAccessibleName(spaced('Qamar lab results app: Went live, Live 28 Oct 2026 28 days late'));
  await expect(rows(page).nth(2)).toHaveAccessibleName(spaced('Wadi Ghaim refill app: On track, 15 July 14 days before its contract date at the pace so far, In the contract: 29 July'));
  // What stands open, counted from dates and records: late work and how much of it only waits, decisions, risks.
  const main = page.getByRole('main');
  await expect(main.getByText('commitments are past their dates')).toBeVisible();
  await expect(main.getByText('3 of them only wait for earlier work')).toBeVisible();
  await expect(main.getByText('open decisions', { exact: true })).toBeVisible();
  await expect(main.getByText('No risk is confirmed yet')).toBeVisible();
  await expect(main.getByText(/^Worked out on 10\s+March\s+2027, \d\d:\d\d\.?$/)).toBeVisible();
  await expectAccessible(page);

  // Filters by stage, status, client and how the work runs; none by person.
  await main.getByRole('button', { name: 'Filter', exact: true }).click();
  const filters = page.getByRole('dialog', { name: 'Filter the projects' });
  await expect(filters.getByRole('heading', { level: 3 })).toHaveText(['Status', 'Management stage', 'Client', 'How the work runs']);
  await expectAccessible(page);
  await filters.getByRole('radio', { name: 'Closing' }).click();
  await expect(page).toHaveURL(/stage=closing/);
  await filters.getByRole('button', { name: 'Show 1 project' }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(main.getByText('Filtered: Closing')).toBeVisible();
  // The project in Closing is Qamar lab results app, live past its contract date (E144): nothing is left to need attention.
  await expect(rows(page)).toHaveAccessibleName(/^Qamar lab results app/);
  await main.getByRole('button', { name: 'Show every project' }).click();
  await expect(rows(page)).toHaveCount(3);

  // Project by project, in a table: a leader sees which project the late work is in.
  await main.getByRole('link', { name: 'See it project by project' }).first().click();
  await expect(page).toHaveURL(/view=open/);
  const table = page.getByRole('table', { name: 'What stands open' });
  await expect(table.getByRole('row').filter({ hasText: 'Qamar patient portal' })).toContainText('No register yet');
  await expectAccessible(page);
  await page.context().close();
});

test('PF1: Layla, Yousef, Omar and Salma are offered no portfolio, and land on their Today or home', async ({ browser }) => {
  for (const who of ['layla', 'yousef', 'omar', 'salma'] as const) {
    const page = await open(browser, who, '/');
    // The three who work on several projects land on Today across them (docs/one-today.md); the sponsor on theirs.
    await expect(page).toHaveURL(who === 'omar' ? /\/sponsor$/ : /\/today\/all$/);
    await page.goto('/organisation/projects');
    await expect(page.getByText('This isn’t here, or it isn’t shared with you.')).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
    await page.context().close();
  }
});

test('PF2: the Qamar patient portal’s page, in counts, with its project manager as who to ask', async ({ browser }) => {
  const page = await open(browser, 'noura', '/organisation/projects');
  await rows(page).first().click();
  await expect(page).toHaveURL(/\/organisation\/projects\/[0-9a-f-]{36}$/);
  await expect(heading(page, 'Qamar patient portal', 1)).toBeVisible({ timeout: 30_000 });
  const main = page.getByRole('main');
  await expect(main.getByText('At risk since 8 March · For Qamar Health Cluster')).toBeVisible();
  await expect(heading(page, '99 days late at the pace so far')).toBeVisible();
  await expect(main.getByText(/^8\s+December instead of 31\s+August$/)).toBeVisible();
  // The calendar under it says the day; the name, how late it is and what that rests on were said over it.
  await expect(tile(page, 'On the calendar')).toContainText('8 December');
  await expect(tile(page, 'On the calendar')).not.toContainText('Qamar patient portal');
  await expect(tile(page, 'On the calendar')).not.toContainText('99 days late');
  await expect(tile(page, 'On the calendar')).not.toContainText('at the pace so far');
  await expect(main.getByText('Layla Haddad manages this project')).toBeVisible();
  await expect(main.getByText('of 24 open commitments are past their dates')).toBeVisible();
  await expect(main.getByText('No register entry is confirmed yet')).toBeVisible();
  await expect(main.getByText('None is past the day it is needed')).toBeVisible();
  // The forecast of cost stands without the budget, and says so (E126).
  await expect(main).toContainText('406,500');
  await expect(tile(page, 'Money')).toContainText(/What it is likely to cost in the end\s*SAR\s3,908,654/);
  await expect(main.getByText('If costs carry on as they have so far. Only the project’s managers see the budget.')).toBeVisible();
  await expect(main.getByText('Starting up', { exact: true })).toBeVisible();
  await expect(main.getByText('1 of 5 checks for the next stage ready')).toBeVisible();
  // Phase 5's join: no closure tile in Starting up with no pack sent; on the seed alone no benefit is confirmed.
  await expect(heading(page, 'Closure')).toHaveCount(0);
  await expect(main.getByText('No benefit confirmed yet')).toBeVisible();
  await expect(main.getByText(/^Last changed 10\s+March\s+2027, \d\d:\d\d\s· Worked out on 10\s+March\s+2027, \d\d:\d\d$/)).toBeVisible();
  // Nothing on it names anyone else on the project.
  for (const name of ['Hana Aziz', 'Yousef Karim', 'Omar Saleh', 'Dana Yassin', 'Tariq Habib']) await expect(page.getByText(name)).toHaveCount(0);
  await expectAccessible(page);
  await main.getByRole('link', { name: 'Back to Projects' }).click();
  await expect(page).toHaveURL(/\/organisation\/projects$/);
  await page.context().close();
});

test('PF2: Qamar lab results app’s page, in Closing: closure work and its packs, and its benefits counted by state', async ({ browser }) => {
  const page = await open(browser, 'noura', '/organisation/projects');
  await rows(page).nth(1).click();
  // A finished project reads the day it went live against its contract date, never "On track" (E144, E164).
  await expect(heading(page, 'Qamar lab results app', 1)).toBeVisible({ timeout: 30_000 });
  const main = page.getByRole('main');
  // It is said once, on the calendar, and nothing in it is called late or waited for any more.
  await expect(main.getByText(/Live\s+(since )?28\s+Oct\s+2026/)).toHaveCount(1);
  await expect(tile(page, 'When it finished').getByText('28 days late')).toBeVisible();
  await expect(tile(page, 'Commitments')).toContainText('All 5 are done');
  await expect(heading(page, 'Late work')).toHaveCount(0);
  // How far the closing is stands in its own tile, and not in the stage's as well.
  await expect(tile(page, 'Management stage')).not.toContainText('checks');
  await expect(heading(page, 'Closure')).toBeVisible();
  await expect(main.getByText('2 of 4 done')).toBeVisible();
  await expect(main.getByText('None given yet')).toBeVisible();
  await expect(main.getByText('3 benefits: 1 met, 1 short of its target, 1 too early to say.')).toBeVisible();
  await expect(main.getByText('4 confirmed in the project')).toBeVisible();
  // Counts only: no benefit's title, and no one but the project manager.
  for (const text of ['Fewer calls to clinics', 'Patients see their results sooner', 'Omar Saleh', 'Salma Rahman', 'Yousef Karim']) await expect(page.getByText(text)).toHaveCount(0);
  await expect(main.getByText('Hana Aziz manages this project')).toBeVisible();
  await expectAccessible(page);
  await page.context().close();
});

test('PF2: on a phone, each project with its dates in words, and the project’s page; in Arabic too', async ({ browser }) => {
  const page = await open(browser, 'noura', '/', { phone: true });
  await expect(page).toHaveURL(/\/organisation\/projects$/);
  await expect(rows(page).first()).toHaveAccessibleName(spaced('8 December 99 days late at the pace so far, In the contract: 31 August'), { timeout: 30_000 });
  await expectAccessible(page);
  await page.getByRole('main').getByRole('link', { name: 'See this project: Qamar patient portal' }).click();
  await expect(page.getByRole('main').getByText('of 24 open commitments are past their dates')).toBeVisible({ timeout: 30_000 });
  await expectAccessible(page);
  await page.context().close();

  const ar = await open(browser, 'noura', '/', { locale: 'ar', dark: true });
  await expect(heading(ar, 'مشروع واحد بحاجة إلى انتباه', 1)).toBeVisible({ timeout: 30_000 });
  await expect(heading(ar, '99 يومًا من التأخير بالوتيرة الحالية')).toBeVisible();
  await expect(rows(ar)).toHaveCount(3);
  await expectAccessible(ar);
  await ar.context().close();
});

test('PF3: Noura exports the portfolio as Excel in English and as PDF in Arabic', async ({ browser }) => {
  const page = await open(browser, 'noura', '/organisation/projects');
  await expect(rows(page)).toHaveCount(3, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Export the projects' });
  await expect(sheet).toContainText('It holds no person’s name, no entry’s title and no amount of money.');
  await expectAccessible(page);
  const excel = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Download' }).click();
  expect((await excel).suggestedFilename()).toBe('Projects 2027-03-10 EN.xlsx');
  // It stays open for the other file, which says which one it was.
  await expect(sheet.getByRole('status')).toHaveText('Excel file downloaded');
  await sheet.getByRole('group', { name: 'Format' }).getByRole('button', { name: 'PDF', exact: true }).click();
  await sheet.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'Arabic', exact: true }).click();
  const pdf = page.waitForEvent('download');
  await sheet.getByRole('button', { name: 'Download' }).click();
  expect((await pdf).suggestedFilename()).toBe('المشاريع 2027-03-10 AR.pdf');
  await page.context().close();
});

test('PF3: once Qamar lab results app is archived, what is kept of it counts its benefits by state, in English and Arabic', async ({ browser }) => {
  const ctx = await browser.newContext();
  const hana = await ctx.newPage();
  await signInAs(hana, USERS.hana.email, null);
  await trpc(hana.request, 'archive.archive', { projectId: QLR, note: 'Handed over; closing the project.' }, 'mutation');
  await ctx.close();
  const page = await open(browser, 'noura', '/organisation/projects?view=archived');
  await page.getByRole('main').getByRole('button', { name: /^Qamar lab results app/ }).click({ timeout: 30_000 });
  const kept = page.getByRole('dialog', { name: 'Qamar lab results app' });
  await expect(kept.getByText('3 benefits: 1 met, 1 short of its target, 1 too early to say.')).toBeVisible();
  // A portfolio lead reads what is kept, and neither restores a project nor asks for it to be deleted.
  await expect(kept.getByRole('button', { name: /Restore|Delete/ })).toHaveCount(0);
  await expectAccessible(page);
  await page.context().close();
  const ar = await open(browser, 'noura', '/organisation/projects?view=archived', { locale: 'ar' });
  await ar.getByRole('main').getByRole('button', { name: /Qamar lab results app/ }).click({ timeout: 30_000 });
  const arabic = ar.getByRole('dialog');
  await expect(arabic).toContainText('3 منافع');
  for (const part of ['منفعة واحدة تحققت', 'ومنفعة واحدة دون المستهدف', 'ومنفعة واحدة من السابق لأوانه الحكم عليها']) await expect(arabic).toContainText(part);
  await expectAccessible(ar);
  await ar.context().close();
});
