import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { USERS, ensureReading, heading, presetLook, signInAs } from './helpers';

/** Automated accessibility checks (WCAG 2.2 AA rules in axe) on every screen, in both languages and appearances. */
async function check(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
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
  { path: '/team', title: { en: 'Team', ar: 'الفريق' } },
  { path: '/documents', title: { en: 'Documents', ar: 'المستندات' } },
  { path: '/documents/review', title: { en: 'Review', ar: 'المراجعة' } },
  { path: '/documents/review?tab=issues', title: { en: 'Review', ar: 'المراجعة' } },
  { path: '/documents/review?tab=questions', title: { en: 'Review', ar: 'المراجعة' } },
];

// The review screens need Deputy's reading (hand-written answers replayed, fixtures/demo-reading.ts).
test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, '/');
  await ensureReading(page.request);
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
    });
  }
}
