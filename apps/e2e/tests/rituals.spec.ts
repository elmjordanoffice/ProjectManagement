import { ar, en, sprintPageWords } from '@almodeer/i18n';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { USERS, drawn, expectAccessible, fromMenu, heading, leads, mainNav, presetLook, projectButton, projectsTile, signInAs, tile, trpc, trpcStatus } from './helpers';
import { listed, spaced } from './agile-pages';
import { within } from './shot-page';
import { onProject } from './new-projects';
import { playWadiGhaim, wadiGhaimId } from './wadi-ghaim';

/**
 * Step 3f-a's journeys of the ceremonies, the status and the agile charts on Wadi Ghaim refill app
 * (docs/delivery-and-agile.md section 22.3: F12, F10 and the review and retrospective of F11; gate
 * items 10, 12, 13 and 16), on 10 March 2027, during Sprint 4, with the accessibility of their screens
 * in both languages and appearances. They run first in the `sprints` project, before sprints.spec.ts.
 *
 * They make the database afresh and play the project's history and its ceremonies through the
 * server's fixture script, so they read the figures exactly as the history gives them. The charts and
 * the status are read first: the stand-up, the answers and the retrospective's task change the sprint
 * after them.
 */
test.describe.configure({ mode: 'serial' });

const PHONE = { width: 390, height: 844 };
let project = '';

/** A new browser on a phone or a desktop, signed in as someone, on Wadi Ghaim, opened at a path. */
async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { phone?: boolean; locale?: 'en' | 'ar'; appearance?: 'light' | 'dark' } = {}): Promise<Page> {
  const ctx = await browser.newContext({
    viewport: opts.phone ? PHONE : { width: 1440, height: 900 },
    hasTouch: !!opts.phone,
    colorScheme: opts.appearance ?? 'light',
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  await presetLook(page, opts.locale ?? 'en', opts.appearance ?? 'light');
  await onProject(page, project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  playWadiGhaim();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  project = (await wadiGhaimId(page.request))!;
  expect(project).toBeTruthy();
  await ctx.close();
});

test('F12: the sprint, the releases and done per sprint read their answers, and the status reads the same for the sponsor', async ({ browser }) => {
  // Run → Sprint opens on Sprint 4 and its goal. Its burndown says what is left, and the same days are a list one press away.
  const yousef = await open(browser, 'yousef', '/run/sprint?view=sprint');
  const main = yousef.getByRole('main');
  await expect(main.getByText('Reorder in one tap and know when a refill is ready.')).toBeVisible();
  await expect(main.getByText(spaced('9 left'))).toBeVisible();
  // A straight line from the start would leave 3.8 by now, and 2 points came in after the start.
  await expect(main.getByText(spaced('5 points behind a steady pace'))).toBeVisible();
  await expect(main.getByText(spaced('2 added'))).toBeVisible();
  await expect(yousef.getByRole('img', { name: /13, 18 and 17 points: 16 on average/ })).toBeVisible();
  await yousef.getByRole('button', { name: 'Show as a list: Points left' }).click();
  await expect(listed(yousef, 'Points left').filter({ hasText: 'left' }).first()).toBeVisible();
  // The four done items wait for the product owner, and on the board the bug says that it came in after the start.
  await expect(main.getByRole('heading', { name: '4 done, not accepted yet' })).toBeVisible();
  await yousef.getByRole('button', { name: 'Board', exact: true }).click();
  await expect(main.getByRole('listitem').filter({ hasText: /added\s3\sMar/ })).toHaveCount(1);
  await yousef.context().close();

  // Project health: each release against its milestone, and the done per sprint its date rests on.
  const layla = await open(browser, 'layla', '/report/health');
  await layla.getByRole('link', { name: 'Open Schedule', exact: true }).click();
  const releases = layla.getByRole('list', { name: 'Each release' }).getByRole('listitem');
  await expect(releases).toHaveCount(2);
  await expect(releases.nth(0)).toContainText(/Likely\s+22\s+April,\s+7\s+days\s+before\s+it\s+is\s+due/);
  await expect(releases.nth(0)).toContainText(/60\s+of\s+96\s+points\s+done/);
  await expect(releases.nth(0)).toContainText(/14\s+days\s+after\s+the\s+plan,\s+8\s+April/);
  await expect(releases.nth(1)).toContainText(/Likely\s+3\s+June,\s+28\s+days\s+before\s+it\s+is\s+due/);
  const finish = layla.getByTestId('health-finish');
  await expect(finish).toContainText(/Release\s+1\s+is\s+likely\s+done\s+by\s+22\s+April,\s+at\s+the\s+average\s+of\s+the\s+last\s+three\s+sprints:\s+16\s+points/);
  await expect(finish).toContainText(/15\s+July/);
  // The tasks done step by step beside the sprints go at a pace of their own.
  await expect(finish).toContainText(within('The step-by-step work has kept to its plan so far, so each of its tasks left takes the days planned for it.'));
  await layla.getByRole('button', { name: 'What both dates rest on' }).click();
  await expect(layla.getByTestId('forecast-method')).toContainText(within('so each of its tasks left is counted as planned. The work in each release lasts until that release is likely done.'));
  await layla.keyboard.press('Escape');
  // Done per sprint and the release's own drawing, with how its forecast is worked out in plain words, stand on Backlog and on the release.
  await layla.goto('/plan/backlog?view=releases');
  await expect(layla.getByTestId('velocity').getByRole('img', { name: spaced('The last three sprints finished 13, 18 and 17 points: 16 on average.') })).toBeVisible();
  await layla.goto('/plan/backlog/releases/1');
  const rise = layla.getByTestId('release-days');
  await expect(rise.getByRole('img', { name: spaced('Release 1 is likely done by 22 April 2027 at the pace so far, before its due date, 29 April 2027.') })).toBeVisible();
  const facts = layla.getByRole('list', { name: 'Release 1' }).getByRole('listitem');
  await expect(facts.filter({ hasText: /^Done/ })).toContainText(spaced('60 of 96 points'));
  await expect(facts.filter({ hasText: /^Planned for/ })).toContainText(/8\sApril, and likely 14\sdays after it/);
  await rise.getByRole('button', { name: 'How this is worked out', exact: true }).click();
  await expect(layla.getByRole('dialog').getByText('Done per sprint: 16 points.')).toBeVisible();
  await layla.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  const forManager = await trpc<{ status: string }>(layla.request, 'status.read', { projectId: project }, 'query');
  expect(forManager.status).toBe('on_track');
  await layla.context().close();

  // One status for everyone: the sponsor reads the same as the project manager. Omar's Today lists the Qamar patient portal, At risk,
  // first and Wadi Ghaim second; Wadi Ghaim's own draws each release's milestone from its date to the day it is likely.
  const omar = await open(browser, 'omar', '/sponsor');
  const forSponsor = await trpc<{ status: string }>(omar.request, 'status.read', { projectId: project }, 'query');
  expect(forSponsor.status).toBe(forManager.status);
  const rows = projectsTile(omar, 'Your two projects').getByRole('button');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toHaveAccessibleName(/^Qamar patient portal: At risk, /);
  await expect(rows.nth(1)).toHaveAccessibleName(/^Wadi Ghaim refill app: On track, /);
  await rows.nth(1).click();
  await expect(tile(omar, 'The contract’s other dates').getByRole('listitem').filter({ hasText: 'First release accepted' })).toHaveText(/^29\s*April\s*First release accepted\s*7\sdays early$/);
  await expect(tile(omar, 'The contract’s other dates')).toContainText('At the pace so far');
  // How many of its points are done is on the backlog, which the sponsor reads.
  await omar.goto('/plan/backlog');
  await expect(listed(omar, 'Releases').filter({ hasText: 'Release 1' })).toContainText(spaced('60 of 96 points done'));
  await omar.context().close();
});

test('F10: the stand-up — Lina answers on Lina’s own Today, Yousef records three answers as told, and the summary names nobody missing', async ({ browser }) => {
  // The stand-up is what Lina's own Today leads with, and the one thing the navigation counts. It is answered over the page.
  const lina = await open(browser, 'lina', '/today');
  await expect(leads(lina, drawn('Your stand-up for today'))).toBeVisible();
  await expect(mainNav(lina).getByRole('link', { name: 'Today, 1 thing needs you', exact: true })).toBeVisible();
  // Nothing is late a day before Sprint 4 ends, and the project's button reads as the Schedule does.
  await expect(lina.getByRole('main')).not.toContainText(/late/i);
  await expect(projectButton(lina, 'Wadi Ghaim refill app')).toHaveAccessibleName(/29\sJul in the contract, 15\sJul /);
  await lina.getByRole('button', { name: drawn('Answer the stand-up'), exact: true }).click();
  const card = lina.getByRole('dialog', { name: 'Your stand-up for today' });
  // Every item of Lina's in Sprint 4 is done, so the card asks only for the line for the day.
  await expect(card.getByText('Your items in this sprint are done.')).toBeVisible();
  await expect(card.getByRole('radiogroup')).toHaveCount(0);
  await card.getByRole('textbox', { name: 'What will you work on today?' }).fill('Checking the expired prescriptions fix on older phones.');
  await card.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(lina.getByText(drawn('Your stand-up is saved. You can change it until the day ends.'))).toBeVisible();
  // It needs nothing more, and can be changed until the day ends.
  await expect(card).toHaveCount(0);
  await expect(heading(lina, 'All your tasks are done')).toBeVisible();
  await expect(mainNav(lina).getByRole('link', { name: 'Today', exact: true })).toBeVisible();
  await expect(lina.getByRole('button', { name: drawn('Change your stand-up answer'), exact: true })).toBeVisible();
  await lina.context().close();

  // Yousef, the team lead, writes down Tariq's answer and Sami's, Sami's with an item stuck.
  const yousef = await open(browser, 'yousef', '/run/sprint?view=standup');
  const main = yousef.getByRole('main');
  const heard = (words: string) => expect(main.getByRole('heading', { name: spaced(words) })).toBeVisible();
  await heard('1 of 4 answers are in');
  await expect(main.getByText(/items? (is|are) stuck/)).toHaveCount(0);
  const record = async (name: string, line: string | null, stuck?: { item: string; why: string }) => {
    const first = name.split(' ')[0]!;
    await main.getByRole('button', { name: `Record ${first}’s answer`, exact: true }).click();
    const form = yousef.getByRole('dialog', { name: `Record ${first}’s answer` });
    if (stuck) {
      // Neither has an account, so whoever is told says of each item how sure they are, or that it is stuck and on what.
      const item = form.getByRole('listitem').filter({ hasText: drawn(stuck.item) });
      await item.getByRole('radio', { name: 'Stuck' }).or(item.getByRole('button', { name: 'Stuck' })).first().click();
      await item.getByRole('textbox', { name: 'What would help?' }).fill(stuck.why);
    }
    if (line) await form.getByRole('textbox', { name: `What ${first} works on today` }).fill(line);
    // An answer that says nothing is none: a day with nothing to add has a word of its own.
    await form.getByRole('button', { name: line || stuck ? `Save ${first}’s answer` : 'Nothing today', exact: true }).click();
    await expect(form).toHaveCount(0);
  };
  await record('Tariq Habib', 'Finishing the branch choice on the map.');
  await heard('2 of 4 answers are in');
  await record('Sami Odeh', null, { item: 'Show each branch’s opening hours', why: 'Waiting for the branch hours from Wadi Ghaim.' });
  await heard('3 of 4 answers are in');
  await expect(main.getByText(spaced('1 item is stuck'))).toBeVisible();
  // The answers, stuck ones first, each as it was told to Yousef; nobody who has not answered is among them.
  const answers = listed(yousef, 'Answers today');
  await expect(answers).toHaveCount(3);
  await expect(answers.first()).toContainText('Stuck: Show each branch’s opening hours');
  await expect(answers.filter({ hasText: /As told to Yousef\sKarim/ })).toHaveCount(2);
  await expect(answers.filter({ hasText: 'Dana Yassin' })).toHaveCount(0);
  const listedToday = await trpc<{ answers: { name: string }[] }>(yousef.request, 'standup.summary', { projectId: project }, 'query');
  expect(JSON.stringify(listedToday)).not.toContain('Dana Yassin');
  // Dana's items are done, and Dana's answer can be written down all the same: all four are in.
  await record('Dana Yassin', null);
  await heard('All 4 answers are in');
  await expect(main.getByText(spaced('1 item is stuck'))).toBeVisible();
  // For somebody who has no account, how sure they are is pressed for them, saved at once, and taken back.
  const told = listed(yousef, 'Record what someone told you');
  await main.getByRole('button', { name: 'Record Tariq’s answer', exact: true }).click();
  const tariqs = yousef.getByRole('dialog', { name: 'Record Tariq’s answer' });
  const branch = tariqs.getByRole('listitem').filter({ hasText: drawn('Choose a branch for pick-up') });
  await branch.getByRole('radio', { name: 'At risk' }).or(branch.getByRole('button', { name: 'At risk' })).first().click();
  await expect(branch.getByText('As Tariq told you, today')).toBeVisible();
  // The page under the panel says the same of the item, and no longer once it is taken back.
  await expect(told.filter({ hasText: drawn('Choose a branch for pick-up') }).getByText('At risk')).toHaveCount(1);
  await branch.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(branch.getByText('As Tariq told you, today')).toHaveCount(0);
  await expect(told.filter({ hasText: drawn('Choose a branch for pick-up') }).getByText('At risk')).toHaveCount(0);
  await tariqs.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(tariqs).toHaveCount(0);
  // What is stuck reads as stuck in the row as well as in the count over the page.
  await expect(told.filter({ hasText: 'Sami Odeh' }).getByText('Stuck', { exact: true })).toBeVisible();
  // A stuck item becomes an issue: a draft, since the team lead makes it.
  await yousef.getByRole('button', { name: 'Make it an issue' }).click();
  const issue = yousef.getByRole('dialog', { name: 'Make it an issue' });
  await expect(issue.getByRole('textbox', { name: 'Title of the issue' })).toHaveValue('Show each branch’s opening hours is held up');
  await issue.getByRole('button', { name: 'Make it an issue' }).click();
  await expect(main.getByText('It is a draft in the issue log until a manager confirms it')).toBeVisible();
  // It becomes one once: where the button was, the page says that it did. The draft itself is the managers' to read.
  await expect(main.getByText('It was made an issue')).toBeVisible();
  await expect(yousef.getByRole('button', { name: 'Make it an issue' })).toHaveCount(0);
  await yousef.context().close();

  // The sponsor reads no stand-up answer: the summary is refused, and Omar has no card of his own.
  const omar = await open(browser, 'omar', '/sponsor');
  expect([403, 404]).toContain(await trpcStatus(omar.request, 'standup.summary', { projectId: project }, 'query'));
  expect(await trpc(omar.request, 'standup.mine', { projectId: project }, 'query')).toBeNull();
  await omar.context().close();
});

test('F11: Reem accepts two of Sprint 4’s four done items and returns one; a review’s feedback becomes a backlog item; retrospective notes carry no name and become a task and a lesson', async ({ browser }) => {
  // Reem, the client's product owner, answers from Today.
  const reem = await open(browser, 'reem', '/today');
  // Sprint 4's four done items: Reem accepts two and returns one, and "Reorder a refill from the prescription history" is left for later.
  await expect(leads(reem, 'Finished work to accept')).toBeVisible();
  await expect(reem.getByText('4 items wait for your acceptance.')).toBeVisible();
  // The page opens their list, and never the sprint, which a client's product owner is not shown.
  await expect(reem.getByRole('button', { name: 'Open the sprint' })).toHaveCount(0);
  await reem.getByRole('button', { name: 'Look at them', exact: true }).click();
  const sheet = reem.getByRole('dialog', { name: 'Waiting for your acceptance' });
  const returned = drawn('Pay on pick-up or online');
  // Every button says whose item it is, for whoever hears them one after another.
  for (const [n, accepted] of ['See when a refill is ready', 'The refill list shows expired prescriptions'].entries()) {
    await sheet.getByRole('listitem').filter({ hasText: accepted }).getByRole('button', { name: `Accept: ${accepted}`, exact: true }).click();
    await expect(reem.getByText(`Accepted: ${accepted}`, { exact: true }).first()).toBeVisible();
    await expect(sheet.getByRole('listitem')).toHaveCount(3 - n);
  }
  await sheet.getByRole('listitem').filter({ hasText: returned }).getByRole('button', { name: 'Return: Pay on pick-up or online', exact: true }).click();
  await sheet.getByRole('textbox', { name: 'Why is it returned?' }).fill('The card payment step is missing.');
  await sheet.getByRole('button', { name: 'Return it', exact: true }).click();
  await expect(reem.getByText(drawn('Returned: Pay on pick-up or online'))).toBeVisible();
  await expect(sheet.getByRole('listitem')).toHaveCount(1);
  await expect(sheet.getByRole('listitem')).toContainText('Reorder a refill from the prescription history');
  // Reem reads no retrospective and no stand-up.
  expect([403, 404]).toContain(await trpcStatus(reem.request, 'retrospective.get', { projectId: project, number: 3 }, 'query'));
  expect([403, 404]).toContain(await trpcStatus(reem.request, 'standup.summary', { projectId: project }, 'query'));
  await reem.context().close();

  // Sprint 3's review, as the fixture recorded it: a line of feedback becomes a story with one tap.
  const yousef = await open(browser, 'yousef', '/run/sprint/3/review');
  await expect(yousef.getByRole('heading', { level: 1, name: 'Sprint 3 review' })).toBeVisible();
  await expect(yousef.getByRole('main').getByText(/^17 of 20\spoints done$/)).toBeVisible();
  // Every item that was done stands with Reem's answer as a mark, told once over the list.
  const answers = yousef.getByRole('list', { name: 'The product owner’s answers' });
  await expect(yousef.getByRole('main').getByText('Accepted by Reem Khatib')).toHaveCount(1);
  await expect(answers.getByRole('img', { name: 'Accepted', exact: true })).toHaveCount(await answers.getByRole('listitem').count());
  // Its day, who took part and what comes next are its details, one press away.
  await yousef.getByRole('button', { name: 'Details', exact: true }).click();
  const details = yousef.getByRole('dialog', { name: 'Details' });
  await expect(details.getByRole('textbox', { name: 'Held on' })).toHaveValue('25 February 2027');
  await expect(details.getByRole('checkbox', { name: 'Reem Khatib' })).toBeChecked();
  await details.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(details).toBeHidden();
  const line = yousef.getByRole('listitem').filter({ hasText: 'Pharmacists would like a list of reasons when they query a refill.' });
  await line.getByRole('button', { name: /^What to do with / }).click();
  await fromMenu(yousef.getByRole('menuitem', { name: 'Add to the backlog' }));
  await expect(yousef.getByText('It is at the foot of the backlog.')).toBeVisible();
  await expect(line).toContainText('Added to the backlog');

  // Sprint 3's retrospective: no note carries a name; Yousef's own read "Yours".
  await yousef.goto('/run/sprint/3/retrospective');
  await expect(yousef.getByRole('heading', { level: 1, name: 'Sprint 3 retrospective' })).toBeVisible();
  await expect(yousef.getByRole('list', { name: 'To try, from last time' }).getByRole('listitem')).toHaveText([/Show the pharmacists each story before the review\..*Not\smade\sa\stask/]);
  for (const list of ['helped', 'held_back', 'try']) await expect(yousef.getByTestId(`retro-${list}`).getByRole('listitem')).toHaveCount(1);
  await expect(yousef.getByTestId('retro-no-name')).toHaveText('Notes carry no name. Only you see which are yours.');
  const tryNote = yousef.getByTestId('retro-try').getByRole('listitem').filter({ hasText: 'Agree the branch list with Wadi Ghaim before planning.' });
  await expect(tryNote.getByText('Yours')).toBeVisible();
  const heldBack = yousef.getByTestId('retro-held_back').getByRole('listitem').filter({ hasText: 'The branch list changed twice during the sprint.' });
  await expect(heldBack.getByText('Yours')).toHaveCount(0);
  for (const name of ['Lina Farouk', 'Yousef Karim']) await expect(yousef.getByTestId('retro-held_back').getByText(name)).toHaveCount(0);
  // A "What we will try" note becomes a task in the next sprint, and a "What held us back" note a draft lesson.
  await tryNote.getByRole('button').last().click();
  await fromMenu(yousef.getByRole('menuitem', { name: 'Make it a task in Sprint 4' }));
  const task = yousef.getByRole('dialog', { name: 'Make it a task in Sprint 4' });
  await task.getByRole('radio', { name: 'Lina Farouk' }).click();
  await task.getByRole('button', { name: 'Make it a task in Sprint 4' }).click();
  await expect(yousef.getByText('The task is in Sprint 4.')).toBeVisible();
  await expect(tryNote).toContainText('A task in Sprint 4');
  await heldBack.getByRole('button').last().click();
  await fromMenu(yousef.getByRole('menuitem', { name: 'Make it a lesson' }));
  await expect(yousef.getByText('The lesson is a draft until a manager confirms it.')).toBeVisible();
  await expect(heldBack).toContainText('A draft lesson');
  // A note is one line that opens when it is pressed; Enter adds it, the next can be typed, and Escape puts the line back.
  const helped = yousef.getByTestId('retro-helped');
  await helped.getByRole('button', { name: 'Add a note to “What helped”', exact: true }).click();
  const typed = helped.getByRole('textbox', { name: 'Add a note to “What helped”' });
  await typed.fill('Trying each story on a phone.');
  await typed.press('Enter');
  await expect(helped.getByRole('listitem').filter({ hasText: 'Trying each story on a phone.' }).getByText('Yours')).toBeVisible();
  await expect(typed).toHaveValue('');
  await typed.press('Escape');
  await expect(typed).toHaveCount(0);
  await expect(helped.getByRole('button', { name: 'Add a note to “What helped”', exact: true })).toBeFocused();
  await yousef.context().close();

  // Lina sees her own note as hers, and nobody's name on any note.
  const lina = await open(browser, 'lina', '/run/sprint/3/retrospective');
  await expect(lina.getByTestId('retro-held_back').getByRole('listitem').filter({ hasText: 'The branch list changed twice during the sprint.' }).getByText('Yours')).toBeVisible();
  await expect(lina.getByTestId('retro-try').getByText('Yours')).toHaveCount(0);
  await lina.context().close();
});

test('the stand-up fits a phone, its line and Save within it', async ({ browser }) => {
  const lina = await open(browser, 'lina', '/today', { phone: true });
  await lina.getByRole('button', { name: drawn('Change your stand-up answer'), exact: true }).click();
  const card = lina.getByRole('dialog', { name: 'Your stand-up for today' });
  await expect(card.getByRole('textbox', { name: 'What will you work on today?' })).toHaveValue('Checking the expired prescriptions fix on older phones.');
  await expect(card.getByRole('button', { name: 'Save', exact: true })).toBeInViewport({ ratio: 0 });
  const box = await card.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(PHONE.width);
  await lina.context().close();
});

for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test(`the ceremonies' and charts' screens pass axe in ${locale}, ${appearance}`, async ({ browser }) => {
      const m = locale === 'ar' ? ar : en;
      const pages: { who: keyof typeof USERS; at: string; ready: (p: Page) => Promise<void> }[] = [
        {
          who: 'lina',
          at: '/today',
          ready: async (p) => {
            await p.getByRole('button', { name: drawn(m.day.foot.standup), exact: true }).click();
            await expect(p.getByRole('dialog', { name: m.agile.standup.card }).getByRole('textbox')).toBeVisible();
          },
        },
        { who: 'yousef', at: '/run/sprint?view=sprint', ready: (p) => expect(p.getByRole('img').first()).toBeVisible() },
        { who: 'yousef', at: '/run/sprint?view=standup', ready: (p) => expect(p.getByRole('heading', { name: sprintPageWords(locale, '2027-03-10').standup.answers })).toBeVisible() },
        { who: 'yousef', at: '/run/sprint/3/review', ready: (p) => expect(p.getByTestId('review-held')).toBeVisible() },
        { who: 'yousef', at: '/run/sprint/3/retrospective', ready: (p) => expect(p.getByTestId('retro-try')).toBeVisible() },
        { who: 'layla', at: '/report/health?ring=schedule', ready: (p) => expect(p.getByTestId('health-releases')).toBeVisible() },
      ];
      for (const shown of pages) {
        const page = await open(browser, shown.who, shown.at, { locale, appearance });
        await shown.ready(page);
        await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
        // Nothing on the page is still on its way.
        await expect(page.getByTestId('loading').or(page.getByRole('main').locator('[aria-busy="true"]'))).toHaveCount(0);
        await expectAccessible(page);
        await page.context().close();
      }
    });
  }
}
