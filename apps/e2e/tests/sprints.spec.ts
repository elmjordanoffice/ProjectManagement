import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, expectAccessible, heading, mainNav, openFromSidebar, openSpace, presetLook, searchField, signInAs, trpc, USERS } from './helpers';
import { onProject } from './new-projects';
import { moveDay, playWadiGhaim, wadiGhaimId } from './wadi-ghaim';

/**
 * Step 3f-a's journeys of work in sprints (docs/delivery-and-agile.md section 22.3), on Wadi Ghaim
 * refill app as its fixture plays its history and its ceremonies through the server's routes to
 * Wednesday 10 March 2027: the accessibility of the new screens in both languages and appearances; F7,
 * the backlog; F8, the client's product owner; the releases; F9, the board and its limits; and F11's
 * close of Sprint 4 on Thursday 11 March 2027. The stand-up, the review and the retrospective are in
 * rituals.spec.ts, which runs before these in the `sprints` project. Each journey builds on what the
 * one before leaves, so they run in order, on a database made afresh before they start.
 */
test.describe.configure({ mode: 'serial' });

const PHONE = { width: 390, height: 844 };
const NEW_STORY = 'Show the next refill date on the home screen';
const ASKED = 'Show the pharmacist’s name on the refill';
const PIPELINE = 'Set up the build pipeline';
const REORDER = 'Reorder a refill from the prescription history';
const BRANCH = 'Choose a branch for pick-up';
const HOURS = 'Show each branch’s opening hours';
let project = '';

const TABLET = { width: 1024, height: 768 };

/** A new browser on a phone, a tablet or a desktop, signed in as someone, on Wadi Ghaim refill app, opened at a path. */
async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { phone?: boolean; tablet?: boolean; touch?: boolean; look?: ['en' | 'ar', 'light' | 'dark'] } = {}): Promise<Page> {
  const look = opts.look ?? ['en', 'light'];
  const viewport = opts.phone ? PHONE : opts.tablet ? TABLET : { width: 1440, height: 900 };
  const ctx = await browser.newContext({ viewport, hasTouch: !!opts.phone || !!opts.touch, colorScheme: look[1], reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, look[0], look[1]);
  await onProject(page, project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

/** Drags a grip with the mouse onto a place: the top of a row, or the middle of a column. */
async function dragTo(page: Page, grip: Locator, onto: Locator, where: 'top' | 'middle'): Promise<void> {
  const from = (await grip.boundingBox())!;
  const to = (await onto.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, where === 'top' ? to.y + 4 : to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
}

/** A row's or a card's button, named by what it shows: its kind, its name and its details. */
const named = (name: string) => new RegExp(`(^|\\s)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`);

const rowsOf = (page: Page, list: string) => page.getByRole('list', { name: list, exact: true }).getByRole('listitem');

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  playWadiGhaim();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  project = (await wadiGhaimId(page.request))!;
  await moveDay(page.request, '2027-03-10');
  await ctx.close();
});

test.afterAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  await moveDay(ctx.request, '2027-03-10');
  await ctx.close();
});

test('the screens of work in sprints pass the accessibility checks in both languages and appearances', async ({ browser }) => {
  test.setTimeout(600_000);
  const screens: { who: keyof typeof USERS; at: string; ready: (p: Page) => Promise<void> }[] = [
    { who: 'layla', at: '/plan/backlog', ready: (p) => expect(p.getByTestId('backlog-sentence')).toBeVisible() },
    { who: 'layla', at: '/plan/backlog?view=epics', ready: (p) => expect(p.getByText('Refill ordering', { exact: true })).toBeVisible() },
    { who: 'layla', at: '/plan/backlog?view=releases', ready: (p) => expect(p.getByTestId('velocity-sentence')).toBeVisible() },
    {
      who: 'yousef',
      at: '/plan/backlog',
      ready: async (p) => {
        await expect(p.getByTestId('backlog-sentence')).toBeVisible();
        await p.getByRole('button', { name: named(BRANCH) }).first().click();
        await expect(p.getByRole('dialog', { name: BRANCH })).toBeVisible();
        await expect(p.getByRole('dialog', { name: BRANCH }).getByRole('textbox').first()).toBeVisible();
      },
    },
    { who: 'layla', at: '/plan/backlog/releases/1', ready: (p) => expect(p.getByTestId('release-1-title')).toBeVisible() },
    { who: 'yousef', at: '/run/sprint', ready: (p) => expect(p.getByTestId('sprint-sentence')).toBeVisible() },
    { who: 'yousef', at: '/run/sprint?view=board', ready: (p) => expect(p.getByText(REORDER, { exact: true }).first()).toBeVisible() },
    { who: 'yousef', at: '/run/sprint/next', ready: (p) => expect(p.getByTestId('planning-guide')).toBeVisible() },
    { who: 'yousef', at: '/run/sprint/3', ready: (p) => expect(p.getByTestId('past-sprint-sentence')).toBeVisible() },
    { who: 'reem', at: '/plan/backlog', ready: (p) => expect(p.getByText(BRANCH, { exact: true })).toBeVisible() },
  ];
  for (const look of [['en', 'light'], ['ar', 'dark'], ['en', 'dark'], ['ar', 'light']] as const) {
    for (const s of screens) {
      const page = await open(browser, s.who, s.at, { look: [look[0], look[1]] });
      await s.ready(page);
      await expectAccessible(page);
      await page.context().close();
    }
  }
});

/** The names a region lists, in order, as journeys.spec.ts reads them: a badge adds nothing to a name. */
async function namesIn(region: Locator, role: 'link' | 'button' | 'radio'): Promise<string[]> {
  await expect(region.getByRole(role).first()).toBeVisible();
  return [...(await region.ariaSnapshot()).matchAll(new RegExp(`- ${role} "([^"]+)"`, 'g'))].map((m) => m[1]!);
}

/** Backlog and Sprint among a list of names, in their order there. */
const agileIn = (names: string[]) => names.filter((n) => n === 'Backlog' || n === 'Sprint');

/**
 * Section 3.4 on Wadi Ghaim refill app, Mixed with Build running in sprints: where each person of the
 * fixture is offered Backlog (Plan, beside the Schedule where they read it) and Sprint (Run, first),
 * and which of Sprint's views. The organisation's owner, with no role on it, is offered neither.
 */
const F13: { who: keyof typeof USERS; plan: string[]; run: string[]; views: string[] }[] = [
  { who: 'layla', plan: ['Backlog'], run: ['Sprint'], views: ['Sprint', 'Board', 'Stand-up'] },
  { who: 'hana', plan: ['Backlog'], run: ['Sprint'], views: ['Sprint', 'Board', 'Stand-up'] },
  { who: 'yousef', plan: ['Backlog'], run: ['Sprint'], views: ['Sprint', 'Board', 'Stand-up'] },
  { who: 'lina', plan: ['Backlog'], run: ['Sprint'], views: ['Sprint', 'Board', 'Stand-up'] },
  { who: 'omar', plan: ['Backlog'], run: ['Sprint'], views: ['Sprint', 'Board'] },
  { who: 'reem', plan: ['Backlog'], run: [], views: [] },
  { who: 'faris', plan: [], run: [], views: [] },
];

test('F13: on Wadi Ghaim, the sidebar, each space’s home and search offer each role Backlog and Sprint as section 3.4 sets', async ({ browser }) => {
  test.setTimeout(300_000);
  for (const row of F13) {
    const page = await open(browser, row.who, '/plan');
    await expect(heading(page, 'Plan'), row.who).toBeVisible();
    // Plan's home lists Backlog beside the Schedule, and the sidebar lists the same under Plan, once the project's details have come.
    const planList = page.getByRole('main').getByRole('list', { name: 'Pages in Plan' });
    await expect(planList.getByRole('link', { name: 'Team and roles', exact: true }), row.who).toBeVisible();
    await expect(planList.getByRole('link', { name: 'Backlog', exact: true }), row.who).toHaveCount(row.plan.length);
    const planHome = await namesIn(planList, 'link');
    expect(agileIn(planHome), `${row.who}: Plan's home`).toEqual(row.plan);
    if (row.plan.length && planHome.includes('Schedule')) expect(planHome.indexOf('Backlog'), row.who).toBe(planHome.indexOf('Schedule') + 1);
    expect(agileIn(await namesIn(mainNav(page), 'link')), `${row.who}: sidebar under Plan`).toEqual(row.plan);
    // Run: its home lists Sprint first, or, for a representative, Run is their Commitments and holds no Sprint.
    if ((await mainNav(page).getByRole('link', { name: 'Run', exact: true }).count()) > 0) {
      await openSpace(page, 'Run');
      // Run has opened before anything is read from it: for someone offered no Sprint there is nothing else to wait for.
      await expect(page, row.who).toHaveURL(/\/run/);
      const runList = page.getByRole('main').getByRole('list', { name: 'Pages in Run' });
      await expect(mainNav(page).getByRole('link', { name: 'Sprint', exact: true }), row.who).toHaveCount(row.run.length);
      if ((await runList.count()) > 0) {
        const runHome = await namesIn(runList, 'link');
        expect(agileIn(runHome), `${row.who}: Run's home`).toEqual(row.run);
        if (row.run.length) expect(runHome[0], row.who).toBe('Sprint');
      }
      // The sidebar shows Run's pages once Plan's have folded away.
      await expect.poll(async () => agileIn(await namesIn(mainNav(page), 'link')), { message: `${row.who}: sidebar under Run` }).toEqual(row.run);
    }
    // Search goes to the same pages and no others.
    await page.keyboard.press('Control+k');
    for (const [name, offered] of [['Backlog', row.plan], ['Sprint', row.run]] as const) {
      await searchField(page).fill(name);
      // What the words find has settled: a list, or the words that nothing was found.
      await expect(page.getByRole('listbox').or(page.getByText(`Nothing here mentions “${name}”`)).first(), row.who).toBeVisible();
      await expect(page.locator('[id^="palette-nav-"]').filter({ hasText: new RegExp(`^${name}`) }), `${row.who}: ${name} in search`).toHaveCount(offered.length);
    }
    await page.keyboard.press('Escape');
    // Run → Sprint's views, as each role is offered them; anyone not offered Sprint finds no page there.
    if (row.views.length) {
      await page.goto('/run/sprint');
      await expect(page.getByTestId('burndown-title'), row.who).toBeVisible();
      expect(await namesIn(page.getByRole('radiogroup', { name: 'Views' }), 'radio'), `${row.who}: views`).toEqual(row.views);
    }
    await page.context().close();
  }

  // The sponsor reads a past sprint's review and no retrospective; the team reads both.
  for (const [who, rows] of [['omar', ['Sprint review']], ['lina', ['Sprint review', 'Retrospective']]] as const) {
    const page = await open(browser, who, '/run/sprint/3');
    await expect(page.getByTestId('past-sprint-sentence'), who).toContainText('Sprint 3 closed with 17 of 20 points done.');
    const records = page.getByRole('list', { name: 'Records of this sprint' });
    for (const name of ['Sprint review', 'Retrospective']) await expect(records.getByText(name, { exact: true }), `${who}: ${name}`).toHaveCount((rows as readonly string[]).includes(name) ? 1 : 0);
    await page.context().close();
  }

  // On a tablet the rail's Plan, and on a phone the tab bar's Plan and Run, open homes that list them.
  const tablet = await open(browser, 'reem', '/plan/backlog', { tablet: true });
  await expect(heading(tablet, 'Backlog')).toBeVisible();
  await mainNav(tablet).getByRole('link', { name: 'Plan', exact: true }).click();
  await expect(tablet.getByRole('list', { name: 'Pages in Plan' }).getByRole('link', { name: 'Backlog', exact: true })).toBeVisible();
  expect(agileIn(await namesIn(tablet.getByRole('list', { name: 'Pages in Plan' }), 'link'))).toEqual(['Backlog']);
  await expect(mainNav(tablet).getByRole('link', { name: 'Sprint', exact: true })).toHaveCount(0);
  await tablet.context().close();
  const phone = await open(browser, 'omar', '/sponsor', { phone: true });
  await mainNav(phone).getByRole('link', { name: 'Plan', exact: true }).click();
  // Read once the project's details have come, as above.
  await expect(phone.getByRole('list', { name: 'Pages in Plan' }).getByRole('link', { name: 'Backlog', exact: true })).toBeVisible();
  expect(agileIn(await namesIn(phone.getByRole('list', { name: 'Pages in Plan' }), 'link'))).toEqual(['Backlog']);
  await mainNav(phone).getByRole('link', { name: 'Run', exact: true }).click();
  const runRows = await namesIn(phone.getByRole('list', { name: 'Pages in Run' }), 'link');
  expect(runRows[0]).toBe('Sprint');
  await phone.getByRole('list', { name: 'Pages in Run' }).getByRole('link', { name: 'Sprint', exact: true }).click();
  await expect(phone.getByRole('radio', { name: 'Stand-up' })).toHaveCount(0);
  await expect(phone.getByRole('radio', { name: 'Board' })).toBeVisible();
  await phone.context().close();
});

test('on a touch screen, the small controls of work in sprints take a fingertip: 44 by 44 on a phone and on a touch tablet', async ({ browser }) => {
  test.setTimeout(180_000);
  const fits = async (control: Locator) => {
    await control.scrollIntoViewIfNeeded();
    const box = (await control.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  };
  for (const device of [{ phone: true }, { tablet: true, touch: true }]) {
    // A backlog row's "⋯", the only way to reorder on a phone, and the estimate chips in its sheet.
    const backlog = await open(browser, 'yousef', '/plan/backlog', device);
    await fits(backlog.getByRole('button', { name: `Moves for ${BRANCH}` }));
    await backlog.getByRole('button', { name: named(BRANCH) }).first().click();
    const sheet = backlog.getByRole('dialog', { name: BRANCH });
    for (const chip of ['1 point', '3 points', '20 points', 'No estimate']) await fits(sheet.getByRole('button', { name: chip, exact: true }));
    await backlog.context().close();
    // The small text buttons: Board settings, the Done column's definition of done, and the review's "Choose who took part".
    const board = await open(browser, 'yousef', '/run/sprint?view=board', device);
    await fits(board.getByRole('button', { name: 'Board settings', exact: true }));
    if (!device.phone) await fits(board.getByRole('button', { name: 'Open the definition of done', exact: true }));
    await board.context().close();
    const review = await open(browser, 'yousef', '/run/sprint/3/review', device);
    await fits(review.getByRole('button', { name: 'Choose who took part', exact: true }));
    await review.context().close();
  }
});

test('F7: Yousef Karim adds, estimates and orders the backlog; Lina Farouk adds a bug and is offered no ordering', async ({ browser }) => {
  const page = await open(browser, 'yousef', '/today');
  await openFromSidebar(page, 'Plan', 'Backlog');
  await expect(heading(page, 'Backlog')).toBeVisible();
  await expect(page.getByTestId('backlog-sentence')).toContainText('20 of 37 items are not done yet. Release 1 is likely done by 22 April 2027 at the pace so far.');
  await expect(page.getByText('Release 1: 60 of 96 points', { exact: true })).toBeVisible();
  await expect(page.getByText('Release 2: 0 of 60 points', { exact: true })).toBeVisible();

  // A story at the top of "Not in a sprint".
  await page.getByRole('button', { name: 'Add an item', exact: true }).click();
  const add = page.getByRole('dialog', { name: 'Add an item' });
  await add.getByRole('textbox', { name: 'Name' }).fill(NEW_STORY);
  await add.getByRole('textbox', { name: 'Acceptance criteria' }).fill('The date shows under the medicine.');
  await add.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Added at the top of “Not in a sprint”.')).toBeVisible();
  const notInSprint = rowsOf(page, 'Not in a sprint');
  await expect(notInSprint.first()).toContainText(NEW_STORY);

  // Estimated at 3 by the team.
  await notInSprint.first().getByRole('button', { name: named(NEW_STORY) }).first().click();
  const sheet = page.getByRole('dialog', { name: NEW_STORY });
  await sheet.getByRole('button', { name: '3 points', exact: true }).click();
  await expect(sheet.getByText('Estimated 3 points by the team')).toBeVisible();
  await sheet.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(sheet).toBeHidden();
  await expect(notInSprint.first()).toContainText('3 points');

  // Moved with the "⋯" menu, so nothing needs dragging: down, then back to the top.
  await notInSprint.first().getByRole('button', { name: `Moves for ${NEW_STORY}` }).click();
  await page.getByRole('menuitem', { name: 'Move down', exact: true }).click();
  await expect(notInSprint.nth(1)).toContainText(NEW_STORY);
  await expect(notInSprint.first()).toContainText('Pay with a saved card');
  await notInSprint.nth(1).getByRole('button', { name: `Moves for ${NEW_STORY}` }).click();
  await page.getByRole('menuitem', { name: 'Move to the top', exact: true }).click();
  await expect(notInSprint.first()).toContainText(NEW_STORY);
  // With the keyboard, Alt with the down or up arrow moves the focused row.
  await notInSprint.first().getByRole('button', { name: named(NEW_STORY) }).first().focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(notInSprint.nth(1)).toContainText(NEW_STORY);
  await notInSprint.nth(1).getByRole('button', { name: named(NEW_STORY) }).first().focus();
  await page.keyboard.press('Alt+ArrowUp');
  await expect(notInSprint.first()).toContainText(NEW_STORY);
  // On a pointer, a row's grip drags it to another place: the second row dragged above the first.
  await dragTo(page, notInSprint.nth(1).getByTestId('drag-grip'), notInSprint.first(), 'top');
  await expect(notInSprint.first()).toContainText('Pay with a saved card');
  await expect(notInSprint.nth(1)).toContainText(NEW_STORY);
  await page.context().close();

  // Lina Farouk, a team member, adds a bug at the foot, and orders nothing.
  const lina = await open(browser, 'lina', '/plan/backlog');
  await expect(heading(lina, 'Backlog')).toBeVisible();
  await expect(lina.getByRole('button', { name: /^Moves for / })).toHaveCount(0);
  await lina.getByRole('button', { name: 'Add a bug', exact: true }).click();
  const bug = lina.getByRole('dialog', { name: 'Add a bug' });
  await expect(bug.getByRole('radio', { name: 'Story' })).toHaveCount(0);
  await bug.getByRole('textbox', { name: 'Name' }).fill('The reminder names the wrong medicine');
  await bug.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(lina.getByText('Added at the foot of the backlog.')).toBeVisible();
  await expect(rowsOf(lina, 'Not in a sprint').last()).toContainText('The reminder names the wrong medicine');
  // A direct call to reorder is refused.
  const page2 = await trpc<{ groups: { notInSprint: { id: string }[] } }>(lina.request, 'backlog.page', { projectId: project }, 'query');
  const refused = await lina.request.post('/trpc/backlog.move', {
    data: { json: { projectId: project, taskId: page2.groups.notInSprint.at(-1)!.id, move: 'top' } },
    headers: { 'x-almodeer-org': DEMO.org },
  });
  expect(refused.status()).toBe(403);
  await lina.context().close();
});

test('F8: Reem Khatib reads and orders what is shared with Wadi Ghaim Pharmacies, and asks for something new, which Layla adds to the backlog', async ({ browser }) => {
  const layla = await open(browser, 'layla', '/plan/backlog');
  const ranks = async () => {
    const p = await trpc<{ groups: { current: { items: { name: string; rank: string }[] } | null; notInSprint: { name: string; rank: string }[] } }>(layla.request, 'backlog.page', { projectId: project }, 'query');
    return new Map([...(p.groups.current?.items ?? []), ...p.groups.notInSprint].map((i) => [i.name, i.rank]));
  };
  const before = await ranks();

  const reem = await open(browser, 'reem', '/today');
  await openFromSidebar(reem, 'Plan', 'Backlog');
  await expect(heading(reem, 'Backlog')).toBeVisible();
  await expect(reem.getByText('The items shared with Wadi Ghaim Pharmacies, in their order.')).toBeVisible();
  await expect(reem.getByText(BRANCH, { exact: true })).toBeVisible();
  await expect(reem.getByText(PIPELINE, { exact: true })).toHaveCount(0);
  await expect(reem.getByText('Branch stock of each medicine', { exact: true })).toHaveCount(0);
  const shared = rowsOf(reem, 'Backlog');
  await expect(shared.filter({ hasText: 'Pay with a saved card' })).toContainText('5 points');

  // Two shared items change places among their own; the unshared build pipeline keeps its place.
  const view = await trpc<{ items: { name: string; status: string }[] }>(reem.request, 'backlog.shared', { projectId: project }, 'query');
  const lastName = view.items.filter((i) => i.status !== 'done').at(-1)!.name;
  await shared.last().getByRole('button', { name: `Moves for ${lastName}` }).click();
  await reem.getByRole('menuitem', { name: 'Move up', exact: true }).click();
  await expect(shared.nth((await shared.count()) - 2)).toContainText(lastName);
  const after = await ranks();
  expect(after.get(PIPELINE)).toBe(before.get(PIPELINE));

  // Something new, as a client request through the scope guard.
  await reem.getByRole('button', { name: 'Ask for something new', exact: true }).click();
  const ask = reem.getByRole('dialog', { name: 'Ask for something new' });
  await ask.getByRole('textbox', { name: 'What would you like?' }).fill(ASKED);
  await ask.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(reem.getByText('Sent. It is being looked at.')).toBeVisible();
  await expect(rowsOf(reem, 'Your requests').first()).toContainText('Being looked at');

  // Layla finds it in Changes, decides it in scope, and adds it to the backlog with one tap.
  const log = await trpc<{ log: { id: string; request: string; label: string }[] }>(layla.request, 'changes.list', { projectId: project }, 'query');
  const request = log.log.find((r) => r.request === ASKED)!;
  await layla.goto(`/plan/scope/changes/${request.id}`);
  await expect(heading(layla, ASKED)).toBeVisible();
  await layla.getByRole('button', { name: 'Decide', exact: true }).click();
  const decide = layla.getByRole('dialog', { name: `Decide: ${request.label}` });
  await decide.getByRole('radio', { name: /^Treat it as in scope/ }).click();
  await decide.getByRole('textbox', { name: 'Reason' }).fill('Clause 2.1 covers what the patient sees of a refill.');
  await decide.getByRole('button', { name: 'Decide', exact: true }).click();
  await expect(layla.getByText('Decided.')).toBeVisible();
  await layla.getByRole('button', { name: 'Add to the backlog', exact: true }).click();
  await expect(layla.getByText(`Added to the backlog: ${ASKED}`)).toBeVisible();

  await reem.reload();
  await expect(rowsOf(reem, 'Your requests').first()).toContainText('Added to the backlog');
  await expect(rowsOf(reem, 'Backlog').filter({ hasText: ASKED })).toHaveCount(1);

  // Nothing of the team's own, or unshared, reaches Reem by a direct call.
  const p = await trpc<{ groups: { notInSprint: { id: string; name: string }[] } }>(layla.request, 'backlog.page', { projectId: project }, 'query');
  const pipeline = p.groups.notInSprint.find((i) => i.name === PIPELINE)!;
  for (const [procedure, input] of [
    ['backlog.item', { projectId: project, taskId: pipeline.id }],
    ['backlog.page', { projectId: project }],
    ['sprints.current', { projectId: project }],
    ['sprints.board', { projectId: project }],
  ] as const) {
    const res = await reem.request.get(`/trpc/${procedure}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`, { headers: { 'x-almodeer-org': DEMO.org } });
    expect([403, 404], procedure).toContain(res.status());
  }
  await reem.context().close();
  await layla.context().close();
});

test('F12, the releases: done per sprint, and Release 1 likely done by 22 April 2027 at the pace so far, before its due date', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/backlog?view=releases');
  await expect(page.getByTestId('velocity-sentence')).toContainText('The last three sprints finished 13, 18 and 17 points: 16 on average.');
  await expect(page.getByText('Release 1 is likely done by 22 April 2027 at the pace so far, before its due date, 29 April 2027.')).toBeVisible();
  await expect(page.getByText('Release 2 is likely done by 3 June 2027 at the pace so far, before its due date, 1 July 2027.')).toBeVisible();
  await page.getByRole('link', { name: /^Release 1 Release 1 is likely/ }).click();
  await expect(heading(page, 'Release 1')).toBeVisible();
  await expect(page.getByTestId('release-1-title')).toHaveText('Release 1 is likely done by 22 April 2027 at the pace so far, before its due date, 29 April 2027.');
  await expect(page.getByTestId('release-1')).toContainText('60 of 96 points are done. It was planned for 8 April 2027.');
  // The release progress chart, with its values one tap away, and how the forecast is worked out.
  await expect(page.getByRole('img', { name: /^Release 1 is likely done by 22 April 2027/ })).toBeVisible();
  await page.getByRole('button', { name: 'How this forecast is worked out', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Done per sprint: 16 points.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Refill ordering' })).toBeVisible();
  // With work left in it, delivering is a secondary button, and its sheet says how many items are not finished and how many wait for the product owner, never their sum.
  await page.getByRole('button', { name: 'Mark Release 1 delivered', exact: true }).click();
  const deliver = page.getByRole('dialog', { name: 'Mark Release 1 delivered' });
  await expect(deliver.getByText(/^\d+ items are not finished and \d+ wait for the product owner\.$/)).toBeVisible();
  await deliver.getByRole('button', { name: 'Close', exact: true }).click();
  await page.context().close();
  // On a phone it is a labelled button on the page, never an icon alone in the navigation bar.
  const phone = await open(browser, 'layla', '/plan/backlog/releases/1', { phone: true });
  await expect(phone.getByRole('button', { name: 'Mark Release 1 delivered', exact: true })).toHaveText('Mark Release 1 delivered');
  await expect(phone.getByRole('banner').getByRole('button', { name: 'Mark Release 1 delivered' })).toHaveCount(0);
  await phone.context().close();
});

test('F9: the board’s limits warn and never refuse', async ({ browser }) => {
  const page = await open(browser, 'yousef', '/today');
  await openFromSidebar(page, 'Run', 'Sprint');
  await expect(page.getByTestId('sprint-sentence')).toContainText('9 points left with 2 working days to go.');
  await expect(page.getByTestId('sprint-sentence')).toContainText('A straight line from the start would leave 3.8 by now. 2 points were added after the start.');
  await page.getByRole('radio', { name: 'Board', exact: true }).click();
  const review = page.getByRole('region', { name: 'In review', exact: true });
  await expect(review.getByText('1 of 3', { exact: true })).toBeVisible();
  const moveTo = async (name: string, column: string) => {
    await page.getByRole('button', { name: `Moves for ${name}` }).click();
    await page.getByRole('menuitem', { name: `Move to ${column}`, exact: true }).click();
  };
  await moveTo(BRANCH, 'In review');
  await expect(review.getByText('2 of 3', { exact: true })).toBeVisible();
  await moveTo(HOURS, 'In review');
  await expect(review.getByText('At its limit: 3 of 3', { exact: true })).toBeVisible();
  // The reorder button is missing on a phone, so the story goes back from Done into review: asked once, never refused.
  await moveTo(REORDER, 'In review');
  const ask = page.getByRole('dialog', { name: 'In review already holds 3, its limit. Move it anyway?' });
  await ask.getByRole('button', { name: 'Move it', exact: true }).click();
  await expect(review.getByText('Over its limit: 4 of 3', { exact: true })).toBeVisible();
  // On a pointer a card's grip drags it to another column, which asks the same question past a limit: the reorder goes back to Done.
  await dragTo(page, review.getByRole('listitem').filter({ hasText: REORDER }).getByTestId('drag-grip'), page.getByRole('region', { name: 'Done', exact: true }), 'middle');
  await expect(review.getByText('At its limit: 3 of 3', { exact: true })).toBeVisible();
  await moveTo(REORDER, 'In review');
  await page.getByRole('dialog', { name: 'In review already holds 3, its limit. Move it anyway?' }).getByRole('button', { name: 'Move it', exact: true }).click();
  await expect(review.getByText('Over its limit: 4 of 3', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'Sprint', exact: true }).click();
  await expect(page.getByTestId('sprint-sentence')).toContainText('14 points left with 2 working days to go.');

  // Board settings: a column added after In progress, then removed, and a column holding items removed only with a column of their kind for them.
  await page.getByRole('radio', { name: 'Board', exact: true }).click();
  await page.getByRole('button', { name: 'Board settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Board settings' });
  await settings.getByRole('button', { name: 'Add a column', exact: true }).click();
  const add = settings.getByRole('group', { name: 'Add a column' });
  await add.getByRole('textbox', { name: 'Name' }).fill('Testing');
  await add.getByRole('radiogroup', { name: 'Place it after' }).getByRole('radio', { name: 'In progress' }).click();
  await add.getByRole('button', { name: 'Add a column', exact: true }).click();
  await expect(page.getByText('Testing is added.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Testing', exact: true })).toBeVisible();
  // To do holds the items not started and is the board's first column, so it offers no Remove; Testing holds none.
  await expect(settings.getByRole('button', { name: 'Remove To do', exact: true })).toHaveCount(0);
  await settings.getByRole('button', { name: 'Remove Testing', exact: true }).click();
  const remove = settings.getByRole('group', { name: 'Remove Testing' });
  await expect(remove.getByText('Testing holds no item, so nothing moves.')).toBeVisible();
  await remove.getByRole('button', { name: 'Remove the column', exact: true }).click();
  await expect(page.getByText('Testing is removed.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Testing', exact: true })).toHaveCount(0);
  // In review holds the four items moved into it; they would go to In progress, the other column of their kind.
  await settings.getByRole('button', { name: 'Remove In review', exact: true }).click();
  const busy = settings.getByRole('group', { name: 'Remove In review' });
  await expect(busy.getByText('In review holds 4 items. They move to the column chosen here before the column goes.')).toBeVisible();
  await expect(busy.getByRole('radiogroup', { name: 'Move its items to' }).getByRole('radio', { name: 'In progress' })).toHaveAttribute('aria-checked', 'true');
  await busy.getByRole('button', { name: 'Cancel', exact: true }).click();
  await settings.getByRole('button', { name: 'Close', exact: true }).first().click();
  await page.context().close();

  // On a phone, one column at a time from a switch that carries each count and limit.
  const phone = await open(browser, 'yousef', '/run/sprint?view=board', { phone: true });
  await expect(phone.getByRole('radio', { name: 'In review 4/3', exact: true })).toBeVisible();
  await phone.context().close();

  // The sponsor reads the board and moves nothing.
  const omar = await open(browser, 'omar', '/run/sprint?view=board');
  await expect(omar.getByText(REORDER, { exact: true }).first()).toBeVisible();
  await expect(omar.getByRole('button', { name: /^Moves for / })).toHaveCount(0);
  await expect(omar.getByRole('button', { name: 'Board settings', exact: true })).toHaveCount(0);
  await omar.context().close();
});

test('F11: closing Sprint 4 on Thursday 11 March 2027: the close sheet comes prepared, and done per sprint gains its fourth bar', async ({ browser }) => {
  test.setTimeout(240_000);
  const setup = await open(browser, 'yousef', '/run/sprint');
  await expect(setup.getByRole('button', { name: 'Close Sprint 4', exact: true })).toHaveCount(0);
  await moveDay(setup.request, '2027-03-11');
  await setup.context().close();
  try {
    // The close sheet passes the accessibility checks in both languages and appearances.
    for (const look of [['en', 'light'], ['ar', 'dark']] as const) {
      const page = await open(browser, 'yousef', '/run/sprint', { look: [look[0], look[1]] });
      const close = look[0] === 'ar' ? 'إغلاق الدورة 4' : 'Close Sprint 4';
      await page.getByRole('button', { name: close, exact: true }).first().click();
      await expect(page.getByRole('dialog', { name: close })).toBeVisible();
      await expectAccessible(page);
      await page.context().close();
    }

    const page = await open(browser, 'yousef', '/run/sprint');
    await page.getByRole('button', { name: 'Close Sprint 4', exact: true }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Close Sprint 4' });
    await expect(sheet.getByText('Closing records 7 of 21 points done.')).toBeVisible();
    await expect(sheet.getByText('Each goes to Sprint 5 unless you send it back.')).toBeVisible();
    for (const name of [BRANCH, HOURS, REORDER, 'Pharmacist approves or queries a refill']) {
      await expect(sheet.getByRole('radiogroup', { name: `“${name}” goes to` }).getByRole('radio', { name: 'Next sprint: Sprint 5' })).toHaveAttribute('aria-checked', 'true');
    }
    // Yousef sends the opening hours back to the backlog, to wait for the branches' hours from Wadi Ghaim.
    await sheet.getByRole('radiogroup', { name: `“${HOURS}” goes to` }).getByRole('radio', { name: 'Back to the backlog' }).click();
    await expect(sheet.getByText('Done, not answered by the product owner yet')).toBeVisible();
    await sheet.getByRole('button', { name: 'Close Sprint 4', exact: true }).click();
    await expect(page.getByText('Sprint 4 is closed.')).toBeVisible();
    await expect(page.getByText('Sprint 5 starts on 14 March 2027.')).toBeVisible();
    await expect(page.getByText('The last three sprints finished 18, 17 and 7 points: 14 on average.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Plan Sprint 5', exact: true }).first()).toBeVisible();

    // The backlog: the carried items in Sprint 5, each marked, and the opening hours back in "Not in a sprint".
    await page.goto('/plan/backlog');
    await expect(rowsOf(page, 'Sprint 5').filter({ hasText: BRANCH })).toContainText('Carried over from Sprint 4');
    await expect(rowsOf(page, 'Not in a sprint').filter({ hasText: HOURS })).toContainText('Carried over from Sprint 4');
    await page.context().close();
  } finally {
    const ctx = await browser.newContext();
    await moveDay(ctx.request, '2027-03-10');
    await ctx.close();
  }
});
