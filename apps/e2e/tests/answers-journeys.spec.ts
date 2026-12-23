import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, heading, setLanguage, signInAs, trpc } from './helpers';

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
const answer = (page: Page, card: 'track-card') => page.getByTestId(card).getByRole('heading', { level: 2 });

async function openAs(page: Page, who: keyof typeof USERS, locale: 'en' | 'ar', path: string) {
  await page.context().clearCookies();
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, locale);
  await page.goto(path);
}

const PLAN = '7 of 8 commitments owed to Qamar Health Cluster are still open. Go-live is due 31 August 2027.';
const GO_LIVE = 'If the rest goes to plan, Go-live is on 26 September 2027, 26 days after its contract date, 31 August 2027. At the pace so far, it is on 8 December 2027, 99 days after it.';
const RUN = '5 commitments are past their dates';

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

test('The Schedule opens on when Go-live is expected and what each date rests on, as the title of its timeline, above the grid', async ({ page }) => {
  for (const who of ['layla', 'omar'] as const) {
    await openAs(page, who, 'en', '/plan/schedule');
    await expect(answer(page, 'track-card'), who).toHaveText(GO_LIVE);
  }
  await openAs(page, 'layla', 'ar', '/plan/schedule');
  await expect.poll(() => said(answer(page, 'track-card'))).toBe(
    '«Go-live» في 26 سبتمبر 2027 إذا سار باقي العمل وفق الخطة، بعد موعد العقد 31 أغسطس 2027 بـ26 يومًا. وبالوتيرة الحالية في 8 ديسمبر 2027، بعده بـ99 يومًا.',
  );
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

test('Run’s home says once how many commitments are past their dates, first those that are late by themselves and then those that wait for them', async ({ page }) => {
  // The sponsor's count is from the dated reasons only, and matches the managers' on the demo.
  for (const who of ['layla', 'hana', 'omar'] as const) {
    await openAs(page, who, 'en', '/run');
    await expect(heading(page, RUN), who).toBeVisible();
    await expect(page.getByRole('heading', { name: RUN }), who).toHaveCount(1);
    const main = page.getByRole('main');
    // Solution design accepted is Layla's, and nobody is said to wait on her for it: it is held up itself.
    await expect(main.getByText('Three more are late behind them', { exact: true }), who).toBeVisible();
    await expect(main.getByText('4 done', { exact: true }), who).toBeVisible();
    await expect(main.getByText('3 at risk, can’t start on their dates', { exact: true }), who).toBeVisible();
    // Tasks is the managers' here: the sponsor isn't offered the page, so nothing on Run speaks of it.
    await expect(main.getByText('12 were planned to start by now: 4 done, 5 past their dates, 3 held up', { exact: true }), who).toHaveCount(who === 'omar' ? 0 : 1);
  }
  await openAs(page, 'layla', 'ar', '/run');
  await expect(heading(page, '5 التزامات تجاوزت مواعيدها')).toBeVisible();
  await setLanguage(page.request, 'en');
});

test('the sponsor’s commitments at risk show their dated reasons only, never a mark from an owner’s check-in', async ({ page }) => {
  // The sponsor's Today is their own home (docs/reports-and-sponsor.md section 3), so they read the commitments on Run → Commitments.
  await openAs(page, 'omar', 'en', '/today');
  await expect(page).toHaveURL(/\/sponsor$/);
  await page.goto('/run/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  await page.getByRole('group', { name: 'How to see it' }).getByRole('button', { name: 'List', exact: true }).click();
  // Dana Yassin's check-in marks UX design and clickable prototype at risk, and it is overdue: Omar sees it as overdue only.
  const ux = page.getByRole('main').getByRole('row').filter({ hasText: 'UX design and clickable prototype' });
  await expect(ux).toContainText('28 days late');
  for (const words of ['Its owner says it is at risk', 'Its owner says it will miss its date', 'At risk', 'Will miss', 'Likely', 'Sure']) {
    await expect(ux.getByText(words, { exact: true }), words).toHaveCount(0);
  }
  await expect(ux.getByText(/^Its owner says/)).toHaveCount(0);
  await expect(page.getByRole('main').getByText(/“/)).toHaveCount(0);
  // Nor is there a column for what an owner said.
  await expect(page.getByRole('main').getByRole('columnheader', { name: 'Owner’s word' })).toHaveCount(0);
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

/** The fill behind a row, as the browser paints it; a row changed a moment ago flashes first, so it is read until it settles. */
const fill = (row: Locator) => row.evaluate((el) => getComputedStyle(el).backgroundColor);

test('the Schedule marks today’s work lightly, in words as well as a wash, and washes no work that waits for something unfinished', async ({ page }) => {
  await openAs(page, 'layla', 'en', '/plan/schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  const grid = page.getByRole('list', { name: 'Task list' });
  const row = (name: string) => grid.getByRole('listitem', { name: new RegExp(`^Row \\d+, ${name}`) });
  const inState = (state: string) => grid.getByRole('listitem', { name: new RegExp(`, ${state}$`) });
  // On the seed, at 10 March 2027, three tasks were planned to have started and are still at 0%. They wait for
  // the late designs, so nobody is told they should have started; none is under way, and no milestone is due today.
  await expect(inState('Should have started')).toHaveCount(0);
  for (const name of ['Build appointment booking', 'Build secure messaging', 'Integrate with the hospital information system']) {
    await expect(row(name)).toHaveAccessibleName(new RegExp(`^Row \\d+, ${name}, Waiting$`));
    await expect.poll(() => fill(row(name))).toBe('rgba(0, 0, 0, 0)');
  }
  await expect(inState('Under way today')).toHaveCount(0);
  await expect(inState('Due today')).toHaveCount(0);
  // Late work keeps its Late treatment alone, and a phase takes no wash.
  await expect(row('Write the solution design document')).toHaveAccessibleName(/^Row \d+, Write the solution design document$/);
  await expect.poll(() => fill(row('Write the solution design document'))).toBe('rgba(0, 0, 0, 0)');
  await expect.poll(() => fill(row('Build and integrate'))).toBe('rgba(0, 0, 0, 0)');

  // Once work on one of them starts, it is under way today: the today line's blue, said in its name.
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
    await expect(row('Build secure messaging')).toHaveAccessibleName(/^Row \d+, Build secure messaging, Under way today$/);
    await expect.poll(() => fill(row('Build secure messaging'))).toBe('rgba(0, 102, 204, 0.07)');
    // On a phone the outline's rows take the same washes and words.
    await page.setViewportSize({ width: 390, height: 844 });
    const outline = (name: string) => page.getByRole('list', { name: 'Task list' }).getByRole('listitem').filter({ has: page.getByRole('button', { name: new RegExp(`^${name}`) }) });
    await expect(outline('Build appointment booking')).toContainText('Waiting');
    await expect.poll(() => fill(outline('Build appointment booking'))).toBe('rgba(0, 0, 0, 0)');
    await expect(outline('Build secure messaging').getByRole('button')).toHaveAccessibleName(/Under way today/);
    // It waits on unfinished work before it, but it has started: it reads as under way, not as waiting.
    await expect(outline('Build secure messaging')).toContainText('Under way today');
    await expect(outline('Build secure messaging')).not.toContainText('Waiting');
    await expect.poll(() => fill(outline('Build secure messaging'))).toBe('rgba(0, 102, 204, 0.07)');
  } finally {
    await trpc(
      page.request,
      'plan.setProgressMany',
      { projectId: DEMO.project, tasks: [{ taskId: messaging.id, version: started.versions[0]!.version, status: 'not_started', percent: 0 }] },
      'mutation',
    );
  }
});
