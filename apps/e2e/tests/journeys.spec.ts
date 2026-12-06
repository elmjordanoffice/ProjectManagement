import { expect, test } from '@playwright/test';
import { USERS, heading, signInAs } from './helpers';

/**
 * Phase 0 is done when a person can sign in, switch language and appearance, see the demo
 * project's stages, parties, people and source passages, and invite a guest whose view is limited
 * by role (brief, section 9). Managers land on the project plan, the team on their tasks, and
 * everyone else on the overview.
 */

test('signs in from the sign-in screen: a manager lands on the project plan', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole('heading', { name: 'Sign in to Almodeer' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`^${USERS.layla.name}`) }).click();
  await expect(heading(page, 'Project plan')).toBeVisible();
  await expect(page).toHaveURL(/\/plan/);
  await page.getByRole('link', { name: 'Overview' }).click();
  await expect(heading(page, 'Overview')).toBeVisible();
  await expect(page.getByText('Qamar patient portal').first()).toBeVisible();
  await expect(page.getByText('Your role: Project manager')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Read the documents' })).toBeVisible();
});

test('says plainly when Google or Microsoft sign-in is not set up', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('alert')).toHaveText(/Google sign-in isn’t set up on this server yet/);
});

test('switches language and appearance, and remembers both on the account', async ({ page, browser }) => {
  await signInAs(page, USERS.yousef.email);
  // A team member lands on their tasks.
  await expect(heading(page, 'Tasks')).toBeVisible();

  await page.getByRole('button', { name: /^Yousef Karim/ }).click();
  await page.getByRole('radio', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await page.getByRole('radio', { name: 'داكن' }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark');
  await page.keyboard.press('Escape');
  await expect(heading(page, 'المهام')).toBeVisible();

  // A new browser, signed in as the same person, opens in Arabic and dark.
  const other = await browser.newContext();
  const fresh = await other.newPage();
  await signInAs(fresh, USERS.yousef.email);
  await expect(heading(fresh, 'المهام')).toBeVisible();
  await expect.poll(() => fresh.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark');
  await other.close();
});

test('shows the stages: current stage, the monitoring band and what should be ready', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/stages');
  await expect(heading(page, 'Stages')).toBeVisible();
  await expect(page.getByRole('button', { name: /Starting up Now/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('The contract read and understood')).toBeVisible();
  await page.getByRole('button', { name: /Planning Ahead/ }).click();
  await expect(page.getByText('Acceptance criteria for every deliverable')).toBeVisible();
  await page.getByRole('button', { name: /^Keeping on course/ }).click();
  await expect(page.getByText('Early warning on slipping commitments')).toBeVisible();
});

test('shows the parties and people on the project', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/team');
  await expect(heading(page, 'Team')).toBeVisible();
  for (const party of ['Sarab Systems', 'Qamar Health Cluster', 'Bayan Hosting']) {
    await expect(page.getByRole('heading', { name: party })).toBeVisible();
  }
  await expect(page.getByText('Khalid Mansour')).toBeVisible();
  // People on the team list who have not signed in yet.
  await expect(page.getByText('No account yet').first()).toBeVisible();
});

test('reads source passages, filters them and finds them from the command palette', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/documents');
  await page.getByRole('link', { name: /Services agreement/ }).click();
  await expect(heading(page, 'Services agreement: Qamar patient portal')).toBeVisible();
  await expect(page.getByText('The release for user acceptance testing is due on 15 June 2027.')).toBeVisible();

  await page.getByRole('searchbox', { name: 'Find in this document' }).fill('acceptance');
  await expect(page.getByText('Clause 4.3')).toBeVisible();
  await expect(page.getByText('Clause 1.1')).toHaveCount(0);

  await page.keyboard.press('Control+k');
  const palette = page.getByRole('combobox', { name: 'Command palette' });
  await palette.fill('penalty');
  await expect(page.getByRole('option', { name: /Clause|9\.1/ }).first()).toBeVisible();
  await palette.press('ArrowDown');
  await page.getByRole('option', { name: /9\.1/ }).first().click();
  await expect(page).toHaveURL(/passage=/);
});

test('invites a client representative whose view is limited to what the client is shown', async ({ page, browser }) => {
  const guest = 'nadia.karam@qamar-health.example';
  await signInAs(page, USERS.layla.email, '/team');
  await page.getByRole('button', { name: 'Invite someone' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('textbox', { name: 'Email address' }).fill(guest);
  await sheet.getByRole('radio', { name: /^Client representative/ }).click();
  await expect(sheet.getByRole('radio', { name: /^Qamar Health Cluster/ })).toHaveAttribute('aria-checked', 'true');
  await sheet.getByRole('button', { name: 'Create invitation' }).click();
  await expect(page.getByRole('heading', { name: 'Invitation ready' })).toBeVisible();
  const link = (await page.getByText(/\/invite\//).textContent())!.trim();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText(guest)).toBeVisible();

  // The guest signs in for the first time and accepts.
  const ctx = await browser.newContext();
  const g = await ctx.newPage();
  await signInAs(g, guest, new URL(link).pathname);
  await expect(g.getByText(/Layla Haddad invited you to Qamar patient portal as Client representative/)).toBeVisible();
  await g.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(heading(g, 'Overview')).toBeVisible();
  await expect(g.getByText('Your role: Client representative')).toBeVisible();

  // They see the client's side and ours, never the vendor.
  await g.goto('/team');
  await expect(g.getByRole('heading', { name: 'Qamar Health Cluster' })).toBeVisible();
  await expect(g.getByRole('heading', { name: 'Sarab Systems' })).toBeVisible();
  await expect(g.getByRole('heading', { name: 'Bayan Hosting' })).toHaveCount(0);
  await expect(g.getByRole('button', { name: 'Invite someone' })).toHaveCount(0);

  // The contract is shared with the client, so they can read it.
  await g.goto('/documents');
  await expect(g.getByText('Contract · 4 pages · 38 passages')).toBeVisible();
  await ctx.close();
});

test('a vendor representative sees only what is shared with their company', async ({ page }) => {
  await signInAs(page, USERS.rami.email, '/documents');
  await expect(page.getByRole('link', { name: /Annex B: delivery schedule/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Services agreement/ })).toHaveCount(0);
  await page.goto('/team');
  await expect(page.getByRole('heading', { name: 'Bayan Hosting' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Qamar Health Cluster' })).toHaveCount(0);
});

test('an organisation owner without a project role sees the project and that the contract exists, not its text', async ({ page }) => {
  await signInAs(page, USERS.faris.email);
  await expect(heading(page, 'Overview')).toBeVisible();
  await expect(page.getByText('Your organisation role: Owner')).toBeVisible();
  await expect(page.getByRole('button', { name: 'See where the project stands' })).toBeVisible();
  await page.goto('/documents');
  await expect(page.getByText('Contract · 4 pages · Text not shared with you')).toBeVisible();
  await page.getByRole('link', { name: /Services agreement/ }).click();
  await expect(page.getByText('You can see that this document exists, but not its text.')).toBeVisible();
  await expect(page.getByText('15 June 2027')).toHaveCount(0);
});

test('signing out forgets the session and the offline copy', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await expect(heading(page, 'Project plan')).toBeVisible();
  await page.getByRole('button', { name: /^Layla Haddad/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto('/team');
  await expect(page).toHaveURL(/\/sign-in/);
  const cached = await page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        const req = indexedDB.open('almodeer', 1);
        req.onsuccess = () => {
          const tx = req.result.transaction('kv', 'readonly');
          const get = tx.objectStore('kv').get('almodeer.cache');
          get.onsuccess = () => resolve((get.result as string | undefined) ?? null);
        };
        req.onerror = () => resolve(null);
      }),
  );
  expect(cached ?? '').not.toContain('Qamar patient portal');
});
