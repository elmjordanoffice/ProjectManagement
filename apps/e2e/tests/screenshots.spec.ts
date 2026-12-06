import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { USERS, ensureReading, presetLook, signInAs } from './helpers';

/**
 * The screenshot matrix for the screen review (docs/design-system.md section 12): every screen at
 * phone, tablet and desktop sizes, in English and Arabic, in light and dark appearance.
 * Run with `pnpm --filter @almodeer/e2e screenshots`; set SHOTS_DIR to write elsewhere, and SHOTS to a
 * comma-separated list of shot names to take only those.
 *
 * The review screens show the HAND-WRITTEN test answers in fixtures/demo-reading.ts, replayed through
 * the real reading pipeline. They are not model output.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = process.env.SHOTS_DIR ?? path.join(root, 'docs/design-review/plan-and-tasks/after');
const ONLY = process.env.SHOTS ? new Set(process.env.SHOTS.split(',').map((x) => x.trim())) : null;

const SIZES = {
  phone: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
  desktop: { width: 1440, height: 900 },
} as const;

const CONTRACT = '01a2309e-7608-7f97-b5f3-182256018489';

/** Shots are taken as the project manager unless `as` names someone else. */
type Shot = { name: string; signedIn: boolean; path: string; as?: keyof typeof USERS; ready: (page: Page, ar: boolean) => Promise<void> };

const h1 = (page: Page, en: string, ar: string, isAr: boolean) => expect(page.getByRole('heading', { level: 1, name: isAr ? ar : en })).toBeVisible();

const SDD = 'Write the solution design document';

/** The plan has drawn its rows (a phone shows the outline, which names the same task). */
async function planReady(page: Page, ar: boolean) {
  await h1(page, 'Project plan', 'خطة المشروع', ar);
  await expect(page.getByText(SDD).first()).toBeVisible();
}

async function tasksReady(page: Page, ar: boolean, text: string) {
  await h1(page, 'Tasks', 'المهام', ar);
  await expect(page.getByText(text).first()).toBeVisible();
}

const SHOTS: Shot[] = [
  { name: 'sign-in', signedIn: false, path: '/sign-in', ready: (p, ar) => h1(p, 'Sign in to Almodeer', 'تسجيل الدخول إلى المدير', ar) },
  { name: 'plan', signedIn: true, path: '/plan', ready: (p, ar) => planReady(p, ar) },
  {
    name: 'plan-task',
    signedIn: true,
    path: '/plan',
    ready: async (p, ar) => {
      await planReady(p, ar);
      // A phone shows the outline, whose rows open the task; wider screens have an open button in the row.
      const phone = (p.viewportSize()?.width ?? 0) < 600;
      if (phone) await p.getByRole('button', { name: new RegExp(`^${SDD}`) }).click();
      else await p.getByRole('button', { name: ar ? `افتح: ${SDD}` : `Open: ${SDD}` }).click();
      await expect(p.getByRole('dialog', { name: SDD })).toBeVisible();
    },
  },
  { name: 'plan-sponsor', signedIn: true, as: 'omar', path: '/plan', ready: (p, ar) => planReady(p, ar) },
  { name: 'tasks-mine', signedIn: true, path: '/tasks?view=mine', ready: (p, ar) => tasksReady(p, ar, SDD) },
  { name: 'tasks-team-member', signedIn: true, as: 'yousef', path: '/tasks', ready: (p, ar) => tasksReady(p, ar, SDD) },
  { name: 'tasks-all', signedIn: true, path: '/tasks?view=list', ready: (p, ar) => tasksReady(p, ar, SDD) },
  { name: 'tasks-board', signedIn: true, path: '/tasks?view=board', ready: (p, ar) => tasksReady(p, ar, SDD) },
  { name: 'tasks-workload', signedIn: true, path: '/tasks?view=workload', ready: (p, ar) => tasksReady(p, ar, 'Tariq Habib') },
  { name: 'overview', signedIn: true, path: '/overview', ready: (p, ar) => h1(p, 'Overview', 'نظرة عامة', ar) },
  { name: 'stages', signedIn: true, path: '/stages', ready: (p, ar) => h1(p, 'Stages', 'المراحل', ar) },
  { name: 'commitments', signedIn: true, path: '/commitments', ready: (p, ar) => h1(p, 'Commitments', 'الالتزامات', ar) },
  { name: 'team', signedIn: true, path: '/team', ready: (p, ar) => h1(p, 'Team', 'الفريق', ar) },
  { name: 'documents', signedIn: true, path: '/documents', ready: (p, ar) => h1(p, 'Documents', 'المستندات', ar) },
  {
    name: 'document',
    signedIn: true,
    path: `/documents/${CONTRACT}`,
    ready: (p) => expect(p.getByRole('heading', { level: 1, name: /Services agreement/ })).toBeVisible(),
  },
  {
    name: 'invite',
    signedIn: true,
    path: '/team?invite=1',
    ready: (p, ar) => expect(p.getByRole('heading', { name: ar ? 'دعوة شخص' : 'Invite someone', level: 2 })).toBeVisible(),
  },
  {
    name: 'palette',
    signedIn: true,
    path: '/overview',
    ready: async (p, ar) => {
      await h1(p, 'Overview', 'نظرة عامة', ar);
      await p.keyboard.press('Control+k');
      await expect(p.getByRole('combobox')).toBeVisible();
    },
  },
  {
    name: 'deputy',
    signedIn: true,
    path: '/overview',
    ready: async (p, ar) => {
      await h1(p, 'Overview', 'نظرة عامة', ar);
      await p.keyboard.press('Control+j');
      // The overview's tile says the same thing, so look inside the panel (a side panel when wide, a sheet on a phone).
      const panel = p.locator('[role="complementary"], [role="dialog"]');
      await expect(panel.getByText(ar ? /يقرأ النائب المستندات حين/ : /Deputy reads the documents when/)).toBeVisible();
    },
  },
  {
    name: 'upload',
    signedIn: true,
    path: '/documents?add=1',
    ready: (p, ar) => expect(p.getByRole('heading', { name: ar ? 'أضف مستندًا' : 'Add a document', level: 2 })).toBeVisible(),
  },
  {
    name: 'review',
    signedIn: true,
    path: '/documents/review',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await expect(p.getByRole('progressbar')).toBeVisible();
    },
  },
  {
    name: 'review-all',
    signedIn: true,
    path: '/documents/review',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await p.getByRole('radio', { name: ar ? 'الكل' : 'All', exact: true }).click();
      await expect(p.getByRole('progressbar')).toBeVisible();
    },
  },
  {
    name: 'review-correct',
    signedIn: true,
    path: '/documents/review',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await p.getByRole('button', { name: ar ? 'صحِّح' : 'Correct', exact: true }).click();
      await expect(p.getByRole('heading', { name: ar ? 'صحّح هذه المعلومة' : 'Correct this fact', level: 2 })).toBeVisible();
    },
  },
  {
    name: 'review-issues',
    signedIn: true,
    path: '/documents/review?tab=issues',
    ready: (p) => expect(p.getByRole('heading', { level: 2, name: 'Two dates for the testing release' })).toBeVisible(),
  },
  {
    name: 'review-questions',
    signedIn: true,
    path: '/documents/review?tab=questions',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await expect(p.getByText(/Annex A/).first()).toBeVisible();
    },
  },
];

// Deputy's reading has to exist before the review screens can be shot.
test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, '/');
  await ensureReading(page.request);
  await ctx.close();
});

for (const shot of SHOTS.filter((s) => !ONLY || ONLY.has(s.name))) {
  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const locale of ['en', 'ar'] as const) {
      for (const appearance of ['light', 'dark'] as const) {
        test(`${shot.name} ${size} ${locale} ${appearance}`, async ({ browser }) => {
          const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: appearance, hasTouch: size === 'phone', reducedMotion: 'reduce' });
          const page = await ctx.newPage();
          await presetLook(page, locale, appearance);
          if (shot.signedIn) await signInAs(page, USERS[shot.as ?? 'layla'].email, shot.path);
          else await page.goto(shot.path);
          await shot.ready(page, locale === 'ar');
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(400);
          await page.screenshot({ path: path.join(OUT, shot.name, `${size}-${locale}-${appearance}.png`) });
          await ctx.close();
        });
      }
    }
  }
}
