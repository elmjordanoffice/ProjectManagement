import { expect, test, type Browser } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { USERS, expectAccessible, heading, presetLook, signInAs } from './helpers';

/**
 * Phase 4a's journey F1 (docs/foresight.md section 14.3): the progress history and the finish forecast's
 * chances on the seeded Qamar patient portal, on Wednesday 10 March 2027. Report → Health keeps step 3c's
 * sentence and says it is too early for chances, with five stretches; "How the chances are worked out"
 * lists them and the critical path's own pace; the outside view says there are too few finished projects;
 * Omar Saleh, the sponsor, and Yousef Karim read the same line; and the task sheet shows Requirements
 * workshops' actual dates. Journeys F2 and F3 are server tests (apps/server/test/replay.test.ts and
 * replay-agile.test.ts). The file makes the database afresh, so it reads the demo exactly as seeded.
 */
test.describe.configure({ mode: 'serial' });

const TOO_EARLY = 'Too early for chances: they need eight four-week stretches of work, and this project has 5.';
const STEP_3C = 'Likely to finish on 8 December 2027; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).';

async function open(browser: Browser, who: keyof typeof USERS, at: string, locale: 'en' | 'ar' = 'en') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, locale, 'light');
  await signInAs(page, USERS[who].email, at);
  return page;
}

test.beforeAll(() => {
  resetDatabase();
});

test('F1: Report → Health keeps step 3c\'s sentence and says it is too early for chances, with the stretches and the critical path\'s pace one tap away', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/report/health');
  await expect(heading(layla, 'Health')).toBeVisible();
  await expect(layla.getByTestId('health-forecast-sentence')).toHaveText(STEP_3C);
  await expect(layla.getByTestId('health-forecast-chances')).toHaveText(TOO_EARLY);

  await layla.getByTestId('health-forecast').getByRole('button', { name: 'How this forecast is worked out' }).click();
  const method = layla.getByTestId('forecast-chances-method');
  await expect(method.getByText('How the chances are worked out', { exact: true })).toBeVisible();
  await expect(method).toContainText('5 four-week stretches.');
  await expect(method).toContainText('The paces ran from 0.34 to 0.59; the last four weeks ran at 0.34.');
  await expect(layla.getByTestId('forecast-critical-pace')).toHaveText("The critical path's own pace since the baseline: 0.73, against 0.73 for all work free to go ahead.");
  await method.getByRole('button', { name: 'Show the 5 stretches' }).click();
  const list = layla.getByRole('list', { name: 'Each four-week stretch, newest first' });
  await expect(list.getByRole('listitem')).toHaveCount(5);
  await expect(list.getByRole('listitem').first()).toContainText('7 Feb 2027 to 4 Mar 2027');
  await expect(list.getByRole('listitem').first()).toContainText('Pace: 0.34');
  await expect(list.getByRole('listitem').first()).toContainText('Date it gives: 27 September 2028');

  await expect(layla.getByTestId('health-outside')).toContainText('Too few finished projects to compare with: 3 are needed, and the organisation has 0.');
  await expectAccessible(layla);
  await layla.context().close();
});

test('F1: the sponsor and a team member read the same line, and no outside view', async ({ browser }) => {
  // The sponsor reads it under the status on their home, with how it is worked out one tap away.
  const omar = await open(browser, 'omar', '/sponsor');
  await expect(omar.getByTestId('sponsor-chances')).toHaveText(TOO_EARLY);
  await omar.getByRole('button', { name: 'How this forecast is worked out' }).click();
  await expect(omar.getByTestId('forecast-chances-method')).toContainText('How the chances are worked out');
  await omar.context().close();
  // A team member reads it on Report's forecast card.
  const yousef = await open(browser, 'yousef', '/report');
  await expect(yousef.getByTestId('report-forecast-chances')).toHaveText(TOO_EARLY);
  await expect(yousef.getByTestId('health-outside')).toHaveCount(0);
  await yousef.context().close();
});

test('F1: the task sheet shows Requirements workshops\' actual dates, kept from the progress history', async ({ browser }) => {
  const yousef = await open(browser, 'yousef', '/plan/schedule');
  await expect(heading(yousef, 'Schedule')).toBeVisible();
  await yousef.getByRole('button', { name: 'Open: Requirements workshops' }).click();
  const panel = yousef.getByRole('dialog', { name: 'Requirements workshops' });
  await expect(panel.getByTestId('task-actual')).toContainText('Actual');
  await expect(panel.getByTestId('task-actual')).toContainText('Started 24 January 2027 · Finished 4 February 2027');
  await yousef.context().close();
});

test('F1: in Arabic, the chances read right to left, with no violation', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/report/health', 'ar');
  await expect(layla.getByTestId('health-forecast-chances')).toHaveText('من السابق لأوانه حساب الفرص: يلزم ثماني فترات عمل من أربعة أسابيع، ولدى هذا المشروع 5 فترات.');
  await expectAccessible(layla);
  await layla.context().close();
});
