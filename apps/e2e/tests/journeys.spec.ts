import { expect, test, type Locator, type Page, type PlaywrightWorkerArgs } from '@playwright/test';
import { DEMO, USERS, expectPage, heading, leads, mainNav, openSpace, projectButton, searchField, setLanguage, signInAs, signedIn, tile, todayLink, trpc, namesOfPages, pageIn, plansPages, viewOf } from './helpers';
import { line, openPhase } from './plan-pages';

/**
 * Phase 0 is done when a person can sign in, switch language and appearance, see the demo
 * project's stages, parties, people and source passages, and invite a guest whose view is limited
 * by role (brief, section 9). Everyone lands on Today, the Overview, and reaches every other page
 * through the four spaces.
 */

/**
 * Yousef has said that the solution design will be done on 21 March, as the journeys of the commitments, which run before these,
 * have him say it. Where these run by themselves he says it here.
 */
async function yousefHasSaid(playwright: PlaywrightWorkerArgs['playwright']): Promise<void> {
  const yousef = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  await signedIn(yousef, USERS.yousef.email);
  type Listed = { myPersonId: string; commitments: { taskId: string; name: string; expectedOn: string | null }[] };
  const { myPersonId, commitments } = await trpc<Listed>(yousef, 'commitments.list', { projectId: DEMO.project }, 'query');
  const { taskId, expectedOn } = commitments.find((c) => c.name === 'Write the solution design document')!;
  if (expectedOn !== '2027-03-21') await trpc(yousef, 'commitments.expectLanding', { projectId: DEMO.project, taskId, personId: myPersonId, expectedOn: '2027-03-21' }, 'mutation');
  await yousef.dispose();
}

test('signs in from the sign-in screen: a manager lands on Today', async ({ page, playwright }) => {
  await yousefHasSaid(playwright);
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page).toHaveTitle('Sign in to Almodeer');
  await expect(page.getByRole('heading', { level: 1, name: 'Every project needs a manager' })).toBeVisible();
  // No work account is set up here, so the people of the demo organisation are the way in, and nothing folds them away.
  await page.getByRole('button', { name: USERS.layla.name, exact: true }).click();
  await expectPage(page, 'Today');
  await expect(page).toHaveURL(/\/today/);
  await expect(todayLink(mainNav(page))).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('Qamar patient portal').first()).toBeVisible();
  // The project's line in the frame says how it stands: the contract's day, and where the pace so far lands.
  await expect(projectButton(page, 'Qamar patient portal')).toHaveAccessibleName('Qamar patient portal, 31 Aug in the contract, 8 Dec at the pace so far');
  await expect(page.getByText('Your role: Project manager')).toHaveCount(0);
  // The page is headed by the one thing that matters most, delivery before setup (UX-10): Layla's own contract milestone waits
  // for two late pieces, so it is those two, each with who owns it and how late it is, and what waits behind them.
  await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  const main = page.getByRole('main');
  // The day that Yousef gave stands beside their name.
  await expect(main.getByRole('button', { name: /^Write the solution design document\s*Yousef Karim\W*Expected 21\sMarch\s*24\sdays\slate$/ })).toBeVisible();
  await expect(main.getByRole('button', { name: /^UX design and clickable prototype\s*Dana Yassin\s*28\sdays\slate$/ })).toBeVisible();
  // So nobody asks Yousef again, and nobody is named as asked whom the app can't ask: Dana has no account, and is written to, or asked in person.
  await expect(main.getByRole('button', { name: /^Ask .* for a date$/ })).toHaveCount(0);
  const write = main.getByRole('button', { name: 'Write to Dana', exact: true });
  await write.click();
  const letter = page.getByRole('dialog', { name: 'Write to Dana Yassin' });
  await expect(letter.getByText('Dana can’t be reached in the app, so ask in person.', { exact: true })).toBeVisible();
  await letter.getByRole('button', { name: 'I’ve asked in person', exact: true }).click();
  await expect(letter).toHaveCount(0);
  await expect(main.getByText('Asked Dana today', { exact: true })).toBeVisible();
  await expect(write).toHaveCount(0);
  // It is taken back where it was said, and the question is there again.
  await main.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(write).toBeVisible();
  await expect(main.getByText('Asked Dana today', { exact: true })).toHaveCount(0);
  // Everything that waits can be read as a list, from the tile itself.
  const waits = main.getByRole('button', { name: /^Waiting on them: .+ more\. See what waits$/ });
  await waits.click();
  const list = page.getByRole('dialog');
  await expect(list.getByText('Client review of the design', { exact: true }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  // Closed by the keyboard, it gives the keyboard back to the line. The list leads on to whatever is late or at risk.
  await expect(waits).toBeFocused();
  await page.keyboard.press('Enter');
  await list.getByRole('link', { name: 'Open Commitments', exact: true }).click();
  await expect(page).toHaveURL(/\/run\/commitments\?view=list&filter=risk/);

  // The late tasks of the Schedule, which the filter in the address shows alone.
  await page.goto('/plan/schedule?filter=late');
  const late = page.getByRole('main').getByRole('button', { name: /^Late \d+$/ });
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  await expect(line(page, 'Write the solution design document')).toBeVisible();
  // Nothing of the finished phase is late, so it isn't there at all.
  const [startUp, kickOff] = [line(page, 'Start-up'), line(page, 'Project kick-off')];
  await expect(startUp).toHaveCount(0);
  await expect(kickOff).toHaveCount(0);
  await page.reload();
  await expect(late).toHaveAttribute('aria-pressed', 'true');
  // Switching the filter off leaves the address clean again.
  await page.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: /^All \d+$/ }).click();
  await expect(late).toHaveAttribute('aria-pressed', 'false');
  await expect(page).not.toHaveURL(/filter=/);
  await expect(startUp).toBeVisible();
  await openPhase(page, 'Start-up');
  await expect(kickOff).toBeVisible();

  // Run says how many are late and at risk, and the page behind its drawing holds exactly those.
  await page.goto('/run');
  const main2 = page.getByRole('main');
  const lateCount = /^\d+/.exec((await page.getByRole('heading', { level: 1, name: /^\d+ commitments are past their dates$/ }).textContent())!)![0];
  const riskCount = /^\d+/.exec((await main2.getByText(/^\d+ at risk/).first().textContent())!)![0];
  await main2.getByRole('link', { name: 'Open Commitments', exact: true }).first().click();
  await expect(page).toHaveURL(/\/run\/commitments/);
  await page.goto('/run/commitments?view=list');
  const show = page.getByRole('group', { name: 'Show' });
  await expect(show.getByRole('button', { name: `Late ${lateCount}`, exact: true })).toBeVisible();
  await expect(show.getByRole('button', { name: `At risk ${riskCount}`, exact: true })).toBeVisible();
  // An address that names a part of them opens the list with exactly those, and says that one filter is on; its panel says which.
  for (const [part, asked, count] of [
    ['Late', 'late', lateCount],
    ['At risk', 'atRisk', riskCount],
  ] as const) {
    await page.goto(`/run/commitments?view=list&work=${asked}`);
    await expect(show.getByRole('button', { name: `All ${count}`, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Filter, 1 on', exact: true }).click();
    const on = page.getByRole('checkbox', { name: `Work bar: ${part}`, exact: true });
    await expect(on).toHaveAttribute('aria-checked', 'true');
    // Switching the part off shows every commitment again.
    await on.click();
    await expect(page).not.toHaveURL(/work=/);
  }
});

test('a link opened by somebody who isn’t signed in leads to its page after they are', async ({ page }) => {
  await page.goto('/plan/schedule?filter=late');
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await page.getByRole('button', { name: USERS.layla.name, exact: true }).click();
  await expectPage(page, 'Schedule');
  await expect(page).toHaveURL(/\/plan\/schedule\?filter=late$/);
});

test('says plainly when signing in with a work account is not set up, and offers no button for it', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByText('Signing in with a work account isn’t set up on this server yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Continue with/ })).toHaveCount(0);
});

test('says why no account was opened, in the person’s language', async ({ page }) => {
  await page.goto('/sign-in?error=not_invited&error_description=not_invited');
  const why = page.getByRole('alert');
  await expect(why).toHaveText(/^Almodeer is open to invited people here/);
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  await expect(why).toHaveText(/^الدخول إلى «المدير» هنا بدعوة/);
});

test('switches language and appearance in Settings, and remembers both on the account', async ({ page, browser }) => {
  await signInAs(page, USERS.yousef.email);
  // A team member lands on Today too.
  await expectPage(page, 'Today');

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
  await expect(heading(page, /تجاوزت مواعيدها$/)).toBeVisible();

  // A new browser, signed in as the same person, opens in Arabic and dark.
  const other = await browser.newContext();
  const fresh = await other.newPage();
  await signInAs(fresh, USERS.yousef.email);
  await expectPage(fresh, 'اليوم');
  await expect.poll(() => fresh.evaluate(() => document.documentElement.style.colorScheme)).toBe('dark');
  await other.close();
  // The account keeps both, and the journeys after this one read Yousef's pages in English.
  await trpc(page.request, 'me.updatePreferences', { locale: 'en', appearance: 'system' }, 'mutation');
});

test('shows the stages: current stage, the monitoring band and what should be ready', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/report/stages');
  await expectPage(page, 'Stages');
  // The way from start to close says where the project is and what is ready at each stage, and each other stage opens a page of its own checks.
  const path = page.getByRole('group', { name: 'The project’s stages' });
  await expect(page.getByText(/Management\s+stage:\s+Starting\s+up$/)).toBeVisible();
  await expect(path.getByRole('img', { name: /^Starting up, \d+ of \d+ ready, the management stage now$/ })).toBeVisible();
  // The first check still open stands on the page's own tile as what there is to do, with the same way to say it isn't needed as every other.
  await expect(page.getByRole('heading', { level: 2, name: 'Read the contract and review its facts' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Not needed here: The contract read and understood', exact: true })).toBeVisible();
  // Almodeer's own line on how the list is checked is not Deputy speaking, so it carries no orange mark (UX-66).
  const note = page.getByText(/^Almodeer\s+checks\s+what\s+it\s+can\s+see/);
  await expect(note).toBeVisible();
  await expect(note.locator('..').locator('svg')).toHaveCount(0);
  // A check still open leads to the page that settles it (UX-25).
  await page.getByRole('link', { name: /^Open Documents, for: / }).first().click();
  await expectPage(page, 'Documents');
  await page.goBack();
  await path.getByRole('link', { name: /^Planning, / }).click();
  await expectPage(page, 'Stages, Planning');
  await expect(page.getByText('Acceptance criteria for every deliverable')).toBeVisible();
  await page.goBack();
  await path.getByRole('link', { name: /^Keeping on course/ }).click();
  await expect(page.getByText('Early warning on slipping commitments')).toBeVisible();
});

test('a client or vendor representative sees the stage strip alone, never the project team’s readiness list', async ({ page }) => {
  for (const who of [USERS.salma, USERS.rami]) {
    await signInAs(page, who.email, '/report/stages');
    await expectPage(page, 'Stages');
    // The path says where the project is, with nothing said of what is ready.
    await expect(page.getByText(/^The\s+management\s+stage\s+is\s+Starting\s+up$/)).toBeVisible();
    await expect(page.getByRole('group', { name: 'The project’s stages' }).getByRole('img', { name: 'Starting up, the management stage now', exact: true })).toBeVisible();
    // No checks, and the stages are not links that would open nothing.
    await expect(page.getByText(/\d+\s+of\s+\d+\s+ready/)).toHaveCount(0);
    await expect(page.getByText('The contract read and understood')).toHaveCount(0);
    await expect(page.getByText('The client’s real objective in one sentence')).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'The project’s stages' }).getByRole('link')).toHaveCount(0);
    await page.context().clearCookies();
  }
});

test('shows the parties and people on the project', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/team');
  await expectPage(page, 'People');
  // The page opens with what waits for her: who can't sign in yet. How many are on it, and for how many parties, stands in the line under it, after the page's name.
  await expect(heading(page, /people\s*can’t sign in yet$/)).toBeVisible();
  await expect(page.getByText(/^People\. \d+ in 3 parties$/)).toBeVisible();
  for (const party of ['Sarab Systems', 'Qamar Health Cluster', 'Bayan Hosting']) {
    await expect(page.getByRole('heading', { name: party })).toBeVisible();
  }
  // Each person stands on their side with their role, and whoever can't sign in yet says so beside *Invite*.
  const khalid = page.getByRole('list', { name: 'Qamar Health Cluster' }).getByRole('listitem').filter({ hasText: 'Khalid Mansour' });
  await expect(khalid).toContainText('Procurement manager');
  await expect(khalid).toContainText('Can’t sign in yet');
  await expect(khalid.getByRole('button', { name: 'Invite Khalid Mansour', exact: true })).toBeVisible();
  // For our own side, the weeks ahead of each of them.
  await expect(page.getByRole('list', { name: 'Sarab Systems' }).getByRole('listitem').filter({ hasText: 'Yousef Karim' })).toBeVisible();
  await expect(page.getByText(/^Planned work each week, against/)).toBeVisible();
});

test('words the Team page for a client or vendor from their own side', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/plan/team');
  await expectPage(page, 'People');
  await expect(page.getByText(/^The project team, \d+ people$/)).toBeVisible();
  await expect(page.getByText(/^Your organisation, \d+ people$/)).toBeVisible();
  await expect(page.getByText(/^Our side/)).toHaveCount(0);
  // Whether our staff can sign in, and the weeks ahead of them, are not the client's business.
  await expect(page.getByText(/can’t sign in yet/i)).toHaveCount(0);
  await expect(page.getByText(/^Planned work each week/)).toHaveCount(0);
  // Deputy works for the project team, so nothing of it stands round a client's page. Their Settings say what it is.
  await expect(page.getByRole('button', { name: /^Deputy/ })).toHaveCount(0);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'What Deputy does, and never does' }).click();
  await expect(page.getByRole('dialog').getByText('It does nothing on your behalf on this project, and it never writes to you.')).toBeVisible();
});

test('reads the contract, goes through the places a word stands in and finds a clause from search', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/documents');
  await page.getByRole('link', { name: /Services agreement/ }).first().click();
  // It is headed by what it calls itself; the window's title and the paper's own name say whose it is.
  await expect(heading(page, /^Services\sagreement$/)).toBeVisible();
  await expect(page).toHaveTitle(/^Services agreement: Qamar patient portal · /);
  await expect(page.getByRole('article', { name: 'Services agreement: Qamar patient portal' })).toBeVisible();
  await expect(page.getByText('The release for user acceptance testing is due on 15 June 2027.')).toBeVisible();

  // The contract stays whole: every place the word stands in is counted, and Enter goes to the next one.
  const contract = await trpc<{ passages: { heading: string | null; text: string }[] }>(page.request, 'projects.document', { documentId: DEMO.contract }, 'query');
  // A heading stands once over all its clauses.
  const words = [...new Set(contract.passages.map((p) => p.heading ?? '')), ...contract.passages.map((p) => p.text)];
  const count = words.flatMap((w) => [...w.matchAll(/acceptance/gi)]).length;
  expect(count).toBeGreaterThan(2);
  const find = page.getByRole('searchbox', { name: 'Find in the contract' });
  await find.fill('acceptance');
  await expect(page.getByText(new RegExp(`^1\\sof\\s${count}$`))).toBeVisible();
  await find.press('Enter');
  await expect(page.getByText(new RegExp(`^2\\sof\\s${count}$`))).toBeVisible();

  await page.keyboard.press('Control+k');
  const field = searchField(page);
  await field.fill('penalty');
  await expect(page.getByRole('option', { name: /Clause|9\.1/ }).first()).toBeVisible();
  await field.press('ArrowDown');
  await page.getByRole('option', { name: /9\.1/ }).first().click();
  await expect(page).toHaveURL(/passage=/);
});

test('invites a client representative whose view is limited to what the client is shown', async ({ page, browser }) => {
  const guest = 'nadia.karam@qamar-health.example';
  await signInAs(page, USERS.layla.email, '/plan/team');
  await page.getByRole('button', { name: 'Add someone' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add someone' });
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Nadia Karam');
  await sheet.getByRole('radio', { name: /^Qamar Health Cluster/ }).click();
  await sheet.getByRole('button', { name: 'Yes', exact: true }).click();
  await sheet.getByRole('textbox', { name: 'Work email' }).fill(guest);
  // They come from the client, so the role says whom they speak for.
  await sheet.getByRole('radio', { name: /^Client representative/ }).click();
  await expect(sheet.getByRole('radio', { name: /^Client representative/ })).toHaveAccessibleName(/Sees only what is shared with Qamar Health Cluster/);
  await sheet.getByRole('button', { name: 'Add them and make the invitation' }).click();
  // The link is theirs to send, and until they do, nobody has been told. The panel is named by whom it is for, with their address in it.
  const made = page.getByRole('dialog', { name: 'Nadia Karam' });
  await expect(made.getByText(guest, { exact: true })).toBeVisible();
  await expect(made.getByText('The invitation is ready to send')).toBeVisible();
  await expect(made.getByText('Nobody has been told yet.')).toBeVisible();
  const link = (await made.getByText(/\/invite\//).textContent())!.trim();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await made.getByRole('button', { name: 'Copy the link' }).click();
  await expect(made.getByText('Invited today')).toBeVisible();
  await expect(made.getByText('Nobody has been told yet.')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // They are on the project from now on, among the people of their company.
  await expect(page.getByRole('list', { name: 'Qamar Health Cluster' }).getByRole('listitem').filter({ hasText: 'Nadia Karam' })).toContainText('Invited today');

  // The guest signs in for the first time and accepts.
  const ctx = await browser.newContext();
  const g = await ctx.newPage();
  await signInAs(g, guest, new URL(link).pathname);
  await expect(heading(g, /^You’re invited\s+to a project$/)).toBeVisible();
  await expect(g.getByText(/^Layla\sHaddad invites you$/)).toBeVisible();
  await expect(g.getByText('as a client representative', { exact: true })).toBeVisible();
  await expect(g.getByRole('heading', { name: 'Qamar patient portal' })).toBeVisible();
  await g.getByRole('button', { name: 'Join the project' }).click();
  await expectPage(g, 'Today');

  // They see the client's side and ours, never the vendor.
  await g.goto('/plan/team');
  await expect(g.getByRole('heading', { name: 'Qamar Health Cluster' })).toBeVisible();
  await expect(g.getByRole('heading', { name: 'Sarab Systems' })).toBeVisible();
  await expect(g.getByRole('heading', { name: 'Bayan Hosting' })).toHaveCount(0);
  await expect(g.getByRole('button', { name: /^Invite/ })).toHaveCount(0);
  // Their own role stands under their name.
  await expect(g.getByRole('list', { name: 'Qamar Health Cluster' }).getByRole('listitem').filter({ hasText: 'Nadia Karam' })).toHaveText(/Client representative\s*You$/);

  // The contract is shared with the client, so they can read it.
  await g.goto('/plan/documents?view=reading');
  await g.getByRole('link', { name: /Services agreement/ }).first().click();
  await expect(heading(g, /^Services\s+agreement$/)).toBeVisible();
  await expect(g.getByText('Page 4', { exact: true })).toBeAttached();
  await expect(g.getByText('The release for user acceptance testing is due on 15 June 2027.')).toBeVisible();
  await ctx.close();
});

test('a vendor representative sees only what is shared with their company', async ({ page }) => {
  await signInAs(page, USERS.rami.email, '/plan/documents');
  await expect(page.getByRole('link', { name: /Annex B: delivery schedule/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Services agreement/ })).toHaveCount(0);
  await page.goto('/plan/team');
  await expect(page.getByRole('heading', { name: 'Bayan Hosting' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Qamar Health Cluster' })).toHaveCount(0);
});

test('an organisation owner without a project role lands on the portfolio, and sees the project and that the contract exists, not its text', async ({ page }) => {
  await signInAs(page, USERS.faris.email);
  // With no project role, the owner lands on the portfolio (Phase 5c, decision E125), and opens the project's Today from there.
  await expect(page).toHaveURL(/\/organisation\/projects$/);
  await expect(heading(page, 'One project needs attention')).toBeVisible();
  await page.goto('/today');
  await expectPage(page, 'Today');
  // The owner reads neither the plan nor the commitments, so the page is how the project stands, since when, and whom to ask.
  await expect(heading(page, 'At risk since 8 March')).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Management stage: Starting up', exact: true })).toBeVisible();
  await expect(tile(page, 'Who to ask').getByText(USERS.layla.name, { exact: true })).toBeVisible();
  // Nothing on the project needs them, so nothing is counted and nothing is there to answer.
  await expect(mainNav(page).getByRole('link', { name: 'Today', exact: true })).toBeVisible();
  await expect(page.getByText(/things? needs? you/)).toHaveCount(0);
  // Nothing of the contract's text is shared with them, so neither the navigation nor the Overview
  // offers Documents: their Plan lists the Team alone, and they have no Run for Commitments.
  await openSpace(page, 'Plan');
  await expect(mainNav(page).getByRole('link', { name: 'People', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Documents/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Commitments/ })).toHaveCount(0);
  await page.goto('/plan/documents?view=reading');
  await expect(page.getByText('Not shared with you').first()).toBeVisible();
  await page.getByRole('link', { name: /Services agreement/ }).first().click();
  await expect(page.getByText('Its words aren’t shared with you')).toBeVisible();
  await expect(page.getByText('15 June 2027')).toHaveCount(0);
});

test('signing out forgets the session and the offline copy', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await expectPage(page, 'Today');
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

/** The names in the main navigation, in order, without what needs the person, which Today's name also says. */
async function navNames(page: Page): Promise<string[]> {
  return (await namesIn(mainNav(page), 'link')).map((name) => name.replace(/^Today, .*$/, 'Today'));
}

type SpaceName = 'Today' | 'Plan' | 'Run' | 'Report';
type Who = 'layla' | 'hana' | 'yousef' | 'omar' | 'salma' | 'rami' | 'faris';

/**
 * docs/spaces-and-registers.md section 3.6, as far as it is built: each person's spaces, in order,
 * with the pages of each that have a line of their own for them, in the one order every list of them has.
 * The sidebar, the rail, the tab bar, each space's home and search all show exactly these, and search also those that stand in
 * one of them (`WITHIN`). The managers have every register page,
 * empty or not; a team member and the sponsor have one only once it holds an entry they may read, and
 * no register is entered before these journeys (screens-registers.spec.ts checks them with entries).
 * Budget and the change log are the managers'; Decisions is offered to a team member or the sponsor while
 * a decision involves them.
 */
const SPACES: Record<Who, Partial<Record<SpaceName, string[]>>> = {
  // The managers always have Reports (step 3c); everyone else is offered it once a report is sent to them, and the seed sends none.
  layla: {
    Today: [],
    Plan: ['Schedule', 'Contract', 'Scope and quality', 'Charter and plans', 'Budget', 'People', 'Risks'],
    Run: ['Tasks', 'Commitments', 'Conversation', 'Decisions'],
    // Report → Reports is the managers' always, and Health is theirs alone (decision E30; docs/reports-and-sponsor.md section 3).
    Report: ['Reports', 'Stages', 'Project health'],
  },
  hana: {
    Today: [],
    Plan: ['Schedule', 'Contract', 'Scope and quality', 'Charter and plans', 'Budget', 'People', 'Risks'],
    Run: ['Tasks', 'Commitments', 'Conversation', 'Decisions'],
    Report: ['Reports', 'Stages', 'Project health'],
  },
  // The contract's dates and About the contract, the change log and the budget are the managers' (steps 3a and 3b). The
  // decisions are offered while one involves them: the seeded one does (docs/living-plans.md section 15).
  yousef: { Today: [], Plan: ['Schedule', 'Documents', 'Charter and plans', 'People'], Run: ['Tasks', 'Commitments', 'Conversation', 'Decisions'], Report: ['Stages'] },
  // The sponsor is assigned no work, so their Run holds no Tasks. They read the two questions the seed asks of them
  // (docs/reports-and-sponsor.md section 18.1), so Decisions is theirs.
  omar: { Today: [], Plan: ['Schedule', 'Documents', 'Charter and plans', 'People'], Run: ['Commitments', 'Decisions'], Report: ['Stages'] },
  // Nothing has been sent to either party yet, so neither has a Report: of the stages they would read one word.
  salma: { Today: [], Plan: ['Documents', 'People'], Run: ['Commitments'] },
  rami: { Today: [], Plan: ['Documents', 'People'], Run: ['Commitments'] },
  // No text is shared with the owner and they have no project role: no Documents and no Run; Stages, since they see readiness.
  faris: { Today: [], Plan: ['People'], Report: ['Stages'] },
};

/**
 * The pages that stand in one of those, and so have no line of their own: which one, and the way to them at its head, another view of
 * it or a button. They are the managers': everyone else reads no Contract, so Documents is a line of theirs, and is offered Stakeholders
 * once it holds an entry they may read.
 */
interface Within {
  name: string;
  in: string;
  path: string;
  way: (page: Page) => Locator;
  /** Another view of it, beside its own; a page that it opens leads back to it. */
  view?: boolean;
  /** Its head has the name of the page it is a view of, and not its own. */
  asOne?: boolean;
}
const onPhone = (page: Page) => page.viewportSize()!.width < 600;
const opens = (name: string) => (page: Page) => page.getByRole('main').getByRole('link', { name, exact: true });
const views = (name: string) => (page: Page) => viewOf(page, name);
const MANAGERS_WITHIN: Partial<Record<SpaceName, readonly Within[]>> = {
  Plan: [
    { name: 'What if…', in: 'Schedule', path: '/plan/what-if', way: opens('What if…') },
    { name: 'Documents', in: 'Contract', path: '/plan/documents', way: views('Documents'), view: true },
    { name: 'Stakeholders', in: 'People', path: '/plan/stakeholders', way: views('Stakeholders'), view: true },
    { name: 'Rehearsal room', in: 'Risks', path: '/plan/rehearsal', way: opens('How could it fail?') },
  ],
  // What no word has come on is the managers' alone (decision E102; docs/foresight.md section 8.4).
  Run: [
    { name: 'Not heard yet', in: 'Commitments', path: '/run/not-heard', way: views('Not heard yet'), view: true, asOne: true },
    { name: 'Lessons', in: 'Decisions', path: '/run/lessons', way: views('Lessons'), view: true, asOne: true },
  ],
  Report: [{ name: 'What the sponsor sees', in: 'Reports', path: '/report/sponsor', way: opens('See it as the sponsor') }],
};
/** It is open: by its own name in the window's title, since two addresses are never called the same, and by the name of the page it is a view of at its head. */
async function expectWithin(page: Page, { name, in: held, asOne }: Within, why: string) {
  await expectPage(page, name, why);
  if (asOne) await expect(page.getByRole('main').getByText(held, { exact: true }).first(), why).toBeVisible();
}
/** From the page that holds it, open: on a phone the Schedule's What if… is in its menu. */
async function openWithin(page: Page, { name, way }: Within) {
  if (name !== 'What if…' || !onPhone(page)) return way(page).click();
  await page.getByRole('main').getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
}
const within = (who: Who, space: SpaceName): readonly Within[] => (who === 'layla' || who === 'hana' ? (MANAGERS_WITHIN[space] ?? []) : []);

/**
 * The spaces that open on a home of their own, saying the space's sentence and listing its sub-pages:
 * Plan for everyone, Run for those who read the work bar, and Report for those who read the status, the
 * sponsor among them before a report was given to them too (docs/reports-and-sponsor.md section 4). Today is its
 * own page; the owner's Report is Stages; a client's or vendor's Run is their Commitments page.
 */
const HOMES: Record<Who, SpaceName[]> = {
  layla: ['Plan', 'Run', 'Report'],
  hana: ['Plan', 'Run', 'Report'],
  yousef: ['Plan', 'Run', 'Report'],
  omar: ['Plan', 'Run', 'Report'],
  salma: ['Plan'],
  rami: ['Plan'],
  faris: ['Plan'],
};

const WHO = Object.keys(SPACES) as Who[];

/**
 * Knowledge, the organisation's, follows the spaces in the sidebar and the rail for every member of the organisation and
 * for no guest (docs/knowledge-and-archive.md section 3.4; decision E78).
 */
const knowledge = (who: Who): string[] => (who === 'salma' || who === 'rami' ? [] : ['Knowledge']);

/** What a space opens on: its own home, titled by the space, or its one page. */
const opensOn = (who: Who, space: SpaceName) => (space === 'Today' || HOMES[who].includes(space) ? space : SPACES[who][space]![0]!);

/** Report's home says what stands on each of its pages, and the way to the page stands with it: its words, and where it leads. */
const REPORT_WAYS: Record<string, [words: string, path: string]> = {
  Stages: ['Open Stages', '/report/stages'],
  Reports: ['Open the reports', '/report/reports'],
  'Project health': ['Open Project health', '/report/health'],
};

/** The list of a space's pages on its home: Plan's everywhere, and Run's and Report's first on a phone, a tile for each. */
const homeList = (page: Page, space: SpaceName) => (space === 'Plan' ? plansPages(page) : page.getByRole('main').getByRole('list', { name: space, exact: true }));

/** The pages of Run that have nothing of their own to show this person on its home: Conversation never has, nor Decisions once all that involve them are made. */
const BARE: Partial<Record<Who, readonly string[]>> = { layla: ['Conversation'], hana: ['Conversation'], yousef: ['Conversation', 'Decisions'] };

/** The way to a page from its space's home: in that list, or on a wider screen with the part of Run or Report that says what is live on it. */
const homeLink = (page: Page, space: SpaceName, name: string) =>
  space === 'Plan' || onPhone(page)
    ? pageIn(homeList(page, space), name)
    : page
        .getByRole('main')
        .getByRole('link', { name: space === 'Report' ? REPORT_WAYS[name]![0] : `Open ${name}`, exact: true })
        .or(pageIn(homeList(page, space), name))
        .first();

/**
 * A space's home offers each of the space's pages and no other: in the order of the navigation where it lists them, and on a wider
 * screen Run's in the order of what needs the person, and Report's in the order of what the sponsor is told first. Report's parts lead
 * into their pages in several ways, so what it offers is told by where all of them lead. A page that Run has no part for is a row
 * there beside the rail, which lists no pages. The sidebar lists them, so there it isn't said twice.
 */
async function homeOffers(page: Page, who: Who, space: SpaceName) {
  const pages = SPACES[who][space]!;
  if (space === 'Plan' || onPhone(page)) return expect(await namesOfPages(homeList(page, space)), `${who}: ${space} home`).toEqual(pages);
  const bare = space === 'Run' ? (BARE[who] ?? []) : [];
  const shown = pages.filter((name) => !bare.includes(name));
  for (const name of shown) await expect(homeLink(page, space, name), `${who}: ${name} from ${space}`).toBeVisible();
  if (space === 'Report') {
    for (const name of pages) await expect(homeLink(page, space, name), `${who}: ${name} from ${space}`).toHaveAttribute('href', REPORT_WAYS[name]![1]);
    const led = await page.getByRole('main').getByRole('link').evaluateAll((links) => links.map((link) => new URL((link as HTMLAnchorElement).href).pathname));
    const offered = [...new Set(led.filter((path) => path.startsWith('/report/')).map((path) => path.split('/').slice(0, 3).join('/')))];
    // The managers' home also leads straight to the page as the sponsor reads it.
    return expect(offered.sort(), `${who}: ${space} home`).toEqual([...pages.map((name) => REPORT_WAYS[name]![1]), ...within(who, space).map(({ path }) => path)].sort());
  }
  const offered = [...new Set((await namesIn(page.getByRole('main'), 'link')).flatMap((name) => /^Open (.+)$/.exec(name)?.[1] ?? []))];
  // What no word has come on has a part of its own there while there is any, for the managers.
  const silent = within(who, space).map(({ name }) => name).filter((name) => name === 'Not heard yet' && offered.includes(name));
  expect(offered.sort(), `${who}: ${space} home`).toEqual([...shown, ...silent].sort());
  if (page.viewportSize()!.width < 1100 && bare.length) expect(await namesOfPages(homeList(page, space)), `${who}: the rest of ${space}`).toEqual(bare);
  else await expect(homeList(page, space), `${who}: the rest of ${space}`).toHaveCount(0);
}

/** What a page says when it is not for the person: none of these may greet anyone from their own navigation. */
const DEAD_ENDS = [
  'Commitments are for the project team',
  'The Schedule and tasks are for the project team',
  'Nothing assigned to you',
  'Not shared with you',
  'Its words aren’t shared with you',
  'This isn’t here, or it isn’t shared with you.',
  'This page is for whoever manages the project.',
  'Nothing here is yours to read yet.',
  'No task has your name on it yet',
  'You aren’t on this project’s team',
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
    await expect(heading(page, 'One project needs attention'), who).toBeVisible();
    await page.goto('/today');
  }
  await expectPage(page, 'Today', who);
}

test('everyone lands on Today, the organisation’s owner with no project role on the portfolio, and the sidebar, each space’s home and search offer each role the pages of its table, each showing content', async ({ page }) => {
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
      await expectPage(page, opensOn(who, space), `${who}: ${space}`);
      const listed = [...names.flatMap((n) => (n === space ? [n, ...pages] : [n])), ...knowledge(who)];
      expect(await navNames(page), `${who}: ${space}`).toEqual(listed);
      if (HOMES[who].includes(space)) {
        await homeOffers(page, who, space);
        await expect(mainNav(page).getByRole('link', { name: space, exact: true }), `${who}: ${space}`).toHaveAttribute('aria-current', 'page');
      }
      for (const name of pages) {
        await mainNav(page).getByRole('link', { name, exact: true }).click();
        await expectPage(page, name, `${who}: ${name}`);
        await expect(mainNav(page).getByRole('link', { name, exact: true }), `${who}: ${name}`).toHaveAttribute('aria-current', 'page');
        for (const words of DEAD_ENDS) await expect(page.getByText(words), `${who}: ${name}`).toHaveCount(0);
        // A page that stands in this one is opened from its head, and this one stays the current place, though not the page itself.
        for (const other of within(who, space).filter((at) => at.in === name)) {
          await openWithin(page, other);
          await expectWithin(page, other, `${who}: ${other.name} from ${name}`);
          await expect(page).toHaveURL(new RegExp(`${other.path}$`));
          await expect(mainNav(page).getByRole('link', { name, exact: true }), `${who}: ${other.name}`).toHaveAttribute('aria-current', 'true');
          for (const words of DEAD_ENDS) await expect(page.getByText(words), `${who}: ${other.name}`).toHaveCount(0);
        }
      }
    }
    // Search goes to the same spaces and pages and no others, each found by its space's name with its space under it, then the
    // settings pages: Settings for everyone, Project settings only for those who run the project.
    await page.keyboard.press('Control+k');
    const guest = who === 'salma' || who === 'rami';
    for (const space of ['Today', 'Plan', 'Run', 'Report'] as const) {
      await searchField(page).fill(space);
      await expect(page.locator(`#palette-space-${space.toLowerCase()}`), `${who}: ${space}`).toHaveCount(names.includes(space) ? 1 : 0);
      if (!names.includes(space)) continue;
      const found = async () => (await page.locator('[id^="palette-nav-"]').allInnerTexts()).map((text) => text.split('\n').map((x) => x.trim()).filter(Boolean));
      // A client and a vendor have so few pages that a space's name would only bring them all: each is found by its own.
      if (guest) {
        expect(await found(), `${who}: ${space} in search`).toEqual([]);
        for (const name of spaces[space]!) {
          await searchField(page).fill(name);
          await expect.poll(found, `${who}: ${name} in search`).toContainEqual([name, space]);
        }
        continue;
      }
      const rest = page.getByRole('group', { name: 'Go to' }).getByRole('option', { name: /^Show \d+ more$/ });
      if (await rest.isVisible()) await rest.click();
      const all = await found();
      expect(all.filter(([, under]) => under === space).map(([name]) => name), `${who}: ${space} in search`).toEqual(spaces[space]);
      // Those that stand in one of them, with its name beside theirs.
      expect(all.filter(([, under]) => under !== space), `${who}: in the pages of ${space}, in search`).toEqual(within(who, space).map((at) => [at.name, at.in]));
    }
    await searchField(page).fill('settings');
    await expect(page.locator('#palette-settings')).toHaveCount(1);
    await expect(page.locator('#palette-project-settings')).toHaveCount(who === 'layla' || who === 'hana' ? 1 : 0);
    await page.keyboard.press('Escape');
  }
});

test('search finds a page by the name it had before, or by the words of the button that opens it, in both languages', async ({ page }) => {
  test.setTimeout(180_000);
  await signInAs(page, USERS.layla.email, null);
  /** What somebody looks for, the page that is found, and where it opens. */
  const looked: Record<'en' | 'ar', readonly [words: string, page: string, path: string][]> = {
    en: [
      ['Team and roles', 'team', '/plan/team'],
      ['Stakeholders', 'stakeholders', '/plan/stakeholders'],
      ['Risks and issues', 'risks', '/plan/risks'],
      ['Rehearsal room', 'rehearsal', '/plan/rehearsal'],
      ['How could it fail', 'rehearsal', '/plan/rehearsal'],
      ['Documents', 'documents', '/plan/documents'],
      ['What if', 'whatIf', '/plan/what-if'],
      ['What the sponsor sees', 'sponsorView', '/report/sponsor'],
      ['See it as the sponsor', 'sponsorView', '/report/sponsor'],
      ['Not heard yet', 'notHeard', '/run/not-heard'],
      ['Decisions and lessons', 'decisions', '/run/decisions'],
      ['Decision log', 'decisions', '/run/decisions'],
      ['Lessons learned', 'lessons', '/run/lessons'],
      ['Decisions and lessons', 'lessons', '/run/lessons'],
    ],
    ar: [
      ['الفريق والأدوار', 'team', '/plan/team'],
      ['أصحاب المصلحة', 'stakeholders', '/plan/stakeholders'],
      ['المخاطر والمشكلات', 'risks', '/plan/risks'],
      ['غرفة التمرين', 'rehearsal', '/plan/rehearsal'],
      ['كيف قد يتعثّر المشروع', 'rehearsal', '/plan/rehearsal'],
      ['المستندات', 'documents', '/plan/documents'],
      ['ماذا لو', 'whatIf', '/plan/what-if'],
      ['ما يراه الراعي', 'sponsorView', '/report/sponsor'],
      ['كما يراه الراعي', 'sponsorView', '/report/sponsor'],
      ['لم يصلنا بعد', 'notHeard', '/run/not-heard'],
      ['القرارات والدروس', 'decisions', '/run/decisions'],
      ['سجل القرارات', 'decisions', '/run/decisions'],
      ['الدروس المستفادة', 'lessons', '/run/lessons'],
    ],
  };
  try {
    for (const locale of ['en', 'ar'] as const) {
      await setLanguage(page.request, locale);
      await page.goto('/today');
      for (const [words, found, path] of looked[locale]) {
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        await page.keyboard.press('Control+k');
        await page.getByRole('combobox').fill(words);
        await page.locator(`#palette-nav-${found}`).click();
        await expect(page, words).toHaveURL(new RegExp(`${path}$`));
      }
    }
  } finally {
    await setLanguage(page.request, 'en');
  }
});

test('on a tablet, the rail offers each role its spaces, and every page of a space’s table is two taps from it: its space, then its row', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1024, height: 768 });
  for (const who of WHO) {
    const spaces = SPACES[who];
    await landOnToday(page, who);
    const names = Object.keys(spaces) as SpaceName[];
    expect(await navNames(page), who).toEqual([...names, ...knowledge(who)]);
    for (const space of names) {
      await openSpace(page, space);
      await expectPage(page, opensOn(who, space), `${who}: ${space}`);
      if (HOMES[who].includes(space)) {
        await homeOffers(page, who, space);
        const last = SPACES[who][space]!.at(-1)!;
        await homeLink(page, space, last).click();
        await expectPage(page, last, `${who}: ${last}`);
        // The rail holds the spaces alone, and still says which of them the page is in.
        expect(await navNames(page), `${who}: ${last}`).toEqual([...names, ...knowledge(who)]);
        await expect(mainNav(page).getByRole('link', { name: space, exact: true })).toHaveAttribute('aria-current', 'true');
      }
    }
  }
});

test('on Plan’s home a row that can be pressed never moves away from the press, however late what stands over it arrives', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  for (const who of ['omar', 'layla'] as const) {
    await signInFresh(page, who);
    await expectPage(page, 'Today', who);
    // Each answer the home asks for arrives at a time of its own. A page fetches its questions together, so they are sent apart.
    const slow = { 'plan.get': 300, 'since.list': 900, 'status.read': 600, 'gaps.list': 1200 } as const;
    await page.route(
      (url) => url.pathname.startsWith('/trpc/'),
      async (route) => {
        const wait = Object.entries(slow).find(([name]) => route.request().url().includes(name))?.[1] ?? 0;
        await new Promise((resolve) => setTimeout(resolve, wait));
        await route.continue();
      },
    );
    await page.reload();
    await openSpace(page, 'Plan');
    const last = homeLink(page, 'Plan', SPACES[who].Plan!.at(-1)!);
    await expect(last, who).toBeVisible();
    const first = await last.evaluate((el) => el.getBoundingClientRect().top);
    const moved = await last.evaluate(async (el, from) => {
      const until = performance.now() + 2500;
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame);
        const top = el.getBoundingClientRect().top;
        if (!el.isConnected || Math.abs(top - from) > 1) return el.isConnected ? top - from : null;
      }
      return 0;
    }, first);
    expect(moved, `${who}: how far the row moved`).toBe(0);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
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
    [`/overview/brief/${brief.id}`, `/today/brief/${brief.id}`, 'Old address check'],
    ['/plan?filter=late', '/plan/schedule?filter=late', 'Schedule'],
    // Without a parameter /plan is Plan's home now, one click from the Schedule.
    ['/plan', '/plan', 'Plan'],
    ['/tasks', '/run/tasks', 'Tasks'],
    ['/tasks?view=board', '/run/tasks?view=board', 'Tasks'],
    ['/tasks?view=list&filter=late', '/run/tasks?view=list&filter=late', 'Tasks'],
    ['/tasks?view=mine', '/run/tasks?view=mine', 'Tasks'],
    ['/commitments?view=list&filter=risk', '/run/commitments?view=list&filter=risk', 'All commitments'],
    ['/commitments?view=people', '/run/commitments?view=people', 'Commitments'],
    ['/commitments?view=dates', '/plan/contract?view=dates', 'Contract'],
    ['/documents?view=outgoing', '/plan/documents?view=outgoing', 'Documents'],
    ['/documents/review?tab=issues', '/plan/documents/review?tab=issues', 'Contract'],
    [`/documents/${DEMO.contract}?passage=${passage}`, `/plan/documents/${DEMO.contract}?passage=${passage}`, /^Services agreement/],
    ['/plans', '/plan/plans', 'Charter and plans'],
    ['/plans/charter?focus=second-opinion', '/plan/plans/charter?focus=second-opinion', 'Charter'],
    ['/plans/kickoff', '/plan/plans/kickoff', 'Kick-off'],
    ['/team?invite=1', '/plan/team?invite=1', 'People'],
    [`/team/${client.id}`, `/plan/team/${client.id}`, client.name],
    ['/stages', '/report/stages', 'Stages'],
    ['/space/plan', '/plan', 'Plan'],
    ['/space/run', '/run', /past their dates$/],
    ['/space/report', '/report', 'Report'],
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
      if (typeof title === 'string') await expectPage(page, title, old);
      else await expect(heading(page, title), old).toBeVisible();
      const target = new URL(home, page.url()).href;
      await expect.poll(() => seen.includes(target) || page.url() === target, { message: `${old} → ${home}` }).toBe(true);
    }
    // A team member's My tasks is their Today.
    await signInFresh(page, 'yousef');
    await page.goto('/tasks?view=mine');
    await expect(page).toHaveURL(/\/today$/);
    await expectPage(page, 'Today');
  } finally {
    await page.context().clearCookies();
    await signInAs(page, USERS.layla.email, null);
    await trpc(page.request, 'briefs.delete', { briefId: brief.id }, 'mutation');
  }
});

test('a sponsor with no task of their own opens Tasks on the Board’s cards, and an empty Mine offers every task', async ({ page }) => {
  await signInAs(page, USERS.omar.email, '/run/tasks');
  await expect(heading(page, 'Tasks')).toBeVisible();
  // Cards first (docs/redesign.md section 3): every task as a table is one tap deeper.
  const views = page.getByRole('group', { name: 'How to see it' });
  await expect(views.getByRole('button', { name: 'Board', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'In progress' }).getByRole('button', { name: 'Write the solution design document', exact: true })).toBeVisible();
  await views.getByRole('button', { name: 'Mine', exact: true }).click();
  await expect(page.getByText('No task has your name on it yet')).toBeVisible();
  await page.getByRole('button', { name: 'See all tasks' }).click();
  await expect(views.getByRole('button', { name: 'List', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // Every task by phase, with who does it, what it waits for and how it stands.
  const all = page.getByRole('table', { name: 'Every task, by phase' });
  for (const head of ['Task', 'State', 'Due', 'Person', 'Waits for']) await expect(all.getByRole('columnheader', { name: head, exact: true })).toBeVisible();
  await expect(all.getByRole('button', { name: 'Write the solution design document', exact: true })).toBeVisible();
});

/** How many matters need the person on the project named, as the server counts them. */
async function mattersOn(page: Page, project: string): Promise<number> {
  const { id } = (await trpc<{ id: string; name: string }[]>(page.request, 'projects.list', undefined, 'query')).find((p) => p.name === project)!;
  return (await trpc<{ matters: unknown[] }>(page.request, 'matters.list', { projectId: id }, 'query')).matters.length;
}

/** What Today is called in the navigation for that count: its name alone when nothing needs the person. */
const todayNamed = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Today, 1 thing needs you' : `Today, ${n} things need you`);

test('one number stands in the navigation, beside Today: what needs you on the project it names, as the server counts it', async ({ page }) => {
  await signInAs(page, USERS.layla.email);
  await expectPage(page, 'Today');
  const nav = mainNav(page);
  // One definition for every page and the frame, so no two of them can disagree.
  const needs = await mattersOn(page, 'Qamar patient portal');
  expect(needs).toBeGreaterThan(0);
  await expect(nav.getByRole('link', { name: todayNamed(needs), exact: true })).toContainText(String(needs));
  // The page says it in the same words, over a stone for each.
  await expect(page.getByRole('main').getByText(needs === 1 ? '1 thing needs you' : `${needs} things need you`, { exact: true })).toBeVisible();
  // Nothing else in the navigation carries a number: how many decisions wait stands on Run's own home.
  for (const space of ['Run', 'Plan', 'Report'] as const) {
    await openSpace(page, space);
    await expectPage(page, space);
    await expect(nav.getByRole('list', { name: `Pages in ${space}` })).toBeVisible();
    for (const link of await nav.getByRole('link', { name: /^(?!Today)/ }).all()) await expect(link).not.toContainText(/\d/);
  }
  await openSpace(page, 'Run');
  await expect(page.getByRole('main').getByRole('link', { name: /^10\sMarch\s+One\sreview\sworkshop\swith\sthe\sclient\s+How\sdid\sit\sturn\sout\?$/ })).toBeVisible();
  // Layla's one commitment past its date waits for others' late work, so it stands with what is late behind them.
  const hers = page.getByRole('list', { name: 'Three more are late behind them' }).getByRole('listitem').filter({ hasText: 'Solution design accepted' });
  await expect(hers).toContainText(/You.*Waits\sfor\s.*3\s+days\s+late/s);
  // A team member's number counts what needs them, by their own role.
  await page.context().clearCookies();
  await signInAs(page, USERS.yousef.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/');
  await expectPage(page, 'Today');
  const own = await mattersOn(page, 'Qamar patient portal');
  await expect(mainNav(page).getByRole('link', { name: todayNamed(own), exact: true })).toBeVisible();
  // The design document is late and theirs to act on, so Run's home names it first, as theirs. Their integration work waits
  // for that document and for Dana's designs, so nothing calls it late.
  await openSpace(page, 'Run');
  // An earlier journey gives the day they expect it.
  const theirs = page.getByRole('main').getByRole('button', { name: /\sYou\s/ });
  await expect(theirs).toHaveCount(1);
  await expect(theirs).toHaveAccessibleName(/^Write\sthe\ssolution\sdesign\sdocument\s+You\s+(No\snew\sdate\syet|Expected\s21\sMar)\s+24\s+days\s+late$/);
});

test('Deputy’s panel stays open from page to page, and a new visit starts with it shut', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInAs(page, USERS.layla.email);
  await expectPage(page, 'Today');
  const panel = page.getByRole('complementary', { name: 'Deputy' });
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: /^Deputy/ }).click();
  await expect(panel).toBeVisible();
  for (const space of ['Run', 'Plan'] as const) {
    await openSpace(page, space);
    await expectPage(page, space);
    await expect(panel).toBeVisible();
  }
  // It lies over the end of the page, so nobody finds it there who hasn't opened it on this visit.
  await page.reload();
  await expectPage(page, 'Plan');
  await expect(page.getByRole('button', { name: /^Deputy/ })).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test('on a phone, the tab bar holds each role’s spaces with Deputy beside it, and every sub-page is two taps from it: its tab, then its row', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const bar = mainNav(page);
  const tabs = async () => {
    await expect(bar.getByRole('link').first()).toBeVisible();
    return navNames(page);
  };
  const box = async (l: Locator) => (await l.boundingBox())!;
  await signInAs(page, USERS.layla.email);
  await expectPage(page, 'Today');
  expect(await tabs()).toEqual(['Today', 'Plan', 'Run', 'Report']);
  await expect(todayLink(bar)).toHaveAttribute('aria-current', 'page');
  // Today carries what needs the person, in its name as in its number.
  await expect(todayLink(bar)).toHaveAccessibleName(/^Today, \d+ things? needs? you$/);
  // Deputy is a round button of the bar's height beside the spaces, at their end.
  const deputy = await box(page.getByRole('button', { name: /^Deputy’s work(,|$)/ }));
  const report = await box(bar.getByRole('link', { name: 'Report', exact: true }));
  expect(deputy.x).toBeGreaterThan(report.x + report.width);
  expect(deputy.height).toBeGreaterThanOrEqual(44);
  expect(Math.abs(deputy.width - deputy.height)).toBeLessThanOrEqual(1);
  // A tab's own screen has no back button.
  await expect(page.getByRole('link', { name: /^Back to / })).toHaveCount(0);

  // A space's tab opens its home, which lists its pages: every page is its tab and one tap, and its back button returns.
  await bar.getByRole('link', { name: 'Plan', exact: true }).click();
  await expectPage(page, 'Plan');
  await homeOffers(page, 'layla', 'Plan');
  // The tile of Contract leads to what waits in it: the files that nobody has read. Its terms and dates are the page's other view.
  await homeLink(page, 'Plan', 'Contract').click();
  await expectPage(page, 'Documents');
  await viewOf(page, 'Terms and dates').click();
  await expectPage(page, 'Contract');
  await viewOf(page, 'Documents').click();
  await expectPage(page, 'Documents');
  await expect(bar.getByRole('link', { name: 'Plan', exact: true })).toHaveAttribute('aria-current', 'true');
  // The page's one action stands in the page under what it is about, not floating over it, and adding a file after the files.
  const [says, reads, adds] = [heading(page, /files? to read$/), page.getByRole('button', { name: 'Have Deputy read them', exact: true }), page.getByRole('button', { name: 'Add a file', exact: true })];
  // The page has its name while what is on it is still being read, so each is measured once it stands there.
  for (const part of [says, reads, adds]) await expect(part).toBeVisible();
  const at = { says: await box(says), reads: await box(reads), adds: await box(adds) };
  expect(at.reads.y).toBeGreaterThanOrEqual(at.says.y + at.says.height);
  expect(at.adds.y).toBeGreaterThan(at.reads.y + at.reads.height);
  for (const action of [at.reads, at.adds]) expect(action.height).toBeGreaterThanOrEqual(44);
  // The bar is the screen's banner and comes before the page in the document, so its way back is reached before the page by
  // screen readers and by the keyboard (after the skip link).
  const back = page.getByRole('banner').getByRole('link', { name: 'Back to Plan', exact: true });
  expect(await back.evaluate((el) => !!(el.compareDocumentPosition(document.getElementById('main')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await page.getByRole('link', { name: 'Back to Plan', exact: true }).click();
  await expectPage(page, 'Plan');
  await bar.getByRole('link', { name: 'Run', exact: true }).click();
  await expectPage(page, 'Run');
  await homeOffers(page, 'layla', 'Run');
  // Its tiles carry what waits in them.
  await expect(page.getByRole('main').getByRole('link', { name: /^10\sMarch\s+One\sreview\sworkshop\swith\sthe\sclient\s+How\sdid\sit\sturn\sout\?$/ })).toBeVisible();
  // Report opens on its home, which leads to its pages, Reports and Health among them (docs/reports-and-sponsor.md section 3).
  await bar.getByRole('link', { name: 'Report', exact: true }).click();
  await expectPage(page, 'Report');
  await homeOffers(page, 'layla', 'Report');
  await expect(page.getByRole('link', { name: /^Back to / })).toHaveCount(0);

  // Every page with a line, for every role, is two taps from the tab bar: its tab, then its tile on the space's home
  // (docs/spaces-and-registers.md section 3.7), and one that stands in it is a tap more. A space without a home opens its one page
  // from the tab, in one tap. One that was left on another of its
  // pages opens there, and its tab pressed again leads to its home: one tap more, and none at all for the page it was left on.
  for (const who of WHO) {
    const spaces = SPACES[who];
    await landOnToday(page, who);
    const names = Object.keys(spaces) as SpaceName[];
    expect(await tabs(), who).toEqual(names);
    for (const space of names) {
      let left: string | null = null;
      for (const name of SPACES[who][space]!) {
        // Back to Today first, which is not counted: the taps are counted from the tab bar.
        await todayLink(bar).click();
        await expectPage(page, 'Today');
        let taps = 0;
        await openSpace(page, space);
        taps += 1;
        const again = left !== null && opensOn(who, space) !== name;
        if (again) {
          await expectPage(page, left!, `${who}: ${space}, where it was left`);
          await openSpace(page, space);
          taps += 1;
        }
        if (opensOn(who, space) !== name) {
          await expectPage(page, space, `${who}: ${space}`);
          await homeOffers(page, who, space);
          await homeLink(page, space, name).click();
          taps += 1;
        }
        // Contract is one page with two views. While files wait to be read, its tile opens it on them, and its terms and dates are the other view.
        const files = name === 'Contract';
        await expectPage(page, files ? 'Documents' : name, `${who}: ${name}`);
        expect(taps, `${who}: ${name}`).toBeLessThanOrEqual(again ? 3 : 2);
        if (files) {
          await viewOf(page, 'Terms and dates').click();
          await expectPage(page, name, `${who}: ${name}, its terms and dates`);
        }
        left = name;
        // Rehearsing and trying a change lead back to the page that opens them, and a view of it to the space.
        for (const other of within(who, space).filter((at) => at.in === name)) {
          await openWithin(page, other);
          await expect(page).toHaveURL(new RegExp(`${other.path}$`));
          await expectWithin(page, other, `${who}: ${other.name} from ${name}`);
          // What if… has a bar of its own in the tab bar's place.
          if (other.name === 'What if…') await expect(bar).toHaveCount(0);
          else await expect(todayLink(bar)).toBeVisible();
          const opened = !other.view;
          await page.getByRole('link', { name: `Back to ${opened ? name : space}`, exact: true }).click();
          await expectPage(page, opened ? name : space, `${who}: back from ${other.name}`);
          await expect(todayLink(bar)).toBeVisible();
          left = opened ? name : null;
        }
      }
    }
  }
});

test('on a phone, a deeper page has one back button, in the bar, keeps the facts its title needs, and Team reads out the word on a person’s tag', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const backs = page.getByRole('link', { name: /^Back to / });
  // A manager's contract goes back to Contract from the bar alone, and says under its title how far its reading is and how long it is.
  await page.goto(`/plan/documents/${DEMO.contract}`);
  await expect(heading(page, /^Services agreement/)).toBeVisible();
  await expect(backs).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Back to Contract', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Contract', exact: true })).toHaveCount(0);
  await expect(page.getByText(/^(Not read yet|\d+ (to check|to settle|confirmed|settled))$/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^\d+\sclauses$/ })).toBeVisible();
  // Charter and plans: what the plans wait for.
  await page.goto('/plan/plans');
  await expectPage(page, 'Charter and plans');
  await expect(heading(page, /^(The plans wait for the contract|\w+ plans? (is|are) not (written|approved) yet)$/)).toBeVisible();
  // Team: what is said of somebody stands in their row, once.
  await page.goto('/plan/team');
  await expectPage(page, 'People');
  await expect(page.getByRole('list', { name: 'Sarab Systems' }).getByRole('listitem').filter({ hasText: USERS.layla.name })).toContainText('You');
  await expect(page.getByRole('list', { name: 'Qamar Health Cluster' }).getByRole('listitem').filter({ hasText: 'Khalid Mansour' }).getByText('Can’t sign in yet')).toHaveCount(1);
  // A party: which side it is after its name, in the line under what the page says first, and the bar's back button to Team as its only one.
  await page.getByRole('link', { name: 'Open their page: Qamar Health Cluster', exact: true }).click();
  await expectPage(page, 'Qamar Health Cluster');
  await expect(page.getByText(/^Qamar Health Cluster\. The client\. /)).toBeVisible();
  await expect(backs).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Back to People', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'People', exact: true })).toHaveCount(0);
});

test('in Arabic, a sentence the app writes runs right to left even when it opens with an English task name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'ar');
  /** The direction a line is laid out in, as the browser resolved it. */
  const direction = (line: Locator) => line.evaluate((el) => getComputedStyle(el).direction);
  try {
    await page.goto('/today');
    await expectPage(page, 'اليوم');
    // What the page says first, and the line the app writes under a row whose name is English: the row keeps the name's own
    // direction, and the line runs right to left.
    const says = leads(page, /^\d+ التزامًا بانتظار مهمتين فات موعدهما$/);
    await expect(says).toBeVisible();
    expect(await direction(says)).toBe('rtl');
    const under = page.getByRole('listitem').filter({ hasText: 'Build secure messaging' }).getByText('لا تقدير بعد');
    await expect(under).toBeVisible();
    expect(await direction(under)).toBe('rtl');
    // What an own piece of work waits for, under its name.
    await page.goto('/run/tasks?view=mine');
    const waits = page.getByRole('main').getByText(/بانتظار/).first();
    await expect(waits).toBeVisible();
    expect(await direction(waits)).toBe('rtl');
  } finally {
    await setLanguage(page.request, 'en');
  }
});

test('on a tablet, the rail names each space under its icon, and the space’s own page leads to its others', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await signInAs(page, USERS.layla.email, '/plan/team');
  await expectPage(page, 'People');
  const nav = mainNav(page);
  for (const name of ['Today', 'Plan', 'Run', 'Report']) await expect(nav.getByText(name, { exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Plan', exact: true })).toHaveAttribute('aria-current', 'true');
  await openSpace(page, 'Plan');
  await expectPage(page, 'Plan');
  await homeLink(page, 'Plan', 'Charter and plans').click();
  await expectPage(page, 'Charter and plans');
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
    await expectPage(faris, 'Today');
    await expect(mainNav(faris).getByRole('link', { name: 'Today', exact: true })).toBeVisible();
    const account = faris.getByRole('button', { name: /^Faris Nasser/ });
    await expect(account).toHaveAccessibleName('Faris Nasser, You have an invitation waiting');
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

  /** The tile that something stands on: the nearest box around it with round corners and a ground of its own. */
  const tileOf = (inside: Locator) =>
    inside.evaluate((el) => {
      for (let n = el.parentElement; n; n = n.parentElement) {
        const { borderTopLeftRadius, backgroundColor } = getComputedStyle(n);
        if (parseFloat(borderTopLeftRadius) >= 12 && backgroundColor !== 'rgba(0, 0, 0, 0)') return { left: n.getBoundingClientRect().left, right: n.getBoundingClientRect().right };
      }
      return null;
    });

  test('the sidebar runs to the foot of the window with the gap it has at the top, and a page of tiles fills the window and starts where the Schedule does', async ({ page }) => {
    await signInAs(page, USERS.layla.email, '/plan/schedule');
    const row = page.getByRole('main').locator('[data-row]').first();
    await expect(row).toBeVisible();
    const working = (await tileOf(row))!;
    await page.goto('/plan');
    const plan = page.getByRole('heading', { level: 1 }).first();
    await expect(plan).toBeVisible();
    await expect.poll(async () => (await column(plan))?.width).toBe(1600);
    expect(Math.abs((await column(plan))!.left - working.left)).toBeLessThan(1);
    const bar = mainNav(page);
    const foot = async () => {
      const { y, height } = (await bar.boundingBox())!;
      return [y, y + height];
    };
    expect(await foot()).toEqual([12, 1080 - 12]);
    // In a window higher than 1200 it is as high as in that one.
    await page.setViewportSize({ width: 1920, height: 1400 });
    await expect.poll(foot).toEqual([12, 1200 - 12]);
    // On a laptop the page has the width it always had.
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect.poll(async () => (await column(plan))?.width).toBe(1120);
    expect(await foot()).toEqual([12, 900 - 12]);
  });

  test('every page starts at the same edge, a paper stands narrower in the middle, and a working page has the compact header, its count under it (UX-61, UX-62)', async ({ page }) => {
    await signInAs(page, USERS.layla.email, null);
    await setLanguage(page.request, 'en');

    // A working page: its list stands on one tile, which takes the window from that edge to its margin at the end, and its title is compact.
    await page.goto('/run/tasks?view=list');
    const tasks = heading(page, 'Tasks');
    await expect(tasks).toBeVisible();
    // Under it, on the project's tasks, the first word of the row says how many there are.
    await expect(page.getByRole('button', { name: /^All \d+$/ })).toBeVisible();
    const working = (await tileOf(page.getByRole('table', { name: 'Every task, by phase' })))!;
    // On every page of tiles the title stands 4 points inside their edge.
    expect(Math.abs((await tasks.boundingBox())!.x - 4 - working.left)).toBeLessThan(1);
    // 28 from the window's end, and the 8 more that a window with room for them gives at both sides.
    expect(1920 - working.right).toBeCloseTo(36, 0);
    const compact = await tasks.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

    await page.goto('/run/commitments?view=list');
    await expect(heading(page, 'All commitments')).toBeVisible();
    await expect(page.getByText(/^\d+ open: \d+ late, \d+ at risk$/)).toBeVisible();
    // Every working page stands on the same two edges, whether it scrolls as a whole or its tool has a scroll of its own.
    const table = page.getByRole('main').getByRole('table').first();
    await expect(table).toBeVisible();
    expect(await tileOf(table)).toEqual(working);
    await page.goto('/plan/schedule');
    const row = page.getByRole('main').locator('[data-row]').first();
    await expect(row).toBeVisible();
    expect(await tileOf(row)).toEqual(working);

    // A page headed by what it says of its files, and not by its name: from the same edge, in the letters every title has.
    await page.goto('/plan/documents');
    const files = heading(page, /files? to read$/);
    await expect(files).toBeVisible();
    expect(Math.abs((await column(files))!.left - working.left)).toBeLessThan(1);
    expect(await files.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBe(compact);

    // A paper: narrower, and in the middle of the room beside the sidebar, which folds for it.
    await page.goto(`/plan/documents/${DEMO.contract}`);
    const sheet = page.getByRole('article', { name: /^Services agreement/ });
    await expect(sheet).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Clauses' })).toBeVisible();
    // The paper with the list of its clauses beside it: the nearest box around both.
    const block = () =>
      sheet.evaluate((el) => {
        let n = el.parentElement!;
        while (!n.querySelector('nav[aria-label="Clauses"], [role=navigation][aria-label="Clauses"]')) n = n.parentElement!;
        const { left, width } = n.getBoundingClientRect();
        return { left, width };
      });
    expect((await block()).width).toBeLessThan(working.right - working.left - 200);
    const paper = await block();
    const rail = (await page.getByRole('navigation', { name: 'Main navigation' }).boundingBox())!;
    const start = rail.x + rail.width;
    expect(start).toBeLessThan(120);
    expect(Math.abs(paper.left + paper.width / 2 - (start + 1920) / 2)).toBeLessThan(24);
  });
});
