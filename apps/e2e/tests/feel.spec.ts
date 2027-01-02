import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { en, interpolate, isolate, scheduleWords } from '@almodeer/i18n';
import { DEMO, USERS, answerTo, drawn, expectAccessible, heading, holdReads, openFromSidebar, plansPages, projectButton, setLanguage, setLook, signInAs, startRegisters, trpc, viewOf } from './helpers';

/** How the app feels in the hand (docs/architecture.md section 7), on the demo as seeded. */

/** The offline copy as this browser holds it, or null. */
const keptCopy = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string | null>((resolve, reject) => {
        const open = indexedDB.open('almodeer', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('kv');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const got = open.result.transaction('kv').objectStore('kv').get('almodeer.cache');
          got.onsuccess = () => (open.result.close(), resolve((got.result as string | undefined) ?? null));
          got.onerror = () => reject(got.error);
        };
      }),
  );

/** What this device still keeps of whoever used it: nothing may be left but the few names that say nothing of anybody (`STAYS` in lib/local.ts). */
const leftOver = (page: Page) => page.evaluate((stays) => Object.keys(localStorage).filter((key) => !stays.includes(key.replace(/^almodeer\./, ''))), STAYS);
const STAYS = ['locale', 'appearance', 'sidebar', 'letters', 'lastWayIn', 'justSignedIn', 'signOutOwed', 'sessionEnded'];

/** Today is there: its largest words are what needs the reader, so its name is the tab's. */
async function onToday(page: Page) {
  await expect(page).toHaveTitle(/^Today/);
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: /^Layla Haddad/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
}

test.describe('signing out', () => {
  test('every open tab goes to sign-in, and none of them puts the kept pages back', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/today');
    await onToday(page);
    const other = await page.context().newPage();
    // Two pages, so that there is one of theirs to go back to.
    await other.goto('/today');
    await onToday(other);
    await other.goto('/plan/schedule');
    await expect(other).toHaveTitle(/^Schedule/);
    await expect.poll(() => keptCopy(other), { timeout: 15_000 }).toContain('Qamar patient portal');
    // A letter to the client that is being written, as every version of the app has kept one.
    await other.evaluate((project) => {
      const person = localStorage.getItem('almodeer.cacheOwner');
      localStorage.setItem(`almodeer.kept.${person}.${project}.letter.questions`, JSON.stringify({ about: 'q1', to: 'salma', subject: 'Questions', words: 'Dear Salma', sentOn: null }));
      localStorage.setItem(`almodeer.letter.${project}.questions`, JSON.stringify({ words: 'Dear Salma' }));
    }, DEMO.project);

    await signOut(page);
    await expect(page.getByRole('heading', { name: 'Every project needs a manager' })).toBeVisible();
    // Nobody touches the other tab.
    await expect(other.getByRole('heading', { name: 'Every project needs a manager' })).toBeVisible();
    await expect(other).toHaveURL(/\/sign-in$/);
    // The copy is written up to a second after an answer changes, so it is given longer than that to come back.
    await other.waitForTimeout(2500);
    expect((await keptCopy(other)) ?? '').not.toContain('Qamar patient portal');
    expect(await leftOver(other)).toEqual([]);
    // Back shows nothing of theirs either.
    await other.goBack();
    await expect(other.getByRole('heading', { name: 'Every project needs a manager' })).toBeVisible();
    await expect(other.getByText('Qamar patient portal')).toHaveCount(0);
  });

  test('without a connection this device forgets them at once, says what is still to come, and finishes it when it is online', async ({ page, context }) => {
    await signInAs(page, USERS.layla.email, '/today');
    await onToday(page);
    await expect.poll(() => keptCopy(page), { timeout: 15_000 }).toContain('Qamar patient portal');
    await context.setOffline(true);
    await signOut(page);
    await expect(page.getByRole('status').getByText('signing out finishes when it is online again')).toBeVisible();
    await expect(page.getByText('Qamar patient portal')).toHaveCount(0);
    expect((await keptCopy(page)) ?? '').not.toContain('Qamar patient portal');
    await expectAccessible(page);

    await context.setOffline(false);
    await expect(page.getByRole('heading', { name: 'Every project needs a manager' })).toBeVisible();
    // The session is gone from the server too, not only from this device.
    await expect.poll(async () => (await page.request.get('/api/auth/get-session')).json()).toBeNull();
    await page.goto('/today');
    await expect(page.getByRole('heading', { name: 'Every project needs a manager' })).toBeVisible();
  });
});

test.describe('an answer given without a connection', () => {
  const SURE = { name: 'How sure are you?' };
  type Said = { kind: string; confidence: string; personName: string; id: string };
  const handbook = async (page: Page) => (await trpc<{ tasks: { id: string; name: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((t) => t.name === HANDBOOK)!.id;
  /** What Yousef has answered on the handbook, newest last, as the server keeps it. */
  const recorded = async (page: Page) =>
    (await trpc<{ items: Said[] }>(page.request, 'tasks.activity', { taskId: await handbook(page) }, 'query')).items.filter((i) => i.kind === 'checkin' && i.personName === USERS.yousef.name).map((i) => i.confidence);
  const waits = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('.waiting.')));

  /** Yousef has the handbook open, loses the connection, and says that it is at risk. */
  async function atRiskOffline(page: Page) {
    await signInAs(page, USERS.yousef.email, null);
    await page.goto(`/run/tasks?view=mine&task=${await handbook(page)}`);
    const panel = page.getByRole('dialog', { name: HANDBOOK });
    const answers = panel.getByRole('group', SURE);
    await expect(answers).toBeVisible();
    await page.context().setOffline(true);
    await answers.getByRole('button', { name: /^At risk / }).click();
    await expect(answers.getByRole('button', { name: /^At risk / })).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.getByText('Goes when you’re online again')).toBeVisible();
    // It isn't said to be saved.
    await expect(panel.getByText('Saved today')).toHaveCount(0);
    return panel;
  }

  test('goes after the page was closed and opened again, once', async ({ page }) => {
    await atRiskOffline(page);
    const before = await recorded(page);
    await page.goto('about:blank');
    await page.context().setOffline(false);
    await page.goto('/today');
    await expect.poll(() => recorded(page)).toEqual([...before, 'at_risk']);
    await expect.poll(() => waits(page)).toEqual([]);
    await page.reload();
    await onToday(page);
    await page.waitForTimeout(1500);
    expect(await recorded(page)).toEqual([...before, 'at_risk']);
  });

  test('that came too late is said wherever the person is by then, with why, what was answered, and the way to be done with it', async ({ page }) => {
    await atRiskOffline(page);
    const before = await recorded(page);
    // From their other device, a moment later.
    const { people } = await trpc<{ people: { id: string; name: string }[] }>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
    await trpc(page.request, 'commitments.checkIn', { projectId: DEMO.project, taskId: await handbook(page), personId: people.find((p) => p.name === USERS.yousef.name)!.id, confidence: 'sure' }, 'mutation');
    await page.goto('about:blank');
    await page.context().setOffline(false);
    await page.goto('/today');
    await expect(page.getByText(interpolate(en.waiting.refused, { task: isolate(HANDBOOK) }))).toBeVisible();
    await page.getByRole('button', { name: 'See why' }).click();
    const panel = page.getByRole('dialog', { name: HANDBOOK });
    const why = panel.getByRole('alert').filter({ hasText: 'Something newer had been recorded by the time it went.' });
    await expect(why).toBeVisible();
    await expect(panel.getByText('At risk', { exact: true }).last()).toBeVisible();
    await expect(panel.getByRole('group', SURE).getByRole('button', { name: /^Sure / })).toHaveAttribute('aria-pressed', 'true');
    await expectAccessible(page);
    expect(await recorded(page)).toEqual([...before, 'sure']);
    await panel.getByRole('button', { name: 'Let it go' }).click();
    await expect(why).toHaveCount(0);
    expect(await waits(page)).toEqual([]);
  });

  test('is lost by signing out, which says so before', async ({ page }) => {
    const panel = await atRiskOffline(page);
    expect(await waits(page)).toHaveLength(1);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await page.getByRole('button', { name: new RegExp(`^${USERS.yousef.name}`) }).click();
    const out = page.getByRole('menuitem', { name: /^Sign out/ });
    await expect(out).toContainText('An answer you gave offline hasn’t gone yet. Signing out loses it.');
    await out.click();
    await expect(page.getByRole('status').getByText('signing out finishes when it is online again')).toBeVisible();
    expect(await waits(page)).toEqual([]);
    await page.context().setOffline(false);
    await expect(page.getByRole('heading', { name: 'Every project needs a manager' })).toBeVisible();
  });
});

test('a session that ran out says so at sign-in, and gives the page and the words back to the same person alone', async ({ page }) => {
  await page.clock.install();
  await signInAs(page, USERS.layla.email, null);
  const { tasks } = await trpc<{ tasks: { id: string; name: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
  const at = '/run/tasks?view=list';
  const address = `${at}&task=${tasks.find((t) => t.name === HANDBOOK)!.id}`;
  const words = 'Dana has the files';
  const comment = page.getByRole('dialog', { name: HANDBOOK }).getByRole('combobox', { name: 'Write a comment' });
  const runsOut = async () => {
    await comment.fill(words);
    await page.context().clearCookies();
    await page.clock.fastForward(60_000);
    await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByRole('heading', { name: 'You’ve been signed out' })).toBeVisible();
    await expect(page.getByText('Sign in again to carry on from the same page. What you wrote and hadn’t sent is kept for you.')).toBeVisible();
    await expect(page.getByText('Qamar patient portal')).toHaveCount(0);
    // The comment she hasn't sent, named for her, and nothing else.
    expect((await leftOver(page)).map((key) => key.replace(/[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}/g, 'id'))).toEqual(['almodeer.kept.id.id.id.draft.comment.id']);
  };
  await page.goto(address);
  await runsOut();
  await expectAccessible(page);
  await page.getByRole('button', { name: /^Layla Haddad/ }).click();
  // The task that stood open over the page is open again, with the words in it.
  await expect(comment).toBeVisible();
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(at);
  await expect(comment).toHaveValue(words);

  await runsOut();
  await page.getByRole('button', { name: /^Yousef Karim/ }).click();
  await onToday(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto(address);
  await expect(comment).toHaveValue('');
});

test('a tab stays on the project it was opened on when another tab chooses another one, and a tab opened after that begins there', async ({ page, context }) => {
  // The demo has one project. The list the app reads gets a second one, with nothing in it.
  const other = { id: '01a2309e-0000-7000-8000-000000000001', name: 'Harbour gates' };
  await context.route(
    (url) => url.pathname.startsWith('/trpc/') && url.pathname.includes('projects.list'),
    async (route) => {
      const response = await route.fetch();
      const answers = (await response.json()) as { result?: { data: { json: { id: string; name: string }[] } } }[];
      const list = answers[new URL(route.request().url()).pathname.slice('/trpc/'.length).split(',').indexOf('projects.list')]!.result!.data.json;
      list.push({ ...list[0]!, ...other });
      await route.fulfill({ response, json: answers });
    },
  );
  await page.clock.install();
  await signInAs(page, USERS.layla.email, '/plan');
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();
  const second = await context.newPage();
  await second.goto('/plan');
  await projectButton(second, 'Qamar patient portal').click();
  await second.getByRole('menuitemradio', { name: new RegExp(`^${other.name}`) }).click();
  await expect(projectButton(second, other.name)).toBeVisible();

  // Coming back to the first tab after a while has the account read again, and everything drawn anew.
  const read = page.waitForResponse((r) => r.url().includes('me.get'));
  await page.clock.fastForward(60_000);
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await read;
  await openFromSidebar(page, 'Plan', 'Schedule');
  await expect(heading(page, 'Schedule')).toBeVisible();
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();
  await expect(projectButton(page, other.name)).toHaveCount(0);

  // Nor does it change projects when the app loads itself again for a new version, whose parts have other names.
  let replaced = true;
  await page.route(/\/commitments-[0-9a-f]+\.js/, (route) => (replaced ? route.fulfill({ status: 404, contentType: 'text/plain; charset=UTF-8', headers: { 'cache-control': 'no-store' }, body: 'Not found' }) : route.continue()));
  page.on('request', (request) => void (request.isNavigationRequest() && request.frame() === page.mainFrame() && (replaced = false)));
  await openFromSidebar(page, 'Run', 'Commitments');
  await expect.poll(() => replaced).toBe(false);
  await expect(heading(page, 'Commitments')).toBeVisible();
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();

  const third = await context.newPage();
  await third.goto('/plan');
  await expect(projectButton(third, other.name)).toBeVisible();
});

/** Holds the server's answers to one kind of change until they are let go, and counts how many have come. */
async function held(page: Page, path: string, answer?: (route: Route) => Promise<void>) {
  const gate = { sent: 0, answered: 0, open: () => {} };
  const opened = new Promise<void>((resolve) => (gate.open = resolve));
  await page.route(
    (url) => url.pathname.startsWith('/trpc/') && url.pathname.includes(path),
    async (route) => {
      gate.sent += 1;
      await opened;
      if (answer) await answer(route);
      const said = answer ? null : await route.fetch();
      gate.answered += 1;
      if (said) await route.fulfill({ response: said });
    },
  );
  return gate;
}

/**
 * Every change made on the page has its answer: the app wouldn't have the browser ask before it goes. A page that a test closes
 * sooner takes the last of them with it, and leaves the plan otherwise than it was found.
 */
const landed = (page: Page) => page.waitForFunction(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
test.afterEach(async ({ page, context }, { status, expectedStatus }) => {
  if (status === expectedStatus && !page.isClosed()) await landed(page);
  // What a page still reads as its test ends has nowhere to go once the browser is closed.
  for (const open of [context, ...context.pages()]) await open.unrouteAll({ behavior: 'ignoreErrors' });
});

const refusal = (code: string, status: number) => (route: Route) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify([{ error: { json: { message: code, code: -32009, data: { code: code.toUpperCase(), httpStatus: status, path: 'tasks.updateProgress' } } } }]) });

const HANDBOOK = 'Write the operations handbook';
const circle = (page: Page, name: string) => page.getByRole('checkbox', { name: `Done: ${name}`, exact: true });

/** Tasks as a list, with its last phase open. */
async function openList(page: Page, name = HANDBOOK) {
  await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
  await expect(heading(page, 'Tasks')).toBeVisible();
  const phase = page.getByRole('button', { name: /^Training and go-\u2060?live/ });
  if (!(await circle(page, name).isVisible())) await phase.click();
  await expect(circle(page, name)).toBeVisible();
}

test.describe('a tick', () => {
  test('is drawn before the server has answered, says it is being saved only once that takes long, and is undone the same way', async ({ page }) => {
    await openList(page);
    const save = await held(page, 'tasks.updateProgress');
    await circle(page, HANDBOOK).click();
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText(`${HANDBOOK} is done`, { exact: true }).first()).toBeVisible();
    expect(save.answered).toBe(0);
    await expect(page.getByRole('status').getByText('Saving', { exact: true })).toBeVisible();

    // Undo doesn't wait for the change it undoes.
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'false');
    expect(save.answered).toBe(0);
    save.open();
    await expect.poll(() => save.answered).toBe(2);
    await expect(page.getByText('Saving', { exact: true })).toHaveCount(0);
    await page.reload();
    await expect(heading(page, 'Tasks')).toBeVisible();
    if (!(await circle(page, HANDBOOK).isVisible())) await page.getByRole('button', { name: /^Training and go-\u2060?live/ }).click();
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'false');
  });

  test('made ten times in a row is at most two requests, and the last press stands', async ({ page }) => {
    await openList(page);
    const save = await held(page, 'tasks.updateProgress');
    for (let i = 0; i < 11; i++) await circle(page, HANDBOOK).click();
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'true');
    save.open();
    await expect.poll(() => save.answered).toBe(2);
    await page.waitForTimeout(1500);
    expect(save.sent).toBe(2);
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'true');
    // Put back as it was, by the keyboard this time.
    await page.keyboard.press('ControlOrMeta+z');
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByText(`Undone: ${HANDBOOK} is done`).first()).toBeVisible();
    await expect.poll(() => save.answered).toBe(3);
  });

  test('is not lost without a word when the page is closed before the server has answered: the browser asks first', async ({ page }) => {
    await openList(page);
    const save = await held(page, 'tasks.updateProgress');
    await circle(page, HANDBOOK).click();
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'true');
    const asks = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const asked = await asks;
    expect(asked.type()).toBe('beforeunload');
    await asked.dismiss();
    // Undone again, which waits for its turn behind the first.
    await circle(page, HANDBOOK).click();
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'false');
    save.open();
    await landed(page);
    expect([save.sent, save.answered]).toEqual([2, 2]);
    // Nothing is on its way any more, so nobody is asked.
    page.on('dialog', (dialog) => void dialog.dismiss());
    const closed = page.waitForEvent('close');
    await page.close({ runBeforeUnload: true });
    await closed;
  });

  for (const [what, answer, words] of [
    ['the server refuses it', refusal('notAllowed', 403), 'Only the project manager and co-manager change the plan.'],
    ['someone else changed it', refusal('changedElsewhere', 409), 'Someone changed this a moment ago. The plan now shows the latest.'],
    ['no answer comes', (route: Route) => route.abort('connectionreset'), 'No answer came back.'],
  ] as const) {
    test(`goes back in view when ${what}, with the reason where it was said`, async ({ page }) => {
      await openList(page);
      const save = await held(page, 'tasks.updateProgress', answer);
      await circle(page, HANDBOOK).click();
      await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'true');
      save.open();
      await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'false');
      await expect(page.getByRole('alert').getByText(drawn(words))).toBeVisible();
      await expect(page.getByText(`${HANDBOOK} is done`, { exact: true })).toHaveCount(0);
      // What was refused is no step to undo.
      await page.keyboard.press('ControlOrMeta+z');
      await expect(page.getByText('Nothing to undo.').first()).toBeVisible();
    });
  }
});

test('Ctrl+Z on another page changes nothing out of sight: it says where the last change was, and undoes it from there when asked', async ({ page }) => {
  await openList(page);
  const save = await held(page, 'tasks.updateProgress');
  save.open();
  await circle(page, HANDBOOK).click();
  await expect.poll(() => save.answered).toBe(1);
  await page.getByRole('navigation').getByRole('link', { name: 'Plan', exact: true }).click();
  await page.getByRole('navigation').getByRole('list', { name: 'Pages in Plan' }).getByRole('link', { name: 'Schedule', exact: true }).click();
  await expect(heading(page, 'Schedule')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.getByText('Your last change was on Tasks.')).toBeVisible();
  await page.waitForTimeout(500);
  expect(save.sent).toBe(1);
  await page.getByRole('button', { name: 'Undo it' }).click();
  await expect(page.getByText(`Undone: ${HANDBOOK} is done`).first()).toBeVisible();
  await expect.poll(() => save.answered).toBe(2);
});

test('Undo pressed twice takes both changes back while the pages are still being read again, and what was read between them never comes over it', async ({ page }) => {
  await openList(page);
  const givenTo = async () => {
    const { tasks } = await trpc<{ tasks: { name: string; assignees: { personId: string }[] }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
    return tasks.find(({ name }) => name === HANDBOOK)!.assignees.length;
  };
  const before = await givenTo();
  await page.getByRole('main').getByRole('button', { name: HANDBOOK, exact: true }).click();
  await page.getByRole('dialog', { name: HANDBOOK }).getByRole('button', { name: /Press to change who does it/ }).click();
  const who = page.getByRole('dialog', { name: 'Who does it' });
  await who.getByRole('button', { name: /^Someone else/ }).click();
  const doIt = who.getByRole('list', { name: 'Does it now' });
  for (const name of ['Tariq Habib', 'Sami Odeh']) {
    await who.getByRole('button', { name: `Give it to ${name}` }).click();
    await expect(doIt.getByRole('button', { name: `Take ${name} off it` })).toBeVisible();
  }
  await expect.poll(givenTo).toBe(before + 2);
  await landed(page);

  // The server reads at once, and nothing of what it read arrives.
  let arrive = () => {};
  const arrives = new Promise<void>((resolve) => (arrive = resolve));
  let read = 0;
  await page.route(
    (url) => url.pathname.startsWith('/trpc/') && !url.pathname.includes('plan.assign'),
    async (route) => {
      const response = await route.fetch();
      if (route.request().url().includes('plan.get')) read += 1;
      await arrives;
      await route.fulfill({ response });
    },
  );
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(givenTo).toBe(before + 1);
  await expect.poll(() => read).toBeGreaterThan(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(givenTo).toBe(before);
  arrive();
  await page.getByRole('main').getByRole('button', { name: HANDBOOK, exact: true }).click();
  await page.getByRole('dialog', { name: HANDBOOK }).getByRole('button', { name: /Press to change who does it/ }).click();
  await expect(doIt.getByRole('listitem')).toHaveCount(before);
  await page.waitForTimeout(1000);
  await expect(doIt.getByRole('listitem')).toHaveCount(before);
});

test('the shortcuts work on an Arabic keyboard, whose keys type other letters', async ({ page }) => {
  await openList(page);
  const press = (key: string, code: string, shiftKey = false) =>
    page.evaluate((init) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { ...init, ctrlKey: true, bubbles: true, cancelable: true })), { key, code, shiftKey });
  await circle(page, HANDBOOK).click();
  await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'true');
  await press('ئ', 'KeyZ');
  await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'false');
  await press('~', 'KeyZ', true);
  await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'true');
  await press('ئ', 'KeyZ');
  await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'false');
  await press('ن', 'KeyK');
  await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
});

const HYPERCARE = 'Hypercare support';
const HANDOVER = 'Hand over and close the project';
const row = (page: Page, name: string) => page.locator('[data-line]').filter({ hasText: name });
/** Where a bar stands on the page, with whatever the hand or a movement has given it. */
const barAt = async (page: Page, name: string) => {
  const { x, width } = (await row(page, name).locator('[data-hand="bar"]').boundingBox())!;
  return { x, width };
};
/** Where a bar's own days are drawn, without the marks round it: where those that follow the hand go to. */
const daysAt = async (page: Page, name: string) => (await row(page, name).locator('[data-grip^="bar:"]').boundingBox())!;
/** Points to a day with the weeks in sight. */
const DAY = 13;

/** The Schedule with its weeks in sight, and the last phase's bars in it. */
async function openWeeks(page: Page, locale: 'en' | 'ar' = 'en') {
  const words = { en: scheduleWords('en', '2027-03-10'), ar: scheduleWords('ar', '2027-03-10') };
  const shows = (at: 'en' | 'ar') => page.getByRole('button', { name: `${words[at].zoomSaid}: ` });
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await shows('en').click();
  await page.getByRole('menuitemradio', { name: words.en.zoom.weeks, exact: true }).click();
  await setLanguage(page.request, locale);
  await page.reload();
  await expect(shows(locale)).toHaveText(words[locale].zoom.weeks);
  const grip = row(page, HYPERCARE).locator('[data-grip^="bar:"]');
  await grip.scrollIntoViewIfNeeded();
  await expect.poll(async () => near(await barAt(page, HYPERCARE), await barAt(page, HYPERCARE))).toBe(true);
  return grip;
}
const near = (a: { x: number }, b: { x: number }, by = 1) => Math.abs(a.x - b.x) <= by;

/** Takes a bar by its middle and brings it along, a frame at a time, with the bar under the pointer all the way. */
async function pull(page: Page, grip: Locator, by: number) {
  const { x, y, width, height } = (await grip.boundingBox())!;
  const [from, at] = [x + width / 2, y + height / 2];
  const was = await barAt(page, HYPERCARE);
  await page.mouse.move(from, at);
  await page.mouse.down();
  for (let i = 1; i <= 6; i += 1) {
    await page.mouse.move(from + (by * i) / 6, at);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(Math.abs((await barAt(page, HYPERCARE)).x - was.x - (by * i) / 6)).toBeLessThanOrEqual(1);
  }
  return was;
}

/** Notes in every frame, from the moment the hand lets go, how many points each bar is from where it was put. What it gives stops that, and says what was wrong and when. */
async function letGo(page: Page, put: readonly { name: string; part: '[data-hand="bar"]' | '[data-grip^="bar:"]'; at: number }[]) {
  await page.evaluate((put) => {
    const frames: { ms: number; off: number[] }[] = [];
    const own = window as unknown as { frames: typeof frames };
    own.frames = frames;
    let from = 0;
    window.addEventListener('pointerup', (e) => (from = e.timeStamp), { capture: true, once: true });
    const look = () => {
      if (own.frames !== frames) return;
      if (from) {
        const lines = [...document.querySelectorAll('[data-line]')];
        frames.push({ ms: performance.now() - from, off: put.map(({ name, part, at }) => (lines.find((line) => line.textContent!.includes(name))?.querySelector(part)?.getBoundingClientRect().x ?? Infinity) - at) });
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, put);
  await page.mouse.up();
  return async () => {
    const frames = await page.evaluate(() => {
      const own = window as unknown as { frames: { ms: number; off: number[] }[] };
      const noted = own.frames;
      own.frames = [];
      return noted;
    });
    const wrong = put.flatMap(({ name }, i) => {
      const way = frames.map(({ ms, off }) => ({ ms, off: off[i]! }));
      // The nearest it has been to its day: nothing takes it away from there again, however long its way takes on a slow machine.
      let nearest = Infinity;
      const back = way.find(({ off }) => {
        if (Math.abs(off) > nearest + 1) return true;
        nearest = Math.min(nearest, Math.abs(off));
        return false;
      });
      const last = way.at(-1);
      const said = (one: { ms: number; off: number }) => `${one.off.toFixed(1)} points from its day ${Math.round(one.ms)} ms after it was let go`;
      if (back) return [`${name} had been ${nearest.toFixed(1)} points from its day and was ${said(back)}`];
      return last && Math.abs(last.off) <= 1 ? [] : [last ? `${name} was still ${said(last)}` : `${name} wasn’t seen after it was let go`];
    });
    return { wrong, frames: frames.length };
  };
}

test.describe('a bar on the Schedule', () => {
  // The language is the account's own, so whoever comes next would find Arabic.
  test.afterEach(({ page }) => setLanguage(page.request, 'en'));
  test('is under the pointer all the way, takes along what follows, and stays where it is put while the plan is worked out', async ({ page }) => {
    const grip = await openWeeks(page);
    const save = await held(page, 'plan.updateTask');
    const handover = await daysAt(page, HANDOVER);
    // Seven days and a little over: it lands on the day itself.
    const was = await pull(page, grip, 7 * DAY + 5);
    await expect.poll(async () => near(await daysAt(page, HANDOVER), { x: handover.x + 7 * DAY })).toBe(true);
    const stood = await letGo(page, [
      { name: HYPERCARE, part: '[data-hand="bar"]', at: was.x + 7 * DAY },
      { name: HANDOVER, part: '[data-grip^="bar:"]', at: handover.x + 7 * DAY },
    ]);
    await page.waitForTimeout(820);
    await expect.poll(async () => near(await barAt(page, HYPERCARE), { x: was.x + 7 * DAY })).toBe(true);
    // Nothing says that it is done until the server has it.
    expect(save.answered).toBe(0);
    await expect(page.getByText(/now starts no earlier than/)).toHaveCount(0);
    await expect(page.getByText('Working out the plan')).toBeVisible();
    save.open();
    await expect(page.getByText(`${HYPERCARE} now starts no earlier than`).first()).toBeVisible();
    await expect(page.getByText('Working out the plan')).toHaveCount(0);
    // From the release to the server's answer, in every frame.
    const { wrong, frames } = await stood();
    expect(wrong).toEqual([]);
    expect(frames).toBeGreaterThan(5);
    await page.getByRole('button', { name: 'Undo', exact: true }).last().click();
    await expect.poll(async () => near(await barAt(page, HYPERCARE), was)).toBe(true);
    await expect.poll(async () => near(await daysAt(page, HANDOVER), handover)).toBe(true);
    await expect(page.getByText(`Undone: ${HYPERCARE} now starts`).first()).toBeVisible();
  });

  test('goes back to its days when the server refuses, with the reason where its words would be, and with Escape', async ({ page }) => {
    const grip = await openWeeks(page);
    const save = await held(page, 'plan.updateTask', refusal('notAllowed', 403));
    save.open();
    const was = await pull(page, grip, 7 * DAY);
    await page.keyboard.press('Escape');
    await expect.poll(async () => near(await barAt(page, HYPERCARE), was)).toBe(true);
    await page.mouse.up();
    expect(save.sent).toBe(0);

    await pull(page, grip, 7 * DAY);
    await page.mouse.up();
    await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toBeVisible();
    await expect.poll(async () => near(await barAt(page, HYPERCARE), was)).toBe(true);
    await expect(page.getByText(/now starts no earlier than/)).toHaveCount(0);
  });

  test('in the hand has the keyboard too: no key moves the page under it, opens a task or undoes, and Escape leaves what was chosen', async ({ page }) => {
    const grip = await openWeeks(page);
    const save = await held(page, 'plan.updateTask');
    save.open();
    const line = row(page, HANDOVER);
    await line.hover();
    await line.getByRole('checkbox').click();
    const bar = page.getByText(/^1\schosen$/).first();
    await expect(bar).toBeVisible();
    const scroller = page.locator('[role="region"]').filter({ has: grip }).last();
    const at = () => scroller.evaluate((el) => [el.scrollTop, el.scrollLeft]);
    // The last rows come clear of the bar at the foot.
    await scroller.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect.poll(async () => near(await barAt(page, HYPERCARE), await barAt(page, HYPERCARE))).toBe(true);
    const stood = await at();
    const was = await pull(page, grip, 7 * DAY);
    for (const key of ['ArrowUp', 'Home', 'Enter', 'Delete', 'Control+z']) await page.keyboard.press(key);
    expect(await at()).toEqual(stood);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(near(await barAt(page, HYPERCARE), { x: was.x + 7 * DAY })).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(async () => near(await barAt(page, HYPERCARE), was)).toBe(true);
    await expect(bar).toBeVisible();
    await page.mouse.up();
    expect(save.sent).toBe(0);
  });

  test('a phase that is pulled says what gives it its days', async ({ page }) => {
    await openWeeks(page);
    const grip = row(page, 'Warranty and handover').locator('[data-grip^="bar:"]');
    const { x, y, width, height } = (await grip.boundingBox())!;
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + 40, y + height / 2, { steps: 4 });
    await expect(page.getByText('A phase moves with its tasks')).toBeVisible();
    await page.mouse.up();
    await expect(page.getByText('A phase moves with its tasks')).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  for (const locale of ['en', 'ar'] as const)
    test(`moves a working day at a time with the keyboard, each key to its own side, and is saved once (${locale})`, async ({ page }) => {
      const grip = await openWeeks(page, locale);
      const save = await held(page, 'plan.updateTask');
      save.open();
      const was = await barAt(page, HYPERCARE);
      const id = (await grip.getAttribute('data-grip'))!.split(':')[1]!;
      await page.locator(`[data-row="${id}"]`).focus();
      // The keyboard on a row leaves the days where they are.
      expect(near(await barAt(page, HYPERCARE), was)).toBe(true);
      // Later days are to the right in English and to the left in Arabic, and so is their key. On an Arabic keyboard it types
      // another letter; its place is what counts.
      const [way, code] = locale === 'en' ? [1, 'BracketRight'] : [-1, 'BracketLeft'];
      // All three in one go: with a rest between them they would be two changes, and Undo takes back the last alone.
      await page.evaluate((at) => {
        for (let i = 0; i < 3; i += 1) (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'د', code: at, bubbles: true, cancelable: true }));
      }, code);
      await expect.poll(async () => way * ((await barAt(page, HYPERCARE)).x - was.x)).toBeGreaterThan(2 * DAY);
      await expect.poll(() => save.answered).toBe(1);
      expect(save.sent).toBe(1);
      await expect(page.getByRole('button', { name: locale === 'en' ? 'Undo' : 'تراجع', exact: true }).last()).toBeVisible();
      await page.keyboard.press('Control+z');
      await expect.poll(async () => near(await barAt(page, HYPERCARE), was)).toBe(true);
    });
});

/** Whether a key by itself does something anywhere in the app, as the person keeps it with their account. */
async function oneKeyShortcuts(page: Page, on: boolean) {
  await signInAs(page, USERS.layla.email, null);
  await trpc(page.request, 'me.updatePreferences', { oneKeyShortcuts: on }, 'mutation');
}

test.describe('a key by itself', () => {
  test.afterEach(({ page }) => oneKeyShortcuts(page, true));
  const list = (page: Page) => page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  const help = (page: Page) => list(page).getByRole('listitem', { name: /^Show these shortcuts/ });

  test('lists the shortcuts, until its switch in Settings is off, and the list opens from there as before', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/settings');
    const own = page.getByRole('switch', { name: 'Single-key shortcuts' });
    await expect(own).toBeChecked();
    await page.keyboard.press('?');
    await expect(help(page)).toHaveAccessibleName('Show these shortcuts: ?. Works with no other key. You can turn it off in Settings.');
    // It is a panel as every other is: read by the keyboard, and closed by Escape.
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(list(page)).toHaveCount(0);

    const kept = page.waitForResponse((r) => r.url().includes('me.updatePreferences') && r.ok());
    await own.click();
    await expect(own).not.toBeChecked();
    await kept;
    await page.keyboard.press('?');
    await page.waitForTimeout(600);
    await expect(list(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Every shortcut' }).click();
    await expect(help(page)).toHaveAccessibleName('Show these shortcuts. Turned off in Settings');
    await page.keyboard.press('Escape');

    // It is the person's, on every page and after the app was loaded again.
    await page.goto('/run/tasks?view=list');
    await expect(page.getByRole('main').getByRole('checkbox').first()).toBeVisible();
    await page.keyboard.press('?');
    await page.waitForTimeout(600);
    await expect(list(page)).toHaveCount(0);
  });

  test('moves a bar of the Schedule from anywhere on the page, and only from its own row while its switch is off', async ({ page }) => {
    const later = async (was: { x: number }) => (await barAt(page, HYPERCARE)).x - was.x;
    const back = async (was: { x: number }) => {
      await page.keyboard.press('Control+z');
      await expect.poll(async () => near(await barAt(page, HYPERCARE), was)).toBe(true);
    };
    /** The row is still the page's own, but the keyboard has left it. */
    const leave = async (grip: Locator) => {
      const at = page.locator(`[data-row="${(await grip.getAttribute('data-grip'))!.split(':')[1]!}"]`);
      await at.focus();
      await at.evaluate((el: HTMLElement) => el.blur());
      return at;
    };
    await leave(await openWeeks(page));
    const was = await barAt(page, HYPERCARE);
    await page.keyboard.press(']');
    await expect.poll(() => later(was)).toBeGreaterThan(DAY / 2);
    await back(was);
    await landed(page);

    await oneKeyShortcuts(page, false);
    const row = await leave(await openWeeks(page));
    const stood = await barAt(page, HYPERCARE);
    await page.keyboard.press(']');
    await page.waitForTimeout(600);
    expect(near(await barAt(page, HYPERCARE), stood)).toBe(true);
    // With the keyboard on it, it is the row's own key.
    await row.focus();
    await page.keyboard.press(']');
    await expect.poll(() => later(stood)).toBeGreaterThan(DAY / 2);
    await back(stood);
  });

  test('is still there to be turned off on a computer whose page is made four times as large', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 225 });
    await signInAs(page, USERS.layla.email, '/settings');
    await expect(page.getByRole('switch', { name: 'Single-key shortcuts' })).toBeVisible();
  });
});

/** How far down the page is scrolled: whatever scrolls it is the tallest thing in it that can. */
const placeOf = (page: Page) =>
  page.evaluate(() => {
    const scrolls = [...document.querySelectorAll<HTMLElement>('#main *')].filter((at) => at.scrollHeight > at.clientHeight + 1 && getComputedStyle(at).overflowY === 'auto');
    return Math.round(scrolls.sort((a, b) => b.clientHeight - a.clientHeight)[0]?.scrollTop ?? 0);
  });

test.describe('the way back on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true });

  /** Plan's home, scrolled to its last page. */
  async function toLast(page: Page) {
    await signInAs(page, USERS.layla.email, '/plan');
    const row = page.locator('#main a[href^="/plan/"]').last();
    await expect(row).toBeVisible();
    // What comes above it as the page is filled moves it down, until all of it is there.
    let y = -1;
    await expect
      .poll(async () => {
        await row.scrollIntoViewIfNeeded();
        const was = y;
        y = await placeOf(page);
        return y > 100 && y === was;
      }, { intervals: [500] })
      .toBe(true);
    return { row, y };
  }
  const backAt = (page: Page, y: number) => expect.poll(async () => Math.abs((await placeOf(page)) - y)).toBeLessThanOrEqual(2);

  test('leads to the row that was opened, where it stood and with the keyboard on it, and Forward to the page it opened', async ({ page }) => {
    const { row, y } = await toLast(page);
    const [href, stood] = [(await row.getAttribute('href'))!, (await row.boundingBox())!.y];
    const opened = (path: string) => expect.poll(() => new URL(page.url()).pathname + new URL(page.url()).search).toBe(path);
    await row.click();
    await opened(href);
    expect(await placeOf(page)).toBe(0);
    await page.goBack();
    await opened('/plan');
    await backAt(page, y);
    expect(Math.abs((await row.boundingBox())!.y - stood)).toBeLessThanOrEqual(2);
    await expect(row).toBeFocused();
    await page.goForward();
    await opened(href);
    // The page's own way back does the same as the browser's.
    await page.getByRole('link', { name: 'Back to Plan' }).click();
    await opened('/plan');
    await backAt(page, y);
    // It leads to Plan's top where the person came from somewhere else.
    await page.goto(href);
    await page.getByRole('link', { name: 'Back to Plan' }).click();
    await opened('/plan');
    expect(await placeOf(page)).toBe(0);
  });

  test('closes the open task first; the page stays, and what was typed is there when it is opened again', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
    await expect(heading(page, 'Tasks')).toBeVisible();
    const address = page.url();
    const task = page.getByRole('main').getByRole('button', { name: /Write the solution design document/ }).first();
    await task.click();
    const panel = page.getByRole('dialog', { name: 'Write the solution design document' });
    const field = panel.getByRole('combobox', { name: 'Write a comment' });
    await field.fill('The vendor has asked for one more day.');
    await page.goBack();
    await expect(panel).toHaveCount(0);
    expect(page.url()).toBe(address);
    await expect(heading(page, 'Tasks')).toBeVisible();
    await task.click();
    await expect(field).toHaveValue('The vendor has asked for one more day.');
    await field.fill('');
    // Closed by its button, it leaves nothing behind that Back would stop at.
    await panel.getByRole('button', { name: 'Close' }).click();
    await expect(panel).toHaveCount(0);
    await page.getByRole('navigation').getByRole('link', { name: 'Report' }).click();
    await expect(page).toHaveURL(/\/report$/);
    await page.goBack();
    await expect(page).toHaveURL(address);
    await expect(heading(page, 'Tasks')).toBeVisible();
  });

  test('closes search, and a second press leaves the page', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/today');
    await onToday(page);
    await page.getByRole('navigation').getByRole('link', { name: 'Run' }).click();
    await expect(page).toHaveURL(/\/run$/);
    await page.getByRole('button', { name: 'Search' }).click();
    const search = page.getByRole('dialog', { name: 'Search' });
    await expect(search).toBeVisible();
    await page.goBack();
    await expect(search).toHaveCount(0);
    await expect(page).toHaveURL(/\/run$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/today$/);
  });

  test('a tab leads to where its space was left, and pressed again to its top', async ({ page }) => {
    const { y } = await toLast(page);
    const tab = (name: string) => page.getByRole('navigation').getByRole('link', { name: new RegExp(`^${name}`) });
    await tab('Today').click();
    await expect(page).toHaveURL(/\/today$/);
    await tab('Plan').click();
    await expect(page).toHaveURL(/\/plan$/);
    await backAt(page, y);
    await tab('Plan').click();
    await expect.poll(() => placeOf(page)).toBe(0);
  });

  test('Knowledge is in no tab, so a phone’s bar keeps its tabs there while the page is read', async ({ page }) => {
    // Short enough for this short page to be read down.
    await page.setViewportSize({ width: 390, height: 480 });
    await signInAs(page, USERS.layla.email, '/knowledge');
    const bar = page.getByRole('navigation');
    await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible();
    await expect.poll(async () => {
      await page.mouse.move(195, 300);
      await page.mouse.wheel(0, 300);
      return placeOf(page);
    }).toBeGreaterThan(200);
    await page.waitForTimeout(600);
    for (const name of ['Today', 'Plan', 'Run', 'Report']) await expect(bar.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveCSS('opacity', '1');
    await bar.getByRole('link', { name: 'Run', exact: true }).click();
    await expect(page).toHaveURL(/\/run$/);
  });

  test('a tab pressed again while a page of its space is still coming leads to the tab’s own page, and what was coming doesn’t open over it', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    let come = () => {};
    const slow = new Promise<void>((resolve) => (come = resolve));
    await page.route(/\/commitments-[0-9a-f]+\.js/, async (route) => {
      await slow;
      await route.continue();
    });
    await signInAs(page, USERS.layla.email, '/run');
    const main = page.getByRole('main');
    const row = main.getByRole('link', { name: 'Open Commitments', exact: true });
    const tab = page.getByRole('navigation').getByRole('link', { name: 'Run', exact: true });
    const shape = main.getByLabel('Loading');
    // Read on down the page, where the bar is small.
    const small = page.getByRole('navigation').locator('button[aria-hidden="true"]');
    await expect(row).toBeVisible();
    await expect(async () => {
      await page.mouse.move(195, 300);
      await page.mouse.wheel(0, 200);
      await expect(small).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await row.click();
    await expect(shape).toBeVisible();
    // The bar opens again at the top of the page that is coming; until then a press on it brings its tabs back.
    await expect(async () => {
      if (await small.count()) await small.click({ timeout: 1000 });
      await tab.click({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await expect(shape).toHaveCount(0);
    come();
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(/\/run$/);
    await expect(row).toBeVisible();
    // Pressed by itself it opens as ever.
    await row.click();
    await expect(heading(page, 'Commitments')).toBeVisible();
  });

  test('a tab pressed again on a slow phone, before the page it was left on is drawn, leads to the tab’s own page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
    const tab = (name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true });
    await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible();
    await tab('Plan').click();
    await expect(page).toHaveURL(/\/plan$/);
    await page.waitForTimeout(1500);
    const phone = await page.context().newCDPSession(page);
    await phone.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await tab('Run').click();
    await expect(tab('Run')).toHaveAttribute('aria-current', 'true');
    await tab('Run').click();
    await expect(page).toHaveURL(/\/run$/, { timeout: 20_000 });
    await page.waitForTimeout(3000);
    await expect(page).toHaveURL(/\/run$/);
    await expect(tab('Run')).toHaveAttribute('aria-current', 'page');
  });
});

test.describe('what is closed', () => {
  /** Notes how each thing that is on its way out stands in the page, as it is put there. */
  const noted = (page: Page) =>
    page.evaluate(() => {
      const all: { inert: boolean; hidden: boolean; named: number }[] = [];
      Object.assign(window, { left: all });
      new MutationObserver((changes) => {
        for (const node of changes.flatMap(({ addedNodes }) => [...addedNodes])) {
          if (!(node instanceof HTMLElement) || !node.hasAttribute('data-leaving')) continue;
          const named = [node, ...node.querySelectorAll<HTMLElement>('*')].filter((one) => one instanceof HTMLElement && (one.id || one.hasAttribute('role'))).length;
          all.push({ inert: node.inert, hidden: node.getAttribute('aria-hidden') === 'true', named });
        }
      }).observe(document.body, { childList: true, subtree: true });
    });
  const left = (page: Page) => page.evaluate(() => (window as unknown as { left: { inert: boolean; hidden: boolean; named: number }[] }).left);
  const gone = (page: Page) => page.waitForFunction(() => !document.querySelector('[data-leaving]'), undefined, { timeout: 1500 });

  /** The middle of a row that lies under `box`, where a press would meet the box. */
  async function under(page: Page, box: Locator, rows: Locator) {
    const over = (await box.boundingBox())!;
    for (const row of await rows.all()) {
      const at = await row.boundingBox();
      if (!at) continue;
      const [x, y] = [at.x + Math.min(at.width / 2, 200), at.y + at.height / 2];
      if (x > over.x + 8 && x < over.x + over.width - 8 && y > over.y + 8 && y < over.y + over.height - 8) return { x, y, name: (await row.getAttribute('aria-label')) ?? (await row.innerText()) };
    }
    throw new Error('no row lies under it');
  }

  test('on a computer is out of reach at once, lets the next press through, and is gone in a moment', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
    await expect(heading(page, 'Tasks')).toBeVisible();
    const rows = page.getByRole('main').getByRole('row').filter({ has: page.getByRole('checkbox') }).getByRole('button');
    await expect(rows.first()).toBeVisible();
    await noted(page);
    const opener = page.locator('[aria-keyshortcuts="Meta+K Control+K"]').first();
    await opener.click();
    const search = page.getByRole('dialog');
    await expect(search).toBeVisible();
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    await gone(page);
    // Again, and this time the next press comes while it is still seen.
    await opener.click();
    await page.waitForTimeout(500);
    const row = await under(page, search, rows);
    await page.keyboard.press('Escape');
    await page.mouse.click(row.x, row.y);
    await expect(page.getByRole('dialog').or(page.getByRole('complementary'))).toContainText(row.name.split('\n')[0]!);
    await gone(page);
    const all = await left(page);
    expect(all.length).toBeGreaterThan(1);
    expect(all.filter(({ inert, hidden, named }) => !inert || !hidden || named > 0)).toEqual([]);
  });

  test('leaves the foot of the list as it came', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
    const open = page.getByRole('main').locator('[role="checkbox"][aria-checked="false"]').last();
    await expect(open).toBeVisible();
    const task = page.getByRole('main').getByRole('checkbox', { name: (await open.getAttribute('aria-label'))!, exact: true });
    await noted(page);
    const bar = page.getByRole('region', { name: 'Tasks', exact: true });
    await task.click();
    await expect(bar.getByRole('button', { name: 'Undo' })).toBeVisible();
    await page.waitForTimeout(500);
    await bar.getByRole('button', { name: 'Close this line' }).click();
    await expect(bar).toHaveCount(0);
    await gone(page);
    const all = await left(page);
    expect(all.length).toBeGreaterThan(0);
    expect(all.filter(({ inert, hidden, named }) => !inert || !hidden || named > 0)).toEqual([]);
    // It comes again with the next thing that is said.
    await task.click();
    await expect(bar.getByRole('button', { name: 'Undo' })).toBeVisible();
    await expect(task).toHaveAttribute('aria-checked', 'false');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true });
    test('by the way back, lets the next touch through while the sheet is still leaving', async ({ page }) => {
      await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
      const rows = page.getByRole('main').getByRole('listitem').getByRole('button');
      await expect(rows.first()).toBeVisible();
      await noted(page);
      await rows.first().tap();
      const sheet = page.getByRole('dialog');
      await expect(sheet).toBeVisible();
      await page.waitForTimeout(600);
      const row = await under(page, sheet, rows);
      await page.evaluate(() => history.back());
      await expect(sheet).toHaveCount(0);
      await page.touchscreen.tap(row.x, row.y);
      await expect(sheet).toContainText(row.name.split('\n')[0]!);
      await gone(page);
      expect((await left(page)).filter(({ inert, hidden, named }) => !inert || !hidden || named > 0)).toEqual([]);
    });
  });
});

test.describe('Enter and Space', () => {
  test('press a menu’s row, a checkbox and a radio, in the new pages and in the older ones', async ({ page }) => {
    const broke: string[] = [];
    page.on('pageerror', (error) => broke.push(error.message));
    await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
    const open = page.getByRole('main').locator('[role="checkbox"][aria-checked="false"]').last();
    await expect(open).toBeVisible();
    const task = page.getByRole('main').getByRole('checkbox', { name: (await open.getAttribute('aria-label'))!, exact: true });
    await task.focus();
    await page.keyboard.press('Enter');
    await expect(task).toHaveAttribute('aria-checked', 'true');
    await task.focus();
    await page.keyboard.press('Space');
    await expect(task).toHaveAttribute('aria-checked', 'false');
    for (const key of ['Enter', 'Space']) {
      await projectButton(page, 'Qamar patient portal').focus();
      await page.keyboard.press(key);
      const row = page.getByRole('menuitem', { name: 'New project' });
      await expect(row).toBeVisible();
      await row.focus();
      await page.keyboard.press(key);
      await expect(page).toHaveURL(/\/projects\/new$/);
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
      await page.goBack();
      await expect(task).toBeVisible();
    }
    await page.goto('/plan/team');
    await page.getByRole('button', { name: 'Add someone' }).focus();
    await page.keyboard.press('Enter');
    const roles = page.getByRole('dialog').getByRole('radio');
    const signs = page.getByRole('dialog').getByRole('button', { name: 'Yes', exact: true });
    for (const [key, choice, chosen] of [
      ['Enter', roles.filter({ hasText: /^Qamar Health Cluster/ }), 'aria-checked'],
      ['Space', signs, 'aria-pressed'],
      ['Space', roles.filter({ hasText: /^Observer/ }), 'aria-checked'],
      ['Enter', roles.filter({ hasText: /^Client representative/ }), 'aria-checked'],
    ] as const) {
      await choice.focus();
      await page.keyboard.press(key);
      await expect(choice).toHaveAttribute(chosen, 'true');
    }
    expect(broke).toEqual([]);
  });
});

test.describe('the menu of projects', () => {
  for (const [where, viewport] of [['on a phone', { width: 390, height: 664 }], ['on a computer', { width: 1280, height: 800 }]] as const)
    test(`${where} has every row in its place from its first frame, with a server that is far away`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.route(/\/trpc\//, async (route) => {
        await new Promise((then) => setTimeout(then, 300));
        await route.continue().catch(() => undefined);
      });
      await signInAs(page, USERS.layla.email, '/run/tasks?view=list');
      await expect(page.getByRole('main').getByRole('checkbox').first()).toBeVisible();
      await page.waitForTimeout(3000);
      // Where each row stands in the menu, however far the menu itself has come, as often as that changes.
      await page.evaluate(() => {
        const all: string[] = [];
        Object.assign(window, { rows: all });
        const look = () => {
          const menu = document.querySelector<HTMLElement>('[role="menu"]:not([data-leaving] *)');
          const topOf = (row: HTMLElement | null): number => (row && row !== menu && menu?.contains(row) ? row.offsetTop + topOf(row.offsetParent as HTMLElement | null) : 0);
          const now = [...(menu?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])].map((row) => `${row.innerText.split('\n')[0]} ${topOf(row)}`).join(', ');
          if (now && all.at(-1) !== now) all.push(now);
          requestAnimationFrame(look);
        };
        look();
      });
      await projectButton(page, 'Qamar patient portal').click();
      await expect(page.getByRole('menuitem', { name: 'New project' })).toBeVisible();
      await page.waitForTimeout(1500);
      expect(await page.evaluate(() => (window as unknown as { rows: string[] }).rows)).toHaveLength(1);
    });
});

test.describe('the first thing to do on a phone', () => {
  test.use({ hasTouch: true });
  test.afterEach(({ page }) => setLanguage(page.request, 'en'));
  /** The action of the card in the hand: the page's orange one. */
  const act = (page: Page, locale: 'en' | 'ar') => page.getByRole('main').getByRole('button', { name: locale === 'en' ? /^Ask .+ for a date$/ : /^سؤال.* عن موعد الإنجاز$/ }).first();
  const footOf = async (at: Locator) => {
    const { y, height } = (await at.boundingBox())!;
    return y + height;
  };
  /** Waits until what comes with a sheet has come to rest. */
  const still = async (at: Locator) => {
    let was = NaN;
    await expect
      .poll(async () => {
        const [before, now] = [was, await footOf(at)];
        was = now;
        return Math.abs(now - before);
      })
      .toBeLessThan(0.5);
  };
  /** Whether a finger would press the thing itself all over it, and nothing that lies on it. */
  const bare = (at: Locator) =>
    at.evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return [
        [width / 2, 2],
        [width / 2, height - 2],
        [height / 2, height / 2],
        [width - height / 2, height / 2],
      ].every(([x, y]) => el.contains(document.elementFromPoint(left + x!, top + y!)));
    });

  for (const [width, height] of [
    [390, 664],
    [375, 553],
  ] as const)
    for (const locale of ['en', 'ar'] as const)
      test(`stands whole over the tab bar at ${width} by ${height} (${locale})`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await signInAs(page, USERS.layla.email, null);
        await setLanguage(page.request, locale);
        await page.goto('/today');
        const first = act(page, locale);
        await expect(first).toBeVisible();
        const bar = page.getByRole('navigation').last();
        await expect.poll(async () => (await bar.boundingBox())!.y - (await footOf(first))).toBeGreaterThanOrEqual(8);
        expect(await bare(first)).toBe(true);
        // All of what it rests on is a press away, over the page. Put away again, the action stands as it did and the keyboard is back.
        const behind = locale === 'en' ? 'See what waits' : 'عرض ما ينتظر';
        const all = page.getByRole('main').getByRole('button', { name: behind, exact: true });
        const before = await footOf(first);
        await all.click();
        const sheet = page.getByRole('dialog');
        await expect(sheet.getByRole('listitem').filter({ hasText: 'Client review of the design' })).toBeVisible();
        expect(await sheet.getByRole('listitem').count()).toBeGreaterThan(5);
        await page.keyboard.press('Escape');
        await expect(sheet).toHaveCount(0);
        await expect(all).toBeFocused();
        // The page may have been scrolled on the way, but its action is no lower and as clear.
        await expect.poll(async () => await footOf(first)).toBeLessThanOrEqual(before + 1);
        expect(await bare(first)).toBe(true);
      });

  test('stays where it is whatever day is chosen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await signInAs(page, USERS.yousef.email, '/today');
    const say = page.getByRole('main').getByRole('button', { name: 'Say when it will be done', exact: true });
    const bar = page.getByRole('navigation').last();
    await expect.poll(async () => (await bar.boundingBox())!.y - (await footOf(say))).toBeGreaterThanOrEqual(8);
    await say.click();
    // The question lies over the page and its bar, with what sends it in sight.
    const sheet = page.getByRole('dialog');
    const send = sheet.getByRole('button', { name: 'Send to Layla', exact: true });
    await expect(sheet.getByText(/waits for this\.$/)).toBeVisible();
    await still(send);
    const at = await footOf(send);
    expect(664 - at).toBeGreaterThanOrEqual(8);
    expect(await bare(send)).toBe(true);
    for (const day of ['Thursday, 11 March 2027', 'Sunday, 14 March 2027', 'Tuesday, 16 March 2027']) {
      const one = sheet.getByRole('radio', { name: day });
      await one.click();
      await expect(one).toBeChecked();
      expect(Math.abs((await footOf(send)) - at)).toBeLessThanOrEqual(1);
    }
    // Put away without being sent, the day is there when the question is opened again, until the person clears it.
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await say.click();
    const last = sheet.getByRole('radio', { name: 'Tuesday, 16 March 2027' });
    await expect(last).toBeChecked();
    await sheet.getByRole('button', { name: 'Clear it', exact: true }).click();
    await expect(sheet.getByText('What you wrote is cleared.')).toBeVisible();
    await expect(last).not.toBeChecked();
  });

  test('comes into view when an answer opens it, and the keyboard stays on the answer', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 553 });
    await signInAs(page, USERS.omar.email, '/sponsor');
    const decide = page.getByRole('main').getByRole('button', { name: /^Give your decision/ });
    const bar = page.getByRole('navigation').last();
    await expect.poll(async () => (await bar.boundingBox())!.y - (await footOf(decide))).toBeGreaterThanOrEqual(8);
    await decide.click();
    const sheet = page.getByRole('dialog');
    const answer = sheet.getByRole('button', { name: 'Approve', exact: true });
    await answer.click();
    const send = sheet.getByRole('button', { name: /^Send to Layla/ });
    await expect.poll(async () => 553 - (await footOf(send))).toBeGreaterThanOrEqual(8);
    await expect.poll(() => bare(send)).toBe(true);
    await expect(answer).toBeFocused();
  });
});

test.describe('a long list on a phone', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true });
  test.afterEach(({ page }) => setLanguage(page.request, 'en'));

  /** The one control over the list, which says how it is shown and which of it. */
  const control = (page: Page) => page.getByRole('main').getByRole('button', { name: /^(What is shown|ما يظهر): / });
  /** Where the bars and the control stand, how wide the round or the tab bar is, and how tall the page is. */
  const bars = (page: Page) =>
    page.evaluate(() => {
      const box = (at: Element | null | undefined) => at!.getBoundingClientRect();
      const tall = [...document.querySelectorAll<HTMLElement>('#main *')].filter((at) => at.scrollHeight > at.clientHeight + 50 && getComputedStyle(at).overflowY === 'auto')[0]!;
      return { bar: Math.round(box(document.querySelector('[role="banner"]')).top), tabs: Math.round(box([...document.querySelectorAll('[role="navigation"]')].at(-1)).width), tall: tall.scrollHeight, down: Math.round(tall.scrollTop) };
    });
  /** Reads on, or back: a wheel's steps, a little apart, as a finger's movement comes. */
  async function read(page: Page, by: number, steps: number) {
    for (let i = 0; i < steps; i += 1) {
      await page.mouse.wheel(0, by);
      await page.waitForTimeout(20);
    }
  }
  async function openTasks(page: Page, locale: 'en' | 'ar' = 'en') {
    await signInAs(page, USERS.layla.email, null);
    await setLanguage(page.request, locale);
    await page.goto('/run/tasks?view=list');
    await expect(control(page)).toBeVisible();
    await expect(page.getByRole('main').getByRole('listitem').nth(5)).toBeVisible();
    await page.mouse.move(195, 400);
    return bars(page);
  }

  for (const locale of ['en', 'ar'] as const)
    test(`has the whole window while it is read, and its bars back with the first movement back, at its end, for the keyboard and for a press (${locale})`, async ({ page }) => {
      const whole = await openTasks(page, locale);
      expect(whole).toMatchObject({ bar: 0, down: 0 });
      expect(whole.tabs).toBeGreaterThan(240);
      const folded = async () => {
        await expect.poll(async () => (await bars(page)).bar).toBeLessThanOrEqual(-80);
        await expect.poll(async () => (await bars(page)).tabs).toBe(64);
      };
      const back = async () => {
        await expect.poll(async () => (await bars(page)).bar).toBe(0);
        await expect.poll(async () => (await bars(page)).tabs).toBe(whole.tabs);
      };
      await read(page, 20, 15);
      await folded();
      // The control stays, at the window's own edge, and nothing in the page has moved to make the room.
      expect((await control(page).boundingBox())!.y).toBeLessThanOrEqual(16);
      expect((await bars(page)).tall).toBe(whole.tall);
      await read(page, -10, 12);
      await back();
      // A press on the round opens the tabs and goes nowhere.
      await read(page, 20, 12);
      await folded();
      const address = page.url();
      const round = (await page.getByRole('navigation').last().boundingBox())!;
      await page.mouse.click(round.x + round.width / 2, round.y + round.height / 2);
      await expect.poll(async () => (await bars(page)).tabs).toBe(whole.tabs);
      expect(page.url()).toBe(address);
      await page.mouse.move(195, 400);
      await read(page, 20, 8);
      await folded();
      await page.keyboard.press('Tab');
      await back();
      await page.mouse.click(195, 4);
      await read(page, 60, 40);
      await back();
      expect((await bars(page)).tall).toBe(whole.tall);
    });

  /** React tells whoever asks what it drew: from here on it counts its parts, and answers with the most of them that were drawn at once since it was last asked. */
  async function counted(page: Page): Promise<() => Promise<{ all: number; rows: number }>> {
    await page.addInitScript(() => {
      interface Fiber { tag: number; flags: number; child: Fiber | null; sibling: Fiber | null; alternate: Fiber | null; stateNode: unknown }
      const drawn: { all: number; rows: number }[] = [];
      const COMPONENTS = [0, 11, 15];
      const isRow = ({ tag, stateNode }: Fiber) => tag === 5 && (stateNode as HTMLElement).getAttribute('role') === 'listitem';
      const count = (fiber: Fiber | null, sum = { all: 0, rows: 0 }, inRow = false) => {
        for (let at = fiber; at; at = at.sibling) {
          if (at.alternate && COMPONENTS.includes(at.tag) && at.flags & 1) {
            sum.all += 1;
            if (inRow) sum.rows += 1;
          }
          if (at.child !== at.alternate?.child) count(at.child, sum, inRow || isRow(at));
        }
        return sum;
      };
      Object.assign(window, {
        drawn,
        __REACT_DEVTOOLS_GLOBAL_HOOK__: { supportsFiber: true, renderers: new Map(), inject: () => 1, onCommitFiberUnmount: () => undefined, onPostCommitFiberRoot: () => undefined, onCommitFiberRoot: (_: number, root: { current: Fiber }) => drawn.push(count(root.current)) },
      });
    });
    return () =>
      page.evaluate(() => {
        const times = (window as unknown as { drawn: { all: number; rows: number }[] }).drawn.splice(0);
        return { all: Math.max(0, ...times.map((time) => time.all)), rows: Math.max(0, ...times.map((time) => time.rows)) };
      });
  }

  test('folds its bars without drawing the page again', async ({ page }) => {
    // Only the bars, the control under them and what the pointer is over may be drawn while the page is read.
    const most = await counted(page);
    await openTasks(page);
    // Opening the page draws hundreds of its parts, which is how the count is known to work.
    expect((await most()).all).toBeGreaterThan(250);
    await read(page, 20, 15);
    await expect.poll(async () => (await bars(page)).tabs).toBe(64);
    await read(page, -10, 12);
    await expect.poll(async () => (await bars(page)).bar).toBe(0);
    expect((await most()).all).toBeLessThan(250);
  });

  test('is not drawn again when only the frame round it learns something', async ({ page }) => {
    const most = await counted(page);
    // How many things need the person is the frame's to say, on Today's tab.
    let come = () => {};
    const late = new Promise<void>((resolve) => (come = resolve));
    await page.route(/matters\.list/, async (route) => {
      await late;
      await route.continue();
    });
    await openTasks(page);
    await page.waitForLoadState('load');
    // The page's own answers may come twice; then nothing is drawn any more.
    await expect.poll(async () => (await page.waitForTimeout(800), (await most()).all), { timeout: 20_000 }).toBe(0);
    const today = page.getByRole('navigation').last().getByRole('link', { name: /^Today/ });
    await expect(today).not.toContainText(/\d/);
    come();
    await expect(today).toContainText(/\d/);
    // The bars at both ends are drawn, with what holds the list between them, and no row of it.
    const now = await most();
    expect(now.rows).toBe(0);
    expect(now.all).toBeLessThan(250);
    // A narrower screen draws every row, which is how the count of rows is known to work.
    await page.setViewportSize({ width: 380, height: 844 });
    await expect.poll(async () => (await most()).rows).toBeGreaterThan(50);
  });

  test('starts under one control, whose sheet has the views and what is kept, and Back closes it', async ({ page }) => {
    await openTasks(page);
    // One control's height between the page's title and the first row.
    const at = (await control(page).boundingBox())!;
    const first = (await page.getByRole('main').getByRole('group', { name: 'Every task, by phase' }).boundingBox())!;
    expect(at.height).toBeGreaterThanOrEqual(44);
    expect(first.y - at.y - at.height).toBeLessThanOrEqual(24);
    await expect(page.getByRole('main').getByRole('group', { name: 'How to see it' })).toHaveCount(0);

    await control(page).click();
    const sheet = page.getByRole('dialog', { name: 'What is shown' });
    // A press applies at once, and the sheet stays for a second one.
    await sheet.getByRole('radio', { name: /^Late \d+$/ }).click();
    await expect(control(page).or(page.locator('[aria-haspopup="dialog"]').filter({ hasText: /^List\s· Late \d+$/ }))).toHaveCount(1);
    await expect(sheet).toBeVisible();
    await page.goBack();
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(/\/run\/tasks/);
    await expect(control(page)).toHaveText(/^List\s· Late \d+$/);
    await expect(control(page)).toBeFocused();

    await control(page).click();
    await sheet.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(sheet).toHaveCount(0);
    // Another way to look at it is a page of its own to the browser: it opens, and the way back leads to the list as it was.
    await control(page).click();
    await sheet.getByRole('radio', { name: 'Board', exact: true }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(/view=board/);
    await expect(page.getByRole('group', { name: 'Column' })).toBeVisible();
    await page.goBack();
    await expect(control(page)).toHaveText(/^List\s· Late \d+$/);
  });

  test('closes its sheet by the way back even in the moment something is chosen in it', async ({ page }) => {
    await openTasks(page);
    const sheet = page.getByRole('dialog', { name: 'What is shown' });
    // Back comes while the page still writes what was chosen into its address, which a quick hand or a quick computer does.
    for (const kind of ['Late', 'All', 'Late', 'All', 'Late']) {
      await control(page).click();
      await sheet.getByRole('radio', { name: new RegExp(`^${kind} \\d+$`) }).evaluate((radio) => (radio as HTMLElement).click());
      await page.goBack();
      await expect(sheet).toHaveCount(0);
      await expect(page).toHaveURL(/\/run\/tasks/);
      await expect(control(page)).toHaveText(/^List\s· (Late|All) \d+$/);
    }
  });

  /** A finger put down at `from` and brought `by` along, which is still down when this is over. */
  async function finger(page: Page, from: number, by: number) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 195, y }] });
    await send('touchStart', from);
    for (let i = 1; i <= 8; i += 1) {
      await send('touchMove', from + (by * i) / 8);
      await page.waitForTimeout(16);
    }
    // It has come to rest: what is let go now is not thrown.
    await page.waitForTimeout(150);
    return () => send('touchEnd');
  }

  test('opens a task whose sheet comes along with a finger anywhere on it, and is given back or closed', async ({ page }) => {
    await openTasks(page);
    await page.getByRole('main').getByRole('button', { name: /Write the solution design document/ }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Write the solution design document' });
    const top = async () => Math.round((await sheet.boundingBox())!.y);
    await expect.poll(top).toBeLessThan(200);
    await page.waitForTimeout(400);
    const stood = await top();
    let up = await finger(page, 420, 90);
    expect(Math.abs((await top()) - stood - 90)).toBeLessThanOrEqual(2);
    await up();
    await expect.poll(top).toBe(stood);
    // Read down first, its words come back under the finger before the sheet does.
    up = await finger(page, 460, -160);
    await up();
    up = await finger(page, 320, 90);
    expect(await top()).toBe(stood);
    await up();
    await expect.poll(top).toBe(stood);
    await page.waitForTimeout(400);
    // At its first words again, the same movement closes it.
    up = await finger(page, 320, 200);
    await up();
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(400);
    up = await finger(page, 320, 260);
    await up();
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(/\/run\/tasks/);
  });

  test('leaves what is written and what sends it over the keys', async ({ page }) => {
    await openTasks(page);
    await page.getByRole('main').getByRole('button', { name: /Write the solution design document/ }).first().click();
    const sheet = page.getByRole('dialog', { name: 'Write the solution design document' });
    const field = sheet.getByRole('combobox', { name: 'Write a comment' });
    await field.click();
    // The keys take what they take of the window's height.
    await page.setViewportSize({ width: 390, height: 364 });
    const send = sheet.getByRole('button', { name: 'Send', exact: true });
    for (const at of [field, send]) {
      await expect(at).toBeInViewport({ ratio: 1 });
      expect((await at.boundingBox())!.y).toBeGreaterThan(44);
    }
    await expect(sheet.getByRole('heading', { name: 'Write the solution design document' })).toBeInViewport();
    await page.setViewportSize({ width: 390, height: 664 });
    await expect.poll(async () => (await sheet.boundingBox())!.y).toBeGreaterThan(100);
  });
});

test.describe('a page that is there before it is asked for', () => {
  test.use({ viewport: { width: 390, height: 664 } });
  /** What the browser has asked for whose address says this. */
  function asked(page: Page, says: RegExp) {
    const all: string[] = [];
    page.on('request', (request) => {
      if (says.test(decodeURIComponent(request.url()))) all.push(request.url());
    });
    return all;
  }
  const CODE = /\/budget-[0-9a-f]+\.js/;
  /** Plan's home, still, with the row of the Budget on it. */
  async function atPlan(page: Page) {
    await signInAs(page, USERS.layla.email, '/plan');
    const row = page.locator('#main a[href="/plan/budget"]').first();
    await expect(row).toBeVisible();
    await row.scrollIntoViewIfNeeded();
    await page.mouse.move(5, 60);
    // What is likely next has come by now: the spaces in the bar, and no page of theirs.
    await page.waitForTimeout(2500);
    const { x, y, width, height } = (await row.boundingBox())!;
    return { row, over: () => page.mouse.move(x + width / 2, y + height / 2), off: () => page.mouse.move(5, 60) };
  }

  test('is fetched when a pointer rests on its link and not when it crosses it, and a press then opens it with nothing left to fetch and never a blank', async ({ page }) => {
    const code = asked(page, CODE);
    const answers = asked(page, /budget\.page/);
    const { row, over, off } = await atPlan(page);
    // The page's own clock is held, so a pointer rests for as long as is said here, however slow the machine is.
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 10_000);
    await over();
    await page.clock.runFor(60);
    await off();
    await page.clock.runFor(1000);
    await page.waitForTimeout(300);
    expect([code.length, answers.length]).toEqual([0, 0]);
    await over();
    await page.clock.runFor(70);
    await expect.poll(() => code.length).toBe(1);
    await page.clock.resume();
    await expect.poll(() => [code.length, answers.length]).toEqual([1, 1]);
    await page.waitForTimeout(1000);
    // Every frame from the press on, whether there is anything on the page.
    await page.evaluate(() => {
      const w = window as unknown as { blank: number };
      w.blank = 0;
      const look = () => {
        if (!document.getElementById('main')?.innerText.trim()) w.blank += 1;
        requestAnimationFrame(look);
      };
      look();
    });
    await row.click();
    await expect(heading(page, 'Budget')).toBeVisible();
    await page.waitForTimeout(300);
    expect([code.length, answers.length]).toEqual([1, 1]);
    expect(await page.evaluate(() => (window as unknown as { blank: number }).blank)).toBe(0);
  });

  test('is never blank as it opens, whichever of Plan’s pages it is, with a server that is far away', async ({ page }) => {
    await page.route(/\/trpc\//, async (route) => {
      await new Promise((then) => setTimeout(then, 150));
      await route.continue().catch(() => undefined);
    });
    test.setTimeout(120_000);
    const blank: Record<string, number> = {};
    // A line opens the view of its page where something waits. Of Contract that is Documents, whose files wait to be read.
    const pages = ['/plan/schedule', '/plan/documents', '/plan/scope', '/plan/plans', '/plan/budget', '/plan/team', '/plan/risks'];
    await signInAs(page, USERS.layla.email, '/plan');
    await expect.poll(() => plansPages(page).getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')))).toEqual(pages);
    const ways = [
      ...pages.map((href) => ({ href, from: '/plan', way: page.locator(`#main a[href="${href}"]`).first() })),
      // Contract's own view, opened from the other one.
      { href: '/plan/contract', from: '/plan/documents', way: viewOf(page, 'Terms and dates') },
    ];
    for (const { href, from, way } of ways) {
      await signInAs(page, USERS.layla.email, from);
      await expect(way).toBeVisible();
      await way.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500);
      await way.hover();
      await page.waitForTimeout(1000);
      await page.evaluate(() => {
        const w = window as unknown as { blank: number };
        w.blank = 0;
        const look = () => {
          if (!document.getElementById('main')?.innerText.trim()) w.blank += 1;
          requestAnimationFrame(look);
        };
        look();
      });
      await way.click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForTimeout(300);
      const seen = await page.evaluate(() => (window as unknown as { blank: number }).blank);
      if (seen > 0) blank[href] = seen;
    }
    expect(blank).toEqual({});
  });

  test('is on its way at once where its code is slow: its link is the one you are on, then what is coming has its shape over the page before, and Back takes that away', async ({ page }) => {
    let come = () => {};
    const slow = new Promise<void>((resolve) => (come = resolve));
    await page.route(/\/_expo\/static\/js\/web\/index-/, async (route) => {
      await slow;
      await route.continue();
    });
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    await expect(heading(page, 'Schedule')).toBeVisible();
    const run = page.getByRole('navigation').getByRole('link', { name: 'Run', exact: true });
    const plan = page.getByRole('navigation').getByRole('link', { name: 'Plan', exact: true });
    const shape = page.getByRole('main').getByLabel('Loading');
    await run.click();
    await expect(run).toHaveAttribute('aria-current', /true|page/);
    await expect(shape).toBeVisible();
    // It has its own entry in the browser's history a moment after it is seen, sooner than anybody could press.
    await expect.poll(() => page.evaluate(() => (history.state as { over?: number }).over)).toBe(1);
    await page.goBack();
    await expect(shape).toHaveCount(0);
    await expect(heading(page, 'Schedule')).toBeVisible();
    await expect(plan).toHaveAttribute('aria-current', 'true');
    await expect(page).toHaveURL(/\/plan\/schedule$/);
    await run.click();
    await expect(shape).toBeVisible();
    come();
    await expect(page).toHaveURL(/\/run$/);
    await expect(page.getByRole('main').getByRole('link', { name: 'Open Commitments', exact: true })).toBeVisible();
    await expect(shape).toHaveCount(0);
  });
});

test('a drawing comes with its page: none stands without a height for a moment, and pushes down what is under it', async ({ page }) => {
  await page.addInitScript(() => {
    const drawings = new Map<string, number[]>();
    const look = () => {
      for (const picture of document.querySelectorAll<HTMLElement>('#main [role="img"][aria-label]')) {
        const { height } = picture.parentElement!.getBoundingClientRect();
        const name = picture.getAttribute('aria-label')!;
        drawings.set(name, [...(drawings.get(name) ?? []), height]);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    Object.assign(window, { drawings });
  });
  await signInAs(page, USERS.layla.email, '/today');
  // Each draws from the real size of its words: the line of the slip, what we promised, and the bar of the budget.
  for (const [address, says] of [['/plan', /go-live/i], ['/report', /what we promised/i], ['/plan/budget', /budget/i]] as const) {
    await page.goto(address);
    await expect(page.locator('#main').getByRole('img', { name: says }).first()).toBeVisible();
    const heights = await page.evaluate(() => [...(window as unknown as { drawings: Map<string, number[]> }).drawings]);
    expect(heights.some(([name]) => says.test(name)), address).toBe(true);
    for (const [name, seen] of heights) expect(Math.min(...seen), `${address}: ${name}`).toBeGreaterThan(0);
  }
});

test.describe('the way between Today and the Schedule', () => {
  /** The most ticks that flew over the page at once since this was last asked. */
  async function flown(page: Page) {
    const most = await page.evaluateHandle(() => {
      const seen = { ticks: 0 };
      new MutationObserver((all) => {
        for (const { addedNodes } of all) for (const node of addedNodes) if (node instanceof HTMLElement && node.style.position === 'fixed' && node.hasAttribute('data-leaving')) seen.ticks = Math.max(seen.ticks, node.children.length);
      }).observe(document.body, { childList: true, subtree: true });
      return seen;
    });
    return () => most.evaluate((seen) => [seen.ticks, (seen.ticks = 0)][0]!);
  }

  /** The late task is open over Today, with its menu, and what shows it in the Schedule. */
  async function openedLate(page: Page) {
    await page.getByRole('main').getByRole('button', { name: /solution design document/ }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'More', exact: true }).click();
    return page.getByRole('menuitem', { name: 'Show it in the Schedule' });
  }

  test('takes the panel along, and Today’s orange button doesn’t come back on the way out', async ({ page }) => {
    const code = page.waitForRequest(/\/schedule-[0-9a-f]+\.js/);
    await signInAs(page, USERS.layla.email, '/today');
    await onToday(page);
    await (await code).response();
    // The orange has light in it. A button that stands back is one plain colour.
    const lit = () => [...document.querySelectorAll('#main [role="button"], #main button')].some((node) => /^Ask .* for a date/.test(node.textContent ?? '') && getComputedStyle(node).backgroundImage !== 'none');
    expect(await page.evaluate(lit)).toBe(true);
    const show = await openedLate(page);
    await expect.poll(() => page.evaluate(lit)).toBe(false);
    await page.evaluate(`(() => {
      const [lit, seen] = [${lit}, { back: false }];
      const look = () => {
        seen.back ||= lit();
        requestAnimationFrame(look);
      };
      look();
      Object.assign(window, { seen });
    })()`);
    await show.click();
    await expect(heading(page, 'Schedule')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { seen: { back: boolean } }).seen.back)).toBe(false);
  });

  test('is gone by the late days the first time too: the Schedule is fetched before it is asked for, and a press that comes sooner leaves Today once it is there', async ({ page }) => {
    let come = () => {};
    const slow = new Promise<void>((resolve) => (come = resolve));
    const code: string[] = [];
    await page.route(/\/schedule-[0-9a-f]+\.js/, async (route) => {
      code.push(route.request().url());
      await slow;
      await route.continue();
    });
    await signInAs(page, USERS.layla.email, '/today');
    await onToday(page);
    await expect.poll(() => code.length, { timeout: 15_000 }).toBe(1);
    const ticks = await flown(page);
    await (await openedLate(page)).click();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/today$/);
    come();
    await expect(page).toHaveURL(/\/plan\/schedule/);
    await expect(heading(page, 'Schedule')).toBeVisible();
    await expect.poll(ticks).toBeGreaterThan(20);
    await page.waitForTimeout(1000);
    await expect(page.locator('[data-leaving]')).toHaveCount(0);
    await page.getByRole('navigation').getByRole('link', { name: /^Today/ }).first().click();
    await onToday(page);
    await expect.poll(ticks).toBeGreaterThan(20);
    expect(code.length).toBe(1);
  });
});

test.describe('a part of the app that the browser doesn’t have', () => {
  const TASK = /\/TaskPanel-[0-9a-f]+\.js/;
  const COMMITMENTS = /\/commitments-[0-9a-f]+\.js/;
  const LIST = '/run/tasks?view=list';
  /** What the first task there is called. */
  const FIRST = 'Requirements workshops';
  test.afterEach(({ page }) => setLanguage(page.request, 'en'));
  /** As a server that has a newer version answers. */
  const gone = (route: Route) => route.fulfill({ status: 404, contentType: 'text/plain; charset=UTF-8', headers: { 'cache-control': 'no-store' }, body: 'Not found' });
  /** How often the browser loads the app itself from here on. */
  function loads(page: Page) {
    const all: string[] = [];
    page.on('request', (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) all.push(new URL(request.url()).pathname);
    });
    return all;
  }
  const firstTask = (page: Page) => page.getByRole('main').getByRole('row').filter({ has: page.getByRole('checkbox') }).first().getByRole('button').first();
  /** Counts the frames in which a sheet stands open with nothing in it. */
  const watch = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { empty: number };
      w.empty = 0;
      const look = () => {
        for (const box of document.querySelectorAll('[role="dialog"]')) {
          const title = box.getAttribute('aria-label') ?? '';
          if ((box as HTMLElement).innerText.replace(title, '').trim() === '' && !box.querySelector('[role="img"]')) w.empty += 1;
        }
        requestAnimationFrame(look);
      };
      look();
    });
  const empty = (page: Page) => page.evaluate(() => (window as unknown as { empty: number }).empty);

  test('because a new version has replaced it: the app loads again once, on the page that was pressed, with the comment that was being written', async ({ page }) => {
    let replaced = true;
    await page.route(COMMITMENTS, (route) => (replaced ? gone(route) : route.continue()));
    await signInAs(page, USERS.layla.email, LIST);
    await firstTask(page).click();
    const panel = page.getByRole('dialog');
    await panel.getByRole('combobox', { name: 'Write a comment' }).fill('Ask Dana about the forms');
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    const again = loads(page);
    page.on('framenavigated', () => (replaced = again.length === 0));
    await page.getByRole('navigation').getByRole('link', { name: 'Commitments', exact: true }).click();
    // As soon as it is known to be gone, however long a press may otherwise be on its way.
    await expect.poll(() => again.length, { timeout: 5000 }).toBe(1);
    await expect(heading(page, 'Commitments')).toBeVisible();
    expect(again).toEqual(['/run/commitments']);
    await page.getByRole('navigation').getByRole('link', { name: 'Tasks', exact: true }).click();
    await expect(heading(page, 'Tasks')).toBeVisible();
    // The person's own way of seeing them may be another one.
    await page.getByRole('group', { name: 'How to see it' }).getByRole('button', { name: 'List', exact: true }).click();
    await firstTask(page).click();
    await expect(page.getByRole('dialog').getByRole('combobox', { name: 'Write a comment' })).toHaveValue('Ask Dana about the forms');
    expect(again).toHaveLength(1);
    // Nothing of it is left in the tab's own store.
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('Ask Dana');
  });

  test('because a new version has replaced it: a message that is half written comes over it whole, with its file and the record it names, and so does one that wasn’t sent', async ({ page }) => {
    let replaced = true;
    await page.route(COMMITMENTS, (route) => (replaced ? gone(route) : route.continue()));
    const posted: { words: string; files: string[]; records: { type: string }[] }[] = [];
    await page.route('**/trpc/conversation.post**', (route) => {
      posted.push((route.request().postDataJSON() as { 0: { json: (typeof posted)[number] } })[0].json);
      return route.abort();
    });
    await signInAs(page, USERS.layla.email, '/run/conversation');
    const box = page.getByRole('combobox', { name: 'Write to the team' });
    const unsent = page.getByRole('article').filter({ hasText: 'The forms are with Dana.' });
    const file = page.getByRole('button', { name: /^Take .*Site plan\.pdf.* out$/ });
    await box.fill('The forms are with Dana.');
    await box.press('Enter');
    await expect(unsent).toContainText('Not sent');
    await box.pressSequentially('They wait for #test env');
    await page.getByRole('option', { name: /Set up development and test environments/ }).click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Attach a file or a photo' }).click();
    await (await chooser).setFiles({ name: 'Site plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') });
    await expect(file).toBeVisible();
    const written = await box.inputValue();
    expect(written).toContain('They wait for #Set up development');

    const again = loads(page);
    page.on('framenavigated', () => (replaced = again.length === 0));
    await openFromSidebar(page, 'Run', 'Commitments');
    await expect.poll(() => again.length, { timeout: 5000 }).toBe(1);
    await expect(heading(page, 'Commitments')).toBeVisible();
    await openFromSidebar(page, 'Run', 'Conversation');
    await expect(box).toHaveValue(written);
    await expect(file).toBeVisible();
    await expect(unsent).toContainText('Not sent');
    // What goes is what was written: the record is still a record, and the file is the one that was sent up.
    await box.press('Enter');
    await expect.poll(() => posted.length).toBe(2);
    expect(posted[1]).toMatchObject({ files: [expect.any(String)], records: [{ type: 'plan_task' }] });
    expect(posted[1]!.words).not.toContain('environments');
    expect(again).toHaveLength(1);
  });

  test('because a new version has replaced it: a change that is on its way has its answer before the app loads again', async ({ page }) => {
    let replaced = true;
    let asked = 0;
    await page.route(COMMITMENTS, (route) => {
      asked += 1;
      return replaced ? gone(route) : route.continue();
    });
    await openList(page);
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'false');
    const save = await held(page, 'tasks.updateProgress');
    const again = loads(page);
    page.on('framenavigated', () => (replaced = again.length === 0));
    await circle(page, HANDBOOK).click();
    await expect.poll(() => save.sent).toBe(1);
    await openFromSidebar(page, 'Run', 'Commitments');
    // Asked for twice, and once more to learn that it is gone.
    await expect.poll(() => asked).toBeGreaterThanOrEqual(3);
    await page.waitForTimeout(1000);
    expect(again).toEqual([]);
    save.open();
    await expect.poll(() => again.length, { timeout: 5000 }).toBe(1);
    expect(save.answered).toBe(1);
    // The server has it, and the page shows it after loading again.
    const { tasks } = await trpc<{ tasks: { name: string; status: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query');
    expect(tasks.find(({ name }) => name === HANDBOOK)?.status).toBe('done');
    await expect(heading(page, 'Commitments')).toBeVisible();
    await openList(page);
    await expect(circle(page, HANDBOOK)).toHaveAttribute('aria-checked', 'true');
    // Left as it was.
    await circle(page, HANDBOOK).click();
    await expect.poll(() => save.answered).toBe(2);
  });

  test('because a new version has replaced it: a file that is still going up is waited for however long it takes, which the page says, and the app loads again once it is there', async ({ page }) => {
    let replaced = true;
    await page.route(COMMITMENTS, (route) => (replaced ? gone(route) : route.continue()));
    let arrive = () => {};
    let stored = 0;
    await page.route('**/api/projects/*/conversation/files', async (route) => {
      await new Promise<void>((resolve) => (arrive = resolve));
      const answer = await route.fetch();
      stored = answer.status();
      await route.fulfill({ response: answer });
    });
    await signInAs(page, USERS.layla.email, '/run/conversation');
    await expect(page.getByRole('combobox', { name: 'Write to the team' })).toBeVisible();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Attach a file or a photo' }).click();
    const sent = page.waitForRequest('**/api/projects/*/conversation/files');
    await (await chooser).setFiles({ name: 'Site plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') });
    await sent;
    const again = loads(page);
    page.on('framenavigated', () => (replaced = again.length === 0));
    await openFromSidebar(page, 'Run', 'Commitments');
    const words = page.getByRole('main').getByRole('status').filter({ hasText: 'Almodeer has a new version' });
    await expect(words).toContainText('Something is still being sent, and loading before it is through would cut it off.');
    await expectAccessible(page);
    expect([again.length, stored]).toEqual([0, 0]);
    arrive();
    await expect.poll(() => again.length, { timeout: 5000 }).toBe(1);
    expect(stored).toBe(201);
    await expect(heading(page, 'Commitments')).toBeVisible();
    expect(again).toHaveLength(1);
  });

  test('and still doesn’t after that: it says there is a new version, and leaves loading it again to the person', async ({ page }) => {
    await page.route(COMMITMENTS, gone);
    await signInAs(page, USERS.layla.email, LIST);
    await expect(firstTask(page)).toBeVisible();
    const again = loads(page);
    await page.getByRole('navigation').getByRole('link', { name: 'Commitments', exact: true }).click();
    const words = page.getByRole('main').getByRole('status').filter({ hasText: 'Almodeer has a new version' });
    await expect(words).toBeVisible();
    await page.waitForTimeout(3000);
    expect(again).toEqual(['/run/commitments']);
    await expectAccessible(page);
    await page.unroute(COMMITMENTS);
    await words.getByRole('button', { name: 'Load it again' }).click();
    await expect(heading(page, 'Commitments')).toBeVisible();
    expect(again).toHaveLength(2);
  });

  for (const lang of ['en', 'ar'] as const) {
    const w = { en: { task: 'The task didn’t load', lost: 'This didn’t load', again: 'Try again' }, ar: { task: 'تعذّر تحميل المهمة', lost: 'تعذّر التحميل', again: 'إعادة المحاولة' } }[lang];
    test(`because the line is down: a task’s sheet says so with a way to try again, and has the task in it once the line is back, ${lang}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 664 });
      await page.route(TASK, (route) => route.abort('internetdisconnected'));
      await signInAs(page, USERS.layla.email, null);
      await setLanguage(page.request, lang);
      await page.goto(LIST);
      const row = page.getByRole('main').getByRole('listitem').getByRole('button').first();
      await expect(row).toBeVisible();
      const again = loads(page);
      await watch(page);
      await row.click();
      const sheet = page.getByRole('dialog');
      await expect(sheet.getByRole('alert')).toContainText(w.lost);
      await expect(sheet).toHaveAccessibleName(w.task);
      await expectAccessible(page);
      await page.unroute(TASK);
      await sheet.getByRole('button', { name: w.again }).click();
      await expect(sheet.getByRole('combobox')).toBeVisible();
      expect(await empty(page)).toBe(0);
      expect(again).toEqual([]);
    });
  }

  test('because the line is down: a task’s sheet opens by itself once the line is back', async ({ page }) => {
    await page.route(TASK, (route) => route.abort('internetdisconnected'));
    await signInAs(page, USERS.layla.email, LIST);
    await expect(firstTask(page)).toBeVisible();
    await page.context().setOffline(true);
    await firstTask(page).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toHaveAccessibleName('The task didn’t load');
    await expect(sheet).toContainText('Check your connection and try again.');
    await page.unroute(TASK);
    await page.context().setOffline(false);
    await expect(sheet.getByRole('combobox', { name: 'Write a comment' })).toBeVisible();
  });

  test('because the line is down: a tab pressed on a phone opens its page within moments, which says so with a way to try again', async ({ page }) => {
    const HOMES = /\/index-[0-9a-f]+\.js/;
    await page.setViewportSize({ width: 390, height: 664 });
    await page.route(HOMES, (route) => route.abort('internetdisconnected'));
    await signInAs(page, USERS.layla.email, '/run/commitments');
    await expect(heading(page, 'Commitments')).toBeVisible();
    const tab = page.getByRole('navigation').getByRole('link', { name: 'Plan', exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-current', /true|page/);
    const main = page.getByRole('main');
    await expect(main.getByRole('alert')).toContainText('This didn’t load', { timeout: 5000 });
    await expect(page).toHaveURL(/\/plan$/);
    // The frame is as it was, and so is the way back.
    await expect(tab).toHaveAttribute('aria-current', 'page');
    await page.goBack();
    await expect(heading(page, 'Commitments')).toBeVisible();
    await page.goForward();
    await expect(main.getByRole('alert')).toContainText('This didn’t load');
    await page.unroute(HOMES);
    await main.getByRole('button', { name: 'Try again' }).click();
    await expect(main.getByRole('link', { name: /^Schedule/ }).first()).toBeVisible();
    await expect(tab).toHaveAttribute('aria-current', 'page');
  });

  test('because the line is slow: a task’s sheet has the shape of a task, then says that it takes long, and opens by itself', async ({ page }) => {
    let come = () => {};
    const slow = new Promise<void>((resolve) => (come = resolve));
    await page.route(TASK, async (route) => {
      await slow;
      await route.continue();
    });
    await signInAs(page, USERS.layla.email, LIST);
    await expect(firstTask(page)).toBeVisible();
    const again = loads(page);
    await watch(page);
    await firstTask(page).click();
    const sheet = page.getByRole('dialog');
    // Under its own name, which the list it was pressed in has said.
    await expect(sheet).toHaveAccessibleName(FIRST);
    await expect(sheet.getByLabel('Loading')).toBeVisible();
    await expect(sheet.getByRole('status')).toContainText('This is taking longer than usual');
    await expect(sheet.getByRole('button', { name: 'Try again' })).toBeVisible();
    come();
    await expect(sheet.getByRole('combobox', { name: 'Write a comment' })).toBeVisible();
    expect(await empty(page)).toBe(0);
    expect(again).toEqual([]);
    // It can be put away while it is on its way as well, and stays away.
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
  });

  test('because the line is slow: the way back after the browser has loaded the app again leads to the page before, as soon as it is there', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/run/commitments');
    await expect(heading(page, 'Commitments')).toBeVisible();
    // One press away: a page of another space has that space's own page between the two.
    await openFromSidebar(page, 'Run', 'Tasks');
    const tasks = heading(page, 'Tasks');
    await expect(tasks).toBeVisible();
    let come = () => {};
    const slow = new Promise<void>((resolve) => (come = resolve));
    await page.route(COMMITMENTS, async (route) => {
      await slow;
      await route.continue();
    });
    await page.reload();
    await expect(tasks).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('main').getByLabel('Loading').first()).toBeVisible();
    await expect(page).toHaveURL(/\/run\/commitments$/);
    come();
    await expect(heading(page, 'Commitments')).toBeVisible();
    await page.goForward();
    await expect(tasks).toBeVisible();
  });

  for (const [lang, w] of [
    ['en', { person: 'People', risk: ['Add a risk', 'A new risk'], decision: ['Add a question to decide', 'A question to decide'] }],
    ['ar', { person: 'الأشخاص', risk: ['إضافة خطر', 'خطر جديد'], decision: ['إضافة سؤال للبتّ فيه', 'سؤال للبتّ فيه'] }],
  ] as const)
    test(`because the line is slow: what opens over a page stands under its own name while it comes, ${lang}`, async ({ page }) => {
      const sheet = page.getByRole('dialog');
      const files = { task: 'TaskPanel', person: 'PersonPanel', risk: 'AddRisk', decision: 'AddDecision' };
      const come: Record<string, () => void> = {};
      for (const [part, file] of Object.entries(files)) {
        const slow = new Promise<void>((resolve) => (come[part] = resolve));
        await page.route(new RegExp(`/${file}-[0-9a-f]+\\.js`), async (route) => {
          await slow;
          await route.continue();
        });
      }
      /** Opened, it has its name and a shape; there, it is what was opened. */
      const comes = async (part: string, name: string, then: string | null) => {
        await expect(sheet).toHaveAccessibleName(name);
        await expect(sheet.locator('[data-testid="loading"][role="img"]').first()).toBeVisible();
        come[part]!();
        await expect(sheet.getByRole('textbox').or(sheet.getByRole('combobox')).or(sheet.getByRole('listitem')).first()).toBeVisible();
        if (then === null) await expect(sheet).not.toHaveAccessibleName(name);
        else await expect(sheet).toHaveAccessibleName(then);
        await page.keyboard.press('Escape');
        await expect(sheet).toHaveCount(0);
      };
      const search = async (words: string) => {
        await page.keyboard.press('Control+k');
        await page.keyboard.type(words);
        await page.getByRole('option', { name: words }).first().click();
      };
      await signInAs(page, USERS.layla.email, null);
      await setLanguage(page.request, lang);
      await page.goto(LIST);
      await firstTask(page).click();
      await comes('task', FIRST, FIRST);
      await search(w.risk[0]);
      await comes('risk', w.risk[1], w.risk[1]);
      await search(w.decision[0]);
      await comes('decision', w.decision[1], w.decision[1]);
      await page.goto('/plan/team');
      await page.getByRole('main').getByRole('listitem').getByRole('button').first().click();
      await comes('person', w.person, null);
    });

  test('at the address the app is opened with: the page says so in its place, and before anybody is signed in the app does', async ({ page }) => {
    await page.route(COMMITMENTS, (route) => route.abort('internetdisconnected'));
    await signInAs(page, USERS.layla.email, '/run/commitments');
    await expect(page.getByRole('main').getByRole('alert')).toContainText('This didn’t load');
    await page.unroute(COMMITMENTS);
    await page.getByRole('main').getByRole('button', { name: 'Try again' }).click();
    await expect(heading(page, 'Commitments')).toBeVisible();

    const guest = await page.context().browser()!.newContext();
    const other = await guest.newPage();
    const SIGN_IN = /\/sign-in-[0-9a-f]+\.js/;
    await other.route(SIGN_IN, (route) => route.abort('internetdisconnected'));
    await other.goto('/sign-in');
    await expect(other.getByRole('alert')).toContainText('This didn’t load');
    await other.unroute(SIGN_IN);
    await other.getByRole('button', { name: 'Try again' }).click();
    await expect(other.getByRole('heading', { name: 'Every project needs a manager' })).toBeVisible();
    await guest.close();
  });

  test('isn’t brought to anybody who can’t open it, nor is what it would ask for', async ({ page }) => {
    /** How each is told: by the name of its file or, where it shares one with a page, by the question that only its code asks. */
    const NAMED = { 'a task’s panel': '/TaskPanel-', 'the Schedule': '/schedule-', 'the budget': '/budget-', 'the list of risks': '/risks-' };
    const ASKS = { 'the form of a risk': 'lessons.forRisk.queryOptions', 'the form of a decision': 'decisions.sponsors.queryOptions' };
    const code = new Set<string>();
    const asked: string[] = [];
    page.on('request', (request) => {
      const { pathname } = new URL(request.url());
      if (/^\/_expo\/.+\.js$/.test(pathname)) code.add(pathname);
      if (pathname.includes('/trpc/')) asked.push(...decodeURIComponent(pathname).split('/').pop()!.split(','));
    });
    /** What somebody has been brought once their first page has been still, with nothing pressed. */
    const brought = async (email: string) => {
      await page.goto('about:blank');
      code.clear();
      asked.length = 0;
      await signInAs(page, email, '/today');
      await onToday(page);
      // The last of what is fetched ahead.
      await expect.poll(() => [...code].some((path) => path.includes('/About-')), { timeout: 20_000 }).toBe(true);
      const paths = [...code];
      const all = await Promise.all(paths.map(async (path) => (await page.request.get(path)).text()));
      const among = (of: Record<string, string>, where: string[]) => Object.keys(of).filter((name) => where.some((one) => one.includes(of[name]!)));
      return [...among(NAMED, paths), ...among(ASKS, all)];
    };
    expect(await brought(USERS.layla.email)).toEqual(expect.arrayContaining(['a task’s panel', 'the form of a risk', 'the form of a decision']));
    expect(await brought(USERS.salma.email)).toEqual([]);
    expect(asked).toContain('matters.list');
    // The frame asks for the project's plans whoever reads it, and is told that they aren't for them. Nothing else of the plan is asked for.
    const ofThePlan = new Set(asked.filter((name) => /^(plan|tasks|money|budget|risks|registers|stakeholders|commitments\.list)/.test(name)));
    for (const name of ofThePlan) expect(await trpc(page.request, name, { projectId: DEMO.project }, 'query'), name).toMatchObject({ visible: false });
  });
});

test.describe('what was just taken back is done again before the page has read either', () => {
  const REVIEW = 'How do we run the client’s design review?';
  const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true }).last();

  test('on the day to look back on a decision, and its Undo gives back the day it had first', async ({ page }) => {
    await signInAs(page, USERS.layla.email, null);
    type Decision = { id: string; question: string; lookBackOn: string | null };
    const kept = async () => (await trpc<{ decisions: Decision[] }>(page.request, 'decisions.list', { projectId: DEMO.project }, 'query')).decisions.find((d) => d.question === REVIEW)!;
    const { id, lookBackOn: first } = await kept();
    await page.goto(`/run/decisions/${id}`);
    const inAWeek = async () => {
      await page.getByRole('button', { name: 'Look back on another day', exact: true }).click();
      const panel = page.getByRole('dialog', { name: 'Look back on it' });
      await panel.getByRole('button', { name: /^In a week/ }).click();
      await panel.getByRole('button', { name: 'Look back on it on 17 March', exact: true }).click();
    };
    const moved = page.getByText('Look back on it on 17 March', { exact: true });
    await inAWeek();
    await expect(undo(page)).toBeVisible();
    expect((await kept()).lookBackOn).toBe('2027-03-17');

    const arrive = await holdReads(page);
    await undo(page).click();
    await expect(page.getByText('Undone: Look back on it on 17 March').first()).toBeVisible();
    await inAWeek();
    arrive();
    await expect(page.getByRole('dialog', { name: 'Look back on it' })).toHaveCount(0);
    await expect(moved.first()).toBeVisible();
    expect((await kept()).lookBackOn).toBe('2027-03-17');
    await undo(page).click();
    await expect.poll(async () => (await kept()).lookBackOn).toBe(first);
  });

  test('of the work planned before today, which is offered again as it was and never as a move of nothing', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/today');
    const moving = page.getByRole('main').getByRole('button', { name: /^Move \d+ tasks?$/ });
    const offered = (await moving.textContent())!;
    await page.evaluate(() => {
      const nothing = () => [...document.querySelectorAll('button, [role=button]')].some((b) => b.textContent === 'Move 0 tasks') && document.body.setAttribute('data-moved-nothing', '');
      new MutationObserver(nothing).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await moving.click();
    await expect(undo(page)).toBeVisible();
    await expect(moving).toHaveCount(0);

    // What needs her is read again, and what the move would do is still to come.
    const preview = await answerTo(page, 'plan.moveUnfinishedPreview');
    preview.hold();
    await undo(page).click();
    await expect(page.getByText('Undone.', { exact: true }).first()).toBeVisible();
    await expect(moving).toHaveText(offered);
    await moving.click();
    preview.serve();
    await expect(moving).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
    await undo(page).click();
    await expect(moving).toHaveText(offered);
    await expect(page.locator('body[data-moved-nothing]')).toHaveCount(0);
  });

  test('on who may learn from a lesson', async ({ page }) => {
    await signInAs(page, USERS.layla.email, null);
    // A project that holds an entry counts as started: Deputy's first drafts, which the journeys after this one read, come before it.
    await startRegisters(page.request);
    const TITLE = 'Ask the clinics for their opening hours first.';
    const { id } = await trpc<{ id: string }>(
      page.request,
      'registers.create',
      {
        projectId: DEMO.project,
        kind: 'lesson',
        entry: { title: TITLE, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' },
        fields: { whatHappened: 'The hours came after the calendar was built.', learned: null, nextTime: TITLE, costOrSaving: null },
        tags: [],
        scope: 'project',
      },
      'mutation',
    );
    const kept = async () => (await trpc<{ entry: { scope: string; version: number } }>(page.request, 'registers.entry', { entryId: id }, 'query')).entry;
    await page.goto(`/run/lessons?entry=${id}`);
    const panel = page.getByRole('dialog', { name: TITLE });
    const all = panel.getByRole('button', { name: 'The whole organisation', exact: true });
    await all.click();
    await expect(undo(page)).toBeVisible();
    expect((await kept()).scope).toBe('organisation');

    const arrive = await holdReads(page);
    await undo(page).click();
    await expect(all).toHaveAttribute('aria-pressed', 'false');
    await all.click();
    arrive();
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.getByRole('alert')).toHaveCount(0);
    expect((await kept()).scope).toBe('organisation');
    await trpc(page.request, 'registers.setAside', { table: 'register_entry', id, version: (await kept()).version, reason: 'Written down by a test.' }, 'mutation');
  });

  test('of an item of the Library, which is then changed again, said to be right as it stands, or retired', async ({ page }) => {
    await signInAs(page, USERS.hana.email, null);
    const TITLE = 'Booking the training rooms';
    const item = { kind: 'guide', title: TITLE, body: 'Ask the clinic manager two weeks ahead.', fields: {}, tags: [], reviewOn: '2027-03-01', links: [] };
    const { id } = await trpc<{ id: string }>(page.request, 'knowledge.save', { id: null, version: null, item }, 'mutation');
    const kept = async () => (await trpc<{ item: { title: string; status: string; reviewOn: string } }>(page.request, 'knowledge.item', { id }, 'query')).item;
    await page.goto(`/knowledge/library/${id}`);
    const panel = page.getByRole('dialog');
    /** Gives it another name and takes that back, with what the page then reads held until `arrive`. */
    const changedAndBack = async (name: string) => {
      await panel.getByRole('button', { name: 'Change it', exact: true }).click();
      await panel.getByLabel('Title').fill(name);
      await panel.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page.getByRole('dialog', { name, exact: true })).toBeVisible();
      await expect(undo(page)).toBeVisible();
      const arrive = await holdReads(page);
      await undo(page).click();
      await expect.poll(async () => (await kept()).title).toBe(TITLE);
      return arrive;
    };

    let arrive = await changedAndBack('Training rooms, and who books them');
    await panel.getByRole('button', { name: 'Change it', exact: true }).click();
    await expect(panel.getByLabel('Title')).toHaveValue(TITLE);
    await panel.getByLabel('Title').fill('Who books the rooms');
    await panel.getByRole('button', { name: 'Save', exact: true }).click();
    arrive();
    await expect(page.getByRole('dialog', { name: 'Who books the rooms', exact: true })).toBeVisible();
    await undo(page).click();
    await expect.poll(async () => (await kept()).title).toBe(TITLE);

    arrive = await changedAndBack('Booking rooms for training');
    await panel.getByRole('button', { name: 'Still right', exact: true }).click();
    arrive();
    await expect(panel.getByText('The next check is on 10 March 2028')).toBeVisible();
    await expect(panel.getByRole('alert')).toHaveCount(0);
    expect(await kept()).toMatchObject({ title: TITLE, reviewOn: '2028-03-10' });

    arrive = await changedAndBack('Rooms for training');
    await panel.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Retire it', exact: true }).click();
    await panel.getByRole('button', { name: 'Retire it', exact: true }).click();
    arrive();
    await expect(panel).toHaveCount(0);
    expect((await kept()).status).toBe('retired');
  });
});

test.describe('what is filled in wrongly', () => {
  test.afterEach(({ page }) => setLanguage(page.request, 'en'));
  for (const [lang, w] of [
    ['en', { add: 'Add someone', yes: 'Yes', create: 'Add them and make the invitation', wrong: 'Write an email address, like name@company.example.' }],
    ['ar', { add: 'إضافة شخص', yes: 'نعم', create: 'إضافته وإنشاء الدعوة', wrong: 'يلزم بريد إلكتروني صحيح، مثل name@company.example.' }],
  ] as const)
    test(`is told in the app’s own words, ${lang}`, async ({ page }) => {
      await signInAs(page, USERS.layla.email, null);
      await setLanguage(page.request, lang);
      await page.goto('/plan/team');
      await page.getByRole('button', { name: w.add }).click();
      const sheet = page.getByRole('dialog');
      await sheet.getByRole('textbox').first().fill('Nadia Karam');
      await sheet.getByRole('radio', { name: /^Qamar Health Cluster/ }).click();
      await sheet.getByRole('button', { name: w.yes, exact: true }).click();
      await sheet.getByRole('textbox').last().fill('layla at qamar');
      // Why it can't be made yet stands under the button, and a press on it goes to what is wrong.
      await expect(sheet.getByText(w.wrong)).toBeVisible();
      await sheet.getByRole('button', { name: w.create }).click({ force: true });
      await expect(sheet.getByRole('textbox').last()).toBeFocused();
    });
});

/** What a browser prints, as the page stands between the two things it says (apps/app/src/theme/onPaper.web.ts). */
const printing = (page: Page, now: 'beforeprint' | 'afterprint') => page.evaluate((what) => void window.dispatchEvent(new Event(what)), now);

test.describe('a page that is printed', () => {
  test.afterEach(({ page }) => setLook(page.request, 'en', 'light'));

  for (const locale of ['en', 'ar'] as const) {
    test(`is all of the page and none of its bars, dark on white, and the screen is then as it was, in ${locale}`, async ({ page }) => {
      await signInAs(page, USERS.layla.email, null);
      await setLook(page.request, locale, 'dark');
      await page.goto('/today');
      const main = page.getByRole('main');
      const title = main.getByRole('heading', { level: 1 });
      await expect(title).toBeVisible();
      await expect(main.getByTestId('loading')).toHaveCount(0);
      await expect(page.getByTestId('tile').last()).toBeVisible();
      const scroller = () => main.evaluate((el) => [...el.querySelectorAll('*')].map((part) => part.scrollTop).find((top) => top > 0) ?? 0);
      await main.hover();
      await page.mouse.wheel(0, 300);
      await expect.poll(scroller).toBe(300);

      await printing(page, 'beforeprint');
      const sheet = await main.evaluate((el) => {
        const light = (colour: string) => (colour.match(/[\d.]+/g) ?? []).slice(0, 3).every((part) => Number(part) > 200);
        /** What words stand on: the nearest ground under them, and the sheet where there is none. */
        const ground = (words: Element | null): string => (words ? [getComputedStyle(words).backgroundColor].find((colour) => !/, 0\)$/.test(colour)) ?? ground(words.parentElement) : 'rgb(255, 255, 255)');
        const within = el.getBoundingClientRect();
        return {
          bars: [...document.querySelectorAll<HTMLElement>('[role="navigation"]')].filter((bar) => bar.offsetParent !== null).length,
          ground: getComputedStyle(document.documentElement).backgroundColor,
          whole: el.scrollHeight <= el.clientHeight + 1 && document.documentElement.scrollHeight > window.innerHeight,
          // No words are as light as what they stand on, and nothing reaches past the sheet.
          faint: [...el.querySelectorAll<HTMLElement>('[data-testid^="tile"] [dir], [data-testid^="tile"] h2')].filter((words) => words.offsetParent !== null && light(getComputedStyle(words).color) && light(ground(words))).map((words) => words.innerText),
          past: [...el.querySelectorAll<HTMLElement>('[data-testid^="tile"]')].filter((tile) => tile.getBoundingClientRect().left < within.left - 1 || tile.getBoundingClientRect().right > within.right + 1).length,
          starts: Math.round(within.left),
        };
      });
      expect(sheet).toEqual({ bars: 0, ground: 'rgb(255, 255, 255)', whole: true, faint: [], past: 0, starts: 0 });
      await expect(title).toBeVisible();

      await printing(page, 'afterprint');
      await expect(page.getByRole('navigation').first()).toBeVisible();
      expect(await scroller()).toBe(300);
      expect(await page.evaluate(() => [document.documentElement.style.colorScheme, document.querySelectorAll('[data-printed]').length])).toEqual(['dark', 0]);
    });
  }

  test('has every row of the Schedule and all its days, whichever way it was being read', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    const days = page.getByRole('region', { name: scheduleWords('en', '2027-03-10').timeline });
    await expect(days.getByRole('listitem').first()).toBeVisible();
    await printing(page, 'beforeprint');
    const cut = await page.getByRole('main').evaluate((el) => [...el.querySelectorAll<HTMLElement>('[role="listitem"]')].filter((row) => row.getBoundingClientRect().right > el.getBoundingClientRect().right + 1 || row.offsetHeight === 0).length);
    expect(cut).toBe(0);
    await printing(page, 'afterprint');
  });

  test('has every column of a table that is wider than a sheet, from the right in Arabic', async ({ page }) => {
    await signInAs(page, USERS.layla.email, null);
    await setLook(page.request, 'ar', 'light');
    await page.goto('/plan/schedule');
    await page.getByRole('main').getByRole('button', { name: scheduleWords('ar', '2027-03-10').table, exact: true }).click();
    const table = page.getByRole('main').getByRole('table');
    await expect(table.getByRole('row').nth(3)).toBeVisible();
    await printing(page, 'beforeprint');
    const edges = await table.evaluate((el) => {
      const sheet = document.documentElement.getBoundingClientRect();
      const cells = [...el.querySelectorAll('[role="cell"], [role="columnheader"]')].map((cell) => cell.getBoundingClientRect());
      return { left: Math.min(...cells.map((cell) => cell.left)) >= sheet.left - 1, right: Math.max(...cells.map((cell) => cell.right)) <= document.querySelector('#root')!.getBoundingClientRect().right + 1 };
    });
    expect(edges).toEqual({ left: true, right: true });
    await printing(page, 'afterprint');
  });

  test('leaves the reader of the conversation at the message they were at', async ({ page }) => {
    await signInAs(page, USERS.layla.email, null);
    const words = (n: number) => `Message ${n} to print.${'\nAnd another line of it.'.repeat(5)}`;
    for (let n = 1; n <= 12; n += 1) await trpc(page.request, 'conversation.post', { projectId: DEMO.project, channelId: null, id: crypto.randomUUID(), words: words(n) }, 'mutation');
    await page.goto('/run/conversation');
    const said = page.getByRole('log');
    await expect(said.getByText('Message 12 to print.')).toBeVisible();
    await said.hover();
    await page.mouse.wheel(0, -300);
    const stands = () => said.evaluate((el) => Math.round(el.scrollTop));
    await page.waitForTimeout(500);
    const left = await stands();
    expect(left).toBeGreaterThan(0);
    await printing(page, 'beforeprint');
    await page.waitForTimeout(200);
    await printing(page, 'afterprint');
    await page.waitForTimeout(300);
    expect(await stands()).toBe(left);
  });
});
