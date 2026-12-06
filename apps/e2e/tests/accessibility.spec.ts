import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, ensureReading, heading, prepareKickoff, preparePlanSet, presetLook, signInAs, trpc } from './helpers';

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

      test('the plan’s menus and a readiness item’s menu, open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan');
        await expect(heading(page, locale === 'en' ? 'Project plan' : 'خطة المشروع')).toBeVisible();
        for (const name of locale === 'en' ? ['Show', 'More'] : ['اعرض', 'المزيد']) {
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

      test('a team member’s check-ins', async ({ page }) => {
        await signInAs(page, USERS.yousef.email, '/tasks?view=mine');
        await expect(page.getByRole('region', { name: locale === 'en' ? 'How sure are you?' : 'ما مدى ثقتك؟' })).toBeVisible();
        await check(page);
      });

      test('a client representative’s commitments', async ({ page }) => {
        await signInAs(page, USERS.salma.email, '/commitments');
        await expect(heading(page, locale === 'en' ? 'Commitments' : 'الالتزامات')).toBeVisible();
        await expect(page.getByRole('radiogroup').first()).toBeVisible();
        await check(page);
      });
    });
  }
}
