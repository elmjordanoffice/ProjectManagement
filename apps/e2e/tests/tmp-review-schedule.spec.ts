import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, presetLook, preparePlanSet, setLanguage, signInAs, trpc } from './helpers';

/** Temporary: screenshots for the review of the schedule group. Deleted after the review. */
const OUT = '/tmp/claude-0/s/809984363154/scratchpad/ux-pass-shots/review-schedule';
const SIZES = [
  { w: 390, h: 844 },
  { w: 820, h: 1180 },
  { w: 1440, h: 900 },
] as const;
const LOOKS = [
  { locale: 'en', appearance: 'light' },
  { locale: 'ar', appearance: 'dark' },
] as const;
type Who = keyof typeof USERS;
type Look = (typeof LOOKS)[number];

async function settle(page: Page) {
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.waitForTimeout(1500);
}

async function begin(page: Page, look: Look, who: Who) {
  await presetLook(page, look.locale, look.appearance);
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, look.locale);
}

const name = (s: string, w: number, look: Look) => `${OUT}/${s}-${w}-${look.locale}-${look.appearance}.png`;

const PAGES: { scene: string; who: Who; path: string; full?: boolean }[] = [
  { scene: 'plan', who: 'layla', path: '/plan' },
  { scene: 'overview-pm', who: 'layla', path: '/overview', full: true },
  { scene: 'overview-sponsor', who: 'omar', path: '/overview', full: true },
  { scene: 'overview-client', who: 'salma', path: '/overview', full: true },
  { scene: 'commitments-pm', who: 'layla', path: '/commitments?view=list', full: true },
  { scene: 'commitments-client', who: 'salma', path: '/commitments', full: true },
  { scene: 'tasks-yousef', who: 'yousef', path: '/tasks', full: true },
  { scene: 'tasks-layla-list', who: 'layla', path: '/tasks?view=list', full: true },
  { scene: 'board-layla', who: 'layla', path: '/tasks?view=board', full: true },
  { scene: 'stages-pm', who: 'layla', path: '/stages', full: true },
];

for (const look of LOOKS) {
  for (const p of look.locale === 'ar' ? PAGES : []) {
    test(`${p.scene} ${look.locale}`, async ({ page }) => {
      await begin(page, look, p.who);
      for (const s of SIZES) {
        await page.setViewportSize({ width: s.w, height: s.h });
        await page.goto(p.path);
        await settle(page);
        await page.screenshot({ path: name(p.scene, s.w, look), fullPage: !!p.full });
        if (p.scene === 'plan' && s.w === 390) await page.screenshot({ path: name('plan-full', s.w, look), fullPage: true });
      }
    });
  }

  if (look.locale === 'ar') test(`more menu and move preview ${look.locale}`, async ({ page }) => {
    await begin(page, look, 'layla');
    for (const s of SIZES) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.goto('/plan');
      await settle(page);
      const moveLabel = look.locale === 'en' ? 'Move unfinished work to after today' : /بعد اليوم/;
      if (s.w !== 1440) {
        const btn = page.getByRole('button', { name: moveLabel }).first();
        await btn.scrollIntoViewIfNeeded({ timeout: 10000 });
        await page.waitForTimeout(400);
        await page.screenshot({ path: name('outline-move-button', s.w, look) });
        await btn.click();
      } else {
        await page.getByRole('button', { name: look.locale === 'en' ? 'More' : 'المزيد', exact: true }).click();
        await page.waitForTimeout(500);
        await page.screenshot({ path: name('more-menu', s.w, look) });
        await page.getByRole('menuitem', { name: moveLabel }).click();
      }
      const sheet = page.getByRole('dialog').last();
      await expect(sheet).toBeVisible();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: name('move-preview', s.w, look) });
      // Scroll the sheet's content down to its end.
      await sheet.getByTestId('move-task').last().scrollIntoViewIfNeeded({ timeout: 10000 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: name('move-preview-end', s.w, look) });
      await sheet.getByTestId('move-missed').first().scrollIntoViewIfNeeded({ timeout: 10000 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: name('move-preview-missed', s.w, look) });
      await page.keyboard.press('Escape');
    }
  });

  test(`task panels ${look.locale}`, async ({ page }) => {
    await begin(page, look, 'layla');
    for (const s of SIZES) {
      await page.setViewportSize({ width: s.w, height: s.h });
      for (const [scene, task] of [
        ['panel-booking', 'Build appointment booking'],
        ['panel-release', 'Release for user acceptance testing'],
        ['panel-sdd', 'Write the solution design document'],
        ['panel-review', 'Client review of the design'],
      ] as const) {
        await page.goto('/plan');
        await settle(page);
        await page.getByRole('button', { name: new RegExp(task) }).first().click();
        const panel = page.getByRole('dialog').last();
        await expect(panel).toBeVisible();
        await page.waitForTimeout(1200);
        await page.screenshot({ path: name(scene, s.w, look) });
        if (scene === 'panel-release') {
          const when = panel.getByRole('button', { name: /^(When|الموعد)/ }).first();
          if (await when.count()) await when.click({ timeout: 3000 }).catch(() => undefined);
          const group = panel.getByRole('group', { name: /Annex B|الملحق|ملحق/ });
          await group.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => undefined);
          await page.waitForTimeout(400);
          await page.screenshot({ path: name('panel-release-conflict', s.w, look) });
        }
        if (scene === 'panel-review' || scene === 'panel-sdd') {
          const c = panel.getByRole('group').filter({ hasText: /When will|متى/ }).first();
          if (await c.count()) {
            await c.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => undefined);
            await page.waitForTimeout(400);
            await page.screenshot({ path: name(`${scene}-land`, s.w, look) });
          }
        }
        await page.keyboard.press('Escape');
      }
    }
  });
}

test('schedule plan page', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await preparePlanSet(page.request);
  for (const look of LOOKS) {
    await page.evaluate(([l, a]) => {
      localStorage.setItem('almodeer.locale', l);
      localStorage.setItem('almodeer.appearance', a);
    }, [look.locale, look.appearance] as const).catch(() => undefined);
    await presetLook(page, look.locale, look.appearance);
    await setLanguage(page.request, look.locale);
    for (const s of SIZES) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.goto('/plans/schedule');
      await settle(page);
      await page.screenshot({ path: name('plans-schedule', s.w, look), fullPage: false });
    }
  }
});

/** Scrolls the page's own scroller step by step, saving each view, until it stops moving. */
async function scrolled(page: Page, base: string, w: number, h: number, max = 7) {
  let last: Buffer | null = null;
  for (let i = 0; i < max; i++) {
    const shot = await page.screenshot({ path: `${base}-s${i}.png` });
    if (last && shot.equals(last)) break;
    last = shot;
    await page.mouse.move(w / 2, h / 2);
    await page.mouse.wheel(0, h * 0.75);
    await page.waitForTimeout(600);
  }
}

const SCROLLED: { scene: string; who: Who; path: string }[] = [
  { scene: 'S-overview-pm', who: 'layla', path: '/overview' },
  { scene: 'S-overview-sponsor', who: 'omar', path: '/overview' },
  { scene: 'S-overview-client', who: 'salma', path: '/overview' },
  { scene: 'S-commitments-client', who: 'salma', path: '/commitments' },
  { scene: 'S-commitments-vendor', who: 'rami', path: '/commitments' },
  { scene: 'S-tasks-yousef', who: 'yousef', path: '/tasks' },
  { scene: 'S-stages-pm', who: 'layla', path: '/stages' },
];

for (const look of LOOKS) {
  for (const p of SCROLLED) {
    test(`${p.scene} ${look.locale}`, async ({ page }) => {
      await presetLook(page, look.locale, look.appearance);
      await signInAs(page, USERS[p.who].email, null);
      await setLanguage(page.request, look.locale);
      for (const s of SIZES) {
        await page.setViewportSize({ width: s.w, height: s.h });
        await page.goto(p.path);
        await settle(page);
        await scrolled(page, `${OUT}/${p.scene}-${s.w}-${look.locale}-${look.appearance}`, s.w, s.h);
      }
    });
  }

  test(`phone plan header ${look.locale}`, async ({ page }) => {
    await presetLook(page, look.locale, look.appearance);
    await signInAs(page, USERS.layla.email, null);
    await setLanguage(page.request, look.locale);
    for (const s of SIZES.slice(0, 2)) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.goto('/plan');
      await settle(page);
      await page.mouse.move(s.w / 2, s.h / 2);
      for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -1500);
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${OUT}/S-plan-top-${s.w}-${look.locale}-${look.appearance}.png` });
    }
  });
}

test('after the move: header, grid and progress', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan');
  await page.setViewportSize({ width: 1440, height: 900 });
  await settle(page);
  const preview = await trpc<{ updates: { taskId: string; version: number }[]; moved: unknown[] }>(page.request, 'plan.moveUnfinishedPreview', { projectId: DEMO.project }, 'query');
  console.log('moved', preview.moved.length, 'updates', preview.updates.length);
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Move unfinished work to after today' }).click();
  const sheet = page.getByRole('dialog', { name: 'Move unfinished work to after today' });
  await sheet.getByRole('button', { name: /^Move \d+ tasks$/ }).click();
  await expect(sheet).toHaveCount(0);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/after-move-plan-1440-en-light.png` });
  const plan = await trpc<{ tasks: { name: string; progress: string; start: string; finish: string; duration: number; percentComplete: number; waitingOn: string[] }[]; counts: unknown }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
  console.log('counts after', JSON.stringify(plan.counts));
  for (const t of plan.tasks.filter((x) => x.progress === 'behind' || x.progress === 'late')) console.log('AFTER', t.name, t.progress, t.start, t.finish, t.duration, t.percentComplete, t.waitingOn.length);
  await page.goto('/commitments?view=list');
  await settle(page);
  await page.screenshot({ path: `${OUT}/after-move-commitments-1440-en-light.png`, fullPage: true });
  await page.goto('/overview');
  await settle(page);
  await page.screenshot({ path: `${OUT}/after-move-overview-1440-en-light.png`, fullPage: true });
  await page.goto('/tasks?view=workload');
  await settle(page);
  await page.screenshot({ path: `${OUT}/after-move-workload-1440-en-light.png`, fullPage: true });
});

