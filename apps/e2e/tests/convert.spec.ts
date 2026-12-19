import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { expectAccessible, presetLook, signInAs, trpc, USERS } from './helpers';
import { DEMO_DAY, enteredOn, JABAL_SAHR, makeJabalSahr } from './jabal-sahr';
import { onProject } from './new-projects';
import { moveDay } from './wadi-ghaim';

/**
 * Step 3f-b's journey F18, converting and back (docs/delivery-and-agile.md sections 15 and 22.3), on
 * Jabal Sahr clinics booking made afresh on 10 March 2027: Layla converts it from Step by step to Mixed
 * from Project settings → How the work runs, its task "Open booking to patients" into a phase that runs
 * in sprints, and back to Step by step. Every name, owner, comment, check-in, link and duration is as
 * before, and the sprints the round trip laid out are kept on Run → Tasks under "From when the project
 * worked in sprints", read-only. The preview is shown whole on a phone, at its full height.
 */
test.describe.configure({ mode: 'serial' });

const PHONE = { width: 390, height: 844 };
const BOOKING = 'Open booking to patients';
let before: Awaited<ReturnType<typeof enteredOn>>;

async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { phone?: boolean; look?: ['en' | 'ar', 'light' | 'dark'] } = {}): Promise<Page> {
  const look = opts.look ?? ['en', 'light'];
  const ctx = await browser.newContext({ viewport: opts.phone ? PHONE : { width: 1440, height: 900 }, hasTouch: !!opts.phone, colorScheme: look[1], reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, look[0], look[1]);
  await onProject(page, JABAL_SAHR.project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await moveDay(page.request, DEMO_DAY);
  await makeJabalSahr(page.request);
  // A comment and a check-in, which the round trip must keep as they are.
  const plan = await trpc<{ tasks: { id: string; name: string }[] }>(page.request, 'plan.get', { projectId: JABAL_SAHR.project }, 'query');
  const id = (name: string) => plan.tasks.find((t) => t.name === name)!.id;
  await trpc(page.request, 'tasks.addComment', { taskId: id(BOOKING), body: 'The clinics want evening slots first.' }, 'mutation');
  await trpc(page.request, 'commitments.checkIn', { projectId: JABAL_SAHR.project, taskId: id('Load the clinic list'), personId: JABAL_SAHR.personLayla, confidence: 'likely' }, 'mutation');
  before = await enteredOn(JABAL_SAHR.project);
  await ctx.close();
});

test('F18: Jabal Sahr from Step by step to Mixed and back, everything as it was, the sprints kept read-only', async ({ browser }) => {
  // Only the project manager converts: Omar is offered no Convert.
  const omar = await open(browser, 'omar', '/settings/project');
  await expect(omar.getByText('How the work runs').first()).toBeVisible();
  await expect(omar.getByTestId('convert-open')).toHaveCount(0);
  await omar.context().close();

  const page = await open(browser, 'layla', '/settings/project');
  await page.getByTestId('convert-open').click();
  let sheet = page.getByRole('dialog');
  await sheet.getByRole('radio', { name: /^Mixed/ }).check();
  await expect(sheet.getByText('Choose at least one phase.')).toBeVisible();
  await expect(sheet.getByTestId('convert-confirm')).toBeDisabled();
  await sheet.getByRole('switch', { name: BOOKING }).click();
  const preview = sheet.getByTestId('convert-preview');
  await expect(preview.getByText(`What changes in ${BOOKING}`)).toBeVisible();
  // A row's subtitle is drawn once on screen and once more for its accessible description.
  await expect(preview.getByText(/^In sprints: 3 sprints/).first()).toBeVisible();
  await expect(preview.getByText(/^3 sprints are laid out: Sprint 1, 14–25 March 2027/)).toBeVisible();
  await expect(sheet.getByTestId('convert-summary')).toHaveText('1 row of the plan changes. Nothing is deleted.');
  await sheet.getByTestId('convert-confirm').click();
  await expect(page.getByText(/^From Step by step to Mixed, on 10\sMarch\s2027 by Layla Haddad/)).toBeVisible();

  // And back.
  await page.getByTestId('convert-open').click();
  sheet = page.getByRole('dialog');
  await sheet.getByRole('radio', { name: /^Step by step/ }).check();
  await expect(sheet.getByTestId('convert-preview').getByText(BOOKING, { exact: true })).toBeVisible();
  await expect(sheet.getByText('Sprint 1 ends before it starts.')).toBeVisible();
  await sheet.getByTestId('convert-confirm').click();
  await expect(page.getByText(/^From Mixed to Step by step, on 10\sMarch\s2027 by Layla Haddad/)).toBeVisible();

  // Every name, owner, comment, check-in, link and duration as it was.
  expect(await enteredOn(JABAL_SAHR.project)).toEqual(before);

  // The sprints are kept, read-only, under "From when the project worked in sprints".
  await page.goto('/run/tasks?view=list');
  const kept = page.getByTestId('kept-sprints');
  await expect(kept.getByText('From when the project worked in sprints')).toBeVisible();
  await kept.getByText(/^Sprint 1/).first().click();
  const record = page.getByRole('dialog');
  // Read-only, said once; a sprint the conversion ended before it started says so, with the conversion's day.
  await expect(record.getByText('Kept as it was, to read. Nothing here changes.')).toBeVisible();
  await expect(record.getByText('Not started: the work changed to Step by step on 10 March 2027.')).toBeVisible();
  await expectAccessible(page);
  await page.context().close();
});

test('the Convert preview fills a phone, in Arabic and dark, with Convert at its foot', async ({ browser }) => {
  const page = await open(browser, 'layla', '/settings/project', { phone: true, look: ['ar', 'dark'] });
  await page.getByTestId('convert-open').click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByTestId('convert-confirm')).toBeVisible();
  const box = (await sheet.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(PHONE.width - 1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expectAccessible(page);
  await page.context().close();
});
