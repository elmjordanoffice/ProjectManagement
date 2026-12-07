import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, heading, setLanguage, signInAs, trpc } from './helpers';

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
  // The status strip says how the project stands, each fact opening its page (UX-12).
  const status = page.getByRole('list', { name: 'Project status' });
  await expect(status.getByTestId('status-key-date')).toHaveText('Go-live due 31 Aug 2027, planned 22 Aug 2027');
  await expect(status.getByTestId('status-stage')).toHaveText('Stage: Starting up');
  await expect(status.getByTestId('status-late')).toHaveText(/^\d+ late tasks$/);
  await expect(status.getByTestId('status-at-risk')).toHaveText(/^\d+ commitments? at risk$/);
  await expect(page.getByText('Your role: Project manager')).toHaveCount(0);
  // The Next step follows delivery before setup: Layla's own contract milestone, past its date, comes before the reading (UX-10).
  await expect(page.getByTestId('next-step')).toHaveText('Solution design accepted is yours and is 3 days past its due date.');
  await page.getByRole('button', { name: 'Open the task' }).click();
  const task = page.getByRole('dialog', { name: 'Solution design accepted' });
  await expect(task).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(task).toHaveCount(0);

  // The late-task count opens the Project plan already filtered to late work, and the filter stays in the address.
  await status.getByTestId('status-late').click();
  await expect(page).toHaveURL(/\/plan\?filter=late/);
  const late = page.getByRole('button', { name: /^\d+ late tasks?$/ });
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('listitem', { name: /, Project kick-off$/ })).toHaveCount(0);
  await page.reload();
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  // Switching the filter off leaves the address clean again.
  await late.click();
  await expect(late).toHaveAttribute('aria-pressed', 'false');
  await expect(page).not.toHaveURL(/filter=/);
});

test('says plainly when Google or Microsoft sign-in is not set up', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('alert')).toHaveText(/Google sign-in isn’t set up on this server yet/);
});

test('switches language and appearance in Settings, and remembers both on the account', async ({ page, browser }) => {
  await signInAs(page, USERS.yousef.email);
  // A team member lands on their tasks.
  await expect(heading(page, 'Tasks')).toBeVisible();

  // Language and appearance live in Settings, opened from the account menu (UX-59).
  await page.getByRole('button', { name: /^Yousef Karim/ }).click();
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  await expect(heading(page, 'Settings')).toBeVisible();
  await page.getByRole('radio', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(heading(page, 'الإعدادات')).toBeVisible();
  await page.getByRole('radio', { name: 'داكن' }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark');
  await page.getByRole('link', { name: 'المهام', exact: true }).click();
  await expect(heading(page, 'المهام')).toBeVisible();

  // A new browser, signed in as the same person, opens in Arabic and dark.
  const other = await browser.newContext();
  const fresh = await other.newPage();
  await signInAs(fresh, USERS.yousef.email);
  await expect(heading(fresh, 'المهام')).toBeVisible();
  await expect.poll(() => fresh.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark');
  await other.close();
  // The account keeps both, and the journeys after this one read Yousef's pages in English.
  await trpc(page.request, 'me.updatePreferences', { locale: 'en', appearance: 'system' }, 'mutation');
});

test('shows the stages: current stage, the monitoring band and what should be ready', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/stages');
  await expect(heading(page, 'Stages')).toBeVisible();
  await expect(page.getByRole('button', { name: /Starting up Now/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('The contract read and understood')).toBeVisible();
  // Almodeer's own note on how the list is checked is not Deputy speaking, so it carries no orange mark (UX-66).
  const note = page.getByText(/^Almodeer checks the first two stages/).locator('..');
  await expect(note.locator('svg')).toHaveCount(1);
  await expect(note.locator('svg [fill="#FF5F1A"]')).toHaveCount(0);
  // An item not ready yet links to the page that clears it (UX-25).
  await page.getByRole('button', { name: 'Open the documents' }).first().click();
  await expect(heading(page, 'Documents')).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: /Planning Ahead/ }).click();
  await expect(page.getByText('Acceptance criteria for every deliverable')).toBeVisible();
  await page.getByRole('button', { name: /^Keeping on course/ }).click();
  await expect(page.getByText('Early warning on slipping commitments')).toBeVisible();
});

test('a client or vendor representative sees the stage strip alone, never the project team’s readiness list', async ({ page }) => {
  for (const who of [USERS.salma, USERS.rami]) {
    await signInAs(page, who.email, '/stages');
    await expect(heading(page, 'Stages')).toBeVisible();
    await expect(page.getByText('Where the project stands: its four stages, and the one it is in now.')).toBeVisible();
    await expect(page.getByText('Starting up').first()).toBeVisible();
    await expect(page.getByText('Now', { exact: true })).toBeVisible();
    // No checklist, no heading for it, and the stages are not buttons that would only change it.
    await expect(page.getByText('What a strong project manager has ready')).toHaveCount(0);
    await expect(page.getByText('The contract read and understood')).toHaveCount(0);
    await expect(page.getByText('The client’s real objective in one sentence')).toHaveCount(0);
    await expect(page.locator('[aria-pressed]')).toHaveCount(0);
    await page.context().clearCookies();
  }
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

test('words the Team page for a client or vendor from their own side', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/team');
  await expect(heading(page, 'Team')).toBeVisible();
  await expect(page.getByText(/^Project team · \d+ people$/)).toBeVisible();
  await expect(page.getByText(/^Your organisation · \d+ people$/)).toBeVisible();
  await expect(page.getByText('Our team')).toHaveCount(0);
  // Whether our staff have accounts is not the client's business.
  await expect(page.getByText('No account yet')).toHaveCount(0);
  // The sidebar names the organisation they work with as the project team, not as their organisation.
  await expect(page.getByText('Project team', { exact: true })).toBeVisible();
  // Deputy is described as the project team's assistant, not as working for them.
  await page.getByRole('button', { name: /^Deputy/ }).click();
  await expect(page.getByRole('complementary', { name: 'Deputy' }).getByText('It does nothing on your behalf on this project, and it never writes to you.')).toBeVisible();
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
  // The owner reads neither the plan nor the commitments, so the strip holds the contract's date and the stage alone.
  const status = page.getByRole('list', { name: 'Project status' });
  await expect(status.getByTestId('status-key-date')).toHaveText(/^Contract date .+$/);
  await expect(status.getByTestId('status-stage')).toBeVisible();
  await expect(status.getByTestId('status-late')).toHaveCount(0);
  await expect(status.getByTestId('status-at-risk')).toHaveCount(0);
  // Nothing on the project needs them, and the card says so with nothing to press.
  await expect(page.getByTestId('next-step')).toHaveText('Nothing needs you today.');
  await expect(page.getByRole('button', { name: 'See where the project stands' })).toHaveCount(0);
  // Nothing of the contract's text is shared with them, so neither the navigation nor the Overview offers Documents.
  await expect(page.getByRole('link', { name: /^Documents/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Commitments/ })).toHaveCount(0);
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

/** The accessible names of the links or buttons in a region, in order. */
async function namesIn(region: Locator, role: 'link' | 'button'): Promise<string[]> {
  await expect(region.getByRole(role).first()).toBeVisible();
  return [...(await region.ariaSnapshot()).matchAll(new RegExp(`- ${role} "([^"]+)"`, 'g'))].map((m) => m[1]!);
}

/** The page names in the main navigation, in order: a badge adds nothing to a page's name. */
async function navNames(page: Page): Promise<string[]> {
  return namesIn(page.getByRole('navigation', { name: 'Main navigation' }), 'link');
}

const NAV = {
  layla: ['Project plan', 'Tasks', 'Overview', 'Documents', 'Charter and plans', 'Commitments', 'Team', 'Stages'],
  yousef: ['Tasks', 'Commitments', 'Project plan', 'Charter and plans', 'Documents', 'Team', 'Overview', 'Stages'],
  omar: ['Overview', 'Project plan', 'Charter and plans', 'Commitments', 'Documents', 'Team', 'Stages'],
  salma: ['Overview', 'Commitments', 'Documents', 'Team', 'Stages'],
  rami: ['Overview', 'Commitments', 'Documents', 'Team', 'Stages'],
  faris: ['Overview', 'Team'],
} as const;

/** What a page says when it is not for the person: none of these may greet anyone from their own navigation. */
const DEAD_ENDS = [
  'Commitments are for the project team',
  'The project plan and tasks are for the project team',
  'Nothing assigned to you',
  'Text not shared with you',
];

test('each role’s navigation starts with their landing page, and every page in it shows content', async ({ page }) => {
  test.setTimeout(240_000);
  for (const [who, expected] of Object.entries(NAV) as [keyof typeof NAV, readonly string[]][]) {
    // An earlier journey leaves some people reading in Arabic; these read in English.
    await signInAs(page, USERS[who].email, null);
    await setLanguage(page.request, 'en');
    await page.goto('/');
    await expect(heading(page, expected[0]!)).toBeVisible();
    expect(await navNames(page), who).toEqual(expected);
    for (const name of expected) {
      await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: new RegExp(`^${name}`) }).click();
      await expect(heading(page, name), `${who}: ${name}`).toBeVisible();
      for (const words of DEAD_ENDS) await expect(page.getByText(words), `${who}: ${name}`).toHaveCount(0);
    }
    // The command palette offers the same pages and no others, then the settings pages: Settings for
    // everyone, Project settings only for those who run the project.
    await page.keyboard.press('Control+k');
    const goTo = page.locator('[id^="palette-nav-"]');
    await expect(goTo).toHaveCount(expected.length);
    await expect(page.locator('#palette-settings')).toHaveCount(1);
    await expect(page.locator('#palette-project-settings')).toHaveCount(who === 'layla' ? 1 : 0);
    await page.keyboard.press('Escape');
    await page.context().clearCookies();
  }
});

test('a sponsor with nothing assigned opens Tasks on all tasks, and an empty My tasks offers them', async ({ page }) => {
  await signInAs(page, USERS.omar.email, '/tasks');
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'All tasks' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('Every task by phase: who does it, and whether it can start.')).toBeVisible();
  await page.getByRole('radio', { name: 'My tasks' }).click();
  await expect(page.getByText('Nothing assigned to you')).toBeVisible();
  await page.getByRole('button', { name: 'See all tasks' }).click();
  await expect(page.getByRole('radio', { name: 'All tasks' })).toHaveAttribute('aria-checked', 'true');
});

test('badges count only what needs action: decisions on the Overview, at-risk commitments the person owns', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await expect(heading(page, 'Project plan')).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  // Each page is named by its name alone, and a screen reader reads what its count means after it.
  await expect(nav.getByRole('link', { name: 'Overview', exact: true })).toHaveAccessibleDescription(/^\d+ waiting for your decision$/);
  await expect(nav.getByRole('link', { name: 'Commitments', exact: true })).toHaveAccessibleDescription(/^\d+ of yours at risk$/);
  await expect(nav.getByRole('link', { name: 'Overview', exact: true })).toContainText(/\d/);
  // No headcount on Team, and no file count on Documents once every fact is reviewed.
  await expect(nav.getByRole('link', { name: 'Team', exact: true })).toHaveAccessibleDescription('');
  await expect(nav.getByRole('link', { name: 'Team', exact: true })).not.toContainText(/\d/);
  await expect(nav.getByRole('link', { name: 'Documents', exact: true })).toHaveAccessibleDescription('');
  // A team member owns nothing at risk here, and is not asked for decisions.
  await page.context().clearCookies();
  await signInAs(page, USERS.yousef.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/');
  await expect(heading(page, 'Tasks')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Overview', exact: true })).toHaveAccessibleDescription('');
});

test('on a phone, each role’s tabs put their landing page and their main pages one tap away', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const tabs = async () => {
    await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Deputy', exact: true })).toBeVisible();
    return navNames(page);
  };
  const moreSheet = () => page.getByRole('dialog').getByRole('navigation', { name: 'More' });
  await signInAs(page, USERS.layla.email);
  await expect(heading(page, 'Project plan')).toBeVisible();
  expect(await tabs()).toEqual(['Project plan', 'Overview', 'Commitments']);
  // The Overview tab carries the decisions waiting, read out after its name.
  await expect(page.getByRole('link', { name: 'Overview', exact: true })).toHaveAccessibleDescription(/^\d+ waiting for your decision$/);
  await page.getByRole('button', { name: 'More', exact: true }).click();
  expect(await namesIn(moreSheet(), 'button')).toEqual(['Tasks', 'Documents', 'Charter and plans', 'Team', 'Stages']);
  await page.keyboard.press('Escape');

  await page.context().clearCookies();
  await signInAs(page, USERS.salma.email);
  await expect(heading(page, 'Overview')).toBeVisible();
  expect(await tabs()).toEqual(['Overview', 'Commitments', 'Documents']);
  await page.getByRole('button', { name: 'More', exact: true }).click();
  expect(await namesIn(moreSheet(), 'button')).toEqual(['Team', 'Stages']);
  await page.keyboard.press('Escape');

  // Without a project role, every page fits beside Deputy, so there is no More.
  await page.context().clearCookies();
  await signInAs(page, USERS.faris.email);
  await expect(heading(page, 'Overview')).toBeVisible();
  expect(await tabs()).toEqual(['Overview', 'Team']);
  await expect(page.getByRole('button', { name: 'More', exact: true })).toHaveCount(0);
  // With two pages, Deputy stays the centre button rather than moving to the bar's end.
  const bar = page.getByRole('navigation', { name: 'Main navigation' });
  const x = async (l: Locator) => (await l.boundingBox())!.x;
  const deputy = await x(bar.getByRole('button', { name: 'Deputy', exact: true }));
  expect(await x(bar.getByRole('link', { name: 'Overview', exact: true }))).toBeLessThan(deputy);
  expect(await x(bar.getByRole('link', { name: 'Team', exact: true }))).toBeGreaterThan(deputy);
});

test('on a tablet, the strip names every page under its icon', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await signInAs(page, USERS.layla.email);
  await expect(heading(page, 'Project plan')).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  for (const name of NAV.layla) await expect(nav.getByText(name, { exact: true })).toBeVisible();
});

test('an invitation to the person’s account waits in their account menu, not on a project page', async ({ page, browser }) => {
  await signInAs(page, USERS.layla.email, null);
  const invitation = await trpc<{ id: string }>(
    page.request,
    'invitations.create',
    { email: USERS.faris.email, orgRole: 'member', projectId: DEMO.project, projectRole: 'observer' },
    'mutation',
  );
  const ctx = await browser.newContext();
  const faris = await ctx.newPage();
  try {
    await signInAs(faris, USERS.faris.email);
    await expect(heading(faris, 'Overview')).toBeVisible();
    await expect(faris.getByRole('link', { name: 'Overview', exact: true })).toHaveAccessibleDescription('');
    const account = faris.getByRole('button', { name: /^Faris Nasser/ });
    await expect(account).toHaveAccessibleDescription('Account and settings, You have an invitation waiting');
    await account.click();
    await faris.getByRole('menuitem', { name: 'You have an invitation waiting' }).click();
    await expect(faris).toHaveURL(new RegExp(`/invite/${invitation.id}`));
  } finally {
    await ctx.close();
    await trpc(page.request, 'invitations.revoke', { id: invitation.id }, 'mutation');
  }
});

test.describe('on a wide screen', () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  /** Where the page's column starts and how wide it is: the nearest box around the title with a page's width limit. */
  const column = (title: Locator) =>
    title.evaluate((el) => {
      for (let n = el.parentElement; n; n = n.parentElement) {
        if (parseFloat(getComputedStyle(n).maxWidth) >= 900) return { left: n.getBoundingClientRect().left, width: n.getBoundingClientRect().width };
      }
      return null;
    });

  test('every page starts at the same edge, a page made for reading is narrower, and a working page has the compact header with its count (UX-61, UX-62)', async ({ page }) => {
    await signInAs(page, USERS.layla.email, null);
    await setLanguage(page.request, 'en');

    // A working page: the full column, its title compact with the page's count beside it.
    await page.goto('/tasks');
    const tasks = heading(page, 'Tasks');
    await expect(tasks).toBeVisible();
    await expect(page.getByText(/^\d+ tasks · \d+ late$/)).toBeVisible();
    const working = (await column(tasks))!;
    expect(working.width).toBe(1320);
    const compact = await tasks.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

    await page.goto('/commitments');
    await expect(heading(page, 'Commitments')).toBeVisible();
    await expect(page.getByText(/^\d+ open · \d+ at risk$/)).toBeVisible();

    // A page made for reading: narrower, from the same edge, with the large title.
    await page.goto('/plans/scope');
    const scope = heading(page, 'Scope statement');
    await expect(scope).toBeVisible();
    const reading = (await column(scope))!;
    expect(reading.width).toBe(1240);
    expect(Math.abs(reading.left - working.left)).toBeLessThan(1);
    expect(await scope.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(compact);
  });
});
