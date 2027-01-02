import { expect, test, type Browser } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { WHAT_IF_NAMES } from '../fixtures/what-if';
import { DEMO, managersOnly, notShared, presetLook, signInAs, trpc, trpcRefusal, USERS } from './helpers';
import { openMore } from './plan-pages';

/**
 * Journey F5, who may use foresight (docs/foresight.md sections 1.1 item 13, 3.3 and 10), on the Qamar
 * patient portal on Wednesday 10 March 2027. What if is the project manager's and the
 * co-manager's: Yousef Karim (team), Omar Saleh (sponsor), Salma Rahman (Qamar Health Cluster's
 * representative) and Rami Aoun (Bayan Hosting's) are offered no "What if…" anywhere, are sent back
 * from its address, and every scenario route called directly as each of them is refused. The organisation's
 * owner, admin and portfolio lead with no role on the project are refused the same way.
 */
test.describe.configure({ mode: 'serial' });

let scenario = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  const plan = await trpc<{ tasks: { id: string; name: string; duration: number }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
  const review = plan.tasks.find((t) => t.name === 'Client review of the design')!;
  scenario = (
    await trpc<{ id: string }>(
      page.request,
      'whatIf.save',
      { projectId: DEMO.project, id: null, version: null, name: WHAT_IF_NAMES.holidays, changes: [{ kind: 'daysOff', from: '2027-05-16', to: '2027-05-20' }, { kind: 'duration', taskId: review.id, days: 15 }], base: 'plan' },
      'mutation',
    )
  ).id;
  await ctx.close();
});

async function open(browser: Browser, who: keyof typeof USERS, at: string) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS[who].email, at);
  return page;
}

/** Every scenario route, as the app calls it. */
const ROUTES = (id: string): [string, unknown, 'query' | 'mutation'][] => [
  ['whatIf.list', { projectId: DEMO.project }, 'query'],
  ['whatIf.get', { projectId: DEMO.project, id: null }, 'query'],
  ['whatIf.get', { projectId: DEMO.project, id }, 'query'],
  ['whatIf.workOut', { projectId: DEMO.project, changes: [], base: 'plan' }, 'query'],
  ['whatIf.save', { projectId: DEMO.project, id: null, version: null, name: 'Mine', changes: [], base: 'plan' }, 'mutation'],
  ['whatIf.save', { projectId: DEMO.project, id, version: 1, name: 'Changed', changes: [], base: 'plan' }, 'mutation'],
  ['whatIf.compare', { projectId: DEMO.project, ids: [id] }, 'query'],
  ['whatIf.applyToSchedule', { projectId: DEMO.project, id, version: 1 }, 'mutation'],
  ['whatIf.undo', { projectId: DEMO.project, id }, 'mutation'],
  ['whatIf.remove', { projectId: DEMO.project, id }, 'mutation'],
  ['whatIf.setPenaltyAnchor', { projectId: DEMO.project, penaltyId: id, taskId: id }, 'mutation'],
];

for (const who of ['yousef', 'omar', 'salma', 'rami'] as const) {
  test(`F5: ${USERS[who].name} is offered no What if, and every scenario route is refused`, async ({ browser }) => {
    const page = await open(browser, who, '/plan');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /What if…/ })).toHaveCount(0);
    await expect(page.getByText('What if…')).toHaveCount(0);
    // Nor does Today, where a manager is offered it beside the day of go-live.
    await page.goto('/today');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole('main').getByTestId('loading')).toHaveCount(0);
    await expect(page.getByText('What if…')).toHaveCount(0);
    // Its address says whom it is for, and the address of one scenario never whether there is one.
    await page.goto('/plan/what-if');
    await expect(managersOnly(page)).toBeVisible();
    await page.goto(`/plan/what-if/${scenario}`);
    await expect(notShared(page)).toBeVisible();
    await expect(page.getByText(WHAT_IF_NAMES.holidays)).toHaveCount(0);
    // The Schedule's More menu, for those who read the Schedule, holds no way to it.
    if (who === 'yousef' || who === 'omar') {
      await page.goto('/plan/schedule');
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await expect(page.getByText('What if…')).toHaveCount(0);
      await openMore(page);
      await expect(page.getByRole('menuitem', { name: 'Export as PDF or Excel' })).toBeVisible();
      await expect(page.getByRole('menuitem', { name: /What if|Try something else/ })).toHaveCount(0);
      await page.keyboard.press('Escape');
      // Nor does the bar over the days from today, where a manager is offered it.
      await page.getByRole('button', { name: 'From today', exact: true }).click();
      await expect(page.getByText(/^The Schedule with everything unfinished starting today/)).toHaveCount(1);
      await expect(page.getByRole('link', { name: 'Try something else' }).or(page.getByRole('button', { name: 'Try something else' }))).toHaveCount(0);
    }
    for (const [procedure, input, kind] of ROUTES(scenario)) {
      expect([procedure, await trpcRefusal(page.request, procedure, input, kind)]).toEqual([procedure, { status: 403, message: 'notAllowed' }]);
    }
    await page.context().close();
  });
}

for (const who of ['faris', 'maha', 'noura'] as const) {
  test(`F5: ${USERS[who].name}, with no role on the project, is refused every scenario route`, async ({ browser }) => {
    const page = await open(browser, who, '/today');
    for (const [procedure, input, kind] of ROUTES(scenario)) {
      expect([procedure, await trpcRefusal(page.request, procedure, input, kind)]).toEqual([procedure, { status: 403, message: 'notAllowed' }]);
    }
    await page.context().close();
  });
}

test('F5: Hana Aziz, the co-manager, reads the scenario Layla kept', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/what-if');
  await expect(page.getByRole('heading', { level: 1, name: 'What if…' })).toBeVisible();
  await expect(page.getByRole('link', { name: WHAT_IF_NAMES.holidays })).toBeVisible();
  await page.context().close();
});
