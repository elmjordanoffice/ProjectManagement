import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, answerTo, projectButton, signInAs, startRegisters, trpc } from './helpers';
import { makeProject } from './new-projects';
import { asTable, cell, closePanel, editCell } from './plan-pages';

/**
 * What somebody typed (apps/app/src/drafts): it is there when they come back to the same thing, never in another project or for
 * another record, never over a colleague's newer words unseen, and gone once it is sent or they sign out. And what a link opens:
 * the project it is about, whichever stands open. On the demo as seeded, with a second project beside it.
 */
// Each opens several pages anew, as a person who comes back does.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const BACK = 'You wrote this earlier. It isn’t saved yet.';
const UNSENT = 'You wrote this earlier. It hasn’t been sent yet.';
const [QPP, SECOND] = ['Qamar patient portal', 'Clinic letters'];
const [ONE, OTHER] = ['Write the solution design document', 'Write the operations handbook'];
let second = '';

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  await signInAs(page, USERS.layla.email, null);
  await startRegisters(page.request);
  second = (await makeProject(page.request, { name: SECOND, code: 'CLL', approach: 'later' })).projectId;
  await page.close();
});

const tasks = async (page: Page) => (await trpc<{ tasks: { id: string; name: string }[] }>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks;

async function openTask(page: Page, name: string): Promise<{ panel: Locator; box: Locator }> {
  await page.goto(`/run/tasks?task=${(await tasks(page)).find((t) => t.name === name)!.id}`);
  const panel = page.getByRole('dialog', { name });
  return { panel, box: panel.getByRole('combobox', { name: 'Write a comment' }) };
}

/** Changes the project from the menu at the head of the frame. */
async function choose(page: Page, to: string) {
  await projectButton(page, `(${QPP}|${SECOND}|All my projects)`).click();
  await page.getByRole('menuitemradio', { name: new RegExp(`^${to}`) }).click();
  await expect(projectButton(page, to)).toBeVisible();
}

async function newRisk(page: Page): Promise<{ form: Locator; first: Locator }> {
  await page.getByRole('main').getByRole('button', { name: 'Add', exact: true }).or(page.getByRole('main').getByRole('button', { name: 'Write one yourself', exact: true })).first().click();
  const form = page.getByRole('dialog', { name: 'A new risk' });
  return { form, first: form.getByRole('textbox', { name: 'What could go wrong?' }) };
}

/** Whatever this browser holds of these words, in either of its stores. */
const onDevice = (page: Page, words: string) =>
  page.evaluate(
    (words) =>
      new Promise<string[]>((resolve, reject) => {
        const found = Object.keys(localStorage).filter((key) => localStorage.getItem(key)!.includes(words)).concat(Object.keys(sessionStorage).filter((key) => sessionStorage.getItem(key)!.includes(words)));
        const open = indexedDB.open('almodeer', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('kv');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const got = open.result.transaction('kv').objectStore('kv').get('almodeer.cache');
          got.onsuccess = () => (open.result.close(), resolve(String(got.result ?? '').includes(words) ? [...found, 'the copy'] : found));
          got.onerror = () => reject(got.error);
        };
      }),
    words,
  );

test('what is typed the moment a cell opens is all in it, however busy the computer is', async ({ page }) => {
  // What waits its turn comes late, as it does where the computer has much to do.
  const busy = () =>
    page.evaluate(() => {
      const wait = window.setTimeout.bind(window) as (run: () => void, ms?: number) => number;
      window.setTimeout = ((run: () => void, ms?: number) => wait(run, ms || 500)) as typeof window.setTimeout;
    });
  const typedAtOnce = async (field: Locator) => {
    await expect(field).toBeFocused();
    await page.keyboard.type('Ask the');
    await page.waitForTimeout(800);
    await page.keyboard.type(' client');
    // In the place of what stood there.
    await expect(field).toHaveValue('Ask the client');
    await page.keyboard.press('Escape');
    await expect(field).toHaveCount(0);
  };
  await signInAs(page, USERS.layla.email, '/today');
  await choose(page, QPP);
  await page.goto('/plan/risks/table?show=risks');
  const risks = page.getByRole('table', { name: 'Full table' });
  await risks.getByRole('button', { name: /^Confirm: / }).first().click();
  const answer = risks.getByRole('button', { name: /^What we do: \S/ }).first();
  await expect(answer).toBeVisible();
  await answer.click();
  await expect(answer).toBeFocused();
  await busy();
  await page.keyboard.press('Enter');
  await typedAtOnce(page.getByRole('textbox', { name: /^What we do/ }));

  await asTable(page);
  await page.goto('/plan/schedule');
  await expect(cell(page, ONE, 'Length')).toBeVisible();
  await busy();
  await typedAtOnce(await editCell(page, ONE, 'Length'));
});

test('a comment that was begun is back on its own task alone, also after the app was loaded again, and is gone once it is sent', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await choose(page, QPP);
  const words = 'The interface list is still missing from section 5.';
  let { panel, box } = await openTask(page, ONE);
  await box.fill(words);
  await closePanel(page, panel);
  ({ box } = await openTask(page, OTHER));
  await expect(box).toHaveValue('');
  ({ panel, box } = await openTask(page, ONE));
  await expect(box).toHaveValue(words);
  await expect(panel.getByText(UNSENT)).toBeVisible();
  // It can be cleared, and had again.
  await panel.getByRole('button', { name: 'Clear it', exact: true }).click();
  await expect(box).toHaveValue('');
  await panel.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(box).toHaveValue(words);
  await panel.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(box).toHaveValue('');
  // Sent, it is one of the task's comments, as the copy of what was read holds them, and nothing else.
  expect((await onDevice(page, words)).filter((at) => at !== 'the copy')).toEqual([]);
  ({ panel, box } = await openTask(page, ONE));
  await expect(box).toHaveValue('');
  await expect(panel.getByText(UNSENT)).toHaveCount(0);
});

test('a new risk that was begun is back with every field of it, isn’t offered in another project, and leaves this device with the person', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await choose(page, QPP);
  await page.goto('/plan/risks?show=risks');
  const [title, response] = ['Testers are away in Ramadan.', 'Agree the testing days with the client this week.'];
  let { form, first } = await newRisk(page);
  await first.fill(title);
  await form.getByRole('button', { name: 'More about it', exact: true }).click();
  await form.getByRole('textbox', { name: 'What we’ll do about it' }).fill(response);
  await closePanel(page, form);

  await choose(page, SECOND);
  await page.goto('/plan/risks');
  ({ form, first } = await newRisk(page));
  await expect(first).toHaveValue('');
  await expect(form.getByText(BACK)).toHaveCount(0);
  await closePanel(page, form);

  await choose(page, QPP);
  await page.goto('/plan/risks?show=risks');
  ({ form, first } = await newRisk(page));
  await expect(first).toHaveValue(title);
  await expect(form.getByRole('textbox', { name: 'What we’ll do about it' })).toHaveValue(response);
  await expect(form.getByText(BACK)).toBeVisible();
  await closePanel(page, form);
  expect(await onDevice(page, title)).toHaveLength(1);

  await page.getByRole('button', { name: /^Layla Haddad/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Every project needs a manager' })).toBeVisible();
  expect(await onDevice(page, title)).toEqual([]);
  await signInAs(page, USERS.layla.email, '/today');
  await choose(page, QPP);
  await page.goto('/plan/risks?show=risks');
  ({ form, first } = await newRisk(page));
  await expect(first).toHaveValue('');
});

test('a correction that was begun stands beside what a colleague saved since, and takes its place only when it is saved', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await choose(page, QPP);
  const made = await trpc<{ id: string; version: number }>(page.request, 'registers.create', { projectId: DEMO.project, kind: 'risk', entry: { title: 'The clinics change their opening hours', description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' }, fields: { likelihood: null, impact: null, cause: null, effect: null, response: 'Ask each clinic.', earlySign: null }, tags: [] }, 'mutation');
  const stands = async () =>
    (await trpc<{ entries: { id: string; version: number; fields: { response: string | null } }[] }>(page.request, 'registers.entries', { projectId: DEMO.project, view: 'risks' }, 'query')).entries.find((e) => e.id === made.id)!;
  const main = page.getByRole('main');
  const open = async () => {
    await page.goto(`/plan/risks?entry=${made.id}`);
    await main.getByRole('button', { name: 'Correct', exact: true }).click();
    const panel = page.getByRole('dialog', { name: 'Correct the risk' });
    return { panel, field: panel.getByRole('textbox', { name: 'What we’ll do about it' }) };
  };
  const [mine, theirs] = ['Read the hours from the clinics’ own list every night.', 'Ask the client for one list of hours.'];
  let { panel, field } = await open();
  await field.fill(mine);
  await closePanel(page, panel);
  await trpc(page.request, 'registers.change', { entryId: made.id, version: (await stands()).version, fields: { response: theirs } }, 'mutation');

  ({ panel, field } = await open());
  await expect(field).toHaveValue(mine);
  await expect(panel.getByText('Someone has changed this since you wrote it. What it says now is under yours: save to keep yours.')).toBeVisible();
  await expect(panel.getByText(theirs)).toBeVisible();
  // Leaving the field and the panel saves nothing over it.
  await field.focus();
  await field.press('Tab');
  await closePanel(page, panel);
  expect((await stands()).fields.response).toBe(theirs);

  ({ panel, field } = await open());
  await panel.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(panel).toHaveCount(0);
  await expect.poll(async () => (await stands()).fields.response).toBe(mine);
  ({ panel, field } = await open());
  await expect(panel.getByText(/earlier|Someone has changed/)).toHaveCount(0);
});

test('words of a private review are there while the app is open, and never on the device', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await choose(page, QPP);
  await trpc(page.request, 'privateReview.prepare', { projectId: DEMO.project }, 'mutation');
  const [review] = await trpc<{ id: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query');
  await page.goto(`/today/review/${review!.id}`);
  const main = page.getByRole('main');
  const field = main.getByRole('textbox', { name: 'What would you do differently?' });
  const words = 'I should have asked for the holidays first.';
  await field.fill(words);
  await main.getByRole('link', { name: 'Back to Today', exact: true }).click();
  await expect(page).toHaveURL(/\/today$/);
  // The copy of what was read is written up to a second after it changes.
  await page.waitForTimeout(2000);
  expect(await onDevice(page, words)).toEqual([]);
  await page.goBack();
  await expect(field).toHaveValue(words);
});

test('a link to the project that is open already opens its page, and leaves no trace of the project in the address', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await choose(page, QPP);
  const { id } = (await tasks(page)).find((t) => t.name === ONE)!;
  // Each is a tab that starts anew with what this device kept, so the project is known at the first drawing.
  for (const [path, shows] of [
    ['/today', () => page.getByRole('heading', { level: 1 }).first()],
    ['/plan', () => page.getByRole('heading', { level: 1 }).first()],
    ['/plan/schedule', () => page.getByRole('heading', { level: 1, name: 'Schedule' })],
    [`/run/tasks?task=${id}`, () => page.getByRole('dialog', { name: ONE })],
  ] as const) {
    await page.goto(`${path}${path.includes('?') ? '&' : '?'}in=${DEMO.project}`);
    await expect(shows(), path).toBeVisible();
    await expect.poll(() => new URL(page.url()).searchParams.get('in'), path).toBeNull();
    expect(new URL(page.url()).pathname, path).toBe(path.split('?')[0]);
    await expect(projectButton(page, QPP)).toBeVisible();
  }
});

test('a link opens in the project it is about, whether the app copied it or the browser did, and says so where it isn’t shared', async ({ page, browser }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await choose(page, SECOND);
  const { id } = (await tasks(page)).find((t) => t.name === ONE)!;
  for (const asks of [`in=${DEMO.project}&task=${id}`, `task=${id}`]) {
    await page.goto(`/run/tasks?${asks}`);
    await expect(page.getByRole('dialog', { name: ONE })).toBeVisible();
    await expect(projectButton(page, QPP)).toBeVisible();
    // Another project chosen afterwards stays chosen.
    await closePanel(page, page.getByRole('dialog', { name: ONE }));
    await choose(page, SECOND);
    await page.reload();
    await expect(projectButton(page, SECOND)).toBeVisible();
  }
  const theirs = await (await browser.newContext()).newPage();
  await signInAs(theirs, USERS.yousef.email, `/run/tasks?in=${second}`);
  await expect(theirs.getByRole('main').getByRole('heading', { name: 'This isn’t here, or it isn’t shared with you.' })).toBeVisible();
  await expect(projectButton(theirs, SECOND)).toHaveCount(0);
  await theirs.context().close();
});

test('a link to what was said in a project shared since the last visit opens it there, and says that it didn’t load where nobody could look', async ({ page, browser }) => {
  const host = await (await browser.newContext()).newPage();
  await signInAs(host, USERS.layla.email, null);
  const email = 'nadia.karam@example.test';
  const joins = async (projectId: string) => {
    const { id } = await trpc<{ id: string }>(host.request, 'invitations.create', { email, orgRole: 'member', projectId, projectRole: 'team' }, 'mutation');
    await trpc(page.request, 'invitations.accept', { id }, 'mutation');
  };
  await signInAs(page, email, null);
  await joins(DEMO.project);
  // On two devices they opened the app and left it while they had one project, and each keeps that.
  const other = await (await browser.newContext()).newPage();
  for (const device of [page, other]) {
    await signInAs(device, email, '/run/conversation');
    await expect(projectButton(device, QPP)).toBeVisible();
    await expect.poll(() => onDevice(device, '"projects","list"')).toEqual(['the copy']);
    await device.goto('about:blank');
  }
  await joins(second);
  const [id, words] = [randomUUID(), 'The drawings of the kiosk are in the shared folder.'];
  await trpc(host.request, 'conversation.post', { projectId: second, channelId: null, id, words }, 'mutation');

  // Opened from an email or a chat, in a tab of its own. Notes whether it ever says that it isn't theirs, even for a moment.
  const opened = async (device: Page, asks: string, first: (tab: Page) => Promise<void> = async () => undefined) => {
    const tab = await device.context().newPage();
    await tab.addInitScript(() => {
      const w = window as unknown as { refused: boolean };
      w.refused = false;
      new MutationObserver(() => {
        if (/shared with you/.test(document.body?.innerText ?? '')) w.refused = true;
      }).observe(document, { childList: true, subtree: true, characterData: true });
    });
    await first(tab);
    await tab.goto(`/run/conversation?${asks}`);
    return tab;
  };
  const isThere = async (tab: Page) => {
    await expect(tab.getByRole('main').getByText(words)).toBeVisible();
    await expect(projectButton(tab, SECOND)).toBeVisible();
    expect(await tab.evaluate(() => (window as unknown as { refused: boolean }).refused)).toBe(false);
    await tab.close();
  };
  await isThere(await opened(other, `message=${id}`));

  let list: Awaited<ReturnType<typeof answerTo>>;
  const tab = await opened(page, `in=${second}&message=${id}`, async (tab) => {
    list = await answerTo(tab, 'projects.list');
    list.fail();
  });
  // It is asked three times before it has failed.
  await expect(tab.getByRole('alert').getByText('This didn’t load')).toBeVisible({ timeout: 20_000 });
  list!.serve();
  await tab.getByRole('button', { name: 'Try again' }).click();
  await isThere(tab);
  await host.context().close();
  await other.context().close();
});
