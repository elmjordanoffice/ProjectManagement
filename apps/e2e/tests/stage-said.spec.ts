import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO, presetLook, signInAs, USERS } from './helpers';

/**
 * The stage a project is in is what its manager set, and every page that prints it prints the same one, as the management
 * stage (decision E167): Stages, Report's home, the portfolio, and Today for an observer and for the client. Reads only.
 */
const WORDS = {
  en: { stated: /Management stage: ([^.\n]+)/, name: 'Management stage', eyebrow: (stage: string) => new RegExp(`Management stage \\d of 4 · ${stage}$`) },
  ar: { stated: /مرحلة الإدارة: ([^.\n]+)/, name: 'مرحلة الإدارة', eyebrow: (stage: string) => new RegExp(`مرحلة الإدارة \\d من 4 · ${stage}$`) },
};

async function open(browser: Browser, who: keyof typeof USERS, at: string, locale: 'en' | 'ar'): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })).newPage();
  await presetLook(page, locale, 'light');
  await signInAs(page, USERS[who].email, at);
  return page;
}

for (const locale of ['en', 'ar'] as const) {
  test(`every page that prints the stage prints the same one, in ${locale === 'en' ? 'English' : 'Arabic'}`, async ({ browser }) => {
    const w = WORDS[locale];
    const manager = await open(browser, 'layla', '/report/stages', locale);
    const said = manager.getByRole('main').getByText(w.stated).first();
    await expect(said).toBeVisible();
    const stage = w.stated.exec((await said.textContent())!)![1]!;
    const stated = `${w.name}: ${stage}`;

    await manager.goto('/report');
    await expect(manager.getByTestId('report-eyebrow')).toHaveText(w.eyebrow(stage));
    await expect(manager.getByRole('main').getByText(`${stated}.`).first()).toBeVisible();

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
