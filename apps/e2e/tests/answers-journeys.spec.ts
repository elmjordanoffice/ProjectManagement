import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, heading, setLanguage, signInAs, trpc } from './helpers';
import { line } from './plan-pages';

/**
 * Each space's answer, on the demo as seeded (docs/spaces-and-registers.md sections 1.1.2, 3.2 and
 * 4): the sentences Plan's and Run's homes open with, said once as the title of their visual; the
 * sponsor's commitments at risk with their dated reasons only; and the Today ring, kept on the device.
 * This file runs first among the journeys (files run in name order), so it reads the seed before any
 * journey changes it.
 */

const FSI_PDI = /[⁨⁩]/g;

/** A line's text as read, without the invisible marks that keep an English name's direction inside Arabic. */
async function said(l: Locator): Promise<string> {
  return ((await l.textContent()) ?? '').replace(FSI_PDI, '').trim();
}

/** The title of a home's visual: the space's sentence. */
const answer = (page: Page, card: 'track-card' | 'work-card') => page.getByTestId(card).getByRole('heading', { level: 2 });

async function openAs(page: Page, who: keyof typeof USERS, locale: 'en' | 'ar', path: string) {
  await page.context().clearCookies();
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, locale);
  await page.goto(path);
}

const PLAN = '7 of 8 commitments owed to Qamar Health Cluster are still open. Go-live is due 31 August 2027.';
const GO_LIVE = 'If the rest goes to plan, Go-live is on 26 September 2027, 26 days after its contract date, 31 August 2027. At the pace so far, it is on 8 December 2027, 99 days after it.';
const RUN = 'Of the 12 commitments planned to have started by now, 5 are late and 3 at risk.';

test('Plan’s home says its sentence once, as the title of its timeline, for each role that reads the Schedule', async ({ page }) => {
  for (const who of ['layla', 'hana', 'yousef', 'omar'] as const) {
    await openAs(page, who, 'en', '/plan');
    await expect(heading(page, 'Plan'), who).toBeVisible();
    await expect(answer(page, 'track-card'), who).toHaveText(PLAN);
    await expect(page.getByText(PLAN, { exact: true }), who).toHaveCount(1);
    // When Go-live is expected, with what each date rests on, is the timeline's own answer, in the muted line under the sentence.
    await expect(page.getByTestId('track-card-note'), who).toHaveText(GO_LIVE);
  }
  await openAs(page, 'layla', 'ar', '/plan');
  await expect(heading(page, 'الخطة')).toBeVisible();
  await expect.poll(() => said(answer(page, 'track-card'))).toBe('7 من أصل 8 التزامات تجاه Qamar Health Cluster لم تُنجَز بعد. موعد Go-live في العقد 31 أغسطس 2027.');
  await setLanguage(page.request, 'en');
});

test('The Schedule says when Go-live is expected and what the date rests on, before its days, with the pace beside it on every page', async ({ page }) => {
  // The pace stands on every page, with the contract's date, on the way to the project's others.
  const way = page.getByRole('button', { name: /^Qamar patient portal/ });
  for (const who of ['layla', 'omar'] as const) {
    await openAs(page, who, 'en', '/plan/schedule');
    await expect(page.getByRole('main').getByText(/^The Schedule as planned, /), who).toHaveText(/^The Schedule as planned, from 10\sJanuary to 26\sSeptember\. Go-.?live lands on 26\sSeptember if the rest goes to plan\.$/);
    await expect(way, who).toHaveAccessibleName(/31\sAug in the contract, 8\sDec at the pace so far$/);
    // From today on, the same answer stands in the page's own bar, with the day the Schedule holds until the work is moved.
    await page.getByRole('button', { name: 'From today', exact: true }).click();
    const foot = page.getByRole('region', { name: 'Schedule', exact: true });
    if (who === 'layla') await expect(foot).toContainText(/Go-.?live lands on 26\sSeptember\sif\sthe\srest\sgoes\sto\splan22\sAugust in the Schedule until the work is moved\./);
    else await expect(page.getByRole('button', { name: /^Move \d+ tasks$/ })).toHaveCount(0);
  }
  await openAs(page, 'layla', 'ar', '/plan/schedule');
  await expect.poll(() => said(page.getByRole('main').getByText(/^الجدول الزمني كما خُطط، /))).toMatch(/^الجدول الزمني كما خُطط، من 10\sيناير إلى 26\sسبتمبر\. موعد التشغيل 26\sسبتمبر إذا سار باقي العمل وفق الخطة\.$/);
  await setLanguage(page.request, 'en');
});

test('Plan’s home gives those who read no Schedule the sentence they may read', async ({ page }) => {
  await openAs(page, 'salma', 'en', '/plan');
  await expect(heading(page, 'Plan')).toBeVisible();
  // Our own milestone has passed its date and is named first; the next is the next piece still to come.
  await expect(page.getByTestId('space-sentence')).toHaveText(
    '9 of 10 commitments between Qamar Health Cluster and Sarab Systems are still open. Solution design accepted was due 7 March 2027 and is not done. The next, Integration complete, is due 30 April 2027.',
  );
  await expect(page.getByTestId('track-card')).toHaveCount(0);
  await openAs(page, 'faris', 'en', '/plan');
  await expect(page.getByTestId('space-sentence')).toHaveText('The project’s contract date is 31 August 2027, and 11 people from 3 parties are on its team.');
});

test('Run’s home says its sentence once, as the title of its work bar, and nobody is said to wait on Layla for a milestone that is itself held up', async ({ page }) => {
  // The sponsor's count is from the dated reasons only, and matches the managers' on the demo.
  for (const who of ['layla', 'hana', 'omar'] as const) {
    await openAs(page, who, 'en', '/run');
    await expect(heading(page, 'Run'), who).toBeVisible();
    await expect(answer(page, 'work-card'), who).toHaveText(RUN);
    await expect(page.getByText(RUN, { exact: true }), who).toHaveCount(1);
  }
  await openAs(page, 'layla', 'ar', '/run');
  await expect(heading(page, 'التنفيذ')).toBeVisible();
  await expect.poll(() => said(answer(page, 'work-card'))).toBe('من بين 12 التزامًا كان مخططًا أن تبدأ حتى اليوم، فات موعد 5، و3 في خطر.');
  await setLanguage(page.request, 'en');
});

test('the sponsor’s commitments at risk show their dated reasons only, never a mark from an owner’s check-in', async ({ page }) => {
  // The sponsor's Today is their own home (docs/reports-and-sponsor.md section 3), so they read the commitments on Run → Commitments.
  await openAs(page, 'omar', 'en', '/today');
  await expect(page).toHaveURL(/\/sponsor$/);
  await page.goto('/run/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  await page.getByRole('radio', { name: 'List', exact: true }).click();
  // Dana Yassin's check-in marks UX design and clickable prototype at risk, and it is overdue: Omar sees it as overdue only.
  const ux = page.getByRole('main').getByRole('row').filter({ hasText: 'UX design and clickable prototype' });
  await expect(ux).toContainText('Past its due date');
  for (const words of ['Its owner says it is at risk', 'Its owner says it will miss its date', 'At risk', 'Will miss', 'Likely', 'Sure']) {
    await expect(ux.getByText(words, { exact: true }), words).toHaveCount(0);
  }
  await expect(ux.getByText(/^Its owner says/)).toHaveCount(0);
  await expect(ux.getByText(/^Dana Yassin: “/)).toHaveCount(0);
});

test('the Today ring is kept on the device: no request sends it and no response carries it', async ({ page }) => {
  const traffic: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/trpc/') || r.url().includes('/api/')) traffic.push(`${decodeURIComponent(r.url())} ${r.postData() ?? ''}`);
  });
  page.on('response', async (r) => {
    if (r.url().includes('/trpc/')) traffic.push(await r.text().catch(() => ''));
  });
  // Yousef Karim's own overdue commitment is an item of their Today on the seed, so their ring is drawn.
  await openAs(page, 'yousef', 'en', '/today');
  const ring = page.getByRole('button', { name: /^\d+ of \d+ handled today$/ });
  await expect(ring).toBeVisible();
  // Its list opens on the device too, and moving through the spaces sends nothing of it.
  await ring.click();
  await expect(page.getByRole('dialog', { name: 'What needs you today' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/plan');
  await expect(heading(page, 'Plan')).toBeVisible();
  await page.goto('/today');
  await expect(ring).toBeVisible();
  // What the ring keeps is on this device, under the person and the project.
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.some((k) => k.endsWith('.todayRing'))).toBe(true);
  expect(traffic.length).toBeGreaterThan(0);
  for (const line of traffic) {
    expect(line).not.toMatch(/todayRing|handled today|"handled"/i);
  }
});

test('the Schedule says in words how work stands today: what waits is never told that it should have started, and what is started no longer waits', async ({ page }) => {
  await openAs(page, 'layla', 'en', '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  const timeline = page.getByRole('list', { name: 'Timeline' });
  // On the seed, at 10 March 2027, three tasks were planned to have started and are still at 0%. They wait for
  // the late designs, so nobody is told they should have started; none is under way, and no milestone is due today.
  await expect(line(page, 'Build appointment booking')).toBeVisible();
  for (const state of ['Should have started', 'Starts today', 'Due today', 'In progress']) await expect(timeline.getByRole('button', { name: new RegExp(state) }), state).toHaveCount(0);
  for (const [name, waits] of [['Build appointment booking', 'Solution design accepted'], ['Build secure messaging', 'Set up development and test environments'], ['Integrate with the hospital information system', 'Solution design accepted']] as const) {
    await expect(line(page, name)).toHaveAccessibleName(new RegExp(`\\. Waits for ${waits}`));
  }
  // Late work says that it is late and by how much, and a phase only how much of it is done.
  await expect(line(page, 'Write the solution design document')).toHaveAccessibleName(/\. 24\sdays late\. Yousef Karim/);
  await expect(line(page, 'Design')).toHaveAccessibleName(/^Design\. 18\sJan to 28\sFeb\. 1 of 5 done$/);

  // Once work on one of them starts, how it stands against its plan is said in its name, and no longer that it waits.
  type Task = { id: string; name: string; version: number };
  const tasks = (await trpc<{ tasks: Task[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks;
  const messaging = tasks.find((x) => x.name === 'Build secure messaging')!;
  const started = await trpc<{ versions: { version: number }[] }>(
    page.request,
    'plan.setProgressMany',
    { projectId: DEMO.project, tasks: [{ taskId: messaging.id, version: messaging.version, status: 'in_progress', percent: 30 }] },
    'mutation',
  );
  try {
    await page.reload();
    await expect(line(page, 'Build secure messaging')).toHaveAccessibleName(/\. Behind plan\. Sami Odeh$/);
    // It waits on unfinished work before it, but it has started, so nothing of the row speaks of waiting.
    await expect(line(page, 'Build secure messaging')).not.toHaveAccessibleName(/[Ww]ait/);
    // On a phone the two stand under the word for each, the started one with how much of it is done.
    await page.setViewportSize({ width: 390, height: 844 });
    const under = (state: string) => page.getByRole('main').getByRole('heading', { name: state, exact: true }).locator('xpath=following::*[@role="list" or self::ul][1]');
    await expect(under('Waiting')).toContainText('Build appointment booking');
    await expect(under('Waiting')).not.toContainText('Build secure messaging');
    await expect(under('In progress')).toContainText('Build secure messaging');
    await expect(under('In progress')).toContainText(/30%/);
  } finally {
    await trpc(
      page.request,
      'plan.setProgressMany',
      { projectId: DEMO.project, tasks: [{ taskId: messaging.id, version: started.versions[0]!.version, status: 'not_started', percent: 0 }] },
      'mutation',
    );
  }
});
