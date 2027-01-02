import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, drawn, expectAccessible, expectDemo, expectPage, mainNav, managersOnly, notShared, pageIn, plansPages, presetLook, signInAs, spareOnToday, trpc, trpcStatus, USERS } from './helpers';
import { onProject } from './new-projects';
import { DEPENDENCY, ensureRehearsalRecords } from './rehearsal-fixture';

/**
 * Journey F6, the rehearsal room (docs/foresight.md sections 7 and 14.3; gate items 15 to 19), on a
 * database made afresh with the seed, Qamar lab results app played with its knowledge so its lessons
 * are offered to the Qamar patient portal, and QPP's assumption and dependency entered and linked to
 * their tasks. Today is pinned to Wednesday 10 March 2027, and Deputy answers from the HAND-WRITTEN
 * fixture apps/e2e/fixtures/demo-rehearsal.ts, which the page labels as such. The page says how many
 * ways are left, opens the closest with what it moves drawn, and asks for one of four answers.
 * "Open in What if…" opens What if's new scenario with the way's name and its change set, kept on
 * the answer once saved. The room with Deputy off is walked by the server test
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

/** One thing the room asks about, by its words: a line of the list, which holds the whole of it when it is open. */
const way = (page: Page, title: string) => page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: title }) });
const ways = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 });
/** What the page says large. */
const large = (page: Page, words: string) => page.getByRole('heading', { level: 1, name: words, exact: true });

/** Opens one of the ways, if it isn't open already. */
async function openWay(page: Page, title: string) {
  const line = way(page, title).getByRole('heading', { level: 2 }).getByRole('button');
  if ((await line.getAttribute('aria-expanded')) === 'false') await line.click();
  await expect(line).toHaveAttribute('aria-expanded', 'true');
  return way(page, title);
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await ensureRehearsalRecords(page.request);
  await ctx.close();
});

test('F6: Layla rehearses QPP: the signs Almodeer finds, four ways the closest first with one dropped, and every answer', async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await open(browser, 'layla', '/plan');
  // It is opened from Risks, by the question it answers.
  await pageIn(plansPages(page), 'Risks').click();
  await page.getByRole('main').getByRole('link', { name: 'How could it fail?', exact: true }).click();
  // Nothing is rehearsed yet: the page says so, what a rehearsal asks and what it reads, and holds the one next step.
  await expect(large(page, 'Not rehearsed yet')).toBeVisible();
  // Risks, which it stands in, is the current place among Plan's pages in the sidebar, and not the page that is open.
  await expect(mainNav(page).getByRole('link', { name: 'Risks', exact: true })).toHaveAttribute('aria-current', 'true');
  await expect(page.getByText('A rehearsal asks how the project could still fail, and what we would change now.')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Rehearse the project', exact: true }).click();
  await expect(large(page, '4 ways this could still fail')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('None answered yet', { exact: true })).toBeVisible();
  // One quiet line, after the page's name: when it was held and by whom, with the mark of ways written by hand for the demo; how they are chosen, and that one was dropped, one tap away.
  await expect(page.getByText(/^Rehearsal room\.\s+Held on 10\s+March by\s+Layla\s+Haddad\./)).toBeVisible();
  await expectDemo(page);
  await page.getByRole('button', { name: 'How they are chosen', exact: true }).click();
  const chosen = page.getByRole('dialog', { name: 'How they are chosen' });
  await expect(chosen).toContainText('Almodeer orders the ways by how close each is');
  await expect(chosen).toContainText('Kept 4 of the 5 ways written.');
  await page.keyboard.press('Escape');
  await expect(chosen).toHaveCount(0);
  await expect(ways(page)).toContainText([
    'Design acceptance slips and takes the build with it',
    'Hosting approval takes weeks, not days',
    'Testing starts on the wrong one of its two dates',
    'Public holidays shorten the build without anyone noticing',
  ]);
  // No way says "six weeks": no sign holds it, so Almodeer dropped that way.
  await expect(page.getByText(/six weeks/)).toHaveCount(0);
  // The closest is open: when it bites, what it moves, and what could change it.
  const design = way(page, 'Design acceptance slips');
  await expect(design.getByRole('heading', { level: 2 }).getByRole('button')).toHaveAttribute('aria-expanded', 'true');
  await expect(design.getByRole('heading', { name: 'What could change it' })).toBeVisible();
  // Each way names the signs it rests on, in Almodeer's words.
  for (const [title, sign] of [
    ['Design acceptance slips', 'Client review of the design, owed by Qamar Health Cluster, is on the critical path.'],
    ['Hosting approval takes weeks', 'A lesson from Qamar lab results app: “Hosting approval took seven weeks, not ten working days.”'],
    ['Public holidays', 'Clause 1.3 leaves public holidays out of working days'],
  ] as const) {
    const of = await openWay(page, title);
    await of.getByRole('button', { name: 'Why this could happen', exact: true }).click();
    await expect(of, title).toContainText(sign);
    await expectAccessible(page);
  }

  // The signs, in Almodeer's words, behind "Show the 20 signs".
  await page.getByRole('button', { name: /^Show the \d+ signs$/ }).click();
  await expect(page.getByRole('heading', { name: 'Every sign in the records' })).toBeVisible();
  const signs = page.getByRole('main').locator('#signs');
  for (const [name, words] of [
    ['The client’s written approval of the hosting company', 'D1 “The client’s written approval of the hosting company.” is needed by 15 March 2027, 3 working days from today'],
    ['test environment', 'was to be verified by 1 March 2027, is still open, and rests on Integrate with the hospital information system, on the critical path.'],
    [drawn('Go-live lands after its date'), 'Go-live finishes on 26 September 2027 if the rest goes to plan, 18 working days after its date of 31 August 2027 (Clause 4.4).'],
  ] as const) {
    const sign = signs.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name }) });
    await sign.getByRole('heading', { level: 2 }).getByRole('button').click();
    const why = sign.getByRole('button', { name: 'Why this could happen', exact: true });
    if (await why.count()) await why.click();
    await expect(sign, name).toContainText(drawn(words));
  }
  await page.getByRole('button', { name: /^Hide the \d+ signs$/ }).click();

  // Make it a risk: a draft risk, its title from the way.
  await openWay(page, 'Design acceptance slips');
  await design.getByRole('button', { name: /^Make it a risk/ }).click();
  await expect(design.getByText('Now a draft risk, in Risks', { exact: true })).toBeVisible();
  await expect(page.getByText('3 to answer', { exact: true })).toBeVisible();
  // We have this covered, with a reason that is kept: nothing is kept without it.
  const testing = await openWay(page, 'Testing starts on the wrong one');
  await testing.getByRole('button', { name: /^We have this covered/ }).click();
  const why = testing.getByRole('textbox', { name: 'What covers it' });
  await testing.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(why).toBeVisible();
  await why.fill('R1 already asks the client which date governs.');
  await expectAccessible(page);
  await testing.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(testing.getByText('Covered', { exact: true })).toBeVisible();
  await expect(testing).toContainText('R1 already asks the client which date governs.');
  // Not likely here, with its reason.
  const holidays = await openWay(page, 'Public holidays');
  await holidays.getByRole('button', { name: /^Not likely here/ }).click();
  await holidays.getByRole('textbox', { name: 'Why' }).fill('No public holiday falls before go-live this year.');
  await holidays.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(holidays.getByRole('button', { name: 'Change the answer', exact: true })).toBeVisible();
  await expect(holidays.getByText('Not likely here', { exact: true })).toBeVisible();
  await expect(holidays).toContainText(drawn('No public holiday falls before go-live this year.'));
  await expect(page.getByText('1 to answer', { exact: true })).toBeVisible();
  // Taken back on the day it was given, the way has no answer again; the keys give it back as it was.
  await holidays.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(holidays.getByRole('button', { name: /^Not likely here/ })).toBeVisible();
  await expect(page.getByText('2 to answer', { exact: true })).toBeVisible();
  await page.keyboard.press('Control+Shift+Z');
  await expect(page.getByText('1 to answer', { exact: true })).toBeVisible();
  await expect(holidays).toContainText(drawn('No public holiday falls before go-live this year.'));
  // Open in What if…: the answer is kept, and What if opens a new scenario with the way's name and the
  // hosting approval arriving as late as the earlier project's lesson says it did, seven weeks after it is needed, worked out and not yet kept.
  const hosting = await openWay(page, 'Hosting approval takes weeks');
  await hosting.getByRole('button', { name: /^Open in What if…/ }).click();
  await expect(page).toHaveURL(/\/plan\/what-if\/new\?name=Hosting\+approval\+takes\+weeks%2C\+not\+days&change=dependency&task=[0-9a-f-]+&entry=[0-9a-f-]+&on=2027-05-03&rehearsal=[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { level: 1, name: 'What if…' })).toBeVisible();
  // The dependency, and the approval seven weeks after it is needed, as the lesson says, both in the change's sentence.
  await expect(page.getByRole('group', { name: new RegExp(`${DEPENDENCY.replace(/\.$/, '')}.* arrives on 3 May`) }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^When it arrives: 3\sMay/ })).toBeVisible();
  // The server's figures have replaced the app's: the answer is no longer busy.
  await expect(page.getByRole('main').locator('[aria-busy="true"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save it', exact: true })).toBeEnabled();
  await expect(page.getByRole('main').getByText('Not in the plan', { exact: true })).toBeVisible();
  expect((await trpc<{ kept: unknown[] }>(page.request, 'whatIf.dates', { projectId: DEMO.project }, 'query')).kept).toHaveLength(0);
  await expectAccessible(page);
  // Kept, it is the one the answer opened, under the way's own name.
  await page.getByRole('button', { name: 'Save it', exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/what-if\/[0-9a-f-]{36}$/);
  const scenario = page.url().split('/').at(-1)!;
  await expect(page.getByRole('link', { name: 'Hosting approval takes weeks, not days' })).toBeVisible();

  // Back in the room every way is answered, the tried one opens its scenario, and the draft risk is in the risk register to confirm.
  await page.goto('/plan/rehearsal');
  await expect(large(page, 'Every way to fail has an answer')).toBeVisible();
  await expect(page.getByText('All answered', { exact: true })).toBeVisible();
  await (await openWay(page, 'Hosting approval takes weeks')).getByRole('link', { name: 'Open the scenario', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/plan/what-if/${scenario}$`));
  await page.goto('/plan/rehearsal');
  await (await openWay(page, 'Design acceptance slips')).getByRole('link', { name: 'Open the draft risk', exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/risks\?entry=/);
  await expect(page.getByText('A risk to confirm').first()).toBeVisible();
  await page.context().close();
});

test('F6: Rehearse again keeps the earlier rehearsal, read-only, with its answers', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/rehearsal');
  await expect(large(page, 'Every way to fail has an answer')).toBeVisible();
  await page.getByRole('button', { name: 'Rehearse again', exact: true }).click();
  await expect(large(page, '4 ways this could still fail')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /^Make it a risk/ })).toBeVisible();
  await page.getByRole('button', { name: 'Earlier rehearsals', exact: true }).click();
  await page.getByRole('dialog', { name: 'Earlier rehearsals' }).getByRole('link', { name: /^10 March/ }).click();
  await expect(large(page, 'The rehearsal of 10 March')).toBeVisible();
  await expect(page.getByText(/^Rehearsal room\.\s+Held by\s+Layla\s+Haddad\.\s+It stays as it was that day, with how each was answered\./)).toBeVisible();
  await expectDemo(page);
  // Each stands with its answer, and none can be answered or changed.
  for (const [title, answer] of [
    ['Design acceptance slips', 'Now a draft risk, in Risks'],
    ['Hosting approval takes weeks', 'Opened in What if…'],
    ['Testing starts on the wrong one', 'R1 already asks the client which date governs.'],
    ['Public holidays', 'No public holiday falls before go-live this year.'],
  ] as const)
    await expect(await openWay(page, title), title).toContainText(drawn(answer));
  await expect(page.getByRole('button', { name: /^Make it a risk/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Change the answer' })).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Open the latest rehearsal', exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/rehearsal$/);
  await expect(large(page, '4 ways this could still fail')).toBeVisible();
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
  await expectPage(page, 'Today');
  const offer = spareOnToday(page, '1 rehearsal to hold: how this could fail');
  await expect(offer).toBeVisible();
  await expectAccessible(page);
  await offer.click();
  // Never rehearsed, with no contract and no Schedule: the page says what a rehearsal needs and reads, and adding the contract is the one next step.
  await expect(large(page, 'A rehearsal needs a plan first')).toBeVisible();
  await expect(page.getByText(/This project has no contract and no Schedule yet/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add the contract', exact: true })).toHaveAttribute('href', '/plan/contract');
  const reads = page.getByRole('list', { name: 'What it reads' }).getByRole('listitem');
  await expect(reads).toHaveText([/^The contract\s*None yet$/, /^The Schedule\s*None yet$/, /^Risks\s*Nothing recorded yet$/]);
  // A page this short stands on one ground, from its head to the foot of the window, and nothing is cut across it (docs/design-system.md 15.7).
  const groundAt = (y: number) =>
    page.evaluate((at) => {
      const grounds = document.elementsFromPoint(innerWidth - 8, at).map((el) => getComputedStyle(el).backgroundColor);
      return grounds.find((ground) => ground !== 'rgba(0, 0, 0, 0)');
    }, y);
  const { height } = page.viewportSize()!;
  expect(await groundAt(height - 4)).toBe(await groundAt((await reads.last().boundingBox())!.y));
  expect(await groundAt(height - 4)).toBe(await groundAt((await page.getByRole('button', { name: 'Rehearse the project', exact: true }).boundingBox())!.y));
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Rehearse the project', exact: true }).click();
  // A blank project holds no sign; the rehearsal is held all the same.
  await expect(large(page, 'No sign found of this failing')).toBeVisible();
  await page.goto('/report/stages');
  await expect(page.getByRole('listitem').filter({ hasText: 'Rehearse how the project could fail' })).toContainText('A rehearsal is held, and each of its ways or signs answered');
  await page.goto('/today');
  await expectPage(page, 'Today');
  await expect(spareOnToday(page, /rehearsal/)).toHaveCount(0);
  await page.context().close();
});

test('F6: nobody but the managers is offered the room, and a direct call is refused', async ({ browser }) => {
  for (const who of ['yousef', 'omar'] as const) {
    const page = await open(browser, who, '/plan');
    await expect(page.getByRole('link', { name: /^Rehearsal room/ })).toHaveCount(0);
    // Nor does Risks, whatever it holds for them, lead to it.
    await page.goto('/plan/risks');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole('main').getByTestId('loading')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'How could it fail?' })).toHaveCount(0);
    await page.goto('/plan/rehearsal');
    // The room says only whom it is for, with the way back to Plan, and nothing of what it holds.
    const main = page.getByRole('main');
    await expect(managersOnly(page)).toBeVisible();
    await expect(main.getByRole('link', { name: 'Plan', exact: true })).toHaveAttribute('href', '/plan');
    await expect(main).not.toContainText(/fail|sign|Hosting|answer/i);
    // The address of one rehearsal never says whether there is one.
    await page.goto('/plan/rehearsal/01a2309e-0000-7000-8000-00000000dead');
    await expect(notShared(page)).toBeVisible();
    expect(await trpcStatus(page.request, 'rehearsal.get', { projectId: DEMO.project, rehearsalId: null }, 'query')).toBe(403);
    expect(await trpcStatus(page.request, 'rehearsal.start', { projectId: DEMO.project, language: 'en' }, 'mutation')).toBe(403);
    await page.context().close();
  }
});
