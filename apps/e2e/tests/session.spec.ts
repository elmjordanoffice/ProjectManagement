import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO, USERS, heading, presetLook, signInAs, trpc } from './helpers';

/**
 * The frame around every page: signing in and out, which organisation and project a person is
 * in, and switching between them on any screen size, the account menu, and each page's title.
 * People in two organisations are made fresh in each test: someone who signs up alone gets a
 * personal organisation, then the project manager invites them to the demo project.
 */

/** The project manager invites someone to the demo project as a team member; returns the invitation link's path. */
async function invite(browser: Browser, email: string): Promise<string> {
  const ctx = await browser.newContext();
  const pm = await ctx.newPage();
  await signInAs(pm, USERS.layla.email, null);
  const { link } = await trpc<{ id: string; link: string }>(pm.request, 'invitations.create', { email, orgRole: 'member', projectId: DEMO.project, projectRole: 'team' }, 'mutation');
  await ctx.close();
  return new URL(link).pathname;
}

/** A new person who first signs up alone (so they have a personal organisation), then joins the demo project. */
async function personInTwoOrganisations(browser: Browser, email: string): Promise<void> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, email, null);
  const me = await trpc<{ organisations: { kind: string }[] }>(page.request, 'me.get', undefined, 'query');
  expect(me.organisations.map((o) => o.kind)).toEqual(['personal']);
  const id = (await invite(browser, email)).split('/').pop();
  await trpc(page.request, 'invitations.accept', { id }, 'mutation');
  await ctx.close();
}

/** The offline copy the app keeps in IndexedDB (apps/app/src/lib/kv.ts), as text. */
function keptCopy(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const req = indexedDB.open('almodeer', 1);
        req.onsuccess = () => {
          const get = req.result.transaction('kv', 'readonly').objectStore('kv').get('almodeer.cache');
          get.onsuccess = () => resolve(String(get.result ?? ''));
          get.onerror = () => resolve('');
        };
        req.onerror = () => resolve('');
      }),
  );
}

const orgMenu = (page: Page, name: RegExp) => page.getByRole('button', { name, exact: false }).and(page.locator('[aria-haspopup="menu"]'));

test('someone who joins a company from their personal organisation lands in it, and switches between the two', async ({ page, browser }) => {
  const email = 'noor.hamdan@example.test';
  await signInAs(page, email, '/');
  await expect(heading(page, 'Overview')).toBeVisible();
  await expect(page.getByText('No projects yet')).toBeVisible();

  // The app keeps the personal organisation's empty project list. They open the invitation link at
  // once, while that list is still fresh, and accept.
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('"projects","list"');
  const link = await invite(browser, email);
  await page.goto(link);
  await page.getByRole('button', { name: 'Accept invitation' }).click();
  // A team member lands on their tasks in the project they just joined, not on an empty organisation.
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByText('Qamar patient portal').first()).toBeVisible();
  await expect(orgMenu(page, /Sarab Systems/)).toBeVisible();

  // The sidebar switches to the personal organisation straight away, without reloading the page.
  await orgMenu(page, /Sarab Systems/).click();
  await page.getByRole('menuitemradio', { name: 'Personal' }).click();
  await expect(orgMenu(page, /Personal/)).toBeVisible();
  await expect(page.getByText('No projects yet')).toBeVisible();
  await expect(page.getByText('Qamar patient portal')).toHaveCount(0);

  // And back again, from the command palette.
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Command palette' }).fill('Sarab');
  await page.getByRole('option', { name: 'Sarab Systems' }).click();
  await expect(orgMenu(page, /Sarab Systems/)).toBeVisible();
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByText('Qamar patient portal').first()).toBeVisible();
});

test('on a phone, the top bar switches organisation, by pointer or keyboard', async ({ page, browser }) => {
  const email = 'idris.salem@example.test';
  await personInTwoOrganisations(browser, email);
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, email, '/');
  await expect(heading(page, 'Tasks')).toBeVisible();

  const switcher = page.getByRole('button', { name: 'Qamar patient portal, Organisation' });
  await switcher.click();
  const menu = page.getByRole('menu', { name: 'Organisation' });
  const company = menu.getByRole('menuitemradio', { name: 'Sarab Systems' });
  const personal = menu.getByRole('menuitemradio', { name: 'Personal' });
  await expect(company).toHaveAttribute('aria-checked', 'true');
  // The arrow keys, Home and End move between the menu's items.
  await company.focus();
  await page.keyboard.press('ArrowDown');
  await expect(personal).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(company).toBeFocused();
  await page.keyboard.press('End');
  await expect(personal).toBeFocused();
  // Typing a letter moves to the item that starts with it.
  await page.keyboard.press('s');
  await expect(company).toBeFocused();
  await personal.click();

  await expect(page.getByText('No projects yet')).toBeVisible();
  await page.getByRole('button', { name: 'Personal, Organisation' }).click();
  await page.getByRole('menuitemradio', { name: 'Sarab Systems' }).click();
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(switcher).toBeVisible();
});

test('a failed check of who is signed in never falls back to what was kept for the person before', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/overview');
  await expect(page.getByText('Only you can see these.')).toBeVisible();
  // Wait until the offline copy holds the project manager's private people prompts.
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('"overloaded"');

  // From here on, note if the project manager's private section ever shows, even for a moment.
  await page.addInitScript(() => {
    const w = window as unknown as { sawPrevious: boolean };
    w.sawPrevious = false;
    new MutationObserver(() => {
      if (document.body?.innerText.includes('Only you can see these.')) w.sawPrevious = true;
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  // The co-manager signs in on the same browser while the server cannot say who is signed in.
  await page.context().clearCookies();
  await page.route(/\/trpc\/[^?]*me\.get/, (route) => route.fulfill({ status: 503, contentType: 'text/plain', body: 'Service unavailable' }));
  await signInAs(page, USERS.hana.email, '/overview');
  await expect(page.getByRole('alert').getByText('This didn’t load')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /^Layla Haddad/ })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { sawPrevious: boolean }).sawPrevious)).toBe(false);

  // Once the server answers, the co-manager sees their own overview.
  await page.unroute(/\/trpc\/[^?]*me\.get/);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Commitments at risk' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Hana Aziz/ })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { sawPrevious: boolean }).sawPrevious)).toBe(false);
});

test('someone with only an invitation waiting can change the language or sign out instead of accepting', async ({ page, browser }) => {
  const email = 'wrong.account@example.test';
  await invite(browser, email);
  await signInAs(page, email, '/');
  await expect(heading(page, 'You’ve been invited')).toBeVisible();
  await page.getByRole('radio', { name: 'العربية' }).click();
  await expect(heading(page, 'لديك دعوة')).toBeVisible();
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in/);
});

test('a Google or Microsoft sign-in that is cancelled or fails comes back to the sign-in screen, in the person’s language', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  // Where Better Auth sends someone who cancels on Google's consent screen (apps/server/test/auth.test.ts).
  await page.goto('/sign-in?error=access_denied');
  await expect(page.getByRole('alert')).toHaveText('أُلغي تسجيل الدخول. اختر حسابًا للمتابعة.');
  // The library's own error page leads to the same screen.
  await page.goto('/api/auth/error?error=state_mismatch');
  await expect(page).toHaveURL(/\/sign-in\?error=state_mismatch/);
  await expect(page.getByRole('alert')).toHaveText('تعذّر تسجيل الدخول. حاول مرة أخرى.');
});

test('the account menu is a menu of choices only; the language and appearance controls are in Settings', async ({ page, browser }) => {
  const email = 'panel.check@example.test';
  const id = (await invite(browser, email)).split('/').pop();
  await signInAs(page, email, null);
  await trpc(page.request, 'invitations.accept', { id }, 'mutation');
  await page.goto('/');
  await expect(heading(page, 'Tasks')).toBeVisible();

  const account = page.getByRole('button', { name: /^Panel Check/ });
  await expect(account).toHaveAttribute('aria-haspopup', 'menu');
  await account.click();
  // The labelled layer the menu opens in; it takes the dialog role once it has faded in.
  const panel = page.getByRole('dialog', { name: 'Account and settings' });
  await expect(panel).toBeVisible();
  const menu = panel.getByRole('menu', { name: 'Account and settings' });
  await expect(menu.getByRole('menuitem', { name: 'Settings' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Keyboard shortcuts' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
  // A menu holds menu items only: no radio groups, as a screen reader expects.
  await expect(panel.getByRole('radiogroup')).toHaveCount(0);
  const result = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);

  await menu.getByRole('menuitem', { name: 'Settings' }).click();
  await expect(heading(page, 'Settings')).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Language' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Appearance' })).toBeVisible();
});

test('every page has its own title, in the interface language', async ({ page, browser }) => {
  await page.goto('/sign-in');
  await expect(page).toHaveTitle('Sign in to Almodeer');

  const email = 'title.check@example.test';
  const id = (await invite(browser, email)).split('/').pop();
  await signInAs(page, email, null);
  await trpc(page.request, 'invitations.accept', { id }, 'mutation');
  await page.goto('/tasks');
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page).toHaveTitle('Tasks · Qamar patient portal · Almodeer');
  await page.getByRole('link', { name: 'Team' }).click();
  await expect(page).toHaveTitle('Team · Qamar patient portal · Almodeer');

  await page.getByRole('button', { name: /^Title Check/ }).click();
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  // The person's own Settings belong to no project, so the title names none.
  await expect(page).toHaveTitle('Settings · Almodeer');
  await page.getByRole('radio', { name: 'العربية' }).click();
  await expect(page).toHaveTitle('الإعدادات · المدير');
  await page.getByRole('link', { name: 'الفريق', exact: true }).click();
  await expect(page).toHaveTitle('الفريق · Qamar patient portal · المدير');
});
