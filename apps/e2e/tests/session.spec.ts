import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page, type Route } from '@playwright/test';
import { WADI_CONTRACT_PATH } from './new-projects';
import { DEMO, USERS, expectPage, heading, leads, onScreen, openFromSidebar, openPrivate, presetLook, projectButton, searchField, signInAs, trpc } from './helpers';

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

/** The question of who is signed in, by itself or in one request with others. */
const WHO = /\/trpc\/[^?]*me\.get/;
/** A link that names no invitation. */
const NO_INVITATION = '/invite/01a2309e-0000-7000-8000-00000000dead';
const fails = (status: number) => (route: Route) => route.fulfill({ status, contentType: 'text/plain', body: 'Service unavailable' });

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

/**
 * Puts a list of no projects, read this very moment, into the offline copy. The app itself doesn't keep an empty one any more
 * (`shouldPersist` in apps/app/src/lib/query.ts), and a copy that an earlier version wrote may still hold one. It is written from
 * a page of the same address that runs none of the app, which would write its own over it.
 */
async function keepNoProjects(page: Page): Promise<void> {
  const quiet = '**/nothing-runs-here';
  await page.route(quiet, (route) => route.fulfill({ contentType: 'text/html', body: '<title>Nothing</title>' }));
  await page.goto('/nothing-runs-here');
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('almodeer', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const change = req.result.transaction('kv', 'readwrite');
          const kv = change.objectStore('kv');
          const get = kv.get('almodeer.cache');
          get.onsuccess = () => {
            const copy = JSON.parse(String(get.result));
            const queryKey = [['projects', 'list'], { type: 'query' }];
            copy.json.clientState.queries.push({
              queryKey,
              queryHash: JSON.stringify(queryKey),
              dehydratedAt: Date.now(),
              state: { data: [], dataUpdateCount: 1, dataUpdatedAt: Date.now(), error: null, errorUpdateCount: 0, errorUpdatedAt: 0, fetchFailureCount: 0, fetchFailureReason: null, fetchMeta: null, isInvalidated: false, status: 'success', fetchStatus: 'idle' },
            });
            kv.put(JSON.stringify(copy), 'almodeer.cache');
          };
          change.oncomplete = () => (req.result.close(), resolve());
          change.onerror = () => reject(change.error);
        };
      }),
  );
  await page.unroute(quiet);
}

test('someone who joins a company from their personal organisation lands in it, and switches between the two', async ({ page, browser }) => {
  const email = 'noor.hamdan@example.test';
  await signInAs(page, email, '/');
  // The owner of their personal organisation, with no project in it, lands on Organisation → Projects in Today's place
  // (docs/delivery-and-agile.md section 4.7), the portfolio since Phase 5c: its empty state, "No projects yet", with "New
  // project" under it (docs/closure-and-portfolio.md section 3.5).
  await expect(page.getByRole('heading', { name: 'No projects yet' })).toBeVisible();
  await expect(page).toHaveURL(/\/organisation\/projects$/);

  // The app keeps what it read of the personal organisation, but not that there is no project in it. A copy that still says so,
  // and is as fresh as can be, is there when they open the invitation link and accept: it must hide nothing.
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('"me","get"');
  expect(await keptCopy(page)).not.toContain('"projects","list"');
  const link = await invite(browser, email);
  await keepNoProjects(page);
  expect(await keptCopy(page)).toContain('"projects","list"');
  await page.goto(link);
  await page.getByRole('button', { name: 'Join the project' }).click();
  // A team member lands on Today in the project they just joined, not on an empty organisation.
  await expectPage(page, 'Today');
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();

  // The project's menu switches to the personal organisation straight away, without reloading the page.
  await projectButton(page, 'Qamar patient portal').click();
  await page.getByRole('menuitem', { name: 'Personal' }).click();
  await expect(projectButton(page, 'Personal')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No projects yet' })).toBeVisible();
  await expect(page.getByText('Qamar patient portal')).toHaveCount(0);

  // And back again, from search.
  await page.keyboard.press('Control+k');
  await searchField(page).fill('Sarab');
  await page.getByRole('option', { name: 'Sarab Systems' }).click();
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();
  await expectPage(page, 'Today');
  await expect(page.getByText('Qamar patient portal').first()).toBeVisible();

  // Reopened in the same organisation, with the company's answers kept, requests still name the
  // organisation: a page not seen before loads.
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('Qamar patient portal');
  await page.goto('/report/stages');
  await expectPage(page, 'Stages');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('an invitation to a second project of an organisation this tab is in already opens that project, and not the one that stood open', async ({ page, browser }) => {
  // Somebody with projects of their own asks one person to two of them.
  const context = await browser.newContext();
  const host = await context.newPage();
  await signInAs(host, 'rana.saleh@example.test', null);
  const { organisations } = await trpc<{ organisations: { id: string }[] }>(host.request, 'me.get', undefined, 'query');
  const org = organisations[0]!.id;
  const email = 'sami.odeh@example.test';
  const askedTo = async (name: string, code: string) => {
    const plain = { client: null, ourParty: null, startsOn: null, finishesOn: null, template: 'mixed', approach: 'later', managerId: null, clientPart: 'our_side', people: [], language: 'en' };
    const { projectId } = await trpc<{ projectId: string }>(host.request, 'newProject.create', { name, code, ...plain }, 'mutation', org);
    const { link } = await trpc<{ link: string }>(host.request, 'invitations.create', { email, orgRole: 'member', projectId, projectRole: 'team' }, 'mutation', org);
    return new URL(link).pathname;
  };
  const join = async (link: string) => {
    await page.goto(link);
    await page.getByRole('button', { name: 'Join the project' }).click();
    await expect(page).not.toHaveURL(/invite/);
    // Today can be that of all their projects; a page of the plan names the one that is open.
    await page.goto('/plan/schedule');
  };
  await signInAs(page, email, null);
  await join(await askedTo('Harbour gates', 'HBG'));
  await expect(projectButton(page, 'Harbour gates')).toBeVisible();
  await join(await askedTo('Pharmacy kiosks', 'PHK'));
  await expect(projectButton(page, 'Pharmacy kiosks')).toBeVisible();
  await context.close();
});

test('on a phone, the project’s name in the bar switches organisation, by pointer or keyboard', async ({ page, browser }) => {
  const email = 'idris.salem@example.test';
  await personInTwoOrganisations(browser, email);
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, email, '/');
  await expectPage(page, 'Today');

  const switcher = projectButton(page, 'Qamar patient portal');
  // Opened from the keyboard, the menu puts focus on the project open now.
  await switcher.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Projects' });
  const project = menu.getByRole('menuitemradio', { name: /^Qamar patient portal/ });
  const personal = menu.getByRole('menuitem', { name: 'Personal' });
  await expect(project).toHaveAttribute('aria-checked', 'true');
  await expect(project).toBeFocused();
  // The arrow keys, Home and End move between the menu's items: the projects, the person's other organisations, then "New
  // project" and Knowledge, which a phone offers here as it has no sidebar (docs/delivery-and-agile.md section 4.1;
  // docs/knowledge-and-archive.md section 3.4).
  const newProject = menu.getByRole('menuitem', { name: 'New project' });
  const knowledge = menu.getByRole('menuitem', { name: 'Knowledge' });
  await page.keyboard.press('ArrowDown');
  await expect(personal).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(newProject).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(knowledge).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(project).toBeFocused();
  await page.keyboard.press('End');
  await expect(knowledge).toBeFocused();
  // Typing a letter moves to the item that starts with it; with Alt, Ctrl or Cmd it is a shortcut.
  await page.keyboard.press('q');
  await expect(project).toBeFocused();
  await page.keyboard.press('Alt+p');
  await expect(project).toBeFocused();

  // Switched while offline, with no project list kept for the other organisation, the page says
  // it is loading, and lands once the connection is back.
  await page.context().setOffline(true);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main').getByRole('progressbar', { name: 'Loading' })).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByRole('heading', { name: 'No projects yet' })).toBeVisible();
  // With no project there, focus goes to the first thing the menu holds: the way back.
  await projectButton(page, 'Personal').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem', { name: 'Sarab Systems' })).toBeFocused();
  await onScreen(page);
  await page.keyboard.press('Enter');
  await expectPage(page, 'Today');
  await expect(switcher).toBeVisible();
});

test('two tabs of one browser stay in different organisations without undoing each other', async ({ page, browser }) => {
  const email = 'tala.mansour@example.test';
  await personInTwoOrganisations(browser, email);
  await signInAs(page, email, '/');
  await expectPage(page, 'Today');
  // A second tab moves to the personal organisation.
  const other = await page.context().newPage();
  await other.goto('/');
  await expectPage(other, 'Today');
  await projectButton(other, 'Qamar patient portal').click();
  await other.getByRole('menuitem', { name: 'Personal' }).click();
  await expect(other.getByRole('heading', { name: 'No projects yet' })).toBeVisible();

  // The first tab stays in the company. Changing its appearance asks the server for nothing else:
  // the answers it holds are still the company's, so none is forgotten and fetched again.
  const asked: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/trpc/')) asked.push(new URL(r.url()).pathname.slice('/trpc/'.length));
  });
  await page.getByRole('button', { name: /^Tala Mansour/ }).click();
  const saved = page.waitForResponse((r) => r.url().includes('me.updatePreferences'));
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await saved;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  expect(asked).toEqual(['me.updatePreferences']);
  await expectPage(page, 'Today');
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();

  // The first tab then writes the offline copy, with the company's projects in it. The second tab,
  // reloaded in the personal organisation, never shows them, even for a moment.
  await openFromSidebar(page, 'Plan', 'People');
  await expectPage(page, 'People');
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('Qamar patient portal');
  await other.addInitScript(() => {
    const w = window as unknown as { sawCompany: boolean };
    w.sawCompany = false;
    new MutationObserver(() => {
      if (document.body?.innerText.includes('Qamar patient portal')) w.sawCompany = true;
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await other.reload();
  await expect(other.getByRole('heading', { name: 'No projects yet' })).toBeVisible();
  await expect(projectButton(other, 'Personal')).toBeVisible();
  expect(await other.evaluate(() => (window as unknown as { sawCompany: boolean }).sawCompany)).toBe(false);
});

test('a project that is still being made when another organisation is opened belongs to the one it was begun in, and what is said of it leads back there', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const email = 'nura.haddadin@example.test';
  await personInTwoOrganisations(browser, email);
  await signInAs(page, email, '/');
  await expectPage(page, 'Today');
  const { organisations } = await trpc<{ organisations: { id: string; kind: string }[] }>(page.request, 'me.get', undefined, 'query');
  const own = organisations.find((o) => o.kind === 'personal')!.id;
  const choose = async (from: string, item: string) => {
    await projectButton(page, from).click();
    await page.getByRole('menuitem', { name: item }).click();
  };
  // Asked for in their own organisation, a project is made only once this lets it.
  let make = () => {};
  await page.route('**/trpc/newProject.create**', async (route) => {
    await new Promise<void>((done) => (make = done));
    await route.continue();
  });
  const sent: string[] = [];
  page.on('request', (request) => void (/new-project\/files|newProject\.create/.test(request.url()) && sent.push(request.headers()['x-almodeer-org'] ?? '')));
  /** `open`: what the project's button says there, once the page is left. */
  const start = async (name: string, code: string, open: string) => {
    await page.getByRole('textbox', { name: 'Name' }).fill(name);
    await page.getByRole('textbox', { name: 'Short code' }).fill(code);
    await page.getByRole('button', { name: 'Go on to people' }).click();
    const asked = page.waitForRequest('**/trpc/newProject.create**');
    await page.getByRole('button', { name: 'Start the project' }).click();
    await asked;
    await page.getByRole('button', { name: 'Close, and keep what is here' }).click();
    await choose(open, 'Sarab Systems');
    await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();
    make();
  };

  // One with a contract, which waits in that organisation and in no other.
  await choose('Qamar patient portal', 'Personal');
  await choose('Personal', 'New project');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose the contract' }).click();
  await (await chooser).setFiles(WADI_CONTRACT_PATH);
  await expect(heading(page, 'The contract names 4 dates')).toBeVisible({ timeout: 30_000 });
  const there = await page.request.get('/trpc/newProject.kept', { headers: { 'x-almodeer-org': DEMO.org } });
  expect(((await there.json()) as { result: { data: { json: unknown } } }).result.data.json).toBeNull();
  await page.getByRole('button', { name: 'Go on to the details' }).click();
  await start('Pharmacy kiosks', 'PHK', 'Personal');
  const started = page.getByText(/^\u2068?Pharmacy kiosks\u2069? has started$/);
  await expect(started).toBeVisible();
  await expect(projectButton(page, 'Qamar patient portal')).toBeVisible();
  expect(sent).toEqual([own, own]);
  await page.getByRole('button', { name: 'Open the project' }).click();
  await expect(projectButton(page, 'Pharmacy kiosks')).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('heading', { name: /^Your project runs from\s3\sJanuary to\s29\sJuly$/ })).toBeVisible({ timeout: 30_000 });
  await expect(started).toBeHidden({ timeout: 15_000 });

  // One without, which opens from where it is said.
  await page.goto('/projects/new');
  await page.getByRole('button', { name: 'Start without a contract' }).click();
  await start('Delivery vans', 'DLV', 'Pharmacy kiosks');
  await expect(page.getByText(/^\u2068?Delivery vans\u2069? has started$/)).toBeVisible();
  await page.getByRole('button', { name: 'Open the project' }).click();
  await expect(projectButton(page, 'Delivery vans')).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('heading', { name: 'No contract added yet' })).toBeVisible();
});

test('a failed check of who is signed in never falls back to what was kept for the person before', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  // The prompts about people are Layla's alone, folded away on Today and opened in a panel that says so.
  await (await openPrivate(page)).getByRole('button', { name: /^Prompts about people/ }).click();
  await expect(page.getByRole('dialog', { name: 'People to talk to' }).getByText('Only you can see these.')).toBeVisible();
  // Wait until the offline copy holds the project manager's private people prompts.
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('"overloaded"');

  // From here on, note if the project manager's private section ever shows, even for a moment.
  await page.addInitScript(() => {
    const w = window as unknown as { sawPrevious: boolean };
    w.sawPrevious = false;
    new MutationObserver(() => {
      if (/Only you can see these\.|People to talk to/.test(document.body?.innerText ?? '')) w.sawPrevious = true;
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  // The co-manager signs in on the same browser while the server cannot say who is signed in.
  await page.context().clearCookies();
  await page.route(WHO, fails(503));
  await signInAs(page, USERS.hana.email, '/today');
  await expect(page.getByRole('alert').getByText('This didn’t load')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /^Layla Haddad/ })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { sawPrevious: boolean }).sawPrevious)).toBe(false);

  // Nor does an invitation's link say, in the name of whoever was here before, that it opens nothing.
  await page.goto(NO_INVITATION);
  await expect(page.getByRole('alert').getByText('This didn’t load')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Layla Haddad')).toHaveCount(0);
  await page.goto('/today');
  await expect(page.getByRole('alert').getByText('This didn’t load')).toBeVisible({ timeout: 20_000 });

  // Once the server answers, the co-manager sees their own Today.
  await page.unroute(WHO);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Hana Aziz/ })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { sawPrevious: boolean }).sawPrevious)).toBe(false);

  // The same person opens the app again while the server fails: it says so of their own pages too, and of a link.
  await page.route(WHO, fails(500));
  await page.goto('/today');
  await expect(page.getByRole('alert').getByText('This didn’t load')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /Hana Aziz/ })).toHaveCount(0);
  await page.goto(NO_INVITATION);
  await expect(page.getByRole('alert').getByText('This didn’t load')).toBeVisible({ timeout: 20_000 });
  await page.unroute(WHO);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(heading(page, /^This invitation\s+can’t be opened$/)).toBeVisible();
});

test('a failed check of who is signed in leaves whoever is at work where they are, with what they typed', async ({ page }) => {
  await page.clock.install();
  await signInAs(page, USERS.layla.email, '/run/conversation');
  const box = page.getByRole('combobox', { name: 'Write to the team' });
  await box.fill('Dana has the files');
  // This very box, and not one that is drawn again with the words that were kept.
  await box.evaluate((el) => el.setAttribute('data-same', ''));
  const comesBack = async () => {
    await page.clock.fastForward(60_000);
    await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  };
  let asked = 0;
  await page.route(WHO, (route) => ((asked += 1), fails(503)(route)));
  await comesBack();
  // It is asked three times before it has failed.
  await expect.poll(() => asked, { timeout: 20_000 }).toBeGreaterThanOrEqual(3);
  await page.unroute(WHO);
  const read = page.waitForResponse((r) => WHO.test(r.url()) && r.ok());
  await comesBack();
  await read;
  await expect(box).toHaveValue('Dana has the files');
  await expect(box).toHaveAttribute('data-same');
});

test('when the line goes as the app is opened, the same person gets the pages this device kept, also after a check of who is signed in that got no answer', async ({ page }) => {
  // What the question of who is signed in gets is decided in the page. A route would keep the browser from using the files of the
  // app that it has already, and without a line it has nothing else.
  type Window = { asked: number; held: (() => void)[] };
  const who = (gets: 'answer' | 'failure' | 'nothing') => page.evaluate((now) => sessionStorage.setItem('who', now), gets);
  const asked = () => page.evaluate(() => (window as unknown as Window).asked);
  await page.addInitScript(() => {
    const w = window as unknown as Window;
    const { fetch } = window;
    w.asked = 0;
    w.held = [];
    window.fetch = async (...of) => {
      const gets = String(of[0]).includes('me.get') ? sessionStorage.getItem('who') : null;
      if (gets === 'failure' || gets === 'nothing') w.asked += 1;
      if (gets === 'failure') return new Response('Service unavailable', { status: 503 });
      if (gets === 'nothing') await new Promise<void>((go) => w.held.push(go));
      return fetch(...of);
    };
  });
  await page.clock.install();
  await signInAs(page, USERS.layla.email, '/today');
  const today = leads(page, /^\d+ commitments wait on two late tasks$/);
  await expect(today).toBeVisible();
  const comesBack = async () => {
    await page.clock.fastForward(60_000);
    await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  };
  /** What the copy says of who is signed in: how often a check of it had failed when it was written. */
  const inCopy = async () => {
    const text = await keptCopy(page);
    const { json } = (text ? JSON.parse(text) : {}) as { json?: { clientState: { queries: { queryKey: [string[]]; state: { status: string; errorUpdateCount: number } }[] } } };
    const of = (name: string) => json?.clientState.queries.find(({ queryKey: [path] }) => path.join('.') === name)?.state;
    return { today: !!of('matters.list') && !!of('projects.list'), who: of('me.get')?.status, failed: of('me.get')?.errorUpdateCount };
  };
  /** The files of the app came, and then the line goes, before the server has said who is signed in. */
  const opened = async () => {
    await who('nothing');
    await page.goto('/today');
    await expect.poll(asked).toBeGreaterThan(0);
    await expect(projectButton(page, 'Qamar patient portal')).toHaveCount(0);
    await page.context().setOffline(true);
    await expect(today).toBeVisible();
    await expect(page.getByRole('button', { name: /^Layla Haddad/ })).toBeVisible();
    // The line is back, and it is still them.
    await who('answer');
    await page.context().setOffline(false);
    await page.evaluate(() => (window as unknown as Window).held.forEach((go) => go()));
    await expect(today).toBeVisible();
  };
  await expect.poll(inCopy, { timeout: 10_000 }).toEqual({ today: true, who: 'success', failed: 0 });
  await opened();

  await who('failure');
  await comesBack();
  // It is asked three times before it has failed, and the copy is written up to a second later.
  await expect.poll(inCopy, { timeout: 20_000 }).toEqual({ today: true, who: 'success', failed: 1 });
  await opened();
});

test('an account takes the language of the first browser it is opened in, and after that only a choice changes it, on every computer', async ({ browser }) => {
  const email = 'hadeel.nasser@example.test';
  const computers = await Promise.all(['ar-JO', 'en-GB', 'en-GB'].map(async (locale) => (await browser.newContext({ locale })).newPage()));
  const [arabic, english, other] = computers as [Page, Page, Page];
  const inArabic = (page: Page) => expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  const inEnglish = (page: Page) => expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const onAccount = async () => (await trpc<{ user: { locale: string | null } }>(arabic.request, 'me.get', undefined, 'query')).user.locale;

  await signInAs(arabic, email);
  await expect(arabic.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  await inArabic(arabic);
  await expect.poll(onAccount).toBe('ar');

  // Signing in on a computer in English, by the page itself, opens in Arabic there and leaves the account as it is.
  await english.goto('/sign-in');
  await inEnglish(english);
  await signInAs(english, email);
  await expect(english.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  await inArabic(english);
  expect(await onAccount()).toBe('ar');

  // Whoever presses the other language at sign-in chooses it, and it goes with them to where they work already.
  await other.goto('/sign-in');
  await other.getByRole('button', { name: 'العربية', exact: true }).click();
  await other.getByRole('button', { name: 'English', exact: true }).click();
  await signInAs(other, email);
  await expect(other.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  await inEnglish(other);
  await expect.poll(onAccount).toBe('en');
  await arabic.reload();
  await expect(arabic.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  await inEnglish(arabic);
  await Promise.all(computers.map((page) => page.context().close()));
});

test('someone with only an invitation waiting can change the language or sign out instead of accepting', async ({ page, browser }) => {
  const email = 'wrong.account@example.test';
  await invite(browser, email);
  await signInAs(page, email, '/');
  await expect(heading(page, /^You’re invited\s+to a project$/)).toBeVisible();
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(heading(page, /^وصلتك دعوة\s+إلى مشروع$/)).toBeVisible();
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in/);
});

test('a Google or Microsoft sign-in that is cancelled or fails comes back to the sign-in screen, in the person’s language', async ({ page }) => {
  await presetLook(page, 'ar', 'light');
  // Where Better Auth sends someone who cancels on Google's consent screen (apps/server/test/auth.test.ts).
  await page.goto('/sign-in?error=access_denied');
  await expect(page.getByRole('alert')).toHaveText('أُلغي تسجيل الدخول. يمكن اختيار حساب للمتابعة.');
  // The library's own error page leads to the same screen.
  await page.goto('/api/auth/error?error=state_mismatch');
  await expect(page).toHaveURL(/\/sign-in\?error=state_mismatch/);
  await expect(page.getByRole('alert')).toHaveText('تعذّر تسجيل الدخول. يمكن اختيار حساب وإعادة المحاولة.');
  // A sign-in on an address that already has an account, opened another way, is joined to it only
  // when both confirmed the address; the person is sent back to the way they signed in before.
  await page.goto('/sign-in?error=account_not_linked');
  await expect(page.getByRole('alert')).toHaveText('لهذا العنوان حساب هنا أُنشئ بطريقة دخول أخرى. يكون الدخول إليه بالطريقة نفسها كما في السابق.');
});

test('the account menu holds the appearance and the language, Settings and signing out; Settings holds them too', async ({ page, browser }) => {
  const email = 'panel.check@example.test';
  const id = (await invite(browser, email)).split('/').pop();
  await signInAs(page, email, null);
  await trpc(page.request, 'invitations.accept', { id }, 'mutation');
  await page.goto('/');
  await expectPage(page, 'Today');

  const account = page.getByRole('button', { name: /^Panel Check/ });
  await expect(account).toHaveAttribute('aria-haspopup', 'menu');
  await account.click();
  const menu = page.getByRole('menu', { name: 'Account and settings' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('group', { name: 'Appearance' }).getByRole('menuitemradio')).toHaveText(['As the device', 'Light', 'Dark']);
  await expect(menu.getByRole('group', { name: 'Language' }).getByRole('menuitemradio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
  await expect(menu.getByRole('menuitem')).toHaveText(['Settings', 'Sign out']);
  // A menu holds menu items only: no radio groups, as a screen reader expects.
  await expect(menu.getByRole('radiogroup')).toHaveCount(0);
  const result = await new AxeBuilder({ page }).include('[role="menu"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  // A tap outside the menu closes it, and focus goes back to the control that opened it.
  await page.mouse.click(720, 450);
  await expect(menu).toHaveCount(0);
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
  await openFromSidebar(page, 'Plan', 'People');
  await expect(page).toHaveTitle('People · Qamar patient portal · Almodeer');
  // A page inside a section takes its own name, not the section's. The team reads the charter once it is approved, and the page says so.
  await page.goto('/plan/plans/charter');
  await expect(heading(page, /^You read it here once .*Layla Haddad.* approves it\.$/)).toBeVisible();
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
  await page.getByRole('link', { name: 'الأشخاص', exact: true }).click();
  await expect(page).toHaveTitle('الأشخاص · Qamar patient portal · المدير');
});
