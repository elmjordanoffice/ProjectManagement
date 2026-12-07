import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO, USERS, ensureReading, heading, prepareKickoff, preparePlanSet, presetLook, signInAs, trpc } from './helpers';

/** Automated accessibility checks (WCAG 2.2 AA rules in axe) on every screen, in both languages and appearances. */
async function check(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
}

/** Waits until nothing around an element is still fading in, so contrast is measured on the colours people see. */
async function settled(target: Locator) {
  await expect
    .poll(() =>
      target.evaluate((el) => {
        let opacity = 1;
        for (let n: Element | null = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
        return opacity;
      }),
    )
    .toBe(1);
}

const SCREENS: { path: string; title: { en: string; ar: string } }[] = [
  { path: '/plan', title: { en: 'Project plan', ar: 'خطة المشروع' } },
  { path: '/tasks?view=mine', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/tasks?view=list', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/tasks?view=board', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/tasks?view=workload', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/overview', title: { en: 'Overview', ar: 'نظرة عامة' } },
  { path: '/stages', title: { en: 'Stages', ar: 'المراحل' } },
  { path: '/commitments', title: { en: 'Commitments', ar: 'الالتزامات' } },
  { path: '/commitments?view=list', title: { en: 'Commitments', ar: 'الالتزامات' } },
  { path: '/commitments?view=people', title: { en: 'Commitments', ar: 'الالتزامات' } },
  { path: '/team', title: { en: 'Team', ar: 'الفريق' } },
  { path: '/documents', title: { en: 'Documents', ar: 'المستندات' } },
  { path: '/documents/review', title: { en: 'Review', ar: 'المراجعة' } },
  { path: '/documents/review?tab=issues', title: { en: 'Review', ar: 'المراجعة' } },
  { path: '/documents/review?tab=questions', title: { en: 'Review', ar: 'المراجعة' } },
  { path: '/plans', title: { en: 'Charter and plans', ar: 'الميثاق والخطط' } },
  { path: '/plans/charter', title: { en: 'Charter', ar: 'ميثاق المشروع' } },
  { path: '/plans/scope', title: { en: 'Scope statement', ar: 'بيان النطاق' } },
  { path: '/plans/responsibilities', title: { en: 'Responsibility matrix', ar: 'مصفوفة المسؤوليات' } },
  { path: '/plans/kickoff', title: { en: 'Kickoff drafts', ar: 'مسودات الانطلاق' } },
  { path: '/settings', title: { en: 'Settings', ar: 'الإعدادات' } },
  { path: '/settings/project', title: { en: 'Project settings', ar: 'إعدادات المشروع' } },
];

const SDD = 'Write the solution design document';
let briefId = '';

// The review screens need Deputy's reading, and the plan screens a drafted plan set with an approved
// charter, a second opinion on the scope and the kickoff drafts (hand-written answers, fixtures/).
// The brief's difficult topic is hand-written too.
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, '/');
  await ensureReading(page.request);
  await preparePlanSet(page.request, { approve: ['charter'], challenge: ['scope'] });
  await prepareKickoff(page.request);
  const { parties } = await trpc<{ parties: { id: string; kind: string }[] }>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
  const client = parties.find((p) => p.kind === 'client')!;
  briefId = (await trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'client', partyId: client.id, meetsOn: '2027-03-15', language: 'en' }, 'mutation')).id;
  type Topic = { by: string; state?: string } | null;
  await expect.poll(async () => (await trpc<{ topic: Topic }>(page.request, 'briefs.get', { briefId }, 'query')).topic?.state, { timeout: 60_000, intervals: [500] }).not.toBe('working');
  await ctx.close();
});

for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test.describe(`${locale}, ${appearance}`, () => {
      test.beforeEach(async ({ page }) => presetLook(page, locale, appearance));

      test('sign-in', async ({ page }) => {
        await page.goto('/sign-in');
        await expect(page.getByRole('img').first()).toBeVisible();
        await check(page);
      });

      for (const s of SCREENS) {
        test(s.path, async ({ page }) => {
          await signInAs(page, USERS.layla.email, s.path);
          await expect(heading(page, s.title[locale])).toBeVisible();
          await check(page);
        });
      }

      test('a meeting brief', async ({ page }) => {
        await signInAs(page, USERS.layla.email, `/overview/brief/${briefId}`);
        await expect(heading(page, locale === 'en' ? 'Meeting with Qamar Health Cluster' : 'اجتماع مع Qamar Health Cluster')).toBeVisible();
        await check(page);
      });

      test('a commitment in the task panel', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments');
        await page.getByRole('button', { name: new RegExp(SDD) }).first().click();
        await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
        await check(page);
      });

      // What helps people find work (UX-17, UX-18, UX-34, UX-45). Names are matched loosely because in
      // Arabic a Latin name is wrapped in direction marks.
      test('the palette’s results, the shortcuts sheet, a person’s sheet, a party’s page and the filter menu', async ({ page }) => {
        const en = locale === 'en';
        await signInAs(page, USERS.layla.email, '/team');
        await expect(heading(page, en ? 'Team' : 'الفريق')).toBeVisible();
        await page.keyboard.press('Control+k');
        await page.getByRole('combobox').fill('design');
        await expect(page.getByRole('option').first()).toBeVisible();
        await settled(page.getByRole('listbox'));
        await check(page);
        await page.keyboard.press('Escape');
        // "?" opens nothing over another panel, and the palette is one until it has faded out.
        await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);

        await page.keyboard.press('?');
        const shortcuts = page.getByRole('dialog', { name: en ? 'Keyboard shortcuts' : 'اختصارات لوحة المفاتيح' });
        await expect(shortcuts).toBeVisible();
        await settled(shortcuts);
        await check(page);
        await page.keyboard.press('Escape');
        await expect(shortcuts).toHaveCount(0);

        await page.getByRole('button', { name: new RegExp(USERS.yousef.name) }).first().click();
        const person = page.getByRole('dialog', { name: new RegExp(USERS.yousef.name) });
        await expect(person).toBeVisible();
        await settled(person);
        await check(page);
        await page.keyboard.press('Escape');
        await expect(person).toHaveCount(0);

        await page.getByRole('link', { name: /Qamar Health Cluster/ }).first().click();
        await expect(heading(page, /Qamar Health Cluster/)).toBeVisible();
        await check(page);

        await page.goto('/commitments?view=parties');
        await expect(page.getByRole('region', { name: /Qamar Health Cluster/ })).toBeVisible();
        await check(page);

        await page.goto('/tasks?view=list');
        await page.getByRole('group', { name: en ? 'Filters' : 'عوامل التصفية' }).getByRole('button', { name: en ? 'Person' : 'الشخص', exact: true }).click();
        const menu = page.getByRole('menu', { name: en ? 'Person' : 'الشخص' });
        await expect(menu).toBeVisible();
        await settled(menu);
        await check(page);
      });

      test('the plan’s menus and a readiness item’s menu, open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan');
        await expect(heading(page, locale === 'en' ? 'Project plan' : 'خطة المشروع')).toBeVisible();
        for (const name of locale === 'en' ? ['Show', 'More'] : ['تصفية', 'المزيد']) {
          await page.getByRole('button', { name, exact: true }).click();
          // Measured once the popover has faded in: only then is it a dialog, and only then does it take Escape.
          await expect(page.getByRole('dialog', { name })).toBeVisible();
          await expect(page.getByRole('menu', { name })).toBeVisible();
          await check(page);
          await page.keyboard.press('Escape');
          await expect(page.getByRole('menu', { name })).toHaveCount(0);
        }
        await page.goto('/stages');
        const itemActions = locale === 'en' ? /^Actions for / : /^إجراءات البند: /;
        await page.getByRole('button', { name: itemActions }).first().click();
        await expect(page.getByRole('dialog', { name: itemActions })).toBeVisible();
        await expect(page.getByRole('menu', { name: itemActions })).toBeVisible();
        await check(page);
      });

      test('the plan’s export sheet, and what an import found', async ({ page }) => {
        const en = locale === 'en';
        await signInAs(page, USERS.layla.email, '/plan');
        await expect(heading(page, en ? 'Project plan' : 'خطة المشروع')).toBeVisible();
        await page.getByRole('button', { name: en ? 'More' : 'المزيد', exact: true }).click();
        await page.getByRole('menuitem', { name: en ? 'Export' : 'تصدير', exact: true }).click();
        const exportSheet = page.getByRole('dialog', { name: en ? 'Export the project plan' : 'تصدير خطة المشروع' });
        await exportSheet.getByRole('radio', { name: en ? 'Choose dates' : 'تواريخ أختارها' }).click();
        await expect(exportSheet.getByRole('textbox').first()).toBeVisible();
        await check(page);
        await page.keyboard.press('Escape');
        await expect(exportSheet).toHaveCount(0);

        await page.getByRole('button', { name: en ? 'More' : 'المزيد', exact: true }).click();
        await page.getByRole('menuitem', { name: en ? 'Import from Microsoft Project or Excel' : 'استيراد من Microsoft Project أو Excel' }).click();
        const importSheet = page.getByRole('dialog', { name: en ? 'Import from Microsoft Project or Excel' : 'الاستيراد من Microsoft Project أو Excel' });
        const chooser = page.waitForEvent('filechooser');
        await importSheet.getByRole('button', { name: en ? 'Choose a file' : 'اختيار ملف' }).click();
        await (await chooser).setFiles(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../server/test/fixtures/import/bid-schedule.xml'));
        await expect(importSheet.getByTestId('import-preview')).toBeVisible();
        await check(page);
      });

      test('Deputy’s panel with its work, a second-opinion fix, and the sponsor’s overview', async ({ page }) => {
        const en = locale === 'en';
        await signInAs(page, USERS.layla.email, '/plans/scope');
        await expect(heading(page, en ? 'Scope statement' : 'بيان النطاق')).toBeVisible();
        await page.getByRole('button', { name: en ? /^Deputy/ : /^النائب/ }).click();
        const work = page.getByRole('list', { name: en ? 'Waiting for you from Deputy' : 'ما ينتظرك من النائب' });
        await expect(work.getByRole('listitem').first()).toBeVisible();
        await settled(work);
        await check(page);
        await page.getByRole('button', { name: en ? 'How Deputy works' : 'كيف يعمل النائب' }).click();
        await check(page);
        await page.getByRole('button', { name: en ? 'Close Deputy' : 'إغلاق النائب' }).click();
        await page.getByRole('button', { name: en ? /^Fix now: / : /^المعالجة الآن: / }).first().click();
        await expect(page.getByRole('dialog').getByRole('textbox')).toBeVisible();
        await check(page);
        await page.keyboard.press('Escape');

        await signInAs(page, USERS.omar.email, '/overview');
        await expect(page.getByRole('list', { name: en ? 'Project status' : 'حالة المشروع' })).toBeVisible();
        const atRisk = page.getByRole('list', { name: en ? 'Commitments at risk' : 'التزامات في خطر' });
        await expect(atRisk).toBeVisible();
        await settled(atRisk);
        await check(page);
      });

      test('a team member’s check-ins', async ({ page }) => {
        await signInAs(page, USERS.yousef.email, '/tasks?view=mine');
        const panel = page.getByRole('region', { name: locale === 'en' ? 'How sure are you?' : 'ما مدى ثقتك؟' });
        await expect(panel).toBeVisible();
        await check(page);
        // Opened up: the later commitments, a percent waiting for its tap, and what one person waits on.
        await panel.getByRole('button', { name: locale === 'en' ? /^Later commitments/ : /^التزامات لاحقة/ }).click();
        await panel.getByRole('button', { name: locale === 'en' ? 'Set to 50%' : /^تغييره إلى .*50/ }).last().click();
        await page.getByRole('region', { name: locale === 'en' ? 'What matters now' : 'ما يهم الآن' }).locator('[aria-expanded="false"]').first().click();
        await check(page);
      });

      test('a client representative’s commitments', async ({ page }) => {
        await signInAs(page, USERS.salma.email, '/commitments');
        await expect(heading(page, locale === 'en' ? 'Commitments' : 'الالتزامات')).toBeVisible();
        await expect(page.getByRole('radiogroup').first()).toBeVisible();
        await check(page);
        // Picking At risk offers the optional line for the project manager, unsaved until Save.
        await page.getByRole('radio', { name: locale === 'en' ? 'At risk' : 'في خطر', exact: true }).first().click();
        await expect(page.getByRole('textbox', { name: locale === 'en' ? 'What would help? (optional)' : 'ما الذي قد يساعد؟ (اختياري)' })).toBeVisible();
        await check(page);
      });

      test('a client representative’s overview and stages', async ({ page }) => {
        await signInAs(page, USERS.salma.email, '/overview');
        await expect(page.getByRole('list', { name: locale === 'en' ? 'Between your side and the project team' : 'بين جانبكم وفريق المشروع' })).toBeVisible();
        await check(page);
        await page.goto('/stages');
        await expect(heading(page, locale === 'en' ? 'Stages' : 'المراحل')).toBeVisible();
        await check(page);
      });

      test('the labelled strip on a tablet, and the phone tabs with More', async ({ page }) => {
        await page.setViewportSize({ width: 1024, height: 768 });
        await signInAs(page, USERS.layla.email, '/overview');
        await expect(page.getByRole('navigation', { name: locale === 'en' ? 'Main navigation' : 'التنقل الرئيسي' })).toBeVisible();
        await check(page);
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByRole('button', { name: locale === 'en' ? /^More/ : /^المزيد/ }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await check(page);
      });

      // The phone and tablet layouts (UX-09, UX-19, UX-52, UX-53, UX-54).
      test('the outline, quick add, a task, the calendar, the board and the workload on a phone, and the upright tablet', async ({ page }) => {
        const en = locale === 'en';
        await page.setViewportSize({ width: 390, height: 844 });
        await signInAs(page, USERS.layla.email, '/plan');
        await expect(heading(page, en ? 'Project plan' : 'خطة المشروع')).toBeVisible();
        await check(page);

        await page.getByRole('button', { name: en ? 'Add task' : 'إضافة مهمة', exact: true }).first().click();
        const add = page.getByRole('dialog', { name: en ? 'Add a task' : 'إضافة مهمة' });
        await settled(add);
        await check(page);
        await page.keyboard.press('Escape');
        await expect(add).toHaveCount(0);

        await page.getByRole('list', { name: en ? 'Task list' : 'قائمة المهام' }).getByText(SDD).first().click();
        const panel = page.getByRole('dialog', { name: new RegExp(SDD) });
        await settled(panel);
        await check(page);
        await panel.getByRole('button', { name: new RegExp(`^${en ? 'When' : 'الموعد'}`) }).click();
        await panel.getByRole('button', { name: new RegExp(`^${en ? 'Start' : 'البداية'}: `) }).click();
        const calendar = page.getByRole('dialog', { name: en ? 'Start' : 'البداية', exact: true });
        await settled(calendar);
        await check(page);
        await page.keyboard.press('Escape');
        await expect(calendar).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(panel).toHaveCount(0);

        for (const view of ['board', 'workload']) {
          await page.goto(`/tasks?view=${view}`);
          await expect(heading(page, en ? 'Tasks' : 'المهام')).toBeVisible();
          await check(page);
        }

        await page.setViewportSize({ width: 820, height: 1180 });
        await page.goto('/plan');
        await expect(page.getByRole('radiogroup', { name: en ? 'Show the plan as' : 'طريقة عرض الخطة' })).toBeVisible();
        await check(page);
        await page.goto('/overview');
        await expect(heading(page, en ? 'Overview' : 'نظرة عامة')).toBeVisible();
        await check(page);
      });
    });
  }
}
