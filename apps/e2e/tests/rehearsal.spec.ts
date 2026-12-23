import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, expectAccessible, mainNav, presetLook, signInAs, trpc, trpcStatus, USERS } from './helpers';
import { onProject } from './new-projects';
import { DEPENDENCY, ensureRehearsalRecords } from './rehearsal-fixture';

/**
 * Journey F6, the rehearsal room (docs/foresight.md sections 7 and 14.3; gate items 15 to 19), on a
 * database made afresh with the seed, Qamar lab results app played with its knowledge so its lessons
 * are offered to the Qamar patient portal, and QPP's assumption and dependency entered and linked to
 * their tasks. Today is pinned to Wednesday 10 March 2027, and Deputy answers from the HAND-WRITTEN
 * fixture apps/e2e/fixtures/demo-rehearsal.ts, which the page labels as such. "Try it in What
 * if…" opens What if's new scenario with the way's name and its change set, kept on the
 * answer once saved. The room with Deputy off is walked by the server test
 * (apps/server/test/rehearsal.test.ts), since this server runs with Deputy's fixtures on.
 */
test.describe.configure({ mode: 'serial' });

async function open(browser: Browser, who: keyof typeof USERS, path: string, project: string = DEMO.project): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await onProject(page, project);
  await signInAs(page, USERS[who].email, path);
  return page;
}

const way = (page: Page, title: string) => page.getByTestId('rehearsal-way').filter({ hasText: title });

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await ensureRehearsalRecords(page.request);
  await ctx.close();
});

test('F6: Layla rehearses QPP: the signs Almodeer finds, four ways the closest first with one dropped, and every answer', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan');
  await page.getByRole('main').getByRole('link', { name: /^Rehearsal room/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Rehearsal room' })).toBeVisible();
  // The room is the current place, among Plan's pages in the sidebar.
  await expect(mainNav(page).getByRole('link', { name: 'Rehearsal room', exact: true })).toHaveAttribute('aria-current', 'page');
  // QPP is under way, so the room asks about the rest of the project.
  await expect(page.getByText('How could the rest of the project fail, and what would we change?')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Rehearse the project' }).first().click();
  await expect(page.getByTestId('rehearsal-sentence')).toHaveText('4 ways the rest of the project could fail, the closest first.', { timeout: 30_000 });
  // One muted line: how many ways were kept, and that the demo's are written by hand; the rules one tap away.
  await expect(page.getByTestId('rehearsal-kept')).toHaveText('Kept 4 of 5 · Demo ways, written by hand until Deputy is connected.');
  await page.getByRole('button', { name: 'How the ways are chosen' }).click();
  await expect(page.getByTestId('rehearsal-rules')).toContainText('Almodeer orders the ways by how close each is');
  // While a way is still to answer, answering is the next step: "Rehearse again" waits beside it, not as the main action.
  await expect(page.getByTestId('rehearse-again')).toBeVisible();
  await expect(page.getByTestId('rehearsal-way').locator('h3')).toHaveText([
    'Design acceptance slips and takes the build with it.',
    'Hosting approval takes weeks, not days.',
    'Testing starts on the wrong one of its two dates.',
    'Public holidays shorten the build without anyone noticing.',
  ]);
  // No way says "six weeks": no sign holds it, so Almodeer dropped that way.
  await expect(page.getByText(/six weeks/)).toHaveCount(0);
  // Each way names the signs it rests on, in Almodeer's words.
  await expect(way(page, 'Design acceptance slips')).toContainText('Client review of the design, owed by Qamar Health Cluster, is on the critical path.');
  await expect(way(page, 'Hosting approval takes weeks')).toContainText('A lesson from Qamar lab results app: “Hosting approval took seven weeks, not ten working days.”');
  await expect(way(page, 'Public holidays')).toContainText('Clause 1.3 leaves public holidays out of working days');
  await expectAccessible(page);

  // The signs, in Almodeer's words, behind "Show the 20 signs".
  await page.getByRole('button', { name: /^Show the \d+ signs$/ }).click();
  const signs = page.getByTestId('rehearsal-sign');
  await expect(signs.filter({ hasText: 'D1 “The client’s written approval of the hosting company.” is needed by 15 March 2027, 3 working days from today' })).toHaveCount(1);
  await expect(signs.filter({ hasText: 'was to be verified by 1 March 2027, is still open, and rests on Integrate with the hospital information system, on the critical path.' })).toHaveCount(1);
  await expect(signs.filter({ hasText: 'Go-live finishes on 26 September 2027 if the rest goes to plan, 18 working days after its date of 31 August 2027 (Clause 4.4).' })).toHaveCount(1);
  await page.getByRole('button', { name: /^Hide the \d+ signs$/ }).click();

  // Make it a risk: a draft risk, its title from the way.
  await way(page, 'Design acceptance slips').getByRole('button', { name: 'Make it a risk' }).click();
  await expect(way(page, 'Design acceptance slips').getByTestId('rehearsal-answer')).toContainText('Made a draft risk');
  // We have this covered, with a reason that is kept.
  await way(page, 'Testing starts on the wrong one').getByRole('button', { name: 'We have this covered' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('button', { name: 'Save' })).toBeDisabled();
  await sheet.getByLabel('What covers it').fill('R1 already asks the client which date governs.');
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(way(page, 'Testing starts on the wrong one').getByTestId('rehearsal-answer')).toContainText('R1 already asks the client which date governs.');
  // Not likely here, with its reason.
  await way(page, 'Public holidays').getByRole('button', { name: 'Not likely here' }).click();
  await page.getByRole('dialog').getByLabel('Why').fill('No public holiday falls before go-live this year.');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(way(page, 'Public holidays').getByTestId('rehearsal-answer')).toContainText('Not likely here');
  // Try it in What if…: the answer is kept, and What if opens a new scenario with the way's name and the
  // hosting approval arriving as late as the earlier project's lesson says it did, seven weeks after it is needed, worked out and not yet kept.
  await way(page, 'Hosting approval takes weeks').getByRole('button', { name: 'Try it in What if…' }).click();
  await expect(page).toHaveURL(/\/plan\/what-if\/new\?name=Hosting\+approval\+takes\+weeks%2C\+not\+days&change=dependency&task=[0-9a-f-]+&entry=[0-9a-f-]+&on=2027-05-03&rehearsal=[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { level: 1, name: 'New scenario' })).toBeVisible();
  await expect(page.getByLabel('Name')).toHaveValue('Hosting approval takes weeks, not days');
  await expect(page.getByRole('button', { name: `Dependency: ${DEPENDENCY}` })).toBeVisible();
  // The app's date picker shows the date in words: the approval seven weeks after it is needed, as the lesson says.
  await expect(page.getByRole('textbox', { name: 'Arrives on', exact: true })).toHaveValue('3 May 2027');
  // The server's figures have replaced the app's: the answer is no longer busy.
  await expect(page.getByTestId('scenario-answer').first()).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
  expect((await trpc<{ scenarios: unknown[] }>(page.request, 'whatIf.list', { projectId: DEMO.project }, 'query')).scenarios).toHaveLength(0);
  await expectAccessible(page);
  // Kept with the approval seven weeks after it is needed, the scenario is the one the answer opened.
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Scenario saved.')).toBeVisible();
  await expect(page).toHaveURL(/\/plan\/what-if\/[0-9a-f-]{36}$/);
  const scenario = page.url().split('/').at(-1)!;
  await expect(page.getByRole('heading', { level: 1, name: 'Hosting approval takes weeks, not days' })).toBeVisible();

  // Back in the room every way is answered, the tried one opens its scenario, and the draft risk is in the risk register to confirm.
  await page.goto('/plan/rehearsal');
  await expect(page.getByText(/Every one is answered\./)).toBeVisible();
  await way(page, 'Hosting approval takes weeks').getByRole('button', { name: 'Open the scenario' }).click();
  await expect(page).toHaveURL(new RegExp(`/plan/what-if/${scenario}$`));
  await page.goto('/plan/rehearsal');
  await way(page, 'Design acceptance slips').getByRole('button', { name: 'Open the draft risk' }).click();
  await expect(page).toHaveURL(/\/plan\/risks\?entry=/);
  await page.context().close();
});

test('F6: Rehearse again keeps the earlier rehearsal, read-only, with its answers', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/rehearsal');
  await expect(page.getByTestId('rehearsal-sentence')).toBeVisible();
  await page.getByRole('button', { name: 'Rehearse again' }).first().click();
  await expect(page.getByText('Earlier rehearsals')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('rehearsal-way').first().getByRole('button', { name: 'Make it a risk' })).toBeVisible();
  await page.getByRole('link', { name: /^10 March 2027/ }).click();
  await expect(page.getByText('An earlier rehearsal: read-only.')).toBeVisible();
  await expect(page.getByTestId('rehearsal-answer')).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Make it a risk' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Change the answer' })).toHaveCount(0);
  await expectAccessible(page);
  await page.context().close();
});

test('F6: a new project in Starting up lists the rehearsal in its readiness and offers it on Today once', async ({ browser }) => {
  const setup = await open(browser, 'maha', '/today');
  const { members } = await trpc<{ members: { userId: string; email: string }[] }>(setup.request, 'organisation.members', undefined, 'query');
  const layla = members.find((m) => m.email === USERS.layla.email)!.userId;
  const created = await trpc<{ projectId: string }>(
    setup.request,
    'newProject.create',
    {
      name: 'Harbour clinic booking',
      code: 'HCB',
      client: null,
      ourParty: null,
      startsOn: null,
      finishesOn: null,
      template: 'blank',
      approach: 'step_by_step',
      managerId: layla,
      clientPart: 'our_side',
      people: [],
      language: 'en',
    },
    'mutation',
  );
  await setup.context().close();
  const page = await open(browser, 'layla', '/report/stages', created.projectId);
  const item = page.getByRole('listitem').filter({ hasText: 'Rehearse how the project could fail' });
  await expect(item).toContainText('Not held yet: rehearse the project and answer each way or sign');
  await expect(item.getByRole('link', { name: /^Open the rehearsal room/ })).toBeVisible();
  await page.goto('/today');
  const offer = page.getByTestId('rehearsal-offer');
  await expect(offer).toContainText('Rehearse how the project could fail');
  await expectAccessible(page);
  await offer.getByRole('button', { name: 'Open the rehearsal room' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Rehearsal room' })).toBeVisible();
  await expect(page.getByText('How could this project fail, and what would we change?')).toBeVisible();
  // Never rehearsed: the empty state says what a rehearsal reads and what this project lacks for it, and holds the one next step.
  await expect(page.getByText(/This project has no contract/)).toBeVisible();
  await page.getByRole('button', { name: 'Rehearse the project' }).first().click();
  // A blank project holds no sign; the rehearsal is held all the same.
  await expect(page.getByTestId('rehearsal-sentence')).toHaveText(/^No sign in the records points to a way this project could fail\./);
  await page.goto('/report/stages');
  await expect(page.getByRole('listitem').filter({ hasText: 'Rehearse how the project could fail' })).toContainText('A rehearsal is held, and each of its ways or signs answered');
  await page.goto('/today');
  await expect(page.getByRole('heading', { level: 1, name: /^Today/ })).toBeVisible();
  await expect(page.getByTestId('rehearsal-offer')).toHaveCount(0);
  await page.context().close();
});

test('F6: nobody but the managers is offered the room, and a direct call is refused', async ({ browser }) => {
  for (const who of ['yousef', 'omar'] as const) {
    const page = await open(browser, who, '/plan');
    await expect(page.getByRole('link', { name: /^Rehearsal room/ })).toHaveCount(0);
    await page.goto('/plan/rehearsal');
    await expect(page).not.toHaveURL(/rehearsal/);
    expect(await trpcStatus(page.request, 'rehearsal.get', { projectId: DEMO.project, rehearsalId: null }, 'query')).toBe(403);
    expect(await trpcStatus(page.request, 'rehearsal.start', { projectId: DEMO.project, language: 'en' }, 'mutation')).toBe(403);
    await page.context().close();
  }
});
