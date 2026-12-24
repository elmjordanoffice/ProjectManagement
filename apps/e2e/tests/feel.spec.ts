import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { USERS, expectAccessible, heading, setLanguage, signInAs } from './helpers';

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

/** What this device keeps for whoever used it: nothing but how the app looks may stay. */
const leftOver = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter((key) => !/^almodeer\.(locale|appearance|justSignedIn|sidebar|deputyPanel|org|project:.*)$/.test(key)));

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
    await other.goto('/plan/schedule');
    await expect(other).toHaveTitle(/^Schedule/);
    await expect.poll(() => keptCopy(other), { timeout: 15_000 }).toContain('Qamar patient portal');

    await signOut(page);
    await expect(page.getByRole('heading', { name: 'Sign in to Almodeer' })).toBeVisible();
    // Nobody touches the other tab.
    await expect(other.getByRole('heading', { name: 'Sign in to Almodeer' })).toBeVisible();
    await expect(other).toHaveURL(/\/sign-in$/);
    // The copy is written up to a second after an answer changes, so it is given longer than that to come back.
    await other.waitForTimeout(2500);
    expect((await keptCopy(other)) ?? '').not.toContain('Qamar patient portal');
    expect(await leftOver(other)).toEqual([]);
    // Back shows nothing of theirs either.
    await other.goBack();
    // The page before is loaded anew, which takes a busy machine a while.
    await expect(other.getByRole('heading', { name: 'Sign in to Almodeer' })).toBeVisible({ timeout: 30_000 });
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
    await expect(page.getByRole('heading', { name: 'Sign in to Almodeer' })).toBeVisible();
    // The session is gone from the server too, not only from this device.
    await expect.poll(async () => (await page.request.get('/api/auth/get-session')).json()).toBeNull();
    await page.goto('/today');
    await expect(page.getByRole('heading', { name: 'Sign in to Almodeer' })).toBeVisible();
  });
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
      await (answer ? answer(route) : route.continue());
      gate.answered += 1;
    },
  );
  return gate;
}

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
      await expect(page.getByRole('alert').getByText(words)).toBeVisible();
      await expect(page.getByText(`${HANDBOOK} is done`, { exact: true })).toHaveCount(0);
      // What was refused is no step to undo.
      await page.keyboard.press('ControlOrMeta+z');
      await expect(page.getByText('Nothing to undo.')).toBeVisible();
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
  await page.getByRole('list', { name: 'Pages in Plan' }).getByRole('link', { name: 'Schedule', exact: true }).click();
  await expect(heading(page, 'Schedule')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.getByText('Your last change was on Tasks.')).toBeVisible();
  await page.waitForTimeout(500);
  expect(save.sent).toBe(1);
  await page.getByRole('button', { name: 'Undo it' }).click();
  await expect(page.getByText(`Undone: ${HANDBOOK} is done`).first()).toBeVisible();
  await expect.poll(() => save.answered).toBe(2);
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
  await signInAs(page, USERS.layla.email, '/plan/schedule');
  await page.evaluate(() => localStorage.setItem('almodeer.scheduleZoom', 'weeks'));
  await setLanguage(page.request, locale);
  await page.reload();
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
    await page.mouse.up();
    for (const wait of [120, 200, 500]) {
      await page.waitForTimeout(wait);
      expect(near(await barAt(page, HYPERCARE), { x: was.x + 7 * DAY })).toBe(true);
      expect(near(await daysAt(page, HANDOVER), { x: handover.x + 7 * DAY })).toBe(true);
    }
    // Nothing says that it is done until the server has it.
    expect(save.answered).toBe(0);
    await expect(page.getByText(/now starts no earlier than/)).toHaveCount(0);
    await expect(page.getByText('Working out the plan')).toBeVisible();
    save.open();
    await expect(page.getByText(`${HYPERCARE} now starts no earlier than`)).toBeVisible();
    await expect(page.getByText('Working out the plan')).toHaveCount(0);
    expect(near(await barAt(page, HYPERCARE), { x: was.x + 7 * DAY })).toBe(true);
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
      for (let i = 0; i < 3; i += 1)
        await page.evaluate((at) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'د', code: at, bubbles: true, cancelable: true })), code);
      await expect.poll(async () => way * ((await barAt(page, HYPERCARE)).x - was.x)).toBeGreaterThan(2 * DAY);
      await expect.poll(() => save.answered).toBe(1);
      expect(save.sent).toBe(1);
      await expect(page.getByRole('button', { name: locale === 'en' ? 'Undo' : 'تراجع', exact: true }).last()).toBeVisible();
      await page.keyboard.press('Control+z');
      await expect.poll(async () => near(await barAt(page, HYPERCARE), was)).toBe(true);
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
    await row.scrollIntoViewIfNeeded();
    const y = await placeOf(page);
    expect(y).toBeGreaterThan(100);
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
        // All of what it rests on is a press away, which makes the card taller and the page scroll; the card itself never does.
        const all = page.getByRole('main').getByRole('button', { name: locale === 'en' ? 'Show all of it' : 'عرض الكل', exact: true }).first();
        await expect(all).toHaveAttribute('aria-expanded', 'false');
        const before = await footOf(first);
        await all.click();
        const less = page.getByRole('main').getByRole('button', { name: locale === 'en' ? 'Show less' : 'عرض أقل', exact: true });
        await expect(less).toHaveAttribute('aria-expanded', 'true');
        await expect(less).toBeFocused();
        await expect.poll(async () => await footOf(first)).toBeGreaterThan(before + 40);
        await less.click();
        // The page may have been scrolled on the way, so the card is as short again, and its action as clear.
        await expect.poll(async () => await footOf(first)).toBeLessThanOrEqual(before + 1);
        expect(await bare(first)).toBe(true);
      });

  test('stays where it is whatever day is chosen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await signInAs(page, USERS.yousef.email, '/today');
    const send = page.getByRole('main').getByRole('button', { name: 'Send to Layla', exact: true });
    await expect(send).toBeVisible();
    await expect(page.getByRole('main').getByText(/waits for this\.$/)).toBeVisible();
    const at = await footOf(send);
    const bar = page.getByRole('navigation').last();
    expect((await bar.boundingBox())!.y - at).toBeGreaterThanOrEqual(8);
    for (const day of ['Thursday, 11 March 2027', 'Sunday, 14 March 2027', 'Tuesday, 16 March 2027']) {
      const one = page.getByRole('radio', { name: day });
      await one.click();
      await expect(one).toBeChecked();
      expect(Math.abs((await footOf(send)) - at)).toBeLessThanOrEqual(1);
    }
  });

  test('comes into view when an answer opens it, and the keyboard stays on the answer', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 553 });
    await signInAs(page, USERS.omar.email, '/sponsor');
    const answer = page.getByRole('main').getByRole('button', { name: 'Approve', exact: true }).or(page.getByRole('main').getByRole('radio', { name: /^Approve/ })).first();
    await answer.click();
    const send = page.getByRole('main').getByRole('button', { name: /^Send to Layla/ }).first();
    const bar = page.getByRole('navigation').last();
    await expect.poll(async () => (await bar.boundingBox())!.y - (await footOf(send))).toBeGreaterThanOrEqual(8);
    await expect(answer).toBeFocused();
  });
});
