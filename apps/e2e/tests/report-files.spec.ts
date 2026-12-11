import { expect, test, type Page } from '@playwright/test';
import { isolate } from '@almodeer/i18n';
import { DEMO, USERS, expectAccessible, presetLook, signInAs, trpc } from './helpers';
import { TEMPLATE, reportFilesFixture, type ReportFiles } from './report-files-fixture';

/**
 * Delivering reports (docs/reports-and-sponsor.md section 18.3), the parts that need no report page:
 * C4's uploads, where Maha Qasim, the admin who holds no project role, opens Organisation settings from
 * the account menu, uploads the logo and the Word and PowerPoint template fixtures, reads the fields
 * each fills, and sees the PDF and the unknown-field fixtures refused with their reasons; and C5's live
 * link page, opened with no session, for a link that serves the approved client progress report and
 * for one that has expired. Each is checked for accessibility in English and Arabic, light and dark.
 *
 * The approved reports are the HAND-WRITTEN fixture of packages/db/test/report-files-fixture.ts,
 * written to the database: until report preparation is merged, nothing in the app composes a report.
 * Exporting from the report page (C2), marking the monthly report sent (C3), filling the templates
 * from the report page (C4) and making the link from it (C5) are proved through the routes by
 * apps/server/test/report-files.test.ts.
 */

const LOOKS = [
  { locale: 'en', appearance: 'light' },
  { locale: 'en', appearance: 'dark' },
  { locale: 'ar', appearance: 'light' },
  { locale: 'ar', appearance: 'dark' },
] as const;

const WORDS = {
  en: { account: /^Maha Qasim/, menu: 'Organisation settings', templates: 'Report templates', logo: 'The logo of Sarab Systems' },
  ar: { account: /Maha Qasim/, menu: 'إعدادات المؤسسة', templates: 'قوالب التقارير', logo: `شعار ${isolate('Sarab Systems')}` },
} as const;

async function openOrganisationSettings(page: Page, locale: 'en' | 'ar') {
  const w = WORDS[locale];
  // Today has drawn what it shows before the sheet opens over it, so nothing arrives under the sheet afterwards.
  await expect(page.getByTestId('next-step')).toBeVisible();
  await page.getByRole('button', { name: w.account }).click();
  await page.getByRole('menuitem', { name: w.menu }).click();
  const sheet = page.getByRole('dialog', { name: w.menu });
  await expect(sheet).toBeVisible();
  return sheet;
}

/** Chooses a fixture in the file chooser a button opens. */
async function choose(page: Page, button: ReturnType<Page['getByRole']>, file: string) {
  const chooser = page.waitForEvent('filechooser');
  await button.click();
  await (await chooser).setFiles(TEMPLATE(file));
}

test.describe.configure({ mode: 'serial' });

test('C4: Maha Qasim, who holds no project role, uploads the logo and both templates in Organisation settings; a PDF and an unknown field are refused with their reasons', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.maha.email);
  const sheet = await openOrganisationSettings(page, 'en');
  await expect(sheet.getByText('No template yet. Reports use Almodeer’s own layout, with your logo once you upload one.')).toBeVisible();
  await expectAccessible(page);

  await choose(page, sheet.getByRole('button', { name: 'Upload a logo' }), 'sarab-logo.png');
  await expect(page.getByText('Logo saved.')).toBeVisible();
  await expect(sheet.getByRole('img', { name: 'The logo of Sarab Systems' })).toBeVisible();

  await choose(page, sheet.getByRole('button', { name: 'Upload a template' }), 'sarab-report.docx');
  await expect(page.getByText('“sarab-report” is ready to use.')).toBeVisible();
  await choose(page, sheet.getByRole('button', { name: 'Upload a template' }), 'sarab-steering.pptx');
  await expect(page.getByText('“sarab-steering” is ready to use.')).toBeVisible();
  const templates = sheet.getByRole('list', { name: 'Report templates' });
  await expect(templates.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'sarab-report' }) })).toContainText('Word · English');
  const wordFields = sheet.getByRole('list', { name: 'Fields it fills: sarab-report' });
  for (const field of ['{{org.logo}}', '{{report.title}}', '{{status.sentence}}', '{{risks.top}}', '{{chart.forecast}}']) await expect(wordFields.getByText(field, { exact: true })).toBeVisible();
  const deckFields = sheet.getByRole('list', { name: 'Fields it fills: sarab-steering' });
  for (const field of ['{{chart.milestones}}', '{{decisions}}', '{{budget.forecast}}']) await expect(deckFields.getByText(field, { exact: true })).toBeVisible();

  await choose(page, sheet.getByRole('button', { name: 'Upload a template' }), 'sarab-report.pdf');
  const pdfRefused = sheet.getByRole('alert');
  await expect(pdfRefused).toContainText('“sarab-report.pdf” was not added');
  await expect(pdfRefused).toContainText('PDF templates cannot be filled reliably. Upload the Word or PowerPoint file the PDF was made from.');
  await expectAccessible(page);
  await choose(page, sheet.getByRole('button', { name: 'Upload a template' }), 'sarab-unknown.docx');
  await expect(sheet.getByRole('alert')).toContainText('{{project.margin}} is not a field Almodeer fills.');
  // Neither refused file was added: two templates, each named by its heading.
  await expect(templates.getByRole('heading', { level: 3 })).toHaveText(['sarab-steering', 'sarab-report']);
});

test('C4: Organisation settings read in both languages and appearances, the reasons in Arabic too', async ({ browser }) => {
  for (const look of LOOKS) {
    const ctx = await browser.newContext({ colorScheme: look.appearance, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    try {
      await presetLook(page, look.locale, look.appearance);
      await signInAs(page, USERS.maha.email);
      const sheet = await openOrganisationSettings(page, look.locale);
      await expect(sheet.getByRole('heading', { name: WORDS[look.locale].templates })).toBeVisible();
      await expect(sheet.getByRole('img', { name: WORDS[look.locale].logo })).toBeVisible();
      if (look.locale === 'ar') {
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
        await choose(page, sheet.getByRole('button', { name: 'ارفع قالبًا' }), 'sarab-report.pdf');
        await expect(sheet.getByRole('alert')).toContainText('لا يمكن تعبئة قوالب PDF بصورة موثوقة.');
      }
      await expectAccessible(page);
    } finally {
      await ctx.close();
    }
  }
});

test('Organisation settings are offered to the organisation’s owners and admins alone', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await page.getByRole('button', { name: /^Layla Haddad/ }).click();
  await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Organisation settings' })).toHaveCount(0);
  const res = await page.request.get(`/trpc/organisation.settings?input=${encodeURIComponent(JSON.stringify({}))}`, { headers: { 'x-almodeer-org': DEMO.org } });
  expect(res.status()).toBe(403);
});

test.describe('C5: the live link page', () => {
  let files: ReportFiles;
  test.beforeAll(() => {
    files = reportFilesFixture();
  });

  test('opens with no session to the approved, frozen client progress report, and the report’s history counts the open', async ({ browser, page }) => {
    const reader = await browser.newContext({ reducedMotion: 'reduce' });
    const outside = await reader.newPage();
    try {
      await outside.goto(`/r/${files.tokens.live}`);
      await expect(outside.getByRole('heading', { level: 1, name: 'Progress report 1' })).toBeVisible();
      await expect(outside.getByText('Approved by Layla Haddad on 10 March 2027. This is the version that was sent, and it does not change.')).toBeVisible();
      await expect(outside.getByText('Scope disputes because Annex A is missing.')).toBeVisible();
      await expect(outside.getByRole('img', { name: /^Project kick-off done on 17 January 2027/ })).toBeVisible();
      await expect(outside.getByRole('img', { name: 'The logo of Sarab Systems' })).toBeVisible();
      // Nothing else of the project: no navigation, no sign-in.
      await expect(outside.getByRole('navigation')).toHaveCount(0);
    } finally {
      await reader.close();
    }
    await signInAs(page, USERS.layla.email, null);
    const history = await trpc<{ links: { state: string; opens: number }[] }>(page.request, 'reportDelivery.links', { id: files.client }, 'query');
    expect(history.links.map((l) => [l.state, l.opens])).toEqual([
      ['live', 1],
      ['expired', 0],
    ]);
  });

  test('reads in both languages and appearances, right to left in Arabic, with the Arabic version', async ({ browser }) => {
    for (const look of LOOKS) {
      const ctx = await browser.newContext({ colorScheme: look.appearance, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      try {
        await presetLook(page, look.locale, look.appearance);
        await page.goto(`/r/${files.tokens.live}`);
        await expect(page.getByRole('heading', { level: 1, name: look.locale === 'ar' ? 'تقرير التقدّم 1' : 'Progress report 1' })).toBeVisible();
        if (look.locale === 'ar') {
          await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
          await expect(page.getByText('خلافات على النطاق لأن الملحق أ مفقود.')).toBeVisible();
        }
        await expectAccessible(page);
      } finally {
        await ctx.close();
      }
    }
  });

  test('says only that an expired link is no longer available, and whom to ask', async ({ browser }) => {
    for (const look of LOOKS) {
      const ctx = await browser.newContext({ colorScheme: look.appearance, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      try {
        await presetLook(page, look.locale, look.appearance);
        await page.goto(`/r/${files.tokens.expired}`);
        const sentence =
          look.locale === 'ar'
            ? `انتهت صلاحية هذا الرابط أو لم يعد متاحًا. اطلب رابطًا جديدًا من ${isolate('Sarab Systems')}.`
            : 'This link has expired or is no longer available. Ask Sarab Systems for a new one.';
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(sentence);
        await expect(page.getByText('Progress report 1')).toHaveCount(0);
        await expectAccessible(page);
      } finally {
        await ctx.close();
      }
    }
  });
});
