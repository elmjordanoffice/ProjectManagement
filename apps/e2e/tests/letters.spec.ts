import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, setLanguage, signInAs, trpc } from './helpers';

/** What a browser fetches to write with (apps/app/src/theme/faces.web.ts): whose letters, when, and what writes the rest. */

const INTER = ['Inter_300Light', 'Inter_400Regular', 'Inter_500Medium', 'Inter_600SemiBold'];
const PLEX = ['IBMPlexSansArabic_400Regular', 'IBMPlexSansArabic_500Medium', 'IBMPlexSansArabic_600SemiBold'];

/** The faces a page asks for, as it asks. Those that `held` names wait until they are let go. */
async function facesAsked(page: Page, held?: RegExp) {
  const asked = new Set<string>();
  let letGo = () => {};
  const free = new Promise<void>((then) => (letGo = then));
  await page.route(/\.(?:woff2|ttf)$/, async (route) => {
    const name = /\/(\w+)\.[0-9a-f]{32}\.\w+$/.exec(route.request().url())![1]!;
    asked.add(name);
    if (held?.test(name)) await free;
    await route.continue();
  });
  return { asked: () => [...asked].sort(), letGo };
}

const speaks = (page: Page, locale: 'en' | 'ar') => page.addInitScript((locale) => localStorage.setItem('almodeer.locale', locale), locale);

/** What a link's page is sent with, before anything of the app has come (apps/server/src/outline.ts), and what the page draws in its place. */
for (const [locale, colorScheme] of [['en', 'light'], ['ar', 'dark']] as const) {
  test.describe(`a link to a paper, in ${locale}`, () => {
    test.use({ locale: locale === 'ar' ? 'ar-SA' : 'en-GB', colorScheme });

    test('shows its sheet at once, and the app draws the same one in the same place', async ({ page }) => {
      const held = { app: () => {}, answer: () => {} };
      const [app, answer] = [new Promise<void>((go) => (held.app = go)), new Promise<void>((go) => (held.answer = go))];
      await page.route(/\/_expo\/.*\.js$/, async (route) => (await app, route.continue()));
      await page.route(/\/trpc\/liveLink\.open/, async (route) => (await answer, route.continue()));
      const drawn = async (sheet: ReturnType<Page['locator']>) => ({ at: await sheet.boundingBox(), as: await sheet.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).direction]) });

      await page.goto('/r/no-such-link', { waitUntil: 'commit' });
      const sent = page.locator('.outline article');
      await expect(sent).toBeVisible();
      const before = await drawn(sent);
      held.app();
      const own = page.getByRole('article');
      await expect(own).toBeVisible();
      await expect(sent).toHaveCount(0);
      // The app's own picture never stands between the two.
      expect(await drawn(own)).toEqual(before);
      held.answer();
      await expect(page.getByRole('heading', { level: 1, name: locale === 'ar' ? 'لم يعد هذا الرابط يفتح' : 'This link no longer opens' })).toBeVisible();
    });
  });
}

/** And what any other page is sent with (apps/server/src/first.ts), in the language and look chosen on this device, whatever the browser asks for. */
for (const [locale, look] of [['en', 'light'], ['ar', 'dark']] as const) {
  test.describe(`the app on a slow line, in ${locale}`, () => {
    test.use({ locale: locale === 'ar' ? 'en-GB' : 'ar-SA', colorScheme: look === 'dark' ? 'light' : 'dark' });

    test('shows its ground and its logo at once, and draws the same in the same place', async ({ page }) => {
      await page.addInitScript(([locale, look]) => (localStorage.setItem('almodeer.locale', locale!), localStorage.setItem('almodeer.appearance', look!)), [locale, look] as const);
      const held = { app: () => {}, letters: () => {} };
      const [app, letters] = [new Promise<void>((go) => (held.app = go)), new Promise<void>((go) => (held.letters = go))];
      await page.route(/\/_expo\/.*\.js$/, async (route) => (await app, route.continue()));
      await page.route(/\.woff2$/, async (route) => (await letters, route.continue()));
      const ground = (of: ReturnType<Page['locator']>) => of.evaluate((el) => {
        let at: Element | null = el;
        while (at && getComputedStyle(at).backgroundColor === 'rgba(0, 0, 0, 0)') at = at.parentElement;
        return at && [getComputedStyle(at).backgroundColor, getComputedStyle(el).direction];
      });

      await page.goto('/sign-in', { waitUntil: 'commit' });
      const sent = page.locator('#first img');
      await expect.poll(() => sent.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1600);
      const before = [await sent.boundingBox(), await ground(sent)];
      held.app();
      const own = page.getByRole('progressbar', { name: locale === 'ar' ? 'جارٍ التحميل' : 'Loading' }).getByRole('img');
      await expect(own).toBeVisible();
      await expect(sent).toHaveCount(0);
      expect([await own.boundingBox(), await ground(own)]).toEqual(before);
      held.letters();
      await expect(page.getByRole('heading').first()).toBeVisible();
    });
  });
}

test('an English page waits for Inter alone, and Arabic letters come for the words that hold some', async ({ page }) => {
  await speaks(page, 'en');
  const { asked, letGo } = await facesAsked(page, /^IBMPlex/);
  await page.goto('/sign-in');
  // Drawn, though not one Arabic letter has come.
  await expect(page.getByRole('heading', { name: 'Every project needs a manager' })).toBeVisible();
  const other = page.getByRole('button', { name: 'العربية' });
  await expect(other).toBeVisible();
  const weight = await other.getByText('العربية').evaluate((el) => getComputedStyle(el).fontFamily.split(',').find((family) => family.includes('Arabic'))!.trim().replace(/["']/g, ''));
  await expect.poll(asked).toEqual([weight, ...INTER]);
  // Words whose letters are on their way are never drawn in another face first.
  expect(await page.evaluate(() => [...new Set([...document.fonts].map(({ display }) => display))])).toEqual(['block']);
  letGo();
  await expect.poll(() => page.evaluate((weight) => [...document.fonts].find(({ family }) => family.replace(/["']/g, '') === weight)!.status, weight)).toBe('loaded');
  // The next visit has it from the start, and waits for no other.
  expect(await page.evaluate(() => localStorage.getItem('almodeer.letters')!.split(' ').sort())).toEqual([weight, ...INTER]);
  // The rest of them come once somebody is about to change to Arabic, so that the page has its words as it turns.
  await expect
    .poll(async () => {
      await page.mouse.move(0, 0);
      await other.hover();
      return asked();
    })
    .toEqual([...PLEX, ...INTER]);
});

test('an Arabic page is drawn once its own letters and its figures’ are here', async ({ page }) => {
  await speaks(page, 'ar');
  const { asked, letGo } = await facesAsked(page, /^IBMPlexSansArabic_600/);
  await page.goto('/sign-in');
  await expect.poll(asked).toEqual([...PLEX, ...INTER]);
  await expect(page.getByRole('progressbar', { name: 'جارٍ التحميل' })).toBeVisible();
  // The logo says nothing to someone who can't see it, so a wait this long is told as well, and taken back once the page is here.
  const told = page.getByRole('status').filter({ hasText: 'جارٍ التحميل' });
  await expect(told).toBeAttached();
  await expect(page.getByRole('heading')).toHaveCount(0);
  letGo();
  await expect(page.getByRole('heading').first()).toBeVisible();
  await expect(told).toHaveCount(0);
});

test('a letter that Inter doesn’t have is written by the next face, and never as a box', async ({ page }) => {
  await speaks(page, 'en');
  const { asked } = await facesAsked(page);
  await page.goto('/sign-in');
  await expect(page.getByRole('heading').first()).toBeVisible();
  const before = asked();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  /**
   * Which faces the letters of a name came from. A box would be a letter of a face that has none for it. The browser is asked
   * once it has given the name its place, since until then it knows of no letters, and what it says is there to see.
   */
  const writes = async (name: string) => {
    await page.evaluate((name) => {
      const line = document.createElement('p');
      line.id = 'line';
      line.style.fontFamily = getComputedStyle(document.querySelector('[role="heading"], h1')!).fontFamily;
      line.textContent = name;
      document.getElementById('line')?.remove();
      Object.assign(line.style, { position: 'fixed', top: '0', zIndex: '9999' });
      document.body.append(line);
      line.getBoundingClientRect();
    }, name);
    const { root } = await cdp.send('DOM.getDocument');
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#line' });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    const line = page.locator('#line');
    const drawn = await line.screenshot();
    await line.evaluate((line) => (line.style.color = 'transparent'));
    expect(drawn.equals(await line.screenshot()), `${name} is there to see`).toBe(false);
    return fonts.map(({ familyName, isCustomFont, glyphCount }) => ({ ours: isCustomFont, inter: familyName.startsWith('Inter'), letters: glyphCount }));
  };
  for (const name of ['Şebnem', 'Gündoğdu', 'Erdős', 'Łukasz', 'Şebnem'.normalize('NFD')]) expect(await writes(name), name).toEqual([{ ours: true, inter: true, letters: name.normalize('NFC').length }]);
  const others = await writes('Наталия');
  expect(others.every(({ ours }) => !ours)).toBe(true);
  expect(others.reduce((sum, { letters }) => sum + letters, 0)).toBe(7);
  // Nor is a face fetched that couldn't help.
  expect(asked()).toEqual(before);
});

test('a page that is printed has its letters before the dialog opens', async ({ page }) => {
  // The dialog is replaced in every frame, and what the page had when it was asked for is kept.
  await page.addInitScript(() => {
    window.print = () => {
      const has = [...document.fonts].filter(({ status }) => status === 'loaded').map(({ family }) => family.replace(/["']/g, ''));
      const body = document.body.getBoundingClientRect();
      Object.assign(window.top!, { printed: { has: has.sort(), coming: [...document.fonts].filter(({ status }) => status === 'loading').length, high: body.height } });
    };
  });
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'ar');
  const { id: briefId } = await trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'team', meetsOn: '2027-03-16', title: 'مراجعة الواجهات', language: 'ar' }, 'mutation');
  try {
    await page.goto(`/today/brief/${briefId}?half=table`);
    await page.getByRole('main').getByRole('button', { name: 'طباعة', exact: true }).click();
    type Printed = { has: string[]; coming: number; high: number };
    const printed = () => page.evaluate(() => (window as Window & { printed?: Printed }).printed);
    await expect.poll(printed).toMatchObject({ coming: 0, has: expect.arrayContaining(['IBMPlexSansArabic_400Regular', 'IBMPlexSansArabic_600SemiBold']) });
    expect((await printed())!.high).toBeGreaterThan(100);
  } finally {
    await trpc(page.request, 'briefs.delete', { briefId }, 'mutation');
    await setLanguage(page.request, 'en');
  }
});
