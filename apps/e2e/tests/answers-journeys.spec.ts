import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, heading, setLanguage, signInAs, trpc, leads, darkTile, expectPage } from './helpers';
import { line } from './plan-pages';

/**
 * Each space's answer, on the demo as seeded (docs/spaces-and-registers.md sections 1.1.2, 3.2 and
 * 4): what Plan's own page and Run's home open with, each thing said once; the
 * sponsor's commitments at risk with their dated reasons only; and the Today ring, kept on the device.
 * This file runs first among the journeys (files run in name order), so it reads the seed before any
 * journey changes it.
 */

const FSI_PDI = /[⁨⁩]/g;

/** A line's text as read, without the invisible marks that keep an English name's direction inside Arabic. */
async function said(l: Locator): Promise<string> {
  return ((await l.textContent()) ?? '').replace(FSI_PDI, '').trim();
}

async function openAs(page: Page, who: keyof typeof USERS, locale: 'en' | 'ar', path: string) {
  await page.context().clearCookies();
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, locale);
  await page.goto(path);
}

/** What Plan's own page says of go-live: its title at the pace so far, under it the contract's day and the plan's, how late the pace is, then every date as a list. */
const PLAN = {
  en: {
    title: 'At the pace so far, go-live lands on 8 December',
    under: 'The contract asks for 31 August. If the rest goes to plan, it is 26 September',
    late: '99 days late at the pace so far',
    owed: '7 of 8 commitments owed to Qamar Health Cluster are still open.',
    plan: /^The plan as it is\. 26 September if the rest goes to plan, 26 days late\. 8 December at the pace so far, 99 days late\.$/,
  },
  ar: {
    title: 'بالوتيرة الحالية، موعد التشغيل 8 ديسمبر',
    under: 'موعده في العقد 31 أغسطس. وإذا سار باقي العمل وفق الخطة، فموعده 26 سبتمبر.',
    late: '99 يومًا من التأخير بالوتيرة الحالية',
    owed: '7 من أصل 8 التزامات تجاه Qamar Health Cluster لم تُنجَز بعد.',
  },
} as const;
const RUN = '5 commitments are past their dates';

test('Plan’s home says once when go-live lands, how late that is and what each date rests on, for each role that reads the Schedule', async ({ page }) => {
  const main = page.getByRole('main');
  for (const who of ['layla', 'hana', 'yousef', 'omar'] as const) {
    await openAs(page, who, 'en', '/plan');
    await expectPage(page, 'Plan', who);
    await expect(heading(page, PLAN.en.title), who).toBeVisible();
    await expect(darkTile(page).getByRole('heading', { level: 2 }), who).toHaveAccessibleName(PLAN.en.late);
    // The contract's day and the plan's stand under the title. The managers read how late the plan's is beside what a change would do; everyone else there.
    const manages = who === 'layla' || who === 'hana';
    await expect(main.getByText(`${PLAN.en.under}${manages ? '.' : ', 26 days late.'}`, { exact: true }), who).toBeVisible();
    await expect(main.getByRole('radio', { name: PLAN.en.plan }), who).toHaveCount(manages ? 1 : 0);
    // What is owed to the client is said once, and once alone.
    await expect(main.getByText(PLAN.en.owed, { exact: true }), who).toHaveCount(1);
    await expect(main.getByText(PLAN.en.under), who).toHaveCount(1);
  }
  await openAs(page, 'layla', 'ar', '/plan');
  await expect(heading(page, PLAN.ar.title)).toBeVisible();
  await expect(darkTile(page).getByRole('heading', { level: 2 })).toHaveAccessibleName(PLAN.ar.late);
  await expect(main.getByText(PLAN.ar.under, { exact: true })).toBeVisible();
  await expect.poll(() => said(main.getByText(/^7 من أصل /))).toBe(PLAN.ar.owed);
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
  // A milestone of ours has passed its date. It is counted as open and nothing more: a client is never told that something of ours is late.
  // Their own review has passed its first date too, and waits for our deliveries: that is said as their Today says it, and neither what nor whose they are.
  await expect(page.getByTestId('space-sentence')).toHaveText(
    '9 of 10 commitments between Qamar Health Cluster and Sarab Systems are still open. Client review of the design was first agreed for 28 February 2027 and waits for Sarab Systems first. The next, Integration complete, is due 30 April 2027.',
  );
  // Nothing says when go-live is expected, or draws it.
  await expect(page.getByRole('main')).not.toContainText(/pace so\sfar|goes to\splan|\slate/);
  await expect(page.getByRole('main').getByRole('button', { name: 'Show as a list' })).toHaveCount(0);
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
    await expect(main.getByText('4 done', { exact: true }).first(), who).toBeVisible();
    await expect(main.getByText('3 at risk, can’t start on their dates', { exact: true }), who).toBeVisible();
    // Tasks is the managers' here: the sponsor isn't offered the page, so nothing on Run speaks of it.
    await expect(main.getByText('were planned to start by now', { exact: true }), who).toHaveCount(who === 'omar' ? 0 : 1);
    await expect(main.getByRole('list').filter({ hasText: /^Done\s*4\s*Past\stheir\sdates\s*5\s*Held\sup\s*3$/ }), who).toHaveCount(who === 'omar' ? 0 : 1);
  }
  await openAs(page, 'layla', 'ar', '/run');
  await expect(heading(page, '5 التزامات تجاوزت مواعيدها')).toBeVisible();
  await setLanguage(page.request, 'en');
});

test('the sponsor’s commitments at risk show their dated reasons only, never a mark from an owner’s check-in', async ({ page }) => {
  // The sponsor's Today is a page of its own (docs/reports-and-sponsor.md section 3), so they read the commitments on Run → Commitments.
  await openAs(page, 'omar', 'en', '/today');
  await expect(page).toHaveURL(/\/sponsor$/);
  await page.goto('/run/commitments');
  // Their two lists are the project manager's, and nothing in them is theirs to ask or to answer.
  await expect(leads(page, 'Who is Layla waiting for?')).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: /^(Ask|Give|Tell|Change) / })).toHaveCount(0);
  await page.getByRole('link', { name: 'All commitments', exact: true }).click();
  await expect(heading(page, 'All commitments')).toBeVisible();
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

test('Today keeps no score of what a person has handled: none on the page, none on the device, and none in any request', async ({ page }) => {
  const traffic: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/trpc/') || r.url().includes('/api/')) traffic.push(`${decodeURIComponent(r.url())} ${r.postData() ?? ''}`);
  });
  page.on('response', async (r) => {
    if (r.url().includes('/trpc/')) traffic.push(await r.text().catch(() => ''));
  });
  // Yousef Karim's own overdue commitment leads their Today on the seed. The page says what is left, never how much is done.
  await openAs(page, 'yousef', 'en', '/today');
  await expect(leads(page, /^\d+ commitments wait on your late task$/)).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText(/handled|\d+\sof\s\d+/i);
  await page.goto('/plan');
  await expectPage(page, 'Plan');
  await page.goto('/today');
  await expect(leads(page, /^\d+ commitments wait on your late task$/)).toBeVisible();
  const kept = await page.evaluate(() => Object.entries(localStorage).flat().join(' '));
  expect(kept).not.toMatch(/todayRing|handled/i);
  expect(traffic.length).toBeGreaterThan(0);
  for (const line of traffic) expect(line).not.toMatch(/todayRing|handled today|"handled"/i);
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
    await expect(line(page, 'Build secure messaging')).toHaveAccessibleName(/\. Behind plan\. Under way today\. Sami Odeh$/);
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
