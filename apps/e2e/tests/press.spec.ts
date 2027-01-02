import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, heading, needing, signInAs, trpc } from './helpers';

/**
 * A press counts for what it went down on, though the page moves before it comes up (apps/app/src/kit/pressLands.ts): a person who
 * presses Undo at once is the ordinary case. Here the page always moves in the middle of a press. On the demo as seeded.
 */

const middle = async (at: Locator) => {
  const { x, y, width, height } = (await at.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
};

test.describe('a press that the page moves under', () => {
  /** Two buttons of the page's own kind, one above the other, which say what was pressed. */
  async function buttons(page: Page) {
    await page.goto('/sign-in');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => {
      const box = Object.assign(document.createElement('div'), { id: 'box' });
      box.style.cssText = 'position:fixed;z-index:9999;top:0;left:0;width:240px;height:300px;overflow:auto;background:#fff';
      box.innerHTML = ['One', 'Two'].map((name) => `<button id="${name}" style="display:block;position:relative;width:200px;height:60px"><span>${name}</span></button>`).join('') + '<div style="height:900px"></div>';
      document.body.append(box);
      for (const on of box.querySelectorAll('button')) on.addEventListener('click', () => box.setAttribute('data-pressed', `${box.getAttribute('data-pressed') ?? ''}${on.textContent} `));
    });
    const box = page.locator('#box');
    return { one: box.locator('#One'), two: box.locator('#Two'), pressed: async () => ((await box.getAttribute('data-pressed')) ?? '').trim() };
  }
  /** Down on it, then what happens meanwhile, then up at the same spot, or `to` another. */
  async function press(page: Page, on: Locator, meanwhile: () => Promise<unknown>, to?: Locator) {
    const at = await middle(on);
    const end = to ? await middle(to) : at;
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await meanwhile();
    await page.mouse.move(end.x, end.y);
    await page.mouse.up();
    // Whatever comes after the pointer is up has come.
    await page.evaluate(() => new Promise((done) => setTimeout(done, 50)));
  }
  const nothing = () => Promise.resolve();

  test('goes to the button it went down on, whether that leaves, another comes in its place or its words are drawn anew', async ({ page }) => {
    const { one, two, pressed } = await buttons(page);
    await press(page, one, () => one.evaluate((on) => (on.style.left = '300px')));
    expect(await pressed()).toBe('One');
    await one.evaluate((on) => (on.style.left = '0'));
    await press(page, one, () => one.evaluate((on) => on.nextElementSibling!.after(on)));
    expect(await pressed()).toBe('One One');
    await press(page, two, () => two.evaluate((on) => (on.innerHTML = '<span>Two</span>')));
    expect(await pressed()).toBe('One One Two');
  });

  test('does nothing where it ends on something else, or the button has gone, can’t be pressed or is another one by then', async ({ page }) => {
    const { one, two, pressed } = await buttons(page);
    await press(page, one, nothing, two);
    await press(page, one, () => page.mouse.move(500, 500), two);
    const again = async (meanwhile: (on: HTMLElement) => void) => {
      await press(page, one, () => one.evaluate(meanwhile));
      expect(await pressed()).toBe('');
    };
    await again((on) => ((on as HTMLButtonElement).disabled = true, (on.style.left = '300px')));
    await one.evaluate((on) => ((on as HTMLButtonElement).disabled = false, (on.style.left = '0')));
    await again((on) => ((on.textContent = 'Three'), (on.style.left = '300px')));
    await one.evaluate((on) => (on.style.left = '0'));
    await again((on) => on.remove());
  });

  test('counts once each time: pressed twice, it is pressed twice', async ({ page }) => {
    const { one, pressed } = await buttons(page);
    await one.dblclick();
    expect(await pressed()).toBe('One One');
    await press(page, one, () => one.evaluate((on) => (on.style.top = '100px')));
    await press(page, one, nothing);
    expect(await pressed()).toBe('One One One One');
  });

  test.describe('with a finger', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('goes to the button it went down on and never to what has come there, and a page that is moved from a button presses nothing', async ({ page }) => {
      const { one, two, pressed } = await buttons(page);
      const phone = await page.context().newCDPSession(page);
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) => phone.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
      const at = await middle(one);
      await touch('touchStart', at);
      await one.evaluate((on) => on.nextElementSibling!.after(on));
      await touch('touchEnd');
      await expect.poll(pressed).toBe('One');
      const from = await middle(two);
      await touch('touchStart', from);
      for (let y = 10; y <= 60; y += 10) await touch('touchMove', { x: from.x, y: from.y - y });
      await touch('touchEnd');
      await page.waitForTimeout(600);
      expect(await pressed()).toBe('One');
    });
  });
});

test('Undo pressed while its message is still coming takes the change back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/team');
  const COMPANY = 'Bayan Hosting';
  await page.getByRole('link', { name: `Open their page: ${COMPANY}`, exact: true }).click();
  const name = (now: string) => page.getByRole('button', { name: `Change the company’s name: ${now}` });
  await name(COMPANY).click();
  const rename = page.getByRole('dialog', { name: 'Change the company’s name' });
  await rename.getByRole('textbox').fill('Bayan Data Hosting');
  await rename.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(name('Bayan Data Hosting')).toBeVisible();
  const undo = page.getByRole('button', { name: 'Undo', exact: true }).last();
  const at = await middle(undo);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  // Another message makes it go up by more than its own height.
  await undo.evaluate((on) => (on.style.translate = '0 -60px'));
  await page.mouse.up();
  try {
    await expect(name(COMPANY)).toBeVisible();
  } catch (lost) {
    // The tests after this one find the company as it was.
    await undo.press('Enter');
    await expect(name(COMPANY)).toBeVisible();
    throw lost;
  }
});

test('Undo on Today takes the answer back though the page goes on while it is pressed', async ({ page, browser }) => {
  const issue = (of: Page, title: string) =>
    trpc<{ id: string }>(
      of.request,
      'registers.create',
      { projectId: DEMO.project, kind: 'issue', entry: { title, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: '2027-03-05', sharing: 'internal' }, fields: { impact: null, action: null } },
      'mutation',
    );
  const entry = async (entryId: string) => (await trpc<{ entry: { status: string; version: number } }>(page.request, 'registers.entry', { entryId }, 'query')).entry;
  const needs = async () => (await trpc<{ matters: unknown[] }>(page.request, 'matters.list', { projectId: DEMO.project }, 'query')).matters.length;
  const colleague = await browser.newPage();
  await signInAs(colleague, USERS.hana.email, null);
  await signInAs(page, USERS.layla.email, null);
  const HELP = 'The help page opens in the wrong language.';
  const made = [(await issue(page, HELP)).id];
  try {
    await page.goto('/today');
    const main = page.getByRole('main');
    await (await needing(page, 'An issue is past its date', HELP)).getByRole('button', { name: 'Mark it resolved', exact: true }).click();
    await expect(main.getByText(`Resolved: ${HELP}`, { exact: true })).toBeVisible();
    expect((await entry(made[0]!)).status).toBe('resolved');
    await expect(heading(page, `${await needs()} things need you`)).toBeVisible();

    // The guard against a double press holds for 0.4 seconds of the page's clock, which this computer may need to let the button go.
    await page.evaluate(() => {
      const [now, from] = [performance.now.bind(performance), performance.now()];
      performance.now = () => from + (now() - from) / 100;
    });
    const at = await middle(main.getByRole('button', { name: 'Undo', exact: true }));
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    // A colleague finds another one meanwhile, which the page then asks about too.
    made.push((await issue(colleague, 'The clinic list has two spellings of one clinic.')).id);
    await expect(heading(page, `${await needs()} things need you`)).toBeVisible();
    await page.mouse.up();
    await expect.poll(async () => (await entry(made[0]!)).status).toBe('open');
  } finally {
    for (const entryId of made) {
      const { status, version } = await entry(entryId);
      if (status === 'open') await trpc(page.request, 'registers.setStatus', { entryId, version, status: 'resolved', reviewed: false, reviewOn: null, note: null }, 'mutation');
    }
    await colleague.close();
  }
});
