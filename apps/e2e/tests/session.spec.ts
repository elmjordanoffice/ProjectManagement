import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO, USERS, heading, openFromSidebar, presetLook, showMore, signInAs, trpc, waitingForDecision } from './helpers';

/**
 * The frame around every page: signing in and out, which organisation and project a person is
 * in, and switching between them on any screen size or in two tabs at once, the account menu,
 * and each page's title.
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
  // The owner of their personal organisation, with no project in it, lands on Organisation → Projects in Today's place
  // (docs/delivery-and-agile.md section 4.7), the portfolio since Phase 5c: its empty state, "No project yet", with "New
  // project" under it (docs/closure-and-portfolio.md section 3.5).
  await expect(page.getByRole('heading', { name: 'No project yet' })).toBeVisible();
  await expect(page).toHaveURL(/\/organisation\/projects$/);

  // The app keeps the personal organisation's empty project list. They open the invitation link at
  // once, while that list is still fresh, and accept.
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('"projects","list"');
  const link = await invite(browser, email);
  await page.goto(link);
  await page.getByRole('button', { name: 'Accept invitation' }).click();
  // A team member lands on Today in the project they just joined, not on an empty organisation.
  await expect(heading(page, 'Today')).toBeVisible();
  await expect(page.getByText('Qamar patient portal').first()).toBeVisible();
  await expect(orgMenu(page, /Sarab Systems/)).toBeVisible();

  // The sidebar switches to the personal organisation straight away, without reloading the page.
  await orgMenu(page, /Sarab Systems/).click();
  await page.getByRole('menuitemradio', { name: 'Personal' }).click();
  await expect(orgMenu(page, /Personal/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No project yet' })).toBeVisible();
  await expect(page.getByText('Qamar patient portal')).toHaveCount(0);

  // And back again, from the command palette.
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Command palette' }).fill('Sarab');
  await page.getByRole('option', { name: 'Sarab Systems' }).click();
  await expect(orgMenu(page, /Sarab Systems/)).toBeVisible();
  await expect(heading(page, 'Today')).toBeVisible();
  await expect(page.getByText('Qamar patient portal').first()).toBeVisible();

  // Reopened in the same organisation, with the company's answers kept, requests still name the
  // organisation: a page not seen before loads.
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('Qamar patient portal');
  await page.goto('/report/stages');
  await expect(heading(page, 'Stages')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('on a phone, the project’s line over Today switches organisation, by pointer or keyboard', async ({ page, browser }) => {
  const email = 'idris.salem@example.test';
  await personInTwoOrganisations(browser, email);
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, email, '/');
  await expect(heading(page, 'Today')).toBeVisible();

  const switcher = page.getByRole('button', { name: 'Qamar patient portal, Organisation' });
  // Opened from the keyboard, the menu puts focus on the organisation open now.
  await switcher.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Organisation' });
  const company = menu.getByRole('menuitemradio', { name: 'Sarab Systems' });
  const personal = menu.getByRole('menuitemradio', { name: 'Personal' });
  await expect(company).toHaveAttribute('aria-checked', 'true');
  await expect(company).toBeFocused();
  // The arrow keys, Home and End move between the menu's items: the organisations, then "New project" and Knowledge, which a
  // phone offers here as it has no sidebar (docs/delivery-and-agile.md section 4.1; docs/knowledge-and-archive.md section 3.4).
  const newProject = menu.getByRole('menuitem', { name: 'New project' });
  const knowledge = menu.getByRole('menuitem', { name: 'Knowledge' });
  await page.keyboard.press('ArrowDown');
  await expect(personal).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(newProject).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(knowledge).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(company).toBeFocused();
  await page.keyboard.press('End');
  await expect(knowledge).toBeFocused();
  // Typing a letter moves to the item that starts with it; with Alt, Ctrl or Cmd it is a shortcut.
  await page.keyboard.press('s');
  await expect(company).toBeFocused();
  await page.keyboard.press('Alt+p');
  await expect(company).toBeFocused();

  // Switched while offline, with no project list kept for the other organisation, the page says
  // it is loading, and lands once the connection is back.
  await page.context().setOffline(true);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main').getByRole('progressbar', { name: 'Loading' })).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByRole('heading', { name: 'No project yet' })).toBeVisible();
  // Focus goes to the organisation open now, though it is not the first in the list.
  await page.getByRole('button', { name: 'Personal, Organisation' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitemradio', { name: 'Personal' })).toBeFocused();
  await page.getByRole('menuitemradio', { name: 'Sarab Systems' }).click();
  await expect(heading(page, 'Today')).toBeVisible();
  await expect(switcher).toBeVisible();
});

test('two tabs of one browser stay in different organisations without undoing each other', async ({ page, browser }) => {
  const email = 'tala.mansour@example.test';
  await personInTwoOrganisations(browser, email);
  await signInAs(page, email, '/');
  await expect(heading(page, 'Today')).toBeVisible();
  // A second tab moves to the personal organisation.
  const other = await page.context().newPage();
  await other.goto('/');
  await expect(heading(other, 'Today')).toBeVisible();
  await orgMenu(other, /Sarab Systems/).click();
  await other.getByRole('menuitemradio', { name: 'Personal' }).click();
  await expect(other.getByRole('heading', { name: 'No project yet' })).toBeVisible();

  // The first tab stays in the company. Changing its appearance asks the server for nothing else:
  // the answers it holds are still the company's, so none is forgotten and fetched again.
  const asked: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/trpc/')) asked.push(new URL(r.url()).pathname.slice('/trpc/'.length));
  });
  const saved = page.waitForResponse((r) => r.url().includes('me.updatePreferences'));
  await page.getByRole('switch', { name: 'Dark appearance' }).click();
  await saved;
  await page.waitForTimeout(1500);
  expect(asked).toEqual(['me.updatePreferences']);
  await expect(heading(page, 'Today')).toBeVisible();
  await expect(orgMenu(page, /Sarab Systems/)).toBeVisible();

  // The first tab then writes the offline copy, with the company's projects in it. The second tab,
  // reloaded in the personal organisation, never shows them, even for a moment.
  await openFromSidebar(page, 'Plan', 'Team and roles');
  await expect(heading(page, 'Team and roles')).toBeVisible();
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('Qamar patient portal');
  await other.addInitScript(() => {
    const w = window as unknown as { sawCompany: boolean };
    w.sawCompany = false;
    new MutationObserver(() => {
      if (document.body?.innerText.includes('Qamar patient portal')) w.sawCompany = true;
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await other.reload();
  await expect(other.getByRole('heading', { name: 'No project yet' })).toBeVisible();
  await expect(orgMenu(other, /Personal/)).toBeVisible();
  expect(await other.evaluate(() => (window as unknown as { sawCompany: boolean }).sawCompany)).toBe(false);
});

test('a failed check of who is signed in never falls back to what was kept for the person before', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  // The people prompts' card, among the cards waiting for a decision, says they are hers alone.
  await waitingForDecision(page, (list) => list.getByText('Only you can see these.'));
  await expect(page.getByText('Only you can see these.').first()).toBeVisible();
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
  await signInAs(page, USERS.hana.email, '/today');
  await expect(page.getByRole('alert').getByText('This didn’t load')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /^Layla Haddad/ })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { sawPrevious: boolean }).sawPrevious)).toBe(false);

  // Once the server answers, the co-manager sees their own overview.
  await page.unroute(/\/trpc\/[^?]*me\.get/);
  await page.getByRole('button', { name: 'Try again' }).click();
  await showMore(page);
  await expect(page.getByRole('heading', { name: 'Commitments late or at risk' })).toBeVisible();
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
  // A sign-in on an address that already has an account, opened another way, is joined to it only
  // when both confirmed the address; the person is sent back to the way they signed in before.
  await page.goto('/sign-in?error=account_not_linked');
  await expect(page.getByRole('alert')).toHaveText('لهذا البريد الإلكتروني حساب هنا أُنشئ بطريقة دخول أخرى. سجّل الدخول بالطريقة التي استخدمتها من قبل.');
});

test('the account menu is a menu of choices only; the language and appearance controls are in Settings', async ({ page, browser }) => {
  const email = 'panel.check@example.test';
  const id = (await invite(browser, email)).split('/').pop();
  await signInAs(page, email, null);
  await trpc(page.request, 'invitations.accept', { id }, 'mutation');
  await page.goto('/');
  await expect(heading(page, 'Today')).toBeVisible();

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
  // A tap outside the menu closes it, and focus goes back to the control that opened it.
  await page.mouse.click(720, 450);
  await expect(panel).toHaveCount(0);
  await expect(account).toBeFocused();

  await account.click();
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
  await page.goto('/run/tasks');
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page).toHaveTitle('Tasks · Qamar patient portal · Almodeer');
  await openFromSidebar(page, 'Plan', 'Team and roles');
  await expect(page).toHaveTitle('Team and roles · Qamar patient portal · Almodeer');
  // A page inside a section takes its own heading, not the section's name.
  await page.goto('/plan/plans/charter');
  await expect(heading(page, 'Charter')).toBeVisible();
  await expect(page).toHaveTitle('Charter · Qamar patient portal · Almodeer');

  await page.getByRole('button', { name: /^Title Check/ }).click();
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  // The person's own Settings belong to no project, so the title names none.
  await expect(page).toHaveTitle('Settings · Almodeer');
  // Saved to the account before the next page loads, so the reload keeps Arabic.
  const saved = page.waitForResponse((r) => r.url().includes('me.updatePreferences'));
  await page.getByRole('radio', { name: 'العربية' }).click();
  await saved;
  await expect(page).toHaveTitle('الإعدادات · المدير');
  await page.goto('/plan/plans/charter');
  await expect(page).toHaveTitle('ميثاق المشروع · Qamar patient portal · المدير');
  await page.getByRole('link', { name: 'الفريق والأدوار', exact: true }).click();
  await expect(page).toHaveTitle('الفريق والأدوار · Qamar patient portal · المدير');
});
