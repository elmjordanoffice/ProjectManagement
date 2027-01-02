import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contractPageWords, contractPaperWords, firstContractWords, formatDate, handWords, interpolate, newProjectPageWords, pluralise, slipDay, type Locale } from '@almodeer/i18n';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { darkTile, drawn, expectAccessible, presetLook, signInAs, trpc, USERS } from './helpers';

/**
 * The first five minutes with a contract (docs/delivery-and-agile.md section 4.2), in both languages, for somebody who is on no project
 * yet. From Today two presses and the file bring the contract's dates, with no field before them. One date that can be read two ways is
 * answered, which settles the other; one that names no day is left open. The browser is closed, and another one goes on where that one
 * was. The details have what the contract says plainly and offer the rest in its own words. The project opens on Today, which says once how
 * long it runs; its Contract has the same dates, and there the one left open is said.
 * Deputy answers from the hand-written fixtures of fixtures/rimal-reading.ts.
 */

const here = path.dirname(fileURLToPath(import.meta.url));

const LOOKS: { locale: Locale; appearance: 'light' | 'dark'; file: string; title: string; client: string; names: RegExp; open: string }[] = [
  { locale: 'en', appearance: 'light', file: 'rimal-clinic-fit-out.docx', title: 'Rimal clinic, second floor', client: 'Rimal Clinics', names: /^The contract names 7\sdates$/, open: 'end of September 2027' },
  { locale: 'ar', appearance: 'dark', file: 'rimal-clinic-fit-out-ar.docx', title: 'تجهيز الطابق الثاني في عيادة الرمال', client: 'عيادات الرمال', names: /^يذكر العقد\s7\sمواعيد$/, open: 'نهاية سبتمبر ٢٠٢٧' },
];

const chosen = (file: string) => path.resolve(here, '../fixtures/contracts', file);

/** A browser that knows nothing of any before it. */
async function open(browser: Browser, { locale, appearance }: (typeof LOOKS)[number], at: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await presetLook(page, locale, appearance);
  await signInAs(page, USERS.lina.email, at);
  return page;
}

/** How far the dark tile's first action on a phone lies under the last words over it. */
const emptyOverAction = (page: Page): Promise<number> =>
  darkTile(page).evaluate((tile) => {
    const over = [...tile.querySelectorAll('a[href]')].find((one) => one.getBoundingClientRect().width > 280)?.getBoundingClientRect().top;
    // The page still has its look on a wide screen.
    if (over === undefined) return Infinity;
    const words = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT);
    let last = 0;
    for (const range = document.createRange(); words.nextNode(); ) {
      range.selectNodeContents(words.currentNode);
      const { bottom } = range.getBoundingClientRect();
      if (bottom <= over) last = Math.max(last, bottom);
    }
    return over - last;
  });

for (const look of LOOKS) {
  test(`${look.locale}: from Today without a project to the contract's dates, their open days, the details and the project`, async ({ browser }) => {
    test.setTimeout(240_000);
    resetDatabase();
    const { locale, title, client } = look;
    const w = newProjectPageWords(locale);
    const c = contractPageWords(locale).written;
    const at = { locale, today: '2027-03-10' };
    const long = (on: string) => formatDate(locale, on, 'long');
    const short = (on: string) => slipDay(at, on);
    const says = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });
    const button = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true });
    const row = (page: Page, words: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: words });

    // Two presses and the file, with no field between them.
    let page = await open(browser, look, '/today');
    const choose = button(page, w.contract.choose);
    await expect(choose).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    // The page's day is the server's, and not the browser's, which is another one here. The line that the contract's dates will come
    // onto stands there already and begins on that same day: the first month after it is April.
    await expect(page.getByText(formatDate(locale, at.today, 'full'), { exact: true })).toBeVisible();
    const tile = page.getByTestId('tile-lead');
    await expect(tile.getByRole('img', { name: firstContractWords(locale).empty })).toBeVisible();
    await expect(tile.getByText(formatDate(locale, '2027-04-01', 'month'), { exact: true })).toBeVisible();
    await expect(tile.getByText(drawn(formatDate(locale, '2027-03-01', 'month')), { exact: true })).toHaveCount(0);
    const chooser = page.waitForEvent('filechooser');
    await choose.click();
    await (await chooser).setFiles(chosen(look.file));
    await expect(page).toHaveURL(/\/projects\/new$/);
    await expect(says(page)).toHaveText(look.names, { timeout: 30_000 });
    await expect(page.getByText(interpolate(c.open.settlesBoth, { some: pluralise(locale, c.open.twoWays, 2) }), { exact: false })).toBeVisible();
    await expectAccessible(page);

    // One answer settles both days in figures, each on its own row now, and it can still be read the other way.
    const which = page.getByRole('group').filter({ has: page.getByRole('button', { name: short('2027-05-04'), exact: false }) });
    await which.getByRole('button').filter({ hasText: short('2027-04-05') }).click();
    await expect(row(page, short('2027-04-05'))).toHaveCount(1);
    await expect(row(page, short('2027-05-06'))).toHaveCount(1);
    await expect(which).toHaveCount(0);
    await expect(button(page, interpolate(c.open.instead, { date: short('2027-05-04') }))).toBeVisible();
    // The one that names no day stays, and says so.
    await expect(row(page, look.open)).toContainText(c.open.because.no_day);

    // The browser is closed. In another one the same person goes on from Today, and the answer was kept with the contract.
    await page.context().close();
    page = await open(browser, look, '/today');
    await page.getByRole('main').getByRole('link', { name: w.first.goOn }).click();
    await expect(says(page)).toHaveText(look.names);
    await expect(row(page, short('2027-04-05'))).toHaveCount(1);
    await expect(row(page, look.open)).toContainText(c.open.because.no_day);
    await button(page, w.contract.next).click();

    // What the contract says plainly is filled in; the rest is offered in its own words.
    const field = (name: string) => page.getByRole('textbox', { name, exact: true });
    await expect(field(w.client)).toHaveValue(client);
    await expect(field(w.details.name)).toHaveValue(title);
    await expect(page.getByText(w.details.offer.open)).toHaveCount(2);
    for (const [name, on] of [[w.start, '2027-04-05'], [w.finish, '2027-08-30']] as const) {
      await expect(field(name)).toHaveValue('');
      await button(page, w.details.offer.from).first().click();
      const menu = page.getByRole('menu', { name: w.details.offer.dates });
      await menu.getByRole('menuitem', { name: long(on), exact: false }).click();
      await expect(field(name)).toHaveValue(long(on));
    }
    await expect(button(page, w.details.offer.from)).toHaveCount(0);
    if (locale === 'ar') await field(w.details.code).fill('RCF');
    await expectAccessible(page);
    await button(page, w.details.next).click();
    await button(page, w.people.next).click();

    // It opens on Today, which says how long it runs on this visit alone, and leads to what the contract leaves open.
    await expect(page).toHaveURL(/\/today$/);
    const runs = handWords(locale, at.today);
    await expect(page.getByRole('heading', { name: runs.beganRuns('2027-04-05', '2027-08-30') })).toBeVisible();
    await expectAccessible(page);
    // On a phone the dark tile under that is as high as what it says: nothing lies empty over its first action.
    const wide = page.viewportSize()!;
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => emptyOverAction(page)).toBeLessThan(40);
    await expect(page.getByRole('heading', { name: runs.beganRuns('2027-04-05', '2027-08-30') })).toBeVisible();
    await page.setViewportSize(wide);
    await page.getByRole('main').getByRole('link', { name: runs.beganOpen(1) }).click();
    // What was answered stands on its Contract, and what was left open is asked there, whatever Deputy has found by then.
    await expect(page).toHaveURL(/\/plan\/contract$/);
    await expect(page.getByRole('list', { name: w.ready.when })).toBeVisible();
    await expect(row(page, short('2027-04-05'))).toHaveCount(1);
    await expect(row(page, short('2027-05-06'))).toHaveCount(1);
    const left = row(page, look.open);
    await expect(left).toContainText(c.open.because.no_day);
    // The project has one contract, and nothing of it waits for a second one.
    const [project] = await trpc<{ id: string; startsOn: string; finishesOn: string }[]>(page.request, 'projects.list', undefined, 'query');
    expect(project).toMatchObject({ startsOn: '2027-04-05', finishesOn: '2027-08-30' });
    await expect.poll(() => trpc<{ status: string }[]>(page.request, 'projects.documents', { projectId: project!.id }, 'query')).toMatchObject([{ status: 'parsed' }]);
    expect(await trpc(page.request, 'newProject.kept', undefined, 'query')).toBeNull();

    // Its facts have the day that was said. The one left open is said on the project's own page.
    await page.getByRole('main').getByRole('link', { name: pluralise(locale, contractPageWords(locale).check, 6) }).click({ timeout: 60_000 });
    await expect(page).toHaveURL(/\/plan\/documents\/review$/);
    await expect(page.getByRole('main').getByText(short('2027-04-05'), { exact: false }).first()).toBeVisible();
    await expect(page.getByText(contractPaperWords(locale).fact.look.date_two_ways)).toHaveCount(0);
    await page.goBack();
    await left.getByRole('textbox', { name: c.open.day }).fill('2027-09-30');
    await left.getByRole('button', { name: c.open.take }).click();
    await expect(row(page, short('2027-09-30'))).toHaveCount(1);
    await expect(page.getByText(c.open.because.no_day)).toHaveCount(0);
    await page.context().close();
  });
}

test('on a slow line: the contract is read before the page has heard that there was none, and its dates stay', async ({ browser }) => {
  resetDatabase();
  const [look] = LOOKS;
  const w = newProjectPageWords(look!.locale);
  const page = await open(browser, look!, '/today');
  // What the page asks for as it opens is answered at once, while nothing is kept yet, and comes only after the file's own answer.
  const read = page.waitForResponse('**/api/new-project/files');
  let late: Promise<void> | undefined;
  await page.route(/\/trpc\/[^?]*newProject\.kept/, (route) => {
    late ??= (async () => {
      const before = await route.fetch();
      expect(await before.text()).not.toContain('rimal-clinic-fit-out');
      await read;
      await page.waitForTimeout(300);
      await route.fulfill({ response: before });
    })();
    return late;
  });
  // The file leaves once that question was answered, as it does where it takes longer to go up.
  let asked!: () => void;
  const first = new Promise<void>((then) => (asked = then));
  page.on('request', (one) => /newProject\.kept/.test(one.url()) && asked());
  await page.route('**/api/new-project/files', async (route) => {
    await first;
    await page.waitForTimeout(700);
    await route.continue();
  });
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('main').getByRole('button', { name: w.contract.choose, exact: true }).click();
  await (await chooser).setFiles(chosen(look!.file));
  await read;
  await late;
  const says = page.getByRole('main').getByRole('heading', { level: 1 });
  await expect(says).toHaveText(look!.names);
  // And they are what stays there, once everything that was on its way has come.
  await page.waitForLoadState('networkidle');
  await expect(says).toHaveText(look!.names);
  await page.context().close();
});
