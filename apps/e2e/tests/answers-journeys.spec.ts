import { expect, test, type Locator, type Page } from '@playwright/test';
import { USERS, heading, setLanguage, signInAs } from './helpers';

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

const PLAN = '7 of 8 commitments owed to Qamar Health Cluster are still open. Go-live is due 31 August 2027, and the Schedule plans it for 22 August 2027.';
const RUN = '8 of the 12 commitments that have started are stuck.';

test('Plan’s home says its sentence once, as the title of its timeline, for each role that reads the Schedule', async ({ page }) => {
  for (const who of ['layla', 'hana', 'yousef', 'omar'] as const) {
    await openAs(page, who, 'en', '/plan');
    await expect(heading(page, 'Plan'), who).toBeVisible();
    await expect(answer(page, 'track-card'), who).toHaveText(PLAN);
    await expect(page.getByText(PLAN, { exact: true }), who).toHaveCount(1);
    // How far apart the two dates are is the timeline's own answer, in the muted line under the sentence.
    await expect(page.getByTestId('track-card-note'), who).toHaveText('Go-live is planned 9 days before its contract date.');
  }
  await openAs(page, 'layla', 'ar', '/plan');
  await expect(heading(page, 'الخطة')).toBeVisible();
  await expect.poll(() => said(answer(page, 'track-card'))).toBe('7 من أصل 8 التزامات تجاه Qamar Health Cluster لم تُنجَز بعد. موعد Go-live في العقد 31 أغسطس 2027، وفي الجدول الزمني 22 أغسطس 2027.');
  await setLanguage(page.request, 'en');
});

test('Plan’s home gives those who read no Schedule the sentence they may read', async ({ page }) => {
  await openAs(page, 'salma', 'en', '/plan');
  await expect(heading(page, 'Plan')).toBeVisible();
  await expect(page.getByTestId('space-sentence')).toHaveText(
    '9 of 10 commitments between Qamar Health Cluster and Sarab Systems are still open. The next, Client review of the design, is due 28 February 2027.',
  );
  await expect(page.getByTestId('track-card')).toHaveCount(0);
  await openAs(page, 'faris', 'en', '/plan');
  await expect(page.getByTestId('space-sentence')).toHaveText('The project’s contract date is 31 August 2027, and 11 people from 3 parties are on its team.');
});

test('Run’s home says its sentence once, as the title of its work bar: who waits on Layla, nobody on Hana or the sponsor', async ({ page }) => {
  const runs: [keyof typeof USERS, string][] = [
    ['layla', '8 of the 12 commitments that have started are stuck, and 3 people are waiting on you.'],
    ['hana', RUN],
    // The sponsor's count is from the dated reasons only, and matches the managers' on the demo.
    ['omar', RUN],
  ];
  for (const [who, sentence] of runs) {
    await openAs(page, who, 'en', '/run');
    await expect(heading(page, 'Run'), who).toBeVisible();
    await expect(answer(page, 'work-card'), who).toHaveText(sentence);
    await expect(page.getByText(sentence, { exact: true }), who).toHaveCount(1);
  }
  await openAs(page, 'layla', 'ar', '/run');
  await expect(heading(page, 'التنفيذ')).toBeVisible();
  await expect.poll(() => said(answer(page, 'work-card'))).toBe('تعثّر 8 من أصل 12 التزامًا بدأ العمل عليها، وينتظرك 3 أشخاص.');
  await setLanguage(page.request, 'en');
});

test('the sponsor’s commitments at risk on Today show their dated reasons only, never a mark from an owner’s check-in', async ({ page }) => {
  await openAs(page, 'omar', 'en', '/today');
  const list = page.getByRole('list', { name: 'Commitments at risk' });
  // Dana Yassin's check-in marks UX design and clickable prototype at risk, and it is overdue: Omar sees it as overdue only.
  const ux = list.getByRole('listitem').filter({ hasText: 'UX design and clickable prototype' });
  await expect(ux).toContainText('Past its due date');
  for (const words of ['Its owner says it is at risk', 'Its owner says it will miss its date', 'At risk', 'Will miss', 'Likely', 'Sure']) {
    await expect(list.getByText(words, { exact: true }), words).toHaveCount(0);
  }
  await expect(list.getByText(/^Its owner says/)).toHaveCount(0);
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
