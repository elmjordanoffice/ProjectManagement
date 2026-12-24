import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO, presetLook, setLanguage, signInAs, tile, USERS } from './helpers';

/**
 * The stage a project is in is what its manager set, and every page that prints it prints the same one, as the management
 * stage (decision E167): Stages, Report's home, the portfolio, and Today for an observer and for the client. Reads only.
 */
const WORDS = {
  en: { stated: /Management stage: ([^.\n]+)/, name: 'Management stage', stages: 'Stages' },
  ar: { stated: /مرحلة الإدارة: ([^.\n]+)/, name: 'مرحلة الإدارة', stages: 'المراحل' },
};

async function open(browser: Browser, who: keyof typeof USERS, at: string, locale: 'en' | 'ar'): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })).newPage();
  await presetLook(page, locale, 'light');
  await signInAs(page, USERS[who].email, at);
  return page;
}

// Signing in keeps the language of the page on the account, and the journeys after these read English.
test.afterAll(async ({ browser }) => {
  const page = await browser.newPage();
  for (const who of ['layla', 'maha', 'salma', 'noura'] as const) {
    await signInAs(page, USERS[who].email, null);
    await setLanguage(page.request, 'en');
  }
  await page.close();
});

for (const locale of ['en', 'ar'] as const) {
  test(`every page that prints the stage prints the same one, in ${locale === 'en' ? 'English' : 'Arabic'}`, async ({ browser }) => {
    const w = WORDS[locale];
    const manager = await open(browser, 'layla', '/report/stages', locale);
    const said = manager.getByRole('main').getByText(w.stated).first();
    await expect(said).toBeVisible();
    const stage = w.stated.exec((await said.textContent())!)![1]!;
    const stated = `${w.name}: ${stage}`;

    await manager.goto('/report');
    await expect(tile(manager, w.stages).getByText(stated, { exact: true })).toBeVisible();

    for (const who of ['maha', 'salma'] as const) {
      const today = await open(browser, who, '/today', locale);
      await expect(today.getByRole('main').getByRole('link', { name: stated, exact: true }), who).toBeVisible();
      await today.context().close();
    }

    const leader = await open(browser, 'noura', `/organisation/projects/${DEMO.project}`, locale);
    await expect(leader.getByRole('heading', { name: w.name, exact: true })).toBeVisible({ timeout: 30_000 });
    // The tile's name, and the stage under it.
    await expect.poll(() => leader.getByRole('main').innerText()).toMatch(new RegExp(`${w.name}\\s+${stage}(?:\\n|$)`));
  });
}
