import { expect, test, type Browser } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { USERS, drawn, expectAccessible, expectPage, heading, presetLook, signInAs } from './helpers';
import { openTask, unfold } from './plan-pages';

/**
 * Phase 4a's journey F1 (docs/foresight.md section 14.3): the progress history and the finish forecast's
 * chances on the seeded Qamar patient portal, on Wednesday 10 March 2027. Project health works out step 3c's
 * two dates and says it is too early for chances, with five stretches; "What both dates rest on" lists them
 * and the critical path's own pace; past projects are too few to compare with;
 * Omar Saleh, the sponsor, and Yousef Karim read the same line; and the task sheet shows Requirements
 * workshops' actual dates. Journeys F2 and F3 are server tests (apps/server/test/replay.test.ts and
 * replay-agile.test.ts). The file makes the database afresh, so it reads the demo exactly as seeded.
 */
test.describe.configure({ mode: 'serial' });

const TOO_EARLY = drawn('Too early for chances: they need eight four-week stretches of work, and this project has 5.');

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

test('F1: Project health works out step 3c\'s two dates and says it is too early for chances, with the stretches and the critical path\'s pace one press away', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/report/health?ring=schedule');
  await expectPage(layla, 'Project health, Schedule');
  const finish = layla.getByTestId('health-finish');
  await expect(finish).toContainText(/to\s+8\s+December,\s+99\s+days\s+late/);
  await expect(finish).toContainText(/If the rest goes to plan\s*26\s+September,\s+26\s+days\s+late/);
  // The contract's own date stands where the forecast is drawn against it.
  await expect(layla.getByRole('img', { name: /Go-\u2060?live: 31\s+Aug to 26\s+Sep, 26\s+days late/ })).toBeVisible();
  const early = layla.getByTestId('health-early');
  await expect(early).toContainText(/Needs\s+8\s+stretches\s+of\s+four\s+weeks;\s+five\s+have\s+passed/);

  await layla.getByRole('main').getByRole('button', { name: 'What both dates rest on' }).click();
  const method = layla.getByTestId('forecast-chances-method');
  // What they come to stands first, and how they are worked out unfolds.
  await expect(method.getByRole('heading', { name: 'The chances of each date' })).toBeVisible();
  await expect(method.getByText(TOO_EARLY, { exact: true })).toBeVisible();
  await method.getByRole('button', { name: 'How the chances are worked out' }).click();
  await expect(method.getByText(drawn('5 four-week stretches'), { exact: true })).toBeVisible();
  // A pace in plain words, never a bare decimal.
  await expect(method).toContainText('from 34 to 59 days in every 100, and 34 in the last four weeks.');
  await expect(method.getByText("The critical path’s own pace", { exact: true })).toBeVisible();
  // 26.5 of the 40 days owed on the critical path: the two tasks that were done before the kick-off didn't hold it, since it stood on 21 January.
  await expect(method).toContainText('Since the baseline, 66 days got done in every 100 planned, against 73 for all work free to go ahead.');
  // Too early: how many stretches there are and how many are needed, and no count or date by the contract date.
  await expect(method).toContainText('Once the project has eight stretches, the rest of the Schedule is worked out once at each one');
  await expect(method).toContainText('It has 5 so far, so no date is worked out from them yet.');
  await expect(method).not.toContainText('of the 5 finish');
  const list = method.getByRole('list', { name: 'Each four-week stretch, newest first' });
  await expect(list.getByRole('listitem')).toHaveCount(5);
  await expect(list.getByRole('listitem').first()).toContainText('7 February 2027 to 4 March 2027');
  await expect(list.getByRole('listitem').first()).toContainText('13.5 of the 40 days of work owed got done, 34 in every 100');
  await expect(list).not.toContainText('Date it gives');
  await expectAccessible(layla);
  await layla.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();

  await expect(early).toContainText('How past projects went');
  await expect(early).toContainText(/Needs\s+3\s+finished\s+projects\s+run\s+step\s+by\s+step;\s+there\s+is\s+none/);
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
  await expect(how.getByText(drawn('5 four-week stretches'), { exact: true })).toBeVisible();
  await omar.context().close();
  // A team member reads it in the same place, opened from Report.
  const yousef = await open(browser, 'yousef', '/report');
  await yousef.getByRole('main').getByRole('button', { name: 'How we know', exact: true }).click();
  const theirs = yousef.getByRole('dialog', { name: 'How we know' });
  await expect(theirs.getByText(TOO_EARLY, { exact: true })).toBeVisible();
  await expect(theirs).not.toContainText(/outside view|Too few finished projects/);
  await expect(yousef.getByText('How past projects went')).toHaveCount(0);
  await expect(yousef.getByTestId('health-early')).toHaveCount(0);
  await yousef.context().close();
});

test('F1: the task sheet shows Requirements workshops\' actual dates, kept from the progress history', async ({ browser }) => {
  const yousef = await open(browser, 'yousef', '/plan/schedule');
  await expect(heading(yousef, 'Schedule')).toBeVisible();
  const panel = await openTask(yousef, 'Requirements workshops');
  await unfold(panel, 'Dates');
  // What was planned and what was done, a line each.
  const lines = (await panel.innerText()).split('\n').map((l) => l.trim());
  expect(lines[lines.indexOf('Planned') + 1]).toMatch(/^18\sto\s31\sJanuary$/);
  expect(lines[lines.indexOf('Actual') + 1]).toMatch(/^24\sJanuary\sto\s4\sFebruary$/);
  await yousef.context().close();
});

test('F1: in Arabic, the chances read right to left, with no violation', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/report/health?ring=schedule', 'ar');
  await expect(layla.getByTestId('health-early')).toContainText(/يلزم\s+8\s+فترات\s+من\s+أربعة\s+أسابيع/);
  await expectAccessible(layla);
  await layla.context().close();
});
