import { expect, test, type Browser, type Page } from '@playwright/test';
import { interpolate, isolate, reportPaperWords } from '@almodeer/i18n';
import { linkMadeDaysAgo } from './database-clock';
import { DEMO, USERS, drawn, expectAccessible, expectPage, presetLook, projectButton, setLook, signInAs, trpc } from './helpers';
import { mine, panelOf, setState } from './plan-pages';
import { ANNEX_ROW, TEMPLATE, approveHere, approveOnPage, copyLink, fromMore, markSentOnPage, prepareOnPage, readBack, reportsSetUp, settledHere, worded, type Downloaded, type ReportFormat, type ReportLanguage } from './report-delivery';

/**
 * Delivering reports (docs/reports-and-sponsor.md section 18.3), on reports prepared from the project
 * and worded with the HAND-WRITTEN answers of fixtures/demo-reports.ts:
 * - C4's uploads: Maha Qasim, the admin who holds no project role, opens the Organisation area from the
 *   account menu, uploads the logo and the Word and PowerPoint template fixtures, reads the fields each
 *   fills, and sees the PDF and the unknown-field fixtures refused with their reasons.
 * - C2: Layla approves the client progress report and downloads its nine files, which the server's
 *   read-back check reads back whole.
 * - C4's exports: the monthly report with the Word template, in Word and as a PDF, and the steering
 *   committee pack for the client with the PowerPoint template.
 * - C5: the client progress report marked given, a 7-day link opened with no session, the same copy after a
 *   task is marked done, today's figures as Hana reads them, and the link refused once the clock moves 8 days.
 * - The accessibility of the report templates and the logo, the live link page and the three delivery sheets, in
 *   English and Arabic, light and dark.
 *
 * It runs after reports.spec.ts on the reports' own database (playwright.config.ts), whose accessibility
 * checks leave accounts in Arabic and dark: each journey here sets English and light first.
 */
// A journey goes through several people's pages: two minutes for the whole of it. Each check keeps its own ten seconds.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const LOOKS = [
  { locale: 'en', appearance: 'light' },
  { locale: 'en', appearance: 'dark' },
  { locale: 'ar', appearance: 'light' },
  { locale: 'ar', appearance: 'dark' },
] as const;

const WORDS = {
  en: {
    navigation: 'Main navigation',
    projectsPage: 'Projects',
    templatesPage: 'Templates',
    reportsView: 'For reports',
    settingsPage: 'Settings',
    add: 'Add a template',
    choose: 'Choose the file',
    templates: 'Word and PowerPoint',
    logo: 'The logo of Sarab Systems',
    download: 'Slides, or another layout',
    more: 'More',
    links: 'Its links',
    how: /^(Another day, or other people|Say who it goes to)$/,
  },
  ar: {
    navigation: 'التنقل الرئيسي',
    projectsPage: 'المشاريع',
    templatesPage: 'القوالب',
    reportsView: 'للتقارير',
    settingsPage: 'الإعدادات',
    add: 'إضافة قالب',
    choose: 'اختيار الملف',
    templates: 'ملفات Word و PowerPoint',
    logo: `شعار ${isolate('Sarab Systems')}`,
    download: 'شرائح أو تصميم آخر',
    more: 'المزيد',
    links: 'روابطه',
    how: /^(يوم آخر أو أشخاص آخرون|تحديد من يصل إليه)$/,
  },
} as const;

const FORMATS: Record<ReportFormat, string> = { pdf: 'PDF', docx: 'Word', pptx: 'PowerPoint' };
const LANGUAGES: Record<ReportLanguage, string> = { en: 'English', ar: 'Arabic', both: 'Both' };
const DESIGN = 'Solution design accepted';
/** What the client's paper is called: it says whom it is for. */
const TO_QAMAR = 'Progress report to Qamar Health Cluster';
/** The design among the dates of a report's sheet. */
const rowOf = (page: Page) => page.getByRole('article').getByRole('row').filter({ hasText: DESIGN });

/** The reports the journeys prepare, with the live link's token once it is made. */
const ids: { client?: string; clientTitle?: string; monthly?: string; steering?: string; token?: string } = {};

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  for (const who of [USERS.maha, USERS.hana, USERS.layla]) {
    await signInAs(page, who.email, null);
    await setLook(page.request, 'en', 'light');
  }
  await reportsSetUp(page.request);
  await ctx.close();
});

/**
 * Opens the organisation's own pages from the menu at the head of the sidebar (docs/delivery-and-agile.md section 4.7): report
 * templates under Templates, For reports; the logo under Settings. Returns the page's main region.
 */
async function openOrganisation(page: Page, locale: 'en' | 'ar', where: 'templates' | 'logo') {
  const w = WORDS[locale];
  // The landing page has drawn what it shows before the menu opens over it: for a leader with no project role the
  // portfolio, where they land since Phase 5c (E125), with the organisation at the head of the sidebar.
  await expectPage(page, w.projectsPage);
  await projectButton(page, 'Sarab Systems').click();
  await page.getByRole('menuitem', { name: 'Sarab Systems' }).click();
  const area = page.getByRole('main');
  const pages = page.getByRole('navigation', { name: w.navigation });
  const at = where === 'templates' ? w.templatesPage : w.settingsPage;
  await pages.getByRole('link', { name: at, exact: true }).click();
  await expect(area.getByRole('heading', { level: 1, name: at })).toBeVisible();
  if (where === 'templates') await area.getByRole('button', { name: w.reportsView, exact: true }).click();
  return area;
}

/** Chooses a fixture in the file chooser a button opens. */
async function choose(page: Page, button: ReturnType<Page['getByRole']>, file: string) {
  const chooser = page.waitForEvent('filechooser');
  await button.click();
  await (await chooser).setFiles(TEMPLATE(file));
}

/**
 * Downloads a file from the report's page. A PDF and a Word file in Almodeer's own layout are one press beside the sheet; slides, and any
 * file in a layout of the organisation's, are chosen in a panel. The language is chosen where there is more than one.
 */
async function download(page: Page, report: string, format: ReportFormat, language: ReportLanguage, template: { id: string; label: string } | null = null): Promise<Downloaded> {
  if (format !== 'pptx' && !template) {
    const spoken = page.getByRole('group', { name: 'The language of the files' });
    if ((await spoken.count()) > 0) await spoken.getByRole('button', { name: { en: 'English', ar: 'العربية', both: 'Both' }[language], exact: true }).click();
    const file = page.waitForEvent('download');
    await page.getByRole('button', { name: format === 'pdf' ? 'Download as PDF' : 'Download as Word', exact: true }).click();
    return { download: await file, report, format, language, template: null };
  }
  await page.getByRole('button', { name: 'Slides, or another layout', exact: true }).click();
  const panel = page.getByRole('dialog', { name: 'Download the report' });
  await panel.getByRole('group', { name: 'What kind of file' }).getByRole('button', { name: FORMATS[format] }).click();
  const languages = panel.getByRole('group', { name: 'Language' });
  if ((await languages.count()) > 0) await languages.getByRole('button', { name: LANGUAGES[language] }).click();
  if (template) await panel.getByRole('radiogroup', { name: 'Layout' }).getByRole('radio', { name: drawn(template.label) }).click();
  const file = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download', exact: true }).click();
  const downloaded = await file;
  await expect(panel).toBeHidden();
  return { download: downloaded, report, format, language, template: template?.id ?? null };
}

/** The organisation template offered for a report, by its file name, which is the label its option carries: only those of the kind of file chosen are offered. */
async function templateFor(page: Page, report: string, name: string) {
  const options = await trpc<{ templates: { id: string; name: string }[] }>(page.request, 'reportDelivery.exportOptions', { id: report }, 'query');
  return { id: options.templates.find((t) => t.name === name)!.id, label: name };
}

/** The live link's page, opened by someone with no session in a browser of their own. */
async function outside(browser: Browser, fn: (page: Page) => Promise<void>) {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  try {
    await fn(await ctx.newPage());
  } finally {
    await ctx.close();
  }
}

test('C4: Maha Qasim, who holds no project role, uploads the logo and both templates in the Organisation area; a PDF and an unknown field are refused with their reasons', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.maha.email);
  const logo = await openOrganisation(page, 'en', 'logo');
  await expectAccessible(page);
  await choose(page, logo.getByRole('button', { name: 'Upload a logo' }), 'sarab-logo.png');
  await expect(page.getByText('Logo saved.')).toBeVisible();
  await expect(logo.getByRole('img', { name: 'The logo of Sarab Systems' })).toBeVisible();

  await page.goto('/');
  const sheet = await openOrganisation(page, 'en', 'templates');
  await expect(sheet.getByText('No template yet. Reports use Almodeer’s own layout, with your logo once you upload one.')).toBeVisible();
  await expectAccessible(page);
  const adding = page.getByRole('dialog', { name: 'Add a template' });
  const add = async (file: string) => {
    if (!(await adding.isVisible())) await sheet.getByRole('button', { name: 'Add a template' }).click();
    await choose(page, adding.getByRole('button', { name: 'Choose the file' }), file);
  };
  await add('sarab-report.docx');
  await expect(page.getByText(drawn('“sarab-report” is ready to use.'))).toBeVisible();
  await add('sarab-steering.pptx');
  await expect(page.getByText(drawn('“sarab-steering” is ready to use.'))).toBeVisible();
  const templates = sheet.getByRole('list', { name: 'Word and PowerPoint' });
  await expect(templates.getByRole('listitem').filter({ hasText: drawn('sarab-report') })).toContainText('English');
  // Each opens on the fields it fills.
  for (const [name, fields] of [
    ['sarab-report', ['{{org.logo}}', '{{report.title}}', '{{status.sentence}}', '{{risks.top}}', '{{chart.forecast}}']],
    ['sarab-steering', ['{{chart.milestones}}', '{{decisions}}', '{{budget.forecast}}']],
  ] as const) {
    await templates.getByRole('button', { name: drawn(name) }).click();
    const one = page.getByRole('dialog', { name });
    for (const field of fields) await expect(one.getByRole('list', { name: 'Fields it fills' }).getByText(field, { exact: true })).toBeVisible();
    await one.getByRole('button', { name: 'Close', exact: true }).click();
  }

  await add('sarab-report.pdf');
  const refused = adding.getByRole('alert');
  await expect(refused).toContainText('“sarab-report.pdf” was not added');
  await expect(refused).toContainText('A PDF can’t be filled in. Upload the Word or PowerPoint file it was made from.');
  await expectAccessible(page);
  await add('sarab-unknown.docx');
  await expect(refused).toContainText('{{project.margin}} is not a field Almodeer fills.');
  await adding.getByRole('button', { name: 'Close', exact: true }).click();
  // Neither refused file was added.
  await expect(templates.getByRole('listitem')).toHaveCount(2);
});

test('C4: the report templates and the logo read in both languages and appearances, the reasons in Arabic too', async ({ browser }) => {
  for (const look of LOOKS) {
    const ctx = await browser.newContext({ colorScheme: look.appearance, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    try {
      await presetLook(page, look.locale, look.appearance);
      await signInAs(page, USERS.maha.email);
      const logo = await openOrganisation(page, look.locale, 'logo');
      await expect(logo.getByRole('img', { name: WORDS[look.locale].logo })).toBeVisible();
      await expectAccessible(page);
      await page.goto('/');
      const sheet = await openOrganisation(page, look.locale, 'templates');
      await expect(sheet.getByRole('heading', { name: WORDS[look.locale].templates })).toBeVisible();
      if (look.locale === 'ar') {
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
        const w = WORDS[look.locale];
        await sheet.getByRole('button', { name: w.add }).click();
        const adding = page.getByRole('dialog', { name: w.add });
        await choose(page, adding.getByRole('button', { name: w.choose }), 'sarab-report.pdf');
        await expect(adding.getByRole('alert')).toContainText('لا يمكن ملء حقول ملف PDF.');
      }
      await expectAccessible(page);
    } finally {
      await ctx.close();
    }
  }
});

test('the report templates and the logo are offered to the organisation’s owners and admins alone', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email);
  await projectButton(page, 'Qamar patient portal').click();
  await expect(page.getByRole('menuitem', { name: 'Settings of this project' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Sarab Systems' })).toHaveCount(0);
  const res = await page.request.get(`/trpc/organisation.settings?input=${encodeURIComponent(JSON.stringify({}))}`, { headers: { 'x-almodeer-org': DEMO.org } });
  expect(res.status()).toBe(403);
});

test('C2: Layla prepares the client progress report in both languages, approves it, and its nine files read back whole', async ({ page }) => {
  test.setTimeout(240_000);
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const client = await prepareOnPage(page, 'client_progress', { languages: 'Both' });
  ids.client = client.id;
  ids.clientTitle = client.title;
  await approveOnPage(page, client.id);
  const files: Downloaded[] = [];
  for (const language of ['en', 'ar', 'both'] as const) {
    for (const format of ['pdf', 'docx', 'pptx'] as const) files.push(await download(page, ids.client, format, language));
  }
  const read = await readBack(page.request, files);
  expect(read.map((r) => r.problems)).toEqual(files.map(() => []));
});

test('C4: Layla exports the monthly report with the Word template, in Word and as a PDF, and the client’s steering pack with the PowerPoint template', async ({ page }) => {
  test.setTimeout(180_000);
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const monthly = await prepareOnPage(page, 'monthly');
  ids.monthly = monthly.id;
  await approveOnPage(page, monthly.id);
  const word = await templateFor(page, monthly.id, 'sarab-report');
  const filled = await download(page, monthly.id, 'docx', 'en', word);
  const printed = await download(page, monthly.id, 'pdf', 'en', word);

  // The steering committee pack, prepared for the client.
  const steering = await prepareOnPage(page, 'steering_pack', { audience: 'Client' });
  ids.steering = steering.id;
  await approveOnPage(page, steering.id);
  const deck = await download(page, ids.steering, 'pptx', 'en', await templateFor(page, ids.steering, 'sarab-steering'));

  const [doc, pdf, slides] = await readBack(page.request, [filled, printed, deck]);
  // Every field the sponsor's monthly report may carry is filled, and the template's header is kept.
  expect(doc!.problems).toEqual([]);
  expect(doc!.omitted).toEqual([]);
  expect(doc!.headers).toEqual([`Sarab Systems: ${monthly.title}`]);
  // The PDF is printed in Almodeer's layout with the logo and the template's header text on every page.
  expect(pdf!.problems).toEqual([]);
  expect(pdf!.header).toEqual({ text: `Sarab Systems: ${monthly.title}`, everyPage: true, logo: true });
  // For the client, the budget forecast is left out and its slide dropped; no field is left in braces.
  expect(slides!.problems).toEqual([]);
  expect(slides!.omitted).toContain('budget.forecast');
  expect(slides!.slides).toContain('Milestones');
  expect(slides!.slides).not.toContain('Budget forecast');
});

test.describe('C5: the live link', () => {
  test('Layla marks the client progress report given and makes a 7-day link; a browser with no session opens the approved copy and downloads it, and the report counts the opening', async ({ page, browser }) => {
    await presetLook(page, 'en', 'light');
    await signInAs(page, USERS.layla.email, `/report/reports/${ids.client}`);
    await markSentOnPage(page, [
      { name: 'Salma Rahman', party: 'Qamar Health Cluster' },
      { name: 'Khalid Mansour', party: 'Qamar Health Cluster' },
    ]);

    await fromMore(page, 'Its links');
    const panel = page.getByRole('dialog', { name: 'Links to this report' });
    await panel.getByRole('button', { name: 'A week' }).click();
    await panel.getByRole('button', { name: 'Make a link and copy it' }).click();
    await expect(panel.getByText('It is shown only now. Another one can be made at any time.')).toBeVisible();
    ids.token = (await panel.getByTestId('live-link-url').innerText()).split('/r/')[1]!;

    await outside(browser, async (reader) => {
      await reader.goto(`/r/${ids.token}`);
      await expect(reader.getByRole('heading', { level: 1, name: TO_QAMAR })).toBeVisible();
      await expect(reader.getByText('Approved by Layla Haddad, 10 March 2027')).toBeVisible();
      await expect(reader.getByText(ANNEX_ROW).first()).toBeVisible();
      await expect(reader.getByRole('img', { name: 'Sarab Systems' })).toBeVisible();
      await expect(reader.getByText('Every opening of this link is counted. Sarab Systems sees how many there were and on which day the last was.')).toBeVisible();
      // Nothing else of the project: no navigation, no sign-in.
      await expect(reader.getByRole('navigation')).toHaveCount(0);
      // The browser's own way to print has the sheet and nothing round it.
      await reader.evaluate(() => void window.dispatchEvent(new Event('beforeprint')));
      await expect(reader.getByRole('article').getByText('Approved by Layla Haddad, 10 March 2027')).toBeVisible();
      await expect(reader.getByRole('button', { name: 'Download', exact: true })).toBeHidden();
      await reader.evaluate(() => void window.dispatchEvent(new Event('afterprint')));
      // Whoever has the link takes the same copy along as a file.
      const file = reader.waitForEvent('download');
      await reader.getByRole('button', { name: 'Download', exact: true }).click();
      expect((await file).suggestedFilename()).toMatch(/\.pdf$/);
    });
    await page.reload();
    await expect(page.getByText('By link, until 17 March. Opened once, on 10 March.')).toBeVisible();
    await fromMore(page, 'Its links');
    const links = page.getByRole('dialog', { name: 'Links to this report' }).getByRole('list', { name: 'Links made before' });
    await expect(links.getByRole('listitem')).toHaveCount(1);
    await expect(links.getByText('Opens until 17 March', { exact: true })).toBeVisible();
    await expect(links.getByText('Made on 10 March by Layla Haddad. Opened once, on 10 March.', { exact: true })).toBeVisible();
  });

  test('the live link page reads in both languages and appearances, right to left in Arabic, with the Arabic version', async ({ browser }) => {
    for (const look of LOOKS) {
      const ctx = await browser.newContext({ colorScheme: look.appearance, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      try {
        await presetLook(page, look.locale, look.appearance);
        await page.goto(`/r/${ids.token}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        if (look.locale === 'ar') {
          await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
          // The Arabic version, opened in the reader's language: the risk keeps its title as the register holds it, in English.
          await expect(page.getByRole('button', { name: 'English' })).toBeVisible();
          await expect(page.getByRole('heading', { level: 1, name: /^تقرير التقدّم إلى\s[\u2068]?Qamar Health Cluster/ })).toBeVisible();
          await expect(page.getByRole('article').getByText(ANNEX_ROW)).toBeVisible();
          await expect(page.getByRole('article').getByText('الاحتمال متوسط، والأثر مرتفع.')).toBeVisible();
        }
        await expectAccessible(page);
      } finally {
        await ctx.close();
      }
    }
  });

  test('once Layla marks a task done, the link still shows the approved copy, and Hana reads today’s figures beside it', async ({ page, browser }) => {
    await presetLook(page, 'en', 'light');
    await signInAs(page, USERS.layla.email, '/run/tasks?view=mine');
    // Their own piece in hand opens in its panel, where its state is set.
    await mine(page, DESIGN).click();
    const panel = panelOf(page, DESIGN);
    await setState(page, panel, 'Done');
    await expect(panel.getByText(/^Met on 10\sMarch, 3\sdays\slate$/)).toBeVisible();

    await outside(browser, async (reader) => {
      await reader.goto(`/r/${ids.token}`);
      // Among the dates, once: its day in the contract, that it isn't done, and where that is written. A client is never told that work of ours is late.
      await expect(rowOf(reader)).toHaveCount(1);
      await expect(rowOf(reader)).toContainText(/^7\sMarch\s*Solution design accepted\s*Not\sdone\syet\s*Annex\sB,\sM2$/);
      await expect(reader.getByRole('article').getByText(/\bLate\b/)).toHaveCount(0);
      await expect(reader.getByRole('article').getByText(/Done\s10\sMarch/)).toHaveCount(0);
    });

    const hana = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const co = await hana.newPage();
    try {
      await presetLook(co, 'en', 'light');
      await signInAs(co, USERS.hana.email, `/report/reports/${ids.client}`);
      await co.getByRole('link', { name: 'See it with today’s figures', exact: true }).click();
      await expect(co.getByRole('heading', { name: 'Today’s figures' })).toBeVisible();
      await expect(co.getByText(/^What the records say now\. The copy that was given on 10\sMarch stands as it was/)).toBeVisible();
      // Done on the day Layla marked it, not on the day the plan had for it, and no line calls it due or late any more.
      await expect(rowOf(co)).toContainText(/Done\s10\sMarch/);
      await expect(rowOf(co)).not.toContainText(/Not\sdone\syet|\bLate\b|\bDue\b/);
      // Going back leads to the copy that was given.
      // The page's own way back, the arrow before its name, leads there as well; this is the one in words.
      await co.getByRole('link', { name: 'Back to the copy' }).filter({ hasText: 'Back to the copy' }).click();
      await expect(rowOf(co)).toContainText(/^7\sMarch\s*Solution design accepted\s*Not\sdone\syet\s*Annex\sB,\sM2$/);
    } finally {
      await hana.close();
    }
  });

  test('with the clock moved 8 days, the link is refused, saying only whom to ask, in both languages and appearances', async ({ page, browser }) => {
    await linkMadeDaysAgo(ids.token!, 8);
    for (const look of LOOKS) {
      const ctx = await browser.newContext({ colorScheme: look.appearance, reducedMotion: 'reduce' });
      const reader = await ctx.newPage();
      try {
        await presetLook(reader, look.locale, look.appearance);
        await reader.goto(`/r/${ids.token}`);
        const w = reportPaperWords(look.locale).open;
        await expect(reader.getByRole('heading', { level: 1 })).toHaveText(w.gone);
        const asks = reader.getByText(interpolate(w.goneAsk, { organisation: 'Sarab Systems' }));
        await expect(asks).toBeVisible();
        // An English name in an Arabic sentence is kept apart by an element of its own, without marks among its letters.
        if (look.locale === 'ar') await expect(asks.locator('[dir="ltr"]')).toHaveText('Sarab Systems');
        for (const title of [ids.clientTitle!, TO_QAMAR]) await expect(reader.getByText(title)).toHaveCount(0);
        await expectAccessible(reader);
      } finally {
        await ctx.close();
      }
    }
    await presetLook(page, 'en', 'light');
    await signInAs(page, USERS.layla.email, `/report/reports/${ids.client}`);
    await fromMore(page, 'Its links');
    // Made on 2 March 2027 as the clock now stands, and expired on 9 March; the refused opens are not counted.
    const links = page.getByRole('dialog', { name: 'Links to this report' }).getByRole('list', { name: 'Links made before' });
    await expect(links.getByText('Stopped opening on 9 March', { exact: true })).toBeVisible();
    await expect(links.getByText(/^Made on 2\sMarch by Layla Haddad\. Opened \d+ times, the last on 10\sMarch\.$/)).toBeVisible();
    // An expired link can no longer be stopped.
    await expect(links.getByRole('button', { name: /^Stop/ })).toHaveCount(0);
  });

  // Until 31 December 2026 a link served one approval, and this test held it shut once the report was opened again. The link follows its
  // report's latest approval now (docs/reports-and-sponsor.md section 12.8, decision E186); one that was stopped is as shut as it was.
  test('a link that was stopped is not copied again as if it opened; one that is out shows the approved version while the report is open again, and the new one once its manager says so', async ({ page, browser }) => {
    await presetLook(page, 'en', 'light');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await signInAs(page, USERS.layla.email, `/report/reports/${ids.steering}`);
    const again = page.getByRole('button', { name: 'Copy the link again', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Links to this report' });
    const links = dialog.getByRole('list', { name: 'Links made before' });
    const words = page.getByRole('dialog', { name: 'The opening words' });
    const meanwhile = page.getByRole('heading', { name: 'What Qamar Health Cluster sees meanwhile' });
    const [before, after, last] = ['agree the new date of the solution design', 'agree who accepts the solution design', 'agree nothing before April'].map((what) => `The committee is asked to ${what}.`) as [string, string, string];
    const corrected = 'Corrected on 10 March 2027. This version replaces the one given earlier that day.';
    const reopen = () => fromMore(page, 'Reopen it');
    const say = async (text: string) => {
      await page.getByRole('button', { name: 'Change it', exact: true }).click();
      await words.getByRole('textbox', { name: 'What the reader gets first' }).fill(text);
      await words.getByRole('button', { name: 'Save the words' }).click();
      await expect(words).toBeHidden();
    };
    /** What whoever holds a link sees: these words and not those, or that it no longer opens. */
    const sees = (link: string, text: string | null, not: string[] = []) =>
      outside(browser, async (reader) => {
        await reader.goto(new URL(link).pathname);
        if (text === null) return expect(reader.getByRole('heading', { level: 1, name: 'This link no longer opens' })).toBeVisible();
        await expect(reader.getByText(text)).toBeVisible();
        for (const other of not) await expect(reader.getByText(other)).toHaveCount(0);
      });

    const first = await copyLink(page, 'Copy a link');
    expect(await copyLink(page, 'Copy the link again')).toBe(first);

    await fromMore(page, 'Its links');
    await links.getByRole('button', { name: /^Stop/ }).click();
    await expect(links.getByText(/^Stopped on/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(again).toHaveCount(0);

    // With no link that opens, opening the report again has nothing to say of one, and its approval asks nothing.
    await reopen();
    await say(before);
    await expect(meanwhile).toHaveCount(0);
    await approveHere(page);
    await expect(again).toHaveCount(0);
    const second = await copyLink(page, 'Copy a link');
    expect(second).not.toBe(first);
    await sees(second, before);

    // Opened again and changed, without leaving the page: the link shows what was approved, and nothing of the draft.
    await reopen();
    await expect(meanwhile).toBeVisible();
    await expect(page.getByText(/^The version of 10\sMarch, by the link made on 10\sMarch\. Once this one is approved, the link shows it instead\.$/)).toBeVisible();
    await say(after);
    await expect(page.getByRole('article').getByText(corrected)).toBeVisible();
    await sees(second, before, [after]);

    // The approval says what becomes of the link before the press.
    await (await settledHere(page)).click();
    const ask = page.getByRole('dialog', { name: /^The link made on 10\sMarch for Qamar Health Cluster$/ });
    await expect(ask.getByRole('radio', { name: /^Shows this version from then on/ })).toBeChecked();
    await expect(ask.getByRole('radio', { name: /^Stops opening/ })).not.toBeChecked();
    await ask.getByRole('button', { name: 'Approve the report', exact: true }).click();
    await expect(ask).toBeHidden();
    await expect(page.getByText('All of them say the same, and that can’t change unless the report is reopened.')).toBeVisible();
    await sees(second, after, [before]);
    await sees(second, corrected);
    // It is the same link still, and the first is as shut as it was.
    expect(await copyLink(page, 'Copy the link again')).toBe(second);
    await sees(first, null);

    // The paper was wrong: opened again, its link is taken away at once.
    await reopen();
    await page.getByRole('button', { name: 'Stop the link', exact: true }).click();
    await expect(meanwhile).toHaveCount(0);
    await sees(second, null);
    await say(last);
    await approveHere(page);
    await expect(again).toHaveCount(0);
    const third = await copyLink(page, 'Copy a link');
    expect(third).not.toBe(second);
    await fromMore(page, 'Its links');
    await expect(links.getByRole('listitem')).toHaveCount(3);
    await expect(links.getByText(/^Stopped on/)).toHaveCount(2);
    await expect(links.getByText(/^Opens until/)).toHaveCount(1);
    await expect(links.getByRole('button', { name: /^Stop/ })).toHaveCount(1);
    for (const gone of [first, second]) await sees(gone, null);
    await sees(third, last, [before, after]);
  });
});

test('one press on Reports makes the client’s report, which is set up on its own page; the same press opens the one that waits; and what changed after it was approved is taken over in one press', async ({ page }) => {
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, '/report/reports');
  // Where one to the client waits already, the page leads to that one. Those that the journeys before this one left are cancelled.
  const { reports: waiting } = await trpc<{ reports: { id: string; kind: string }[] }>(page.request, 'reports.list', { projectId: DEMO.project, view: 'drafts' }, 'query');
  for (const { id } of waiting.filter((r) => r.kind === 'client_progress')) {
    const { version } = await trpc<{ version: number }>(page.request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
    await trpc(page.request, 'reports.cancel', { id, version }, 'mutation');
  }
  await page.reload();
  const press = page.getByRole('button', { name: 'Report to Qamar Health Cluster', exact: true });
  const get = (id: string) => trpc<{ status: string; period: { from: string; to: string }; papers: { language: string }[] }>(page.request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
  const sheet = page.getByRole('article');
  await press.click();
  await expect(page).toHaveURL(/\/report\/reports\/[0-9a-f-]{36}$/);
  const id = page.url().split('/').at(-1)!;
  expect(id).not.toBe(ids.client);
  await expect(sheet.getByRole('heading', { name: TO_QAMAR })).toBeVisible();
  await worded(page.request, id);
  await page.reload();

  // The last one was in both languages, so this one is too. Its days are changed here, and its parts are named.
  await expect(page.getByRole('heading', { name: 'For Qamar Health Cluster', exact: true })).toBeVisible();
  const spoken = page.getByRole('group', { name: 'Language', exact: true });
  await expect(spoken.getByRole('button', { name: 'Both', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Change the period', exact: true }).click();
  const days = page.getByRole('dialog', { name: 'The days it covers' });
  await days.getByRole('textbox', { name: 'To' }).fill('11 March 2027');
  await days.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(days.getByText('It covers days up to today.')).toBeVisible();
  await days.getByRole('textbox', { name: 'To' }).fill('10 March 2027');
  await days.getByRole('textbox', { name: 'From' }).fill('1 February 2027');
  await days.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(days).toBeHidden();
  await expect(sheet.getByText(/^1\sFebruary to 10\sMarch\s2027$/)).toBeVisible();
  await spoken.getByRole('button', { name: 'English', exact: true }).click();
  await expect.poll(async () => (await get(id)).papers.map((p) => p.language)).toEqual(['en']);
  await page.getByRole('button', { name: 'Change its parts', exact: true }).click();
  const parts = page.getByRole('dialog', { name: 'Its parts' });
  await expect(parts.getByRole('listitem').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(parts).toBeHidden();

  // Pressed again on Reports, it is the report that waits, with its days as they were set.
  await page.goto('/report/reports');
  await expect(page.getByRole('link', { name: 'Read and approve' }).or(press).first()).toBeVisible();
  const again = await trpc<{ id: string }>(page.request, 'reports.now', { projectId: DEMO.project, kind: 'client_progress', language: 'en' }, 'mutation');
  expect(again.id).toBe(id);
  expect((await get(id)).period).toEqual({ from: '2027-02-01', to: '2027-03-10' });

  // Approved, and asked for again on the same day: it is that report, which says so, with the way to reopen it.
  await approveOnPage(page, id);
  expect(await trpc(page.request, 'reports.now', { projectId: DEMO.project, kind: 'client_progress', language: 'en' }, 'mutation')).toEqual({ id, approved: true });
  // Its files are taken with the first press, though what layouts there are isn't known yet.
  const layouts = (url: URL) => url.pathname.includes('reportDelivery.exportOptions');
  await page.route(layouts, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    await route.continue();
  });
  await page.goto(`/report/reports/${id}?asked=again`);
  await expect(page.getByText('It was approved today. Something changed since?', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reopen it', exact: true })).toBeVisible();
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download as PDF', exact: true }).click();
  expect((await file).suggestedFilename()).toMatch(/\.pdf$/);
  await page.unroute(layouts);

  // And then Integration is met.
  const since = page.getByRole('heading', { name: /changed since$/ });
  await expect(since).toHaveCount(0);
  const task = (await trpc<{ tasks: { id: string; name: string; version: number }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((t) => t.name === 'Integration complete')!;
  await trpc(page.request, 'tasks.updateProgress', { taskId: task.id, version: task.version, status: 'done' }, 'mutation');
  await page.reload();
  await expect(since).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /Integration complete.*today the paper would say Done\s10\sMarch/ })).toBeVisible();
  const row = sheet.getByRole('row').filter({ hasText: 'Integration complete' });
  await expect(row).not.toContainText('Done');
  await page.getByRole('button', { name: /^Take (it|them) over$/ }).click();
  await expect(row).toContainText(/Done\s10\sMarch/);
  await expect(page.getByRole('button', { name: 'Approve the report', exact: true }).or(page.getByRole('button', { name: /^Settle/ }))).toBeVisible();
  expect((await get(id)).status).toBe('draft');
  // Deputy words it again from the new facts, and words that nobody has read aren't approved with the rest.
  await worded(page.request, id);
  await page.reload();
  await approveHere(page);
  await expect(since).toHaveCount(0);
});

/** The three panels of giving an approved report, each passing axe in both languages and appearances. */
for (const look of LOOKS) {
  test(`downloading a report, its links and how it was given are accessible in ${look.locale}, ${look.appearance}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: look.appearance, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    try {
      await presetLook(page, look.locale, look.appearance);
      await signInAs(page, USERS.layla.email, `/report/reports/${ids.monthly}`);
      const w = WORDS[look.locale];
      const button = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
      for (const open of [
        () => button(w.download).click(),
        async () => {
          await button(w.more).click();
          await page.getByRole('menuitem', { name: w.links, exact: true }).click();
        },
        () => button(w.how).click(),
      ]) {
        await open();
        const sheet = page.getByRole('dialog');
        await expect(sheet).toBeVisible();
        await expect(sheet.getByRole('progressbar')).toHaveCount(0);
        await expectAccessible(page);
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
      }
    } finally {
      await ctx.close();
    }
  });
}
