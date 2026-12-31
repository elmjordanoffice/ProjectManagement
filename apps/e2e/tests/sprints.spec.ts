import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { taskPanelWords } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { DEMO, drawn, expectAccessible, fromMenu, heading, mainNav, openFromSidebar, openSpace, presetLook, searchField, signInAs, trpc, USERS, expectPage, plansPageNames, plansPages, said as told } from './helpers';
import { onProject } from './new-projects';
import { doTo, listed, more, moveTo, opens, pull, rowsIn, said, spaced } from './agile-pages';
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
    { who: 'layla', at: '/plan/backlog', ready: (p) => expect(p.getByTestId('backlog-list')).toBeVisible() },
    { who: 'layla', at: '/plan/backlog?view=epics', ready: (p) => expect(p.getByRole('group', { name: 'Refill ordering', exact: true })).toBeVisible() },
    { who: 'layla', at: '/plan/backlog?view=releases', ready: (p) => expect(p.getByTestId('velocity')).toBeVisible() },
    {
      who: 'yousef',
      at: '/plan/backlog',
      ready: async (p) => {
        await expect(p.getByTestId('backlog-list')).toBeVisible();
        await opens(p, BRANCH).click();
        await expect(p.getByRole('dialog', { name: BRANCH })).toBeVisible();
        await expect(p.getByRole('dialog', { name: BRANCH }).getByRole('heading', { name: /^(Estimate|التقدير)$/ })).toBeVisible();
      },
    },
    { who: 'layla', at: '/plan/backlog/releases/1', ready: (p) => expect(p.getByTestId('release-days')).toBeVisible() },
    { who: 'yousef', at: '/run/sprint?view=sprint', ready: (p) => expect(p.getByRole('img').first()).toBeVisible() },
    { who: 'yousef', at: '/run/sprint', ready: (p) => expect(p.getByText(REORDER, { exact: true }).first()).toBeVisible() },
    { who: 'yousef', at: '/run/sprint/next', ready: (p) => expect(p.getByTestId('planning-summary')).toBeVisible() },
    { who: 'yousef', at: '/run/sprint/3', ready: (p) => expect(p.getByText(PIPELINE).or(p.getByRole('main').getByRole('listitem').first()).first()).toBeVisible() },
    { who: 'reem', at: '/plan/backlog', ready: (p) => expect(p.getByText(drawn(BRANCH), { exact: true })).toBeVisible() },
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
async function namesIn(region: Locator, role: 'link' | 'button'): Promise<string[]> {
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
  { who: 'layla', plan: ['Backlog'], run: ['Sprint'], views: ['Burndown', 'Board', 'Stand-up'] },
  { who: 'hana', plan: ['Backlog'], run: ['Sprint'], views: ['Burndown', 'Board', 'Stand-up'] },
  { who: 'yousef', plan: ['Backlog'], run: ['Sprint'], views: ['Burndown', 'Board', 'Stand-up'] },
  { who: 'lina', plan: ['Backlog'], run: ['Sprint'], views: ['Burndown', 'Board', 'Stand-up'] },
  { who: 'omar', plan: ['Backlog'], run: ['Sprint'], views: ['Burndown', 'Board'] },
  { who: 'reem', plan: ['Backlog'], run: [], views: [] },
  { who: 'faris', plan: [], run: [], views: [] },
];

test('F13: on Wadi Ghaim, the sidebar, each space’s home and search offer each role Backlog and Sprint as section 3.4 sets', async ({ browser }) => {
  test.setTimeout(300_000);
  for (const row of F13) {
    const page = await open(browser, row.who, '/plan');
    await expectPage(page, 'Plan', row.who);
    // Plan's own page lists Backlog beside the Schedule, and the sidebar lists the same under Plan, once the project's details have come.
    const planList = plansPages(page);
    await expect(planList.getByRole('link', { name: 'Team and roles', exact: true }), row.who).toBeVisible();
    await expect(planList.getByRole('link', { name: 'Backlog', exact: true }), row.who).toHaveCount(row.plan.length);
    const planHome = await plansPageNames(page);
    expect(agileIn(planHome), `${row.who}: Plan's home`).toEqual(row.plan);
    if (row.plan.length && planHome.includes('Schedule')) expect(planHome.indexOf('Backlog'), row.who).toBe(planHome.indexOf('Schedule') + 1);
    expect(agileIn(await namesIn(mainNav(page), 'link')), `${row.who}: sidebar under Plan`).toEqual(row.plan);
    // Run: a tile of its home opens Sprint, or, for a representative, Run is their Commitments and holds no Sprint.
    if ((await mainNav(page).getByRole('link', { name: 'Run', exact: true }).count()) > 0) {
      await openSpace(page, 'Run');
      // Run has opened before anything is read from it: for someone offered no Sprint there is nothing else to wait for.
      await expect(page, row.who).toHaveURL(/\/run/);
      await expect(mainNav(page).getByRole('link', { name: 'Sprint', exact: true }), row.who).toHaveCount(row.run.length);
      await expect(page.getByRole('main').getByRole('link', { name: 'Open Sprint', exact: true }), `${row.who}: Run's home`).toHaveCount(row.run.length);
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
      await expect(page.getByRole('heading', { level: 1, name: 'Sprint 4' }), row.who).toBeVisible();
      expect(await namesIn(page.getByRole('group', { name: 'How to see it' }), 'button'), `${row.who}: views`).toEqual(row.views.map((view) => drawn(view)));
    }
    await page.context().close();
  }

  // The sponsor reads a past sprint's review and no retrospective; the team reads both.
  for (const [who, rows] of [['omar', ['Review']], ['lina', ['Review', 'Retrospective']]] as const) {
    const page = await open(browser, who, '/run/sprint/3');
    await expect(page.getByRole('main').getByText(spaced('Closed with 17 of 20 points done')), who).toBeVisible();
    for (const name of ['Review', 'Retrospective']) await expect(page.getByRole('main').getByRole('link', { name, exact: true }), `${who}: ${name}`).toHaveCount((rows as readonly string[]).includes(name) ? 1 : 0);
    await page.context().close();
  }

  // On a tablet the rail's Plan, and on a phone the tab bar's Plan and Run, open homes that list them.
  const tablet = await open(browser, 'reem', '/plan/backlog', { tablet: true });
  await expect(heading(tablet, 'Backlog')).toBeVisible();
  await mainNav(tablet).getByRole('link', { name: 'Plan', exact: true }).click();
  await expect(plansPages(tablet).getByRole('link', { name: 'Backlog', exact: true })).toBeVisible();
  expect(agileIn(await plansPageNames(tablet))).toEqual(['Backlog']);
  await expect(mainNav(tablet).getByRole('link', { name: 'Sprint', exact: true })).toHaveCount(0);
  await tablet.context().close();
  const phone = await open(browser, 'omar', '/sponsor', { phone: true });
  await mainNav(phone).getByRole('link', { name: 'Plan', exact: true }).click();
  // Read once the project's details have come, as above.
  await expect(plansPages(phone).getByRole('link', { name: 'Backlog', exact: true })).toBeVisible();
  expect(agileIn(await plansPageNames(phone))).toEqual(['Backlog']);
  await mainNav(phone).getByRole('link', { name: 'Run', exact: true }).click();
  await phone.getByRole('main').getByRole('link', { name: 'Open Sprint', exact: true }).click();
  await expect(phone.getByRole('button', { name: drawn('Stand-up') })).toHaveCount(0);
  await expect(phone.getByRole('button', { name: 'Board' })).toBeVisible();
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
    // A backlog row's "⋯", the points in their square, and the numbers offered in the item's panel.
    const backlog = await open(browser, 'yousef', '/plan/backlog', device);
    await fits(backlog.getByRole('button', { name: `What to do with ${BRANCH}`, exact: true }));
    await fits(backlog.getByRole('button', { name: new RegExp(`^Estimate ${BRANCH}: `) }));
    await opens(backlog, BRANCH).click();
    const sheet = backlog.getByRole('dialog', { name: BRANCH });
    for (const chip of ['1 point', '3 points', '20 points', 'No estimate']) await fits(sheet.getByRole('button', { name: chip, exact: true }));
    await backlog.context().close();
    // The small text buttons: a card's own menu, what done means, and the review's details.
    const board = await open(browser, 'yousef', '/run/sprint?view=board', device);
    await fits(board.getByRole('main').getByRole('button', { name: 'More', exact: true }));
    if (device.phone) await board.getByRole('group', { name: 'Column' }).getByRole('button', { name: /^Done/ }).click();
    await fits(board.getByRole('button', { name: `Move ${REORDER}`, exact: true }));
    await fits(board.getByRole('button', { name: 'What done means', exact: true }));
    await board.context().close();
    const review = await open(browser, 'yousef', '/run/sprint/3/review', device);
    await fits(review.getByRole('button', { name: 'Details', exact: true }));
    await review.context().close();
  }
});

test('F7: Yousef Karim adds, estimates and orders the backlog; Lina Farouk adds a bug and is offered no ordering', async ({ browser }) => {
  const page = await open(browser, 'yousef', '/today');
  await openFromSidebar(page, 'Plan', 'Backlog');
  await expect(heading(page, 'Backlog')).toBeVisible();
  // Its count stands once, beside its name, and who sees it once, over the list.
  await expect(page.getByRole('main').getByText(spaced('20 not done'))).toHaveCount(1);
  await expect(page.getByRole('main').getByText('Seen by Wadi Ghaim Pharmacies, except where it says otherwise')).toHaveCount(1);
  for (const [release, points] of [['Release 1', '60 of 96 points done'], ['Release 2', '0 of 60 points done']] as const) await expect(listed(page, 'Releases').filter({ hasText: release })).toContainText(spaced(points));

  // A story at the top of "Not in a sprint", with what it has to do.
  await more(page, 'Add an item with its conditions');
  const add = page.getByRole('dialog', { name: 'Add an item' });
  await add.getByRole('textbox', { name: 'Name', exact: true }).fill(NEW_STORY);
  await add.getByRole('textbox', { name: 'What it has to do' }).fill('The date shows under the medicine.');
  await add.getByRole('button', { name: 'Add it', exact: true }).click();
  await expect(add).toHaveCount(0);
  await expect(said(page, `Added to the backlog: ${NEW_STORY}`)).toBeVisible();
  const notInSprint = rowsIn(page, 'Not in a sprint');
  await expect(notInSprint.first()).toContainText(NEW_STORY);

  // Estimated at 3 by the team, in the item's own panel.
  await opens(notInSprint.first(), NEW_STORY).click();
  const sheet = page.getByRole('dialog', { name: NEW_STORY });
  await expect(sheet.getByText('The date shows under the medicine.')).toBeVisible();
  await sheet.getByRole('button', { name: '3 points', exact: true }).click();
  await expect(sheet.getByRole('button', { name: '3 points', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(sheet).toBeHidden();
  await expect(notInSprint.first().getByRole('button', { name: `Estimate ${NEW_STORY}: 3 points`, exact: true })).toBeVisible();

  // Moved with its menu, so nothing needs dragging: down, then back to the top.
  await doTo(page, NEW_STORY, 'Move down');
  await expect(notInSprint.nth(1)).toContainText(NEW_STORY);
  await expect(notInSprint.first()).toContainText('Pay with a saved card');
  await doTo(page, NEW_STORY, 'Move to the top');
  await expect(notInSprint.first()).toContainText(NEW_STORY);
  // With the keyboard, Alt with the down or up arrow moves the row that has it.
  await opens(notInSprint.first(), NEW_STORY).focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(notInSprint.nth(1)).toContainText(NEW_STORY);
  await opens(notInSprint.nth(1), NEW_STORY).focus();
  await page.keyboard.press('Alt+ArrowUp');
  await expect(notInSprint.first()).toContainText(NEW_STORY);
  // With a pointer a row is pulled by its own face: the second one above the first.
  await pull(page, opens(notInSprint.nth(1), 'Pay with a saved card'), notInSprint.first(), 'top');
  await expect(notInSprint.first()).toContainText('Pay with a saved card');
  await expect(notInSprint.nth(1)).toContainText(NEW_STORY);
  // The change can be taken back where it is said.
  await page.getByRole('main').getByRole('button', { name: 'Undo', exact: true }).last().click();
  await expect(notInSprint.first()).toContainText(NEW_STORY);

  // Typed one after another: Enter keeps each, and the next can be typed at once.
  await page.getByRole('main').getByRole('button', { name: 'Add an item', exact: true }).first().click();
  const name = page.getByRole('textbox', { name: 'Name of the item' });
  await expect(name).toBeFocused();
  for (const typed of ['Send a receipt by email', 'Show the medicine’s leaflet']) {
    await name.fill(typed);
    await name.press('Enter');
    await expect(notInSprint.filter({ hasText: typed })).toHaveCount(1);
    await expect(name).toBeFocused();
    await expect(name).toHaveValue('');
  }
  await page.context().close();

  // Lina Farouk, a team member, adds a bug at the foot, and orders nothing.
  const lina = await open(browser, 'lina', '/plan/backlog');
  await expect(heading(lina, 'Backlog')).toBeVisible();
  await expect(rowsIn(lina, 'Not in a sprint').first()).toBeVisible();
  await expect(lina.getByRole('button', { name: /^What to do with / })).toHaveCount(0);
  await lina.getByRole('main').getByRole('button', { name: 'Add a bug', exact: true }).first().click();
  await expect(lina.getByRole('radio', { name: 'Story' })).toHaveCount(0);
  const wrong = lina.getByRole('textbox', { name: 'What goes wrong' });
  await wrong.fill('The reminder names the wrong medicine');
  await wrong.press('Enter');
  await expect(said(lina, 'Added: The reminder names the wrong medicine')).toBeVisible();
  await expect(rowsIn(lina, 'Not in a sprint').last()).toContainText('The reminder names the wrong medicine');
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
  await expect(reem.getByText('What Wadi Ghaim Pharmacies sees')).toBeVisible();
  await expect(reem.getByText(drawn(BRANCH), { exact: true })).toBeVisible();
  await expect(reem.getByText(PIPELINE, { exact: true })).toHaveCount(0);
  await expect(reem.getByText('Branch stock of each medicine', { exact: true })).toHaveCount(0);
  const shared = rowsIn(reem, 'In order');
  // Its points are read by the client's product owner: the square before its name.
  await expect(shared.filter({ hasText: 'Pay with a saved card' })).toContainText('5');

  // Two shared items change places among their own; the unshared build pipeline keeps its place.
  const view = await trpc<{ items: { name: string; status: string }[] }>(reem.request, 'backlog.shared', { projectId: project }, 'query');
  const lastName = view.items.filter((i) => i.status !== 'done').at(-1)!.name;
  await expect(shared.last()).toContainText(lastName);
  await doTo(reem, lastName, 'Move up');
  await expect(shared.nth((await shared.count()) - 2)).toContainText(lastName);
  const after = await ranks();
  expect(after.get(PIPELINE)).toBe(before.get(PIPELINE));

  // Something new, as a client request through the scope guard.
  await reem.getByRole('main').getByRole('button', { name: 'Ask for something new', exact: true }).click();
  const ask = reem.getByRole('dialog', { name: 'Ask for something new' });
  await ask.getByRole('textbox', { name: 'What would you like?' }).fill(ASKED);
  await ask.getByRole('button', { name: 'Send it', exact: true }).click();
  await expect(said(reem, 'Sent to the project manager')).toBeVisible();
  await expect(listed(reem, 'What you asked for').first()).toContainText('Being looked at');

  // Layla finds it in Changes, decides it in scope, and adds it to the backlog with one tap.
  const log = await trpc<{ log: { id: string; request: string; label: string }[] }>(layla.request, 'changes.list', { projectId: project }, 'query');
  const request = log.log.find((r) => r.request === ASKED)!;
  await layla.goto(`/plan/scope/changes/${request.id}`);
  await expect(layla.getByRole('heading', { level: 1, name: ASKED, exact: true })).toBeVisible();
  await layla.getByRole('button', { name: /^Treat it as in scope/ }).click();
  await layla.getByRole('textbox', { name: 'Why' }).fill('Clause 2.1 covers what the patient sees of a refill.');
  await layla.getByRole('button', { name: 'Record the answer', exact: true }).click();
  await expect(layla.getByRole('main').getByText('It is in the contract', { exact: true })).toBeVisible();
  await layla.getByRole('button', { name: 'Add to the backlog', exact: true }).click();
  await expect(layla.getByText(`Added to the backlog: ${ASKED}`)).toBeVisible();

  await reem.reload();
  await expect(listed(reem, 'What you asked for').first()).toContainText('In the backlog now');
  await expect(rowsIn(reem, 'In order').filter({ hasText: ASKED })).toHaveCount(1);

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
  // Both on one line of time, and heard whole.
  const releases = page.getByTestId('releases');
  await expect(releases.getByRole('img', { name: spaced('At the pace so far, Release 1 is likely done by 22 Apr, before its due date; Release 2 by 3 Jun.') })).toBeVisible();
  await expect(page.getByRole('img', { name: spaced('The last three sprints finished 13, 18 and 17 points: 16 on average.') })).toBeVisible();
  await expect(releases.getByText(spaced('at the pace so far'))).toBeVisible();
  await expect(releases.getByText(spaced('22 Apr, 7 days early'))).toBeVisible();
  await expect(releases.getByRole('link', { name: /^Release\s2\. 0 of 60\spoints done\. likely\s3\sJun, 28\sdays early\. due\s1\sJul/ })).toBeVisible();
  await releases.getByRole('link', { name: /^Release\s1\. 60 of 96\spoints done\. likely\s22\sApr, 7\sdays early\. due\s29\sApr/ }).click();
  await expect(heading(page, 'Release 1')).toBeVisible();
  await expect(page.getByTestId('release-days').getByText(spaced('likely 22 Apr, 7 days early'))).toBeVisible();
  const facts = page.getByRole('list', { name: 'Release 1', exact: true }).getByRole('listitem');
  await expect(facts.filter({ hasText: /^Done/ })).toContainText(spaced('60 of 96 points'));
  await expect(facts.filter({ hasText: /^Planned for/ })).toContainText(spaced('8 April, and likely 14 days after it'));
  // How it rises to what is planned, with its values one press away, and how the likely day is worked out.
  await expect(page.getByRole('img', { name: /^Release 1 is likely done by 22 April 2027/ })).toBeVisible();
  await page.getByRole('button', { name: 'How this is worked out', exact: true }).click();
  const how = page.getByRole('dialog');
  await expect(how.getByText(spaced('Done per sprint: 16 points.'))).toBeVisible();
  await how.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Refill ordering', exact: true })).toBeVisible();
  // Nothing is delivered before the contract's review rules are there: while they are on their way it says so, and a failure too, with a way to ask again.
  const deliver = page.getByRole('dialog', { name: 'Mark Release 1 delivered' });
  const mark = deliver.getByRole('button', { name: 'Mark Release 1 delivered', exact: true });
  const waits = async (why: string) => {
    await expect(mark).toHaveAccessibleDescription(spaced(why));
    await expect(mark).toHaveAttribute('aria-disabled', 'true');
    await expect(deliver.getByText('Nobody is owed this milestone', { exact: false })).toHaveCount(0);
  };
  let fail = () => {};
  const held = new Promise<void>((done) => (fail = done));
  const RULES = /\/trpc\/[^?]*releases\.deliverSheet/;
  await page.route(RULES, async (route) => {
    await held;
    await route.fulfill({ status: 503, json: { error: 'unavailable' } });
  });
  // With work left in it, delivering is an outlined button, and its panel says how many items are not finished and how many wait for the product owner, never their sum.
  await page.getByRole('main').getByRole('button', { name: 'Mark Release 1 delivered', exact: true }).click();
  await expect(deliver.getByText(/^\d+\sitems are not finished and \d+\swait for the product owner\.$/)).toBeVisible();
  await waits('The contract’s review rules are on their way.');
  fail();
  const again = deliver.getByRole('alert').getByRole('button', { name: 'Try again', exact: true });
  await expect(again).toBeVisible({ timeout: 20_000 });
  await waits('It waits for the contract’s review rules, which didn’t load.');
  // Where the contract gives a rule, none is chosen beforehand: the person picks one, or no review.
  await page.unroute(RULES);
  await page.route(RULES, async (route) => {
    const response = await route.fetch();
    const [sheet] = (await response.json()) as [{ result: { data: { json: { rules: { id: string; label: string }[] } } } }];
    sheet.result.data.json.rules = [{ id: '00000000-0000-7000-8000-000000000005', label: '5 working days' }];
    await route.fulfill({ response, json: [sheet] });
  });
  await again.click();
  const review = deliver.getByRole('radiogroup', { name: 'How long may they review it?' });
  await expect(review.getByRole('radio')).toHaveCount(2);
  await expect(review.getByRole('radio', { checked: true })).toHaveCount(0);
  await waits('Choose how long they may review it, or no review period.');
  await review.getByRole('radio', { name: 'No review period', exact: true }).click();
  await expect(mark).not.toHaveAttribute('aria-disabled', 'true');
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
  // It opens on the board, with how much is done over it, and how much of the sprint is left.
  const main = page.getByRole('main');
  await expect(main.getByText(spaced('12 of 21 points done, 2 working days to go'))).toBeVisible();
  await expect(main.getByText(spaced('28 Feb to 11 Mar'))).toBeVisible();
  // The burndown: what is left, how far that is from a steady pace, and what came in after the start.
  const views = page.getByRole('group', { name: 'How to see it' });
  await views.getByRole('button', { name: 'Burndown', exact: true }).click();
  await expect(page.getByRole('img', { name: /9\spoints/ }).first()).toBeVisible();
  await expect(main.getByText(spaced('9 left'))).toBeVisible();
  await expect(main.getByText(spaced('5 points behind a steady pace'))).toBeVisible();
  await expect(main.getByText(spaced('2 added'))).toBeVisible();
  await views.getByRole('button', { name: 'Board', exact: true }).click();
  // A press anywhere on a row of Done opens that row's own item.
  const paid = page.getByRole('region', { name: 'Done', exact: true }).getByRole('listitem').filter({ hasText: drawn('Pay on pick-up or online') });
  await paid.click({ position: { x: 20, y: 12 } });
  const own = page.getByRole('dialog', { name: 'Pay on pick-up or online' });
  await expect(own).toBeVisible();
  await own.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(own).toHaveCount(0);
  const review = page.getByRole('region', { name: 'In review', exact: true });
  await expect(review.getByText(spaced('1 of 3 allowed'))).toBeVisible();
  await moveTo(page, BRANCH, 'In review');
  await expect(review.getByText(spaced('2 of 3 allowed'))).toBeVisible();
  await moveTo(page, HOURS, 'In review');
  await expect(review.getByText(spaced('3 of 3, its limit'))).toBeVisible();
  // The reorder button is missing on a phone, so the story goes back from Done into review: asked once, never refused.
  const moveAnyway = async () => {
    const ask = page.getByRole('dialog', { name: 'In review is at its limit' });
    await expect(ask.getByText('In review already holds 3, its limit.')).toBeVisible();
    await ask.getByRole('button', { name: 'Move it anyway', exact: true }).click();
    await expect(review.getByText(spaced('4, over its limit of 3'))).toBeVisible();
  };
  await moveTo(page, REORDER, 'In review');
  await moveAnyway();
  // With a pointer a card is pulled by its own face to another column: the reorder goes back to Done.
  await pull(page, review.getByRole('listitem').filter({ hasText: REORDER }), page.getByRole('region', { name: 'Done', exact: true }), 'middle');
  await expect(review.getByText(spaced('3 of 3, its limit'))).toBeVisible();
  await moveTo(page, REORDER, 'In review');
  await moveAnyway();
  await views.getByRole('button', { name: 'Burndown', exact: true }).click();
  await expect(main.getByText(spaced('14 left'))).toBeVisible();

  // Columns and limits: a column added after In progress, then removed, and a column holding items removed only with a column of their kind for them.
  await views.getByRole('button', { name: 'Board', exact: true }).click();
  await more(page, 'Columns and limits');
  const columns = page.getByRole('dialog', { name: 'Columns and limits' });
  await columns.getByRole('button', { name: 'Add a column', exact: true }).click();
  const add = columns.getByRole('group', { name: 'Add a column' });
  await add.getByRole('textbox', { name: 'Name of the new column' }).fill('Testing');
  await expect(add.getByRole('button', { name: /^It stands after: In progress/ })).toBeVisible();
  await add.getByRole('button', { name: 'Add a column', exact: true }).click();
  await expect(columns.getByRole('group', { name: 'Testing', exact: true })).toBeVisible();
  await expect(page.locator('[role="region"][aria-label="Testing"]')).toHaveCount(1);
  // To do holds the items not started and is the board's first column, so it offers no Remove; Testing holds none.
  await expect(columns.getByRole('button', { name: 'Remove To do', exact: true })).toHaveCount(0);
  await columns.getByRole('button', { name: 'Remove Testing', exact: true }).click();
  const remove = columns.getByRole('group', { name: 'Remove Testing' });
  await expect(remove.getByText('It holds nothing, so nothing moves.')).toBeVisible();
  await remove.getByRole('button', { name: 'Remove Testing', exact: true }).click();
  await expect(columns.getByRole('group', { name: 'Testing', exact: true })).toHaveCount(0);
  await expect(page.locator('[role="region"][aria-label="Testing"]')).toHaveCount(0);
  // In review holds the four items moved into it; they would go to In progress, the other column of their kind.
  await columns.getByRole('button', { name: 'Remove In review', exact: true }).click();
  const busy = columns.getByRole('group', { name: 'Remove In review' });
  await expect(busy.getByText(spaced('Its 4 items go to the column you choose.'))).toBeVisible();
  await expect(busy.getByText('Its items go to In progress')).toBeVisible();
  await busy.getByRole('button', { name: 'Cancel', exact: true }).click();
  await columns.getByRole('button', { name: 'Close', exact: true }).first().click();
  await page.context().close();

  // On a phone, one column at a time from a switch that carries each count.
  const phone = await open(browser, 'yousef', '/run/sprint', { phone: true });
  await phone.getByRole('group', { name: 'Column' }).getByRole('button', { name: /^In review\b.*4/ }).click();
  await expect(phone.getByText(spaced('4, over its limit of 3'))).toBeVisible();
  await expect(phone.getByText(REORDER, { exact: true })).toBeVisible();
  await phone.context().close();

  // The sponsor reads the board and moves nothing.
  const omar = await open(browser, 'omar', '/run/sprint');
  await expect(omar.getByText(REORDER, { exact: true }).first()).toBeVisible();
  await expect(omar.getByRole('button', { name: /^Move / })).toHaveCount(0);
  await omar.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
  await expect(omar.getByRole('menuitem', { name: 'Past sprints' })).toBeVisible();
  await expect(omar.getByRole('menuitem', { name: 'Columns and limits' })).toHaveCount(0);
  await omar.context().close();
});

test('F11: closing Sprint 4 on Thursday 11 March 2027: closing comes prepared, and what each sprint finished gains its fourth bar', async ({ browser }) => {
  test.setTimeout(240_000);
  const setup = await open(browser, 'yousef', '/run/sprint');
  await expect(setup.getByRole('heading', { level: 1, name: 'Sprint 4' })).toBeVisible();
  await expect(setup.getByRole('button', { name: 'Close Sprint 4', exact: true })).toHaveCount(0);
  await moveDay(setup.request, '2027-03-11');
  await setup.context().close();
  try {
    // Its panel passes the accessibility checks in both languages and appearances.
    for (const look of [['en', 'light'], ['ar', 'dark']] as const) {
      const page = await open(browser, 'yousef', '/run/sprint', { look: [look[0], look[1]] });
      const close = look[0] === 'ar' ? 'إغلاق الدورة 4' : 'Close Sprint 4';
      await page.getByRole('button', { name: close, exact: true }).first().click();
      await expect(page.getByRole('dialog', { name: close }).getByRole('listitem').first()).toBeVisible();
      await expectAccessible(page);
      await page.context().close();
    }

    const page = await open(browser, 'yousef', '/run/sprint');
    await page.getByRole('button', { name: 'Close Sprint 4', exact: true }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Close Sprint 4' });
    await expect(sheet.getByText(spaced('Its close records 7 of 21 points done. 2 points were added on the way.'))).toBeVisible();
    await expect(sheet.getByRole('heading', { name: spaced('The 4 left open go to Sprint 5') })).toBeVisible();
    const going = sheet.getByRole('list', { name: 'Still open' }).getByRole('listitem');
    await expect(going).toHaveCount(4);
    for (const name of [BRANCH, HOURS, REORDER, 'Pharmacist approves or queries a refill']) await expect(going.filter({ hasText: drawn(name) })).toContainText(spaced('Goes to Sprint 5'));
    // Yousef sends the opening hours back to the backlog, to wait for the branches' hours from Wadi Ghaim.
    await sheet.getByRole('button', { name: `Send back to the backlog: ${HOURS}`, exact: true }).click();
    await expect(going.filter({ hasText: HOURS })).toContainText('Goes back to the backlog');
    await expect(sheet.getByText(/finished items? ha(s|ve) no answer from the product owner/)).toBeVisible();
    await sheet.getByRole('button', { name: 'Close Sprint 4', exact: true }).click();
    await expect(sheet).toHaveCount(0);
    // No sprint runs now, and the next one can start on its day.
    await expect(page.getByRole('heading', { name: 'No sprint is running' })).toBeVisible();
    await expect(page.getByText(spaced('Sprint 5 can start on 14 March.'))).toBeVisible();
    // The list of past sprints gives the count its closing panel gave, and so does the sprint's own page.
    await expect(page.getByText(spaced('Closed with 7 of 21 points done · 2 points were added on the way'))).toBeVisible();
    await expect(page.getByRole('img', { name: spaced('The last three sprints finished 18, 17 and 7 points: 14 on average.') })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: 'Plan Sprint 5', exact: true })).toBeVisible();

    // The backlog: the carried items in Sprint 5, each marked, and the opening hours back in "Not in a sprint".
    await page.goto('/run/sprint/4');
    await expect(page.getByRole('heading', { name: spaced('Closed with 7 of 21 points done') })).toBeVisible();
    await expect(page.getByText(spaced('2 points were added on the way'))).toBeVisible();
    await page.goto('/plan/backlog');
    await expect(rowsIn(page, 'Sprint 5').filter({ hasText: drawn(BRANCH) })).toContainText(spaced('from Sprint 4'));
    await expect(rowsIn(page, 'Not in a sprint').filter({ hasText: HOURS })).toContainText(spaced('from Sprint 4'));
    await page.context().close();
  } finally {
    const ctx = await browser.newContext();
    await moveDay(ctx.request, '2027-03-10');
    await ctx.close();
  }
});

test('work in no sprint, which the plan has no row of, opens as the backlog has it wherever it is named, stays so once it is given a sprint there, and opens as a task from then on', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/backlog');
  const { groups } = await trpc<{ groups: { notInSprint: { id: string; name: string }[] } }>(page.request, 'backlog.page', { projectId: project }, 'query');
  const item = groups.notInSprint.at(-1)!;
  const gone = taskPanelWords('en', '2027-03-10').gone;
  const panel = page.getByRole('dialog', { name: item.name });

  // A message, a search and an address all open it this way.
  await page.goto(`/run/tasks?task=${item.id}`);
  const sprint = panel.getByRole('button', { name: /^Sprint: / });
  await expect(sprint).toHaveAccessibleName('Sprint: Not in a sprint');
  await expect(panel.getByRole('button', { name: 'Open the task', exact: true })).toHaveCount(0);
  await expect(told(page, gone)).toHaveCount(0);

  await sprint.click();
  await fromMenu(page.getByRole('menuitemradio', { name: /^Sprint\s5/ }));
  await expect(sprint).toHaveAccessibleName(/^Sprint: Sprint\s5/);
  await panel.getByRole('button', { name: 'Open the task', exact: true }).click();
  await expect(panel.getByRole('combobox', { name: 'Write a comment' })).toBeVisible();
  await expect(sprint).toHaveCount(0);

  // One that is nowhere says so.
  await page.goto('/run/tasks?task=01a2309e-0000-7000-8000-000000000001');
  await expect(told(page, gone).first()).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.context().close();
});
