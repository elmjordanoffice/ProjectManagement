import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, presetLook, setLanguage, signInAs, trpc } from './helpers';

/** Temporary: screenshots for the review of the export and import group. Deleted after the review. */
const OUT = '/tmp/claude-0/s/809984363154/scratchpad/ux-pass-shots/review-export-import';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const XML = path.join(root, 'apps/server/test/fixtures/import/bid-schedule.xml');
const XLSX = path.join(root, 'apps/server/test/fixtures/import/bid-schedule.xlsx');
const SIZES = [
  { w: 390, h: 844 },
  { w: 820, h: 1180 },
  { w: 1440, h: 900 },
] as const;
const LOOKS = [
  { locale: 'en', appearance: 'light' },
  { locale: 'ar', appearance: 'dark' },
] as const;
type Look = (typeof LOOKS)[number];
type Who = keyof typeof USERS;
const W = {
  en: { more: 'More', export: 'Export', import: 'Import from Microsoft Project or Excel', choose: 'Choose a file', excel: 'Excel', someDates: 'Choose dates', exportXlsx: 'Export to Excel', print: 'Print or save as PDF', copy: 'Copy as text' },
  ar: { more: 'المزيد', export: 'تصدير', import: 'استيراد من Microsoft Project أو Excel', choose: 'اختيار ملف', excel: 'Excel', someDates: 'تواريخ أختارها', exportXlsx: 'تصدير إلى Excel', print: 'طباعة أو حفظ بصيغة PDF', copy: 'نسخ كنص' },
} as const;

const name = (s: string, w: number, look: Look) => `${OUT}/${s}-${w}-${look.locale}-${look.appearance}.png`;

async function begin(page: Page, look: Look, who: Who) {
  await presetLook(page, look.locale, look.appearance);
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, look.locale);
}

async function settle(page: Page) {
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.waitForTimeout(1200);
}

/** Opens the export or import entry: the toolbar's More menu where there is a toolbar, else the outline's button. */
async function openEntry(page: Page, look: Look, which: 'export' | 'import') {
  const words = W[look.locale];
  const more = page.getByRole('toolbar').getByRole('button', { name: words.more, exact: true });
  if (await more.isVisible().catch(() => false)) {
    await more.click();
    await page.getByRole('menuitem', { name: which === 'export' ? words.export : words.import, exact: true }).click();
  } else {
    const button = page.getByRole('button', { name: which === 'export' ? words.export : words.import, exact: true });
    await button.scrollIntoViewIfNeeded();
    await button.click();
  }
}

for (const look of LOOKS) {
  test(`plan more menu and export sheet ${look.locale}`, async ({ page }) => {
    await begin(page, look, 'layla');
    for (const s of SIZES) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.goto('/plan');
      await settle(page);
      const more = page.getByRole('toolbar').getByRole('button', { name: W[look.locale].more, exact: true });
      if (await more.isVisible().catch(() => false)) {
        await more.click();
        await page.waitForTimeout(400);
        await page.screenshot({ path: name('plan-more-pm', s.w, look) });
        await page.keyboard.press('Escape');
      } else {
        await page.screenshot({ path: name('plan-outline-bottom-pm', s.w, look), fullPage: true });
      }
      await openEntry(page, look, 'export');
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      await page.waitForTimeout(500);
      await page.screenshot({ path: name('export-pdf', s.w, look) });
      await sheet.getByRole('radio', { name: W[look.locale].someDates }).click();
      // An impossible range, to see the date checks.
      const boxes = sheet.getByRole('textbox');
      await boxes.nth(0).fill('30 Sept 2027');
      await boxes.nth(1).fill('nonsense');
      await sheet.getByRole('button').filter({ hasText: look.locale === 'en' ? 'Download' : 'تنزيل' }).click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: name('export-pdf-errors', s.w, look) });
      await sheet.getByRole('radio', { name: W[look.locale].excel }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: name('export-xlsx', s.w, look) });
      await page.keyboard.press('Escape');
    }
  });

  test(`team member plan ${look.locale}`, async ({ page }) => {
    await begin(page, look, 'yousef');
    for (const s of SIZES) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.goto('/plan');
      await settle(page);
      const more = page.getByRole('toolbar').getByRole('button', { name: W[look.locale].more, exact: true });
      if (await more.isVisible().catch(() => false)) {
        await more.click();
        await page.waitForTimeout(400);
        await page.screenshot({ path: name('plan-more-member', s.w, look) });
        await page.keyboard.press('Escape');
      } else {
        await page.screenshot({ path: name('plan-outline-bottom-member', s.w, look), fullPage: true });
      }
    }
  });

  test(`import preview and errors ${look.locale}`, async ({ page }) => {
    await begin(page, look, 'layla');
    for (const s of SIZES) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.goto('/plan');
      await settle(page);
      await openEntry(page, look, 'import');
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      await page.waitForTimeout(400);
      await page.screenshot({ path: name('import-choose', s.w, look) });
      const chooser = page.waitForEvent('filechooser');
      await sheet.getByRole('button', { name: W[look.locale].choose, exact: true }).click();
      await (await chooser).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
      await expect(sheet.getByRole('alert')).toBeVisible();
      await page.waitForTimeout(300);
      await page.screenshot({ path: name('import-unsupported', s.w, look) });
      const again = page.waitForEvent('filechooser');
      await sheet.getByRole('button').filter({ hasText: look.locale === 'en' ? 'Choose another file' : 'اختيار ملف آخر' }).first().click();
      await (await again).setFiles(s.w === 820 ? XLSX : XML);
      await expect(sheet.getByTestId('import-preview')).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: name('import-preview', s.w, look) });
      // The end of the preview, where what was left out is listed.
      await sheet.getByTestId('import-preview').evaluate((el) => el.scrollIntoView({ block: 'end' }));
      await page.waitForTimeout(300);
      await page.screenshot({ path: name('import-preview-end', s.w, look) });
      await page.keyboard.press('Escape');
    }
  });

  test(`commitments export ${look.locale}`, async ({ page }) => {
    for (const who of ['layla', 'salma'] as const) {
      await page.context().clearCookies();
      await begin(page, look, who);
      for (const s of SIZES) {
        await page.setViewportSize({ width: s.w, height: s.h });
        await page.goto(who === 'layla' ? '/commitments?view=list' : '/commitments');
        await settle(page);
        await expect(page.getByRole('button', { name: W[look.locale].exportXlsx })).toBeVisible();
        await page.screenshot({ path: name(`commitments-${who}`, s.w, look) });
      }
    }
  });

  test(`brief print and copy ${look.locale}`, async ({ page }) => {
    await page.addInitScript(() => {
      window.print = () => {
        const top = window.top as Window & { printed?: number };
        top.printed = (top.printed ?? 0) + 1;
      };
    });
    await begin(page, look, 'layla');
    const plan = await trpc<{ parties: { id: string; kind: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
    const client = plan.parties.find((p) => p.kind === 'client')!;
    const { id } = await trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'client', partyId: client.id, meetsOn: '2027-03-15', language: look.locale }, 'mutation');
    try {
      for (const s of SIZES) {
        await page.setViewportSize({ width: s.w, height: s.h });
        await page.goto(`/overview/brief/${id}`);
        await settle(page);
        await page.waitForTimeout(3000);
        await page.screenshot({ path: name('brief', s.w, look) });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByRole('button', { name: W[look.locale].print }).click();
      await expect.poll(() => page.evaluate(() => (window as Window & { printed?: number }).printed ?? 0)).toBe(1);
      const html = await page.evaluate(() => (document.getElementById('almodeer-print') as HTMLIFrameElement).srcdoc);
      const paper = await page.context().newPage();
      await paper.setViewportSize({ width: 794, height: 1123 });
      // On the app's origin, so the borrowed font faces' addresses resolve as they do in the frame.
      await paper.goto('/healthz');
      await paper.setContent(html);
      await paper.waitForTimeout(800);
      await paper.screenshot({ path: `${OUT}/brief-printed-${look.locale}.png`, fullPage: true });
      await paper.pdf({ path: `${OUT}/brief-printed-${look.locale}.pdf`, format: 'A4' });
      await paper.close();
    } finally {
      await trpc(page.request, 'briefs.delete', { briefId: id }, 'mutation');
    }
  });
}
