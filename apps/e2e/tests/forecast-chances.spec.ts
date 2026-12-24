import { expect, test, type Browser } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { USERS, expectAccessible, heading, presetLook, signInAs } from './helpers';
import { openTask, unfold } from './plan-pages';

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
const STEP_3C = 'Likely to finish on 8 December 2027 at the pace so far; 26 September 2027 if the rest goes to plan. The contract date is 31 August 2027 (Clause 4.4).';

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
  // A pace in plain words, never a bare decimal.
  await expect(method).toContainText('It ran from 34 to 59 days done in every 100 owed; in the last four weeks, 34 in every 100.');
  await expect(layla.getByTestId('forecast-critical-pace')).toHaveText("The critical path's own pace since the baseline: 73 days done in every 100 planned, against 73 for all work free to go ahead.");
  // Too early: how many stretches there are and how many are needed, and no count or date by the contract date.
  await expect(method).toContainText('Once the project has eight stretches, Almodeer plays the rest of the Schedule at each one');
  await expect(method).toContainText('It has 5 so far, so no date is worked out from them yet.');
  await expect(method).not.toContainText('of the 5 finish');
  await method.getByRole('button', { name: 'Show the 5 stretches' }).click();
  const list = layla.getByRole('list', { name: 'Each four-week stretch, newest first' });
  await expect(list.getByRole('listitem')).toHaveCount(5);
  await expect(list.getByRole('listitem').first()).toContainText('7 February 2027 to 4 March 2027');
  await expect(list.getByRole('listitem').first()).toContainText('13.5 of the 40 days of work owed got done, 34 in every 100');
  await expect(list).not.toContainText('Date it gives');

  await expect(layla.getByTestId('health-outside')).toContainText('Too few finished projects to compare with');
  await expect(layla.getByTestId('health-outside')).toContainText('3 are needed, and the organisation has no other finished project run step by step.');
  await expectAccessible(layla);
  await layla.context().close();
});

test('F1: the sponsor and a team member read the same line, and no outside view', async ({ browser }) => {
  // The sponsor reads it in "How we know", which their Today opens beside its large thing, with how it is worked out one tap away.
  const omar = await open(browser, 'omar', '/sponsor');
  await omar.getByRole('main').getByRole('button', { name: 'How we know', exact: true }).click();
  const how = omar.getByRole('dialog', { name: 'How we know' });
  await expect(how.getByText(TOO_EARLY, { exact: true })).toBeVisible();
  await expect(how).not.toContainText(/outside view|Too few finished projects/);
  await how.getByRole('button', { name: 'How the chances are worked out' }).click();
  await expect(how.getByText('5 four-week stretches', { exact: true })).toBeVisible();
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
  const panel = await openTask(yousef, 'Requirements workshops');
  await unfold(panel, 'Dates');
  // Each day under its own name, apart from the plan's own start and finish, and kept on one line.
  const lines = (await panel.innerText()).split('\n').map((l) => l.trim());
  expect(lines[lines.indexOf('Started') + 1]).toMatch(/^24\sJanuary$/);
  expect(lines[lines.indexOf('Ended') + 1]).toMatch(/^4\sFebruary$/);
  await yousef.context().close();
});

test('F1: in Arabic, the chances read right to left, with no violation', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/report/health', 'ar');
  await expect(layla.getByTestId('health-forecast-chances')).toHaveText('من السابق لأوانه حساب الفرص: يلزم ثماني فترات عمل من أربعة أسابيع، ولدى هذا المشروع 5 فترات.');
  await expectAccessible(layla);
  await layla.context().close();
});
