import { expect, test, type Page } from '@playwright/test';
import { USERS, expectAccessible, heading, signInAs } from './helpers';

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

async function signOut(page: Page) {
  await page.getByRole('button', { name: /^Layla Haddad/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
}

test.describe('signing out', () => {
  test('every open tab goes to sign-in, and none of them puts the kept pages back', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/today');
    await expect(heading(page, 'Today')).toBeVisible();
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
    await expect(other.getByRole('heading', { name: 'Sign in to Almodeer' })).toBeVisible();
    await expect(other.getByText('Qamar patient portal')).toHaveCount(0);
  });

  test('without a connection this device forgets them at once, says what is still to come, and finishes it when it is online', async ({ page, context }) => {
    await signInAs(page, USERS.layla.email, '/today');
    await expect(heading(page, 'Today')).toBeVisible();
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
