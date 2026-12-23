import { expect, test, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, heading, mainNav, openSpace, setLanguage, signInAs, trpc } from './helpers';

/**
 * Phase 0 is done when a person can sign in, switch language and appearance, see the demo
 * project's stages, parties, people and source passages, and invite a guest whose view is limited
 * by role (brief, section 9). Everyone lands on Today, the Overview, and reaches every other page
 * through the four spaces.
 */

test('signs in from the sign-in screen: a manager lands on Today', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole('heading', { name: 'Sign in to Almodeer' })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`^${USERS.layla.name}`) }).click();
  await expect(heading(page, 'Today')).toBeVisible();
  await expect(page).toHaveURL(/\/today/);
  await expect(mainNav(page).getByRole('link', { name: 'Today', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('Qamar patient portal').first()).toBeVisible();
  // The status strip says how the project stands, each fact opening its page (UX-12).
  const status = page.getByRole('list', { name: 'Project status' });
  await expect(status.getByTestId('status-key-date')).toHaveText('Go-live due 31 Aug 2027: 26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far');
  await expect(status.getByTestId('status-stage')).toHaveText('Stage: Starting up');
  await expect(status.getByTestId('status-late')).toHaveText(/^\d+ late tasks$/);
  // The commitments late and at risk in the work bar's words and numbers (one word for one thing), opening exactly the commitments counted.
  const troubleFact = status.getByTestId('status-commitments');
  await expect(troubleFact).toHaveText(/^\d+ commitments? late, \d+ at risk$/);
  const [, lateCount, riskCount] = /^(\d+) commitments? late, (\d+) at risk$/.exec((await troubleFact.textContent()) ?? '')!;
  const work = page.getByTestId('work-card');
  // Its sentence says apart what is at risk before it is due to start, which an earlier journey's check-in may have left.
  const said = work.getByRole('heading', { level: 2 });
  await expect(said).toHaveText(new RegExp(`^Of the \\d+ commitments planned to have started by now, ${lateCount} are late and \\d+ at risk\\.( \\d+ more, not due to start yet, (is|are) at risk\\.)?$`));
  const [, started, notStarted] = /late and (\d+) at risk\.(?: (\d+) more, )?/.exec((await said.textContent()) ?? '')!;
  expect(Number(started) + Number(notStarted ?? 0)).toBe(Number(riskCount));
  await expect(work.getByRole('button', { name: `Late ${lateCount}`, exact: true })).toBeVisible();
  await expect(work.getByRole('button', { name: `At risk ${riskCount}`, exact: true })).toBeVisible();
  await expect(page.getByText('Your role: Project manager')).toHaveCount(0);
  // The Next step follows delivery before setup (UX-10): Layla's own contract milestone waits for two late pieces,
  // so the step is those two, with who owns each and how late it is, before the reading.
  await expect(page.getByTestId('next-step')).toHaveText(/^Two pieces are late: Write the solution design document \(Yousef Karim, \d+ days\) and UX design and clickable prototype \(Dana Yassin, \d+ days\)\. \d+ commitments wait on them\.$/);
  await page.getByRole('button', { name: 'See what it holds up' }).click();
  await expect(page).toHaveURL(/\/run\/commitments/);
  await page.goto('/today');

  // The late-task count opens the Schedule already filtered to late work, and the filter stays in the address.
  await status.getByTestId('status-late').click();
  await expect(page).toHaveURL(/\/plan\/schedule\?filter=late/);
  const late = page.getByRole('button', { name: /^\d+ late tasks?$/ });
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('listitem', { name: /, Project kick-off$/ })).toHaveCount(0);
  await page.reload();
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  // Switching the filter off leaves the address clean again.
  await late.click();
  await expect(late).toHaveAttribute('aria-pressed', 'false');
  await expect(page).not.toHaveURL(/filter=/);

  // Each part of the work bar opens exactly the commitments it counts, as does the strip's count of both.
  for (const [part, count] of [
    ['Late', lateCount],
    ['At risk', riskCount],
  ] as const) {
    await page.goto('/today');
    await page.getByTestId('work-card').getByRole('button', { name: `${part} ${count}`, exact: true }).click();
    await expect(page).toHaveURL(/\/run\/commitments\?view=list&work=/);
    await expect(page.getByRole('switch', { name: `Work bar: ${part}`, exact: true })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('status').filter({ hasText: /^Showing / })).toHaveText(new RegExp(`^Showing ${count} of \\d+$`));
  }
  await page.goto('/today');
  await status.getByTestId('status-commitments').click();
  await expect(page.getByRole('status').filter({ hasText: /^Showing / })).toHaveText(new RegExp(`^Showing ${Number(lateCount) + Number(riskCount)} of \\d+$`));
  // Switching the part off shows every commitment again.
  await page.getByRole('switch', { name: 'Work bar: Late and At risk', exact: true }).click();
  await expect(page).not.toHaveURL(/work=/);
});

test('says plainly when Google or Microsoft sign-in is not set up', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByRole('alert')).toHaveText(/Google sign-in isn’t set up on this server yet/);
});

test('switches language and appearance in Settings, and remembers both on the account', async ({ page, browser }) => {
  await signInAs(page, USERS.yousef.email);
  // A team member lands on Today too.
  await expect(heading(page, 'Today')).toBeVisible();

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
  // Run opens on its home, in Arabic too.
  await page.getByRole('navigation', { name: 'التنقل الرئيسي' }).getByRole('link', { name: 'التنفيذ', exact: true }).click();
  await expect(heading(page, 'التنفيذ')).toBeVisible();

  // A new browser, signed in as the same person, opens in Arabic and dark.
  const other = await browser.newContext();
  const fresh = await other.newPage();
  await signInAs(fresh, USERS.yousef.email);
  await expect(heading(fresh, 'اليوم')).toBeVisible();
  await expect.poll(() => fresh.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark');
  await other.close();
  // The account keeps both, and the journeys after this one read Yousef's pages in English.
  await trpc(page.request, 'me.updatePreferences', { locale: 'en', appearance: 'system' }, 'mutation');
});

test('shows the stages: current stage, the monitoring band and what should be ready', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/report/stages');
  await expect(heading(page, 'Stages')).toBeVisible();
  // The lifecycle track, titled with where the project is, has each stage's readiness beside it, and its stages open their own lists.
  await expect(page.getByRole('heading', { name: 'Stage 1 of 4, with Planning next.' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Stage 1 of 4, with Planning next.' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Starting up: Now, \d+ of \d+ ready$/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('The contract read and understood')).toBeVisible();
  // Almodeer's own note on how the list is checked is not Deputy speaking, so it carries no orange mark (UX-66).
  const note = page.getByText(/^Almodeer checks the items it can see in the project/).locator('..');
  await expect(note.locator('svg')).toHaveCount(1);
  await expect(note.locator('svg [fill="#FF5F1A"]')).toHaveCount(0);
  // An item not ready yet links to the page that clears it (UX-25).
  await page.getByRole('button', { name: 'Open the documents' }).first().click();
  await expect(heading(page, 'Documents')).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: /^Planning: Ahead/ }).click();
  await expect(page.getByRole('button', { name: /^Planning: Ahead/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Acceptance criteria for every deliverable')).toBeVisible();
  await page.getByRole('button', { name: /^Keeping on course/ }).click();
  await expect(page.getByText('Early warning on slipping commitments')).toBeVisible();
});

test('a client or vendor representative sees the stage strip alone, never the project team’s readiness list', async ({ page }) => {
  for (const who of [USERS.salma, USERS.rami]) {
    await signInAs(page, who.email, '/report/stages');
    await expect(heading(page, 'Stages')).toBeVisible();
    // The lifecycle track says where the project is, with no readiness beside the stages.
    await expect(page.getByRole('heading', { name: 'Stage 1 of 4, with Planning next.' })).toBeVisible();
    await expect(page.getByText('Starting up').first()).toBeVisible();
    await expect(page.getByRole('group', { name: 'Stage 1 of 4, with Planning next.' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Stage 1 of 4, with Planning next.' }).getByLabel('Starting up: Now', { exact: true })).toBeVisible();
    // No checklist, no heading for it, and the stages are not buttons that would only change it.
    await expect(page.getByText('What a strong project manager has ready')).toHaveCount(0);
    await expect(page.getByText('The contract read and understood')).toHaveCount(0);
    await expect(page.getByText('The client’s real objective in one sentence')).toHaveCount(0);
    await expect(page.locator('[aria-pressed]')).toHaveCount(0);
    await page.context().clearCookies();
  }
});

test('shows the parties and people on the project', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/team');
  await expect(heading(page, 'Team and roles')).toBeVisible();
  for (const party of ['Sarab Systems', 'Qamar Health Cluster', 'Bayan Hosting']) {
    await expect(page.getByRole('heading', { name: party })).toBeVisible();
  }
  await expect(page.getByText('Khalid Mansour')).toBeVisible();
  // The people with their roles and accounts are one tap deeper, as a list.
  await page.getByRole('button', { name: 'Show as a list' }).click();
  // People on the team list who have not signed in yet.
  await expect(page.getByText('No account yet').first()).toBeVisible();
});

test('words the Team page for a client or vendor from their own side', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/plan/team');
  await expect(heading(page, 'Team and roles')).toBeVisible();
  await expect(page.getByText(/^Project team · \d+ people$/)).toBeVisible();
  await expect(page.getByText(/^Your organisation · \d+ people$/)).toBeVisible();
  await expect(page.getByText('Our side', { exact: true })).toHaveCount(0);
  // Whether our staff have accounts is not the client's business.
  await expect(page.getByText('No account yet')).toHaveCount(0);
  // The sidebar names the organisation they work with as the project team, not as their organisation.
  await expect(page.getByText('Project team', { exact: true })).toBeVisible();
  // Deputy is described as the project team's assistant, not as working for them.
  await page.getByRole('button', { name: /^Deputy/ }).click();
  await expect(page.getByRole('complementary', { name: 'Deputy' }).getByText('It does nothing on your behalf on this project, and it never writes to you.')).toBeVisible();
});

test('reads source passages, filters them and finds them from the command palette', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/documents');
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
  await signInAs(page, USERS.layla.email, '/plan/team');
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
  await expect(heading(g, 'Today')).toBeVisible();
  await expect(g.getByText('Your role: Client representative')).toBeVisible();

  // They see the client's side and ours, never the vendor.
  await g.goto('/plan/team');
  await expect(g.getByRole('heading', { name: 'Qamar Health Cluster' })).toBeVisible();
  await expect(g.getByRole('heading', { name: 'Sarab Systems' })).toBeVisible();
  await expect(g.getByRole('heading', { name: 'Bayan Hosting' })).toHaveCount(0);
  await expect(g.getByRole('button', { name: 'Invite someone' })).toHaveCount(0);

  // The contract is shared with the client, so they can read it.
  await g.goto('/plan/documents?view=reading');
  await expect(g.getByText('Contract · 4 pages · 38 passages')).toBeVisible();
  await ctx.close();
});

test('a vendor representative sees only what is shared with their company', async ({ page }) => {
  await signInAs(page, USERS.rami.email, '/plan/documents');
  await expect(page.getByRole('link', { name: /Annex B: delivery schedule/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Services agreement/ })).toHaveCount(0);
  await page.goto('/plan/team');
  await expect(page.getByRole('heading', { name: 'Bayan Hosting' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Qamar Health Cluster' })).toHaveCount(0);
});

test('an organisation owner without a project role lands on the portfolio, and sees the project and that the contract exists, not its text', async ({ page }) => {
  await signInAs(page, USERS.faris.email);
  // With no project role, the owner lands on the portfolio (Phase 5c, decision E125), and opens the project's Today from there.
  await expect(page).toHaveURL(/\/organisation\/projects$/);
  await expect(page.getByTestId('organisation-sentence')).toHaveText('1 project: 1 at risk; 1 likely to finish after its contract date.');
  await page.goto('/today');
  await expect(heading(page, 'Today')).toBeVisible();
  // The owner reads neither the plan nor the commitments, so the strip holds the contract's date and the stage alone.
  const status = page.getByRole('list', { name: 'Project status' });
  await expect(status.getByTestId('status-key-date')).toHaveText(/^Contract date .+$/);
  await expect(status.getByTestId('status-stage')).toBeVisible();
  await expect(status.getByTestId('status-late')).toHaveCount(0);
  await expect(status.getByTestId('status-commitments')).toHaveCount(0);
  // Nothing on the project needs them, and the card says so with nothing to press.
  await expect(page.getByTestId('next-step')).toHaveText('Nothing needs you today.');
  await expect(page.getByRole('button', { name: 'See where the project stands' })).toHaveCount(0);
  // Nothing of the contract's text is shared with them, so neither the navigation nor the Overview
  // offers Documents: their Plan lists the Team alone, and they have no Run for Commitments.
  await mainNav(page).getByRole('button', { name: 'Pages in Plan' }).click();
  await expect(mainNav(page).getByRole('link', { name: 'Team and roles', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Documents/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Commitments/ })).toHaveCount(0);
  await page.goto('/plan/documents?view=reading');
  await expect(page.getByText('Contract · 4 pages · Text not shared with you')).toBeVisible();
  await page.getByRole('link', { name: /Services agreement/ }).click();
  await expect(page.getByText('You can see that this document exists, but not its text.')).toBeVisible();
  await expect(page.getByText('15 June 2027')).toHaveCount(0);
});

test('signing out forgets the session and the offline copy', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await expect(heading(page, 'Today')).toBeVisible();
  await page.getByRole('button', { name: /^Layla Haddad/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto('/plan/team');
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

/** The names in the main navigation, in order: a badge adds nothing to a name. */
async function navNames(page: Page): Promise<string[]> {
  return namesIn(mainNav(page), 'link');
}

type SpaceName = 'Today' | 'Plan' | 'Run' | 'Report';
type Who = 'layla' | 'hana' | 'yousef' | 'omar' | 'salma' | 'rami' | 'faris';

/**
 * docs/spaces-and-registers.md section 3.6, as far as it is built: each person's spaces, in order,
 * with the sub-pages each holds for them. The sidebar, the rail, the tab bar, the sub-page rows, each
 * space's home and the command palette all show exactly these. The managers have every register page,
 * empty or not; a team member and the sponsor have one only once it holds an entry they may read, and
 * no register is entered before these journeys (screens-registers.spec.ts checks them with entries).
 * Budget and the change log are the managers'; Decisions and lessons and Decisions in Run are offered
 * to a team member or the sponsor while a decision involves them.
 */
const SPACES: Record<Who, Partial<Record<SpaceName, string[]>>> = {
  // The managers always have Reports (step 3c); everyone else is offered it once a report is sent to them, and the seed sends none.
  // Phase 4 gives the managers What if… beside the Schedule and Not heard yet last in Run (decisions E95 and E102;
  // docs/foresight.md section 3.1).
  layla: {
    Today: [],
    Plan: ['Schedule', 'What if…', 'Contract', 'Scope and quality', 'Risks and issues', 'Team and roles', 'Stakeholders', 'Budget', 'Decisions and lessons', 'Charter and plans', 'Documents'],
    Run: ['Tasks', 'Commitments', 'Decisions', 'Not heard yet'],
    // Report → Reports is the managers' always; Health and What the sponsor sees are theirs alone (decision E30; docs/reports-and-sponsor.md section 3).
    Report: ['Stages', 'Reports', 'Health', 'What the sponsor sees'],
  },
  hana: {
    Today: [],
    Plan: ['Schedule', 'What if…', 'Contract', 'Scope and quality', 'Risks and issues', 'Team and roles', 'Stakeholders', 'Budget', 'Decisions and lessons', 'Charter and plans', 'Documents'],
    Run: ['Tasks', 'Commitments', 'Decisions', 'Not heard yet'],
    Report: ['Stages', 'Reports', 'Health', 'What the sponsor sees'],
  },
  // The contract's dates and About the contract, the change log and the budget are the managers' (steps 3a and 3b). The
  // decision pages are offered while a decision involves them: the seeded one does (docs/living-plans.md section 15).
  yousef: { Today: [], Plan: ['Schedule', 'Team and roles', 'Decisions and lessons', 'Charter and plans', 'Documents'], Run: ['Tasks', 'Commitments', 'Decisions'], Report: ['Stages'] },
  // The sponsor is assigned no work, so their Run holds no Tasks. They read the two questions the seed asks of them
  // (docs/reports-and-sponsor.md section 18.1), so the decision pages are theirs.
  omar: { Today: [], Plan: ['Schedule', 'Team and roles', 'Decisions and lessons', 'Charter and plans', 'Documents'], Run: ['Commitments', 'Decisions'], Report: ['Stages'] },
  salma: { Today: [], Plan: ['Team and roles', 'Documents'], Run: ['Commitments'], Report: ['Stages'] },
  rami: { Today: [], Plan: ['Team and roles', 'Documents'], Run: ['Commitments'], Report: ['Stages'] },
  // No text is shared with the owner and they have no project role: no Documents and no Run; Stages, since they see readiness.
  faris: { Today: [], Plan: ['Team and roles'], Report: ['Stages'] },
};

/**
 * The spaces that open on a home of their own, saying the space's sentence and listing its sub-pages:
 * Plan for everyone, Run for those who read the work bar, and Report for those who read the status or
 * what their party has been sent (docs/reports-and-sponsor.md section 4). Today is its own page; the
 * sponsor's Report and the owner's are Stages; a client's or vendor's Run is their Commitments page.
 */
const HOMES: Record<Who, SpaceName[]> = {
  layla: ['Plan', 'Run', 'Report'],
  hana: ['Plan', 'Run', 'Report'],
  yousef: ['Plan', 'Run', 'Report'],
  omar: ['Plan', 'Run'],
  salma: ['Plan', 'Report'],
  rami: ['Plan', 'Report'],
  faris: ['Plan'],
};

const WHO = Object.keys(SPACES) as Who[];

/**
 * What a space's home lists after its sub-pages: the rehearsal room is a row of Plan's home for the managers, with no
 * place in the sidebar, the rail or a row of pages (docs/foresight.md section 3.1).
 */
const HOME_ONLY: Partial<Record<Who, Partial<Record<SpaceName, string[]>>>> = { layla: { Plan: ['Rehearsal room'] }, hana: { Plan: ['Rehearsal room'] } };
const homePages = (who: Who, space: SpaceName): string[] => [...SPACES[who][space]!, ...(HOME_ONLY[who]?.[space] ?? [])];

/**
 * Knowledge, the organisation's, follows the spaces in the sidebar and the rail for every member of the organisation and
 * for no guest (docs/knowledge-and-archive.md section 3.4; decision E78).
 */
const knowledge = (who: Who): string[] => (who === 'salma' || who === 'rami' ? [] : ['Knowledge']);

/** What a space opens on: its own home, titled by the space, or its one page. */
const opensOn = (who: Who, space: SpaceName) => (space === 'Today' || HOMES[who].includes(space) ? space : SPACES[who][space]![0]!);

/** A space's home lists its sub-pages in the page itself, whatever the sidebar lists. */
const homeList = (page: Page, space: SpaceName) => page.getByRole('main').getByRole('list', { name: `Pages in ${space}` });

/** What a page says when it is not for the person: none of these may greet anyone from their own navigation. */
const DEAD_ENDS = [
  'Commitments are for the project team',
  'The Schedule and tasks are for the project team',
  'Nothing assigned to you',
  'Text not shared with you',
];

async function signInFresh(page: Page, who: Who) {
  await page.context().clearCookies();
  // An earlier journey leaves some people reading in Arabic; these read in English.
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/');
}

/**
 * Signs in afresh and comes to Today. Everyone with a project role lands there (the sponsor's Today is their home);
 * the organisation's owner, with none, lands on the portfolio, Organisation → Projects (Phase 5c, decision E125;
 * docs/closure-and-portfolio.md section 6.1), and opens the project's Today from there.
 */
async function landOnToday(page: Page, who: Who) {
  await signInFresh(page, who);
  if (who === 'faris') {
    await expect(page, who).toHaveURL(/\/organisation\/projects$/);
    await expect(page.getByTestId('organisation-sentence'), who).toBeVisible();
    await page.goto('/today');
  }
  await expect(heading(page, 'Today'), who).toBeVisible();
}

test('everyone lands on Today, the organisation’s owner with no project role on the portfolio, and the sidebar, each space’s home and the command palette offer each role the pages of its table, each showing content', async ({ page }) => {
  test.setTimeout(420_000);
  for (const who of WHO) {
    const spaces = SPACES[who];
    await landOnToday(page, who);
    // The sponsor's Today is their own home (docs/reports-and-sponsor.md section 3).
    await expect(page).toHaveURL(who === 'omar' ? /\/sponsor$/ : /\/today$/);
    const names = Object.keys(spaces) as SpaceName[];
    expect(await navNames(page), who).toEqual([...names, ...knowledge(who)]);
    for (const space of names) {
      const pages = spaces[space]!;
      // A space's name opens its home, or its one page, and the sidebar lists the space's pages under it.
      await openSpace(page, space);
      await expect(heading(page, opensOn(who, space)), `${who}: ${space}`).toBeVisible();
      const listed = [...names.flatMap((n) => (n === space ? [n, ...pages] : [n])), ...knowledge(who)];
      expect(await navNames(page), `${who}: ${space}`).toEqual(listed);
      if (HOMES[who].includes(space)) {
        // The home lists the same sub-pages, in the same order.
        expect(await namesIn(homeList(page, space), 'link'), `${who}: ${space} home`).toEqual(homePages(who, space));
        await expect(mainNav(page).getByRole('link', { name: space, exact: true }), `${who}: ${space}`).toHaveAttribute('aria-current', 'page');
      }
      for (const name of pages) {
        await mainNav(page).getByRole('link', { name, exact: true }).click();
        await expect(heading(page, name), `${who}: ${name}`).toBeVisible();
        await expect(mainNav(page).getByRole('link', { name, exact: true }), `${who}: ${name}`).toHaveAttribute('aria-current', 'page');
        for (const words of DEAD_ENDS) await expect(page.getByText(words), `${who}: ${name}`).toHaveCount(0);
      }
    }
    // The command palette goes to the same spaces and pages and no others, then the settings pages:
    // Settings for everyone, Project settings only for those who run the project.
    await page.keyboard.press('Control+k');
    await expect(page.locator('[id^="palette-space-"]')).toHaveCount(names.length);
    await expect(page.locator('[id^="palette-nav-"]')).toHaveCount(names.reduce((n, space) => n + spaces[space]!.length, 0));
    // Each sub-page with its space beside it ("Schedule · Plan"), in the order of the spaces and their sub-pages.
    const goTo = (await page.locator('[id^="palette-nav-"]').allInnerTexts()).map((text) => text.split('\n').map((x) => x.trim()).filter(Boolean).join(' · '));
    expect(goTo, who).toEqual(names.flatMap((space) => spaces[space]!.map((name) => `${name} · ${space}`)));
    await expect(page.locator('#palette-settings')).toHaveCount(1);
    await expect(page.locator('#palette-project-settings')).toHaveCount(who === 'layla' || who === 'hana' ? 1 : 0);
    await page.keyboard.press('Escape');
  }
});

test('on a tablet, the rail offers each role its spaces and the row under the toolbar holds each space’s pages from its table', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1024, height: 768 });
  for (const who of WHO) {
    const spaces = SPACES[who];
    await landOnToday(page, who);
    const names = Object.keys(spaces) as SpaceName[];
    expect(await navNames(page), who).toEqual([...names, ...knowledge(who)]);
    for (const space of names) {
      const pages = spaces[space]!;
      await openSpace(page, space);
      await expect(heading(page, opensOn(who, space)), `${who}: ${space}`).toBeVisible();
      if (HOMES[who].includes(space)) {
        expect(await namesIn(homeList(page, space), 'link'), `${who}: ${space} home`).toEqual(homePages(who, space));
        await homeList(page, space).getByRole('link', { name: pages[0]!, exact: true }).click();
        await expect(heading(page, pages[0]!), `${who}: ${pages[0]}`).toBeVisible();
      }
      const row = page.getByRole('navigation', { name: `Pages in ${space}` });
      // A space with one page has nothing to choose, so it has no row.
      if (pages.length < 2) {
        await expect(row, `${who}: ${space}`).toHaveCount(0);
        continue;
      }
      expect(await namesIn(row, 'link'), `${who}: ${space} row`).toEqual(pages);
      await expect(row.getByRole('link', { name: pages[0]!, exact: true })).toHaveAttribute('aria-current', 'page');
      const last = pages.at(-1)!;
      await row.getByRole('link', { name: last, exact: true }).click();
      await expect(heading(page, last), `${who}: ${last}`).toBeVisible();
    }
  }
});

/**
 * Every old address of docs/spaces-and-registers.md section 3.5, opened in the browser: each lands on
 * its page's new home with its parameters (the whole table, with each parameter, is also checked on
 * its own in apps/app/src/shell/moved.test.ts).
 */
test('every old address opens its page’s new home and keeps its parameters', async ({ page }) => {
  test.setTimeout(240_000);
  await signInFresh(page, 'layla');
  const { parties } = await trpc<{ parties: { id: string; kind: string; name: string }[] }>(page.request, 'projects.people', { projectId: DEMO.project }, 'query');
  const client = parties.find((p) => p.kind === 'client')!;
  const brief = await trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'team', meetsOn: '2027-03-24', title: 'Old address check', language: 'en' }, 'mutation');
  const contract = await trpc<{ passages: { id: string }[] }>(page.request, 'projects.document', { documentId: DEMO.contract }, 'query');
  const passage = contract.passages[0]!.id;
  const moved: [old: string, home: string, title: string | RegExp][] = [
    ['/', '/today', 'Today'],
    ['/overview', '/today', 'Today'],
    [`/overview/brief/${brief.id}`, `/today/brief/${brief.id}`, /Old address check/],
    ['/plan?filter=late', '/plan/schedule?filter=late', 'Schedule'],
    // Without a parameter /plan is Plan's home now, one click from the Schedule.
    ['/plan', '/plan', 'Plan'],
    ['/tasks', '/run/tasks', 'Tasks'],
    ['/tasks?view=board', '/run/tasks?view=board', 'Tasks'],
    ['/tasks?view=list&filter=late', '/run/tasks?view=list&filter=late', 'Tasks'],
    ['/tasks?view=mine', '/run/tasks?view=mine', 'Tasks'],
    ['/commitments?view=list&filter=risk', '/run/commitments?view=list&filter=risk', 'Commitments'],
    ['/commitments?view=people', '/run/commitments?view=people', 'Commitments'],
    ['/commitments?view=dates', '/plan/contract?view=dates', 'Contract'],
    ['/documents?view=outgoing', '/plan/documents?view=outgoing', 'Documents'],
    ['/documents/review?tab=issues', '/plan/documents/review?tab=issues', 'Review'],
    [`/documents/${DEMO.contract}?passage=${passage}`, `/plan/documents/${DEMO.contract}?passage=${passage}`, /^Services agreement/],
    ['/plans', '/plan/plans', 'Charter and plans'],
    ['/plans/charter?focus=second-opinion', '/plan/plans/charter?focus=second-opinion', 'Charter'],
    ['/plans/kickoff', '/plan/plans/kickoff', 'Kickoff drafts'],
    ['/team?invite=1', '/plan/team?invite=1', 'Team and roles'],
    [`/team/${client.id}`, `/plan/team/${client.id}`, client.name],
    ['/stages', '/report/stages', 'Stages'],
    ['/space/plan', '/plan', 'Plan'],
    ['/space/run', '/run', 'Run'],
  ];
  // Every address the page passes through: a page may tidy its address once it has used a parameter
  // (Team opens the invitation sheet and drops `invite`), so the new home is looked for among them.
  const seen: string[] = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) seen.push(frame.url());
  });
  try {
    for (const [old, home, title] of moved) {
      seen.length = 0;
      await page.goto(old);
      await expect(heading(page, title), old).toBeVisible();
      const target = new URL(home, page.url()).href;
      await expect.poll(() => seen.includes(target) || page.url() === target, { message: `${old} → ${home}` }).toBe(true);
    }
    // A team member's My tasks is their Today.
    await signInFresh(page, 'yousef');
    await page.goto('/tasks?view=mine');
    await expect(page).toHaveURL(/\/today$/);
    await expect(heading(page, 'Today')).toBeVisible();
  } finally {
    await page.context().clearCookies();
    await signInAs(page, USERS.layla.email, null);
    await trpc(page.request, 'briefs.delete', { briefId: brief.id }, 'mutation');
  }
});

test('a sponsor with nothing assigned opens Tasks on the Board’s cards, and an empty My tasks offers every task', async ({ page }) => {
  await signInAs(page, USERS.omar.email, '/run/tasks');
  await expect(heading(page, 'Tasks')).toBeVisible();
  // Cards first (docs/redesign.md section 3): every task as a table is one tap deeper.
  await expect(page.getByRole('radio', { name: 'Board' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('list', { name: 'In progress' }).getByText('Write the solution design document')).toBeVisible();
  await page.getByRole('radio', { name: 'My tasks' }).click();
  await expect(page.getByText('Nothing assigned to you')).toBeVisible();
  await page.getByRole('button', { name: 'See all tasks' }).click();
  await expect(page.getByRole('radio', { name: 'All tasks' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText('Every task by phase: who does it, and whether it can start.')).toBeVisible();
});

/** Today's sentence's count, which the Today badge repeats: "4 things need you today." gives 4, "Nothing needs you today." 0. */
async function todayCount(page: Page): Promise<number> {
  const sentence = page.getByTestId('today-sentence');
  await expect(sentence).toHaveText(/^(\d+ things? needs? you today|Nothing needs you today|Nothing is late; \d+ things? to set up)\.$/);
  return Number(/^(\d+)/.exec((await sentence.textContent()) ?? '')?.[1] ?? 0);
}

/** What the Today badge reads out after Today's name for that count; nothing when nothing needs the person. */
const needsWords = (n: number) => (n === 0 ? '' : n === 1 ? '1 thing needs you today' : `${n} things need you today`);

test('badges count only what needs action: what needs you on Today, at-risk commitments the person owns, a dot on their space', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await expect(heading(page, 'Today')).toBeVisible();
  const nav = mainNav(page);
  // Each space and page is named by its name alone, and a screen reader reads what its count means after it.
  // Today's badge counts what Today's sentence and ring count: one definition, so the two never disagree.
  const needs = await todayCount(page);
  expect(needs).toBeGreaterThan(0);
  await expect(nav.getByRole('link', { name: 'Today', exact: true })).toHaveAccessibleDescription(needsWords(needs));
  await expect(nav.getByRole('link', { name: 'Today', exact: true })).toContainText(String(needs));
  // Run carries a dot for the decision Layla has to look back on. Their one commitment past its date waits for others' late
  // work, so nothing of theirs is late and Commitments carries no count.
  await expect(nav.getByRole('link', { name: 'Run', exact: true })).toHaveAccessibleDescription('something here needs your action');
  await expect(nav.getByRole('link', { name: 'Run', exact: true })).not.toContainText(/\d/);
  await openSpace(page, 'Run');
  await expect(nav.getByRole('link', { name: 'Decisions', exact: true })).toHaveAccessibleDescription('1 decision waiting');
  await expect(nav.getByRole('link', { name: 'Commitments', exact: true })).toHaveAccessibleDescription('');
  // No headcount on Team, and no file count on Documents once every fact is reviewed, so no dot on Plan.
  await expect(nav.getByRole('link', { name: 'Plan', exact: true })).toHaveAccessibleDescription('');
  await openSpace(page, 'Plan');
  await expect(nav.getByRole('link', { name: 'Team and roles', exact: true })).toHaveAccessibleDescription('');
  await expect(nav.getByRole('link', { name: 'Team and roles', exact: true })).not.toContainText(/\d/);
  await expect(nav.getByRole('link', { name: 'Documents', exact: true })).toHaveAccessibleDescription('');
  // A team member's badge counts their own Today too: their commitments at risk not checked in on today.
  await page.context().clearCookies();
  await signInAs(page, USERS.yousef.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/');
  await expect(heading(page, 'Today')).toBeVisible();
  const own = await todayCount(page);
  await expect(mainNav(page).getByRole('link', { name: 'Today', exact: true })).toHaveAccessibleDescription(needsWords(own));
  // Yousef's design document is late and theirs to act on: Run carries a dot for it, and inside it Commitments carries the count.
  // Their integration work waits for that document and for Dana's designs, so it is not counted.
  await expect(mainNav(page).getByRole('link', { name: 'Run', exact: true })).toHaveAccessibleDescription('something here needs your action');
  await expect(mainNav(page).getByRole('link', { name: 'Run', exact: true })).not.toContainText(/\d/);
  await openSpace(page, 'Run');
  await expect(mainNav(page).getByRole('link', { name: 'Commitments', exact: true })).toHaveAccessibleDescription('1 of yours late or at risk');
});

test('on a phone, the tab bar holds each role’s spaces with Deputy beside it, and every sub-page is two taps from it: its tab, then its row', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const bar = mainNav(page);
  const tabs = async () => {
    await expect(bar.getByRole('button', { name: 'Deputy', exact: true })).toBeVisible();
    return navNames(page);
  };
  /** A space's pages, as its home lists them. */
  const pages = (space: string) => page.getByRole('list', { name: `Pages in ${space}` });
  const box = async (l: Locator) => (await l.boundingBox())!;
  await signInAs(page, USERS.layla.email);
  await expect(heading(page, 'Today')).toBeVisible();
  expect(await tabs()).toEqual(['Today', 'Plan', 'Run', 'Report']);
  await expect(bar.getByRole('link', { name: 'Today', exact: true })).toHaveAttribute('aria-current', 'page');
  // Today carries what needs the person today, read out after its name, and Run a dot for the decision to look back on.
  await expect(bar.getByRole('link', { name: 'Today', exact: true })).toHaveAccessibleDescription(/^\d+ things? needs? you today$/);
  await expect(bar.getByRole('link', { name: 'Run', exact: true })).toHaveAccessibleDescription('something here needs your action');
  // Deputy is a round button of the bar's height beside the spaces, at their end.
  const deputy = await box(bar.getByRole('button', { name: 'Deputy', exact: true }));
  const report = await box(bar.getByRole('link', { name: 'Report', exact: true }));
  expect(deputy.x).toBeGreaterThan(report.x + report.width);
  expect(deputy.height).toBeGreaterThanOrEqual(44);
  expect(Math.abs(deputy.width - deputy.height)).toBeLessThanOrEqual(1);
  // A tab's own screen has no back button.
  await expect(page.getByRole('link', { name: /^Back to / })).toHaveCount(0);

  // A space's tab opens its home, which lists its pages: every page is its tab and one tap, and its back button returns.
  await bar.getByRole('link', { name: 'Plan', exact: true }).click();
  await expect(heading(page, 'Plan')).toBeVisible();
  expect(await namesIn(pages('Plan'), 'link')).toEqual(homePages('layla', 'Plan'));
  await pages('Plan').getByRole('link', { name: 'Documents', exact: true }).click();
  await expect(heading(page, 'Documents')).toBeVisible();
  await expect(bar.getByRole('link', { name: 'Plan', exact: true })).toHaveAttribute('aria-current', 'true');
  // The page's main action is a button in the navigation bar over the title, not a button floating over the page: on
  // Documents, which opens on the archive's Files (step 3h-a), Add a file.
  const add = await box(page.getByRole('button', { name: 'Add a file', exact: true }));
  expect(add.y + add.height).toBeLessThanOrEqual((await box(heading(page, 'Documents'))).y + 1);
  // The navigation bar is the screen's banner and comes before the page in the document, so its back button and main
  // action are reached before the page by screen readers and by the keyboard (after the skip link).
  const banner = page.getByRole('banner');
  const beforeMain = (l: Locator) => l.evaluate((el) => !!(el.compareDocumentPosition(document.getElementById('main')!) & Node.DOCUMENT_POSITION_FOLLOWING));
  expect(await beforeMain(banner.getByRole('link', { name: 'Back to Plan', exact: true }))).toBe(true);
  expect(await beforeMain(banner.getByRole('button', { name: 'Add a file', exact: true }))).toBe(true);
  await page.getByRole('link', { name: 'Back to Plan', exact: true }).click();
  await expect(heading(page, 'Plan')).toBeVisible();
  await bar.getByRole('link', { name: 'Run', exact: true }).click();
  await expect(heading(page, 'Run')).toBeVisible();
  expect(await namesIn(pages('Run'), 'link')).toEqual(SPACES.layla.Run);
  // Its rows carry the same counts as the sidebar: one decision, and nothing of Layla's late, since their milestone waits for others.
  await expect(pages('Run').getByRole('link', { name: 'Decisions', exact: true })).toHaveAccessibleDescription(/1 decision waiting$/);
  await expect(pages('Run').getByRole('link', { name: 'Commitments', exact: true })).toHaveAccessibleDescription('What each side owes, and who waits on whom.');
  // Report opens on its home, which lists its pages: Reports, Health and What the sponsor sees among them (docs/reports-and-sponsor.md section 3).
  await bar.getByRole('link', { name: 'Report', exact: true }).click();
  await expect(heading(page, 'Report')).toBeVisible();
  expect(await namesIn(pages('Report'), 'link')).toEqual(SPACES.layla.Report);
  await expect(page.getByRole('link', { name: /^Back to / })).toHaveCount(0);

  // Every sub-page, for every role, is two taps from the tab bar: its tab, then its row on the space's home,
  // the drill-down list that takes the place of a row of pills on a phone (docs/spaces-and-registers.md
  // section 3.7). A space without a home opens its one page from the tab, in one tap.
  for (const who of WHO) {
    const spaces = SPACES[who];
    await landOnToday(page, who);
    const names = Object.keys(spaces) as SpaceName[];
    expect(await tabs(), who).toEqual(names);
    for (const space of names) {
      // The rehearsal room, a row of Plan's home alone for the managers, is two taps away as every sub-page is.
      for (const name of homePages(who, space)) {
        // Back to Today first, which is not counted: the taps are counted from the tab bar.
        await bar.getByRole('link', { name: 'Today', exact: true }).click();
        await expect(heading(page, 'Today')).toBeVisible();
        let taps = 0;
        await bar.getByRole('link', { name: space, exact: true }).click();
        taps += 1;
        if (opensOn(who, space) !== name) {
          await expect(heading(page, space), `${who}: ${space}`).toBeVisible();
          expect(await namesIn(pages(space), 'link'), `${who}: ${space}`).toEqual(homePages(who, space));
          await pages(space).getByRole('link', { name, exact: true }).click();
          taps += 1;
        }
        await expect(heading(page, name), `${who}: ${name}`).toBeVisible();
        expect(taps, `${who}: ${name}`).toBeLessThanOrEqual(2);
      }
    }
  }
});

test('on a phone, a deeper page has one back button, in the bar, keeps the facts its title needs, and Team reads out the word on a person’s tag', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const backs = page.getByRole('link', { name: /^Back to / });
  // A document goes back to Documents from the bar alone, and says under its title what kind of file it is.
  await page.goto(`/plan/documents/${DEMO.contract}`);
  await expect(heading(page, /^Services agreement/)).toBeVisible();
  await expect(backs).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Back to Documents', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Documents', exact: true })).toHaveCount(0);
  await expect(page.getByText(/^Contract · \d+ pages · \d+ passages$/)).toBeVisible();
  // Charter and plans: how many are approved.
  await page.goto('/plan/plans');
  await expect(heading(page, 'Charter and plans')).toBeVisible();
  await expect(page.getByTestId('plans-sentence')).toHaveText(/^\d+ of 7 plans approved(; \d+ changed since approval)?\.$/);
  // Team: the tag at a row's end is read with the row, once.
  await page.goto('/plan/team');
  await expect(heading(page, 'Team and roles')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Sarab Systems' }).getByRole('button', { name: USERS.layla.name, exact: true })).toHaveAccessibleDescription(/ You$/);
  await expect(page.getByRole('list', { name: 'Qamar Health Cluster' }).getByRole('button', { name: 'Khalid Mansour', exact: true })).toHaveAccessibleDescription(/ No account yet$/);
  // A party: its kind and headcount under its name, and the bar's back button to Team as its only one.
  await page.getByRole('link', { name: 'Qamar Health Cluster', exact: true }).click();
  await expect(heading(page, 'Qamar Health Cluster')).toBeVisible();
  await expect(page.getByText(/^Client · \d+ people$/)).toBeVisible();
  await expect(backs).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Back to Team and roles', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Team and roles', exact: true })).toHaveCount(0);
});

test('in Arabic, a sentence the app writes runs right to left even when it opens with an English task name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'ar');
  /** The direction a line is laid out in, as the browser resolved it. */
  const direction = (line: Locator) => line.evaluate((el) => getComputedStyle(el).direction);
  try {
    await page.goto('/today');
    await expect(heading(page, 'اليوم')).toBeVisible();
    // The Next step, which names the late pieces by their own English names: فات موعد عملين: «Write the solution design document»…
    const step = page.getByTestId('next-step');
    await expect(step).toHaveText(/^فات موعد عملين: «\u2068Write the solution design document\u2069»/);
    await expect(step).toHaveAttribute('dir', 'rtl');
    expect(await direction(step)).toBe('rtl');
    // The key date in the status list, which opens with the milestone's name.
    const key = page.getByTestId('status-key-date').getByText(/^«/);
    await expect(key).toHaveAttribute('dir', 'rtl');
    expect(await direction(key)).toBe('rtl');
    // A task card's line of what it waits for.
    await page.goto('/run/tasks?view=mine');
    const waits = page.getByText(/تنتظر «/).first();
    await expect(waits).toBeVisible();
    await expect(waits).toHaveAttribute('dir', 'rtl');
    expect(await direction(waits)).toBe('rtl');
  } finally {
    await setLanguage(page.request, 'en');
  }
});

test('on a tablet, the rail names each space under its icon, and the row under the toolbar holds the space’s pages', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await signInAs(page, USERS.layla.email, '/plan/team');
  await expect(heading(page, 'Team and roles')).toBeVisible();
  const nav = mainNav(page);
  for (const name of ['Today', 'Plan', 'Run', 'Report', 'Deputy']) await expect(nav.getByText(name, { exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Plan', exact: true })).toHaveAttribute('aria-current', 'true');
  const row = page.getByRole('navigation', { name: 'Pages in Plan' });
  expect(await namesIn(row, 'link')).toEqual(SPACES.layla.Plan);
  await expect(row.getByRole('link', { name: 'Team and roles', exact: true })).toHaveAttribute('aria-current', 'page');
  await row.getByRole('link', { name: 'Charter and plans', exact: true }).click();
  await expect(heading(page, 'Charter and plans')).toBeVisible();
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
    // With no project role yet, the owner lands on the portfolio (Phase 5c, decision E125); the project's Today needs them for nothing.
    await signInAs(faris, USERS.faris.email);
    await expect(faris).toHaveURL(/\/organisation\/projects$/);
    await faris.goto('/today');
    await expect(heading(faris, 'Today')).toBeVisible();
    await expect(faris.getByRole('link', { name: 'Today', exact: true })).toHaveAccessibleDescription('');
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
    await page.goto('/run/tasks');
    const tasks = heading(page, 'Tasks');
    await expect(tasks).toBeVisible();
    // None of Layla's own tasks is late: the milestone past its date waits for others' late work.
    await expect(page.getByText(/^\d+ tasks$/)).toBeVisible();
    const working = (await column(tasks))!;
    expect(working.width).toBe(1320);
    const compact = await tasks.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

    await page.goto('/run/commitments');
    await expect(heading(page, 'Commitments')).toBeVisible();
    await expect(page.getByText(/^\d+ open · \d+ late · \d+ at risk$/)).toBeVisible();

    // A page made for reading: narrower, from the same edge, with the large title.
    await page.goto('/plan/plans/scope');
    const scope = heading(page, 'Scope statement');
    await expect(scope).toBeVisible();
    const reading = (await column(scope))!;
    expect(reading.width).toBe(1240);
    expect(Math.abs(reading.left - working.left)).toBeLessThan(1);
    expect(await scope.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(compact);
  });
});
