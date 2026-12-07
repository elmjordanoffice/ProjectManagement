import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, heading, signInAs, trpc } from './helpers';

/**
 * Phase 2, promises and daily use (docs/commitments.md): the project manager runs the week from
 * Overview, a team member updates every commitment they own in under a minute, a client
 * representative checks in on their side's commitments, and people prompts reach the project
 * manager alone: not the co-manager, and not whoever signs in next on the same browser.
 *
 * Deputy's meeting topic and progress draft come from the hand-written fixtures (fixtures/index.ts),
 * and the app labels them as such.
 */

const SDD = 'Write the solution design document';
const UX = 'UX design and clickable prototype';
const REVIEW = 'Client review of the design';
const HAND_WRITTEN = 'Test text: what Deputy would suggest here was written by hand for the demo.';

type Prompts = { visible: boolean; prompts: { id: string; personId: string; kind: string }[] };
type Commitments = {
  myPersonId: string | null;
  commitments: { taskId: string; name: string; kept: boolean; owners: { personId: string; confidence: string | null }[] }[];
};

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

const decisions = (page: Page) => page.getByRole('list', { name: 'Waiting for your decision' });
const prompts = (page: Page) => page.getByRole('region', { name: 'People to talk to' });

test('the project manager runs the week from Overview: decisions, risk, a brief and a person to talk to', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/overview');
  await expect(page.getByRole('heading', { name: 'Waiting for your decision' })).toBeVisible();
  await expect(decisions(page).getByText('4 people to talk to')).toBeVisible();

  // The commitments at risk, worst first, and the full list one tap away.
  const atRisk = page.getByRole('list', { name: 'Commitments at risk' });
  await expect(atRisk.getByRole('listitem').first()).toContainText(SDD);
  await expect(atRisk.getByRole('listitem')).toHaveCount(5);

  // A commitment opens in the task panel with who owns it, the chain it holds up and its check-ins.
  await atRisk.getByRole('button', { name: new RegExp(UX) }).click();
  const panel = page.getByRole('dialog', { name: UX });
  await expect(panel.getByRole('heading', { name: 'Commitment' })).toBeVisible();
  await expect(panel.getByText('Its chain')).toBeVisible();
  await expect(panel.getByRole('list', { name: `Chain starting at ${UX}` }).getByRole('button', { name: new RegExp(REVIEW) })).toBeVisible();
  await expect(panel.getByText('Check-ins', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  // Exactly this name: Coming up, lower on the page, has its own "See all contract dates".
  await page.getByRole('button', { name: 'See all', exact: true }).click();
  await expect(page).toHaveURL(/\/commitments\?view=list&filter=risk/);
  await expect(heading(page, 'Commitments')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'At risk', checked: true })).toBeVisible();
  await page.goto('/overview');

  // A brief for a meeting with the client, with the one difficult topic chosen by Deputy.
  await page.getByRole('button', { name: 'Prepare for a meeting' }).click();
  const sheet = page.getByRole('dialog', { name: 'Prepare for a meeting' });
  await expect(sheet.getByRole('radio', { name: 'The client', checked: true })).toBeVisible();
  await expect(sheet.getByRole('radio', { name: 'Qamar Health Cluster', checked: true })).toBeVisible();
  await sheet.getByRole('textbox', { name: 'Day of the meeting' }).fill('2027-03-15');
  await sheet.getByRole('button', { name: 'Prepare the brief' }).click();
  await expect(page).toHaveURL(/\/overview\/brief\/[0-9a-f-]+$/);
  await expect(heading(page, 'Meeting with Qamar Health Cluster')).toBeVisible();
  const topic = page.getByRole('region', { name: 'The one difficult topic' });
  await expect(topic.getByText(REVIEW)).toBeVisible({ timeout: 30_000 });
  await expect(topic.getByText('Why it is hard')).toBeVisible();
  await expect(topic.getByText('A way to open it')).toBeVisible();
  await expect(topic.getByText(HAND_WRITTEN)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What Qamar Health Cluster is waiting for' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What Qamar Health Cluster owes you' })).toBeVisible();

  // Back on Overview the brief is listed; deleting it takes it away.
  await page.getByRole('button', { name: 'Overview' }).click();
  const briefs = page.getByRole('list', { name: 'Meeting briefs' });
  await briefs.getByRole('link', { name: /Meeting with Qamar Health Cluster/ }).click();
  await page.getByRole('button', { name: 'Delete brief' }).click();
  await page.getByRole('dialog', { name: 'Delete this brief?' }).getByRole('button', { name: 'Delete brief' }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByText('Brief deleted.')).toBeVisible();
  await expect(briefs).toHaveCount(0);

  // People prompts are for the project manager alone, and answering one puts it away for that reason.
  await expect(prompts(page).getByText('Only you can see these.')).toBeVisible();
  const dana = prompts(page).getByRole('listitem').filter({ hasText: 'Dana Yassin' });
  await expect(dana.getByText(/Confidence in “UX design and clickable prototype” lowered to “At risk”/)).toBeVisible();
  await dana.getByRole('button', { name: 'We talked' }).click();
  await expect(page.getByText('Done. This will not come back for the same reason.')).toBeVisible();
  await expect(dana).toHaveCount(0);
  await expect(decisions(page).getByText('3 people to talk to')).toBeVisible();
});

test('a team member updates every commitment they own in under a minute, confirming Deputy’s draft', async ({ page }) => {
  await signInAs(page, USERS.yousef.email, '/tasks?view=mine');
  const panel = page.getByRole('region', { name: 'How sure are you?' });
  await expect(panel).toBeVisible();
  const items = panel.getByRole('listitem');
  const names = (await items.allInnerTexts()).map((text) => text.split('\n').map((l) => l.trim()).filter(Boolean)[0]!);
  expect(names.length).toBeGreaterThanOrEqual(5);
  const draft = items.filter({ hasText: SDD });
  await expect(draft.getByText('Deputy drafted this from your comments')).toBeVisible({ timeout: 30_000 });
  await expect(draft.getByText(HAND_WRITTEN)).toBeVisible();

  const started = Date.now();
  // The drafted update is saved with one tap of how sure he is.
  await draft.getByRole('radio', { name: 'Likely' }).click();
  await expect(draft.getByRole('radio', { name: 'Likely', checked: true })).toBeVisible();
  await expect(draft.getByText('Deputy drafted this from your comments')).toHaveCount(0);
  for (const name of names.filter((n) => n !== SDD)) {
    const item = items.filter({ has: page.getByRole('button', { name, exact: true }) });
    await item.getByRole('radio', { name: 'Sure' }).click();
    await expect(item.getByRole('radio', { name: 'Sure', checked: true })).toBeVisible();
  }
  expect(Date.now() - started).toBeLessThan(60_000);

  // Every commitment he owns now carries his word, and the drafted note is in the record.
  const data = await trpc<Commitments>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
  const mine = data.commitments.filter((c) => !c.kept && c.owners.some((o) => o.personId === data.myPersonId));
  expect(mine.map((c) => c.name).sort()).toEqual([...names].sort());
  for (const c of mine) expect(c.owners.find((o) => o.personId === data.myPersonId)!.confidence).not.toBeNull();
  const sdd = mine.find((c) => c.name === SDD)!;
  const history = await trpc<{ noteSource: string | null; confidence: string }[]>(page.request, 'commitments.history', { projectId: DEMO.project, taskId: sdd.taskId }, 'query');
  expect(history[0]).toMatchObject({ confidence: 'likely', noteSource: 'draft' });
});

test('a client representative sees the commitments between their side and ours, and checks in on their own', async ({ page }) => {
  await signInAs(page, USERS.salma.email, '/commitments');
  await expect(heading(page, 'Commitments')).toBeVisible();
  const owes = page.getByRole('list', { name: 'What your side owes' });
  const review = owes.getByRole('listitem').filter({ hasText: REVIEW });
  await expect(review.getByText('Overdue')).toBeVisible();
  await expect(page.getByRole('list', { name: 'What is owed to your side' }).getByText('Solution design accepted')).toBeVisible();
  // The team's own chains and the people map are not theirs to see.
  await expect(page.getByRole('radio', { name: 'Blocked chains' })).toHaveCount(0);

  // Saying early that it is at risk is thanked, never blamed.
  await review.getByRole('radio', { name: 'At risk' }).click();
  await expect(page.getByText('Thank you for saying so early.', { exact: true })).toBeVisible();
  await expect(review.getByRole('radio', { name: 'At risk', checked: true })).toBeVisible();
});

test('people prompts reach the project manager alone, never the co-manager', async ({ page }) => {
  await signInAs(page, USERS.hana.email, '/overview');
  await expect(page.getByRole('heading', { name: 'Waiting for your decision' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Commitments at risk' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'People to talk to' })).toHaveCount(0);
  await expect(decisions(page).getByText(/people? to talk to/)).toHaveCount(0);

  const answer = await trpc<Prompts>(page.request, 'people.prompts', { projectId: DEMO.project }, 'query');
  expect(answer).toEqual({ visible: false, prompts: [] });
  const refresh = await page.request.post('/trpc/people.refresh', { data: { json: { projectId: DEMO.project } }, headers: { 'x-almodeer-org': DEMO.org } });
  expect(refresh.status()).toBe(403);
});

test('what the project manager saw stays with them when someone else signs in on the same browser', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/overview');
  await expect(prompts(page).getByText('Only you can see these.')).toBeVisible();
  // The app keeps an offline copy of what it read; wait until the prompts are in it.
  await expect.poll(() => keptCopy(page), { timeout: 10_000 }).toContain('"overloaded"');

  // From here on, note if the private section ever shows, even for a moment.
  await page.addInitScript(() => {
    const w = window as unknown as { sawPrivate: boolean };
    w.sawPrivate = false;
    new MutationObserver(() => {
      if (document.body?.innerText.includes('Only you can see these.')) w.sawPrivate = true;
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.context().clearCookies();
  await signInAs(page, USERS.hana.email, '/overview');
  await expect(page.getByRole('heading', { name: 'Commitments at risk' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Hana Aziz/ })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { sawPrivate: boolean }).sawPrivate)).toBe(false);
});

test('when commitments do not load, the Overview says so and tries again, never that nothing is waiting', async ({ page }) => {
  // The commitments answer fails; the rest of the same batch is answered as usual.
  let failing = true;
  await page.route(
    (url) => url.pathname.includes('commitments.list'),
    async (route) => {
      const response = await route.fetch();
      if (!failing) return route.fulfill({ response });
      const procedures = decodeURIComponent(new URL(route.request().url()).pathname).split('/trpc/')[1]!.split(',');
      const failed = { error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: 'commitments.list' } } } };
      const body = (await response.json()) as unknown;
      const json = Array.isArray(body) ? body.map((item, i) => (procedures[i] === 'commitments.list' ? failed : item)) : failed;
      await route.fulfill({ response, json });
    },
  );
  await signInAs(page, USERS.layla.email, '/overview');
  await expect(page.getByRole('heading', { name: 'Waiting for your decision' })).toBeVisible();
  const alerts = page.getByRole('alert').filter({ hasText: 'This didn’t load' });
  await expect(alerts).toHaveCount(2, { timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Commitments at risk' })).toBeVisible();
  await expect(page.getByText('Nothing is waiting for your decision.')).toHaveCount(0);
  // One failure, one way to try again; the disabled button says why it waits.
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(1);
  const prepareNote = page.getByText('To prepare for a meeting, the commitments need to load first. Try again above.');
  await expect(prepareNote).toBeVisible();

  failing = false;
  await alerts.first().getByRole('button', { name: 'Try again' }).click();
  await expect(alerts).toHaveCount(0);
  await expect(prepareNote).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Commitments at risk' }).getByRole('listitem').first()).toContainText(SDD);
  await expect(decisions(page).getByText(/people to talk to/)).toBeVisible();
});

test('every brief for the meetings ahead is listed, and briefs for earlier meetings can still be opened and deleted', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/overview');
  const create = (meetsOn: string, title: string) =>
    trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'team', meetsOn, title, language: 'en' }, 'mutation');
  const ahead: { id: string }[] = [];
  for (let day = 11; day <= 15; day += 1) ahead.push(await create(`2027-03-${day}`, `Stand-up ${day} March`));
  const earlier = await create('2027-03-01', 'Kick-off review');
  try {
    await page.reload();
    const briefs = page.getByRole('list', { name: 'Meeting briefs' });
    await expect(briefs.getByRole('listitem')).toHaveCount(5);
    await expect(briefs.getByRole('link', { name: /Stand-up 15 March/ })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Earlier meetings' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Show 1 earlier meeting' }).click();
    await expect(page.getByRole('button', { name: 'Hide earlier meetings', expanded: true })).toBeVisible();
    await page.getByRole('list', { name: 'Earlier meetings' }).getByRole('link', { name: /Kick-off review/ }).click();
    await expect(heading(page, 'Kick-off review')).toBeVisible();
    await page.getByRole('button', { name: 'Delete brief' }).click();
    await page.getByRole('dialog', { name: 'Delete this brief?' }).getByRole('button', { name: 'Delete brief' }).click();
    await expect(page).toHaveURL(/\/overview$/);
    await expect(page.getByRole('button', { name: /earlier meeting/ })).toHaveCount(0);
  } finally {
    // The earlier brief is deleted through the page above; if a step failed first, it is still here.
    const left = await trpc<{ id: string }[]>(page.request, 'briefs.list', { projectId: DEMO.project }, 'query');
    const mine = new Set([...ahead, earlier].map((b) => b.id));
    for (const b of left.filter((x) => mine.has(x.id))) await trpc(page.request, 'briefs.delete', { briefId: b.id }, 'mutation');
  }
});
