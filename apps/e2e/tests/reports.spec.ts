import { expect, test } from '@playwright/test';
import { DEMO, USERS, drawn, expectAccessible, expectDemo, holdReads, presetLook, setLook, signInAs, trpc, trpcRefusal } from './helpers';
import { ANNEX_ROW, PENALTY, PENALTY_ROW, approveOnPage, createReport, markSentOnPage, prepareOnPage, reportsSetUp, worded } from './report-delivery';

/**
 * Reports (docs/reports-and-sponsor.md section 18.3): journey C1, the six ready-made reports drafted
 * from the project's data, and journey C3, what is ours alone in a client's report and the refused ticks of a
 * monthly report marked given. Deputy's words are the HAND-WRITTEN answers in fixtures/demo-reports.ts,
 * served through the real draft_report job and its checks; none is model output, and the page labels
 * them as test text written by hand.
 *
 * The file runs first on the reports' own database (playwright.config.ts), before any acceptance is
 * recorded, and sets up what it needs: the reading confirmed, the registers Deputy drafted confirmed by
 * the project manager, and "Scope disputes because Annex A is missing." marked safe to share outside,
 * as journey R10 marks it.
 */
test.describe.configure({ mode: 'serial' });

const KINDS = ['weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'client_progress', 'milestone_closure'] as const;

/** What the client's paper is called: it says whom it is for. The name of its kind is for our own lists. */
const TO_QAMAR = 'Progress report to Qamar Health Cluster';

const ids: Record<string, string> = {};

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await setLook(page.request, 'en', 'light');
  await reportsSetUp(page.request);
  await ctx.close();
});

test('C1: Layla prepares each of the six reports, each opening with the fixture’s words', async ({ page }) => {
  // Six drafts, each waited for.
  test.setTimeout(180_000);
  await signInAs(page, USERS.layla.email, null);
  // The client progress report from Reports, as a person starts one.
  ids.client_progress = (await prepareOnPage(page, 'client_progress')).id;
  // The hand-written opening gives the kick-off the day it was planned for, 17 January. The report's own line says the day it
  // was done, 21 January, so code's check drops that paragraph and says so. The two points under it stand.
  await expect(page.getByText('One line that no record bears out was left out.')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Integration complete is the next milestone, due on 30 April 2027.')).toBeVisible();
  await expect(page.getByText(/17\sJanuary\s2027/)).toHaveCount(0);
  await expectDemo(page);
  // The client's report gives contract dates, never when a milestone now comes. Only the draft's reader, the manager, has that in a note beside the sheet.
  await expect(page.getByText('What stands beside the sheet is for you. Its reader never gets it.')).toBeVisible();
  const sheet = page.getByRole('article', { name: TO_QAMAR });
  await expect(sheet.getByRole('heading', { name: 'Where the work stands' })).toBeVisible();
  await expect(sheet.getByRole('table', { name: 'Where the work stands' }).getByRole('row', { name: /Integration complete/ })).toContainText(/^30\sApril.*Annex\sB,\sM3$/);
  const moved = page.getByText(/Integration complete is due 30\sApril\s2027 and now comes \d+\s\w+\s2027 if the rest goes to plan/);
  // The nearest of them is said at once, the others one press away.
  await expect(page.getByText(/They aren’t told a new day\. Client review of the design is due 28\sFebruary\s2027 and now comes \d+\s\w+\s2027 if the rest goes to plan\. The paper gives the contract’s dates alone\./)).toBeVisible();
  await expect(moved).toBeHidden();
  await page.getByRole('button', { name: /^Show \d+ more$/ }).click();
  await expect(moved).toBeVisible();
  const read = await sheet.evaluate((paper) => {
    const copy = paper.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[role="note"]').forEach((note) => note.remove());
    return copy.textContent ?? '';
  });
  expect(read).toContain('Integration complete');
  expect(read).not.toMatch(/expected|earliest|now comes/i);
  // The other five, each drafted with the fixture's words.
  for (const kind of KINDS.filter((k) => k !== 'client_progress')) {
    const created = await createReport(page.request, kind);
    ids[kind] = created.id;
    await worded(page.request, created.id);
  }
  for (const kind of KINDS) {
    await page.goto(`/report/reports/${ids[kind]}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    if (kind === 'sponsor_summary') {
      // The sponsor's one-page summary holds the sponsor home's blocks only, and no words of Deputy's.
      await expect(page.getByRole('heading', { name: 'One page for Omar Saleh, sponsor' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'The finish and the cost' })).toHaveCount(1);
      await expect(page.getByRole('button', { name: 'Demo, written by hand', exact: true })).toHaveCount(0);
      continue;
    }
    await expectDemo(page);
  }
});

test('C1: each figure on the sheet says where it comes from: a milestone its task, the budget the budget page; the monthly report holds no ring', async ({ page }) => {
  await signInAs(page, USERS.layla.email, `/report/reports/${ids.monthly}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Monthly report');
  // No ring in any report: the monthly report has no health rings.
  await expect(page.getByText(/\brings?\b/i)).toHaveCount(0);
  const sheet = page.getByRole('article', { name: /^Monthly report/ });
  const dates = sheet.getByRole('table', { name: 'The dates' });
  await dates.getByRole('button', { name: '7 March, open where it comes from' }).click();
  // The contract gives this day, so it opens there; its task stands beside it.
  const due = page.getByRole('dialog', { name: 'Solution design accepted: due' });
  await expect(due.getByRole('link', { name: 'Open the contract', exact: true })).toHaveAttribute('href', '/plan/contract?view=dates');
  await due.getByRole('button', { name: 'Open the task', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Solution design accepted' })).toBeVisible();
  await page.keyboard.press('Escape');
  // Why the status is what it is stands on the sheet itself, and the date it names stands once, among the dates, with its word and the day it now comes.
  await expect(sheet.getByText('Solution design accepted is past its date in the contract and is not done or accepted.')).toBeVisible();
  await expect(sheet.getByRole('row').filter({ hasText: 'Solution design accepted' })).toHaveCount(1);
  await expect(dates.getByRole('row').filter({ hasText: 'Solution design accepted' })).toContainText(/^7\sMarch\s*Solution design accepted\s*Late\s*\d+\sApril$/);
  // The budget is written in the unit of the cost beside it, and opens as the whole amount.
  await sheet.getByRole('button', { name: /^SAR\s3\.6\smillion, open where it comes from$/ }).click();
  await expect(page.getByRole('dialog', { name: 'Budget' }).getByText(/SAR\s3,600,000/).first()).toBeVisible();
  await page.getByRole('dialog', { name: 'Budget' }).getByRole('link', { name: 'Open where it comes from' }).click();
  await expect(page).toHaveURL(/\/plan\/budget$/);
});

test('C1: Hana changes a figure by hand, and the note beside it keeps the value that the records give', async ({ page }) => {
  await signInAs(page, USERS.hana.email, `/report/reports/${ids.monthly}`);
  // A milestone has one row: its day in the contract, and at its end when it now comes.
  await page.getByRole('button', { name: 'More about: The dates' }).click();
  await page.getByRole('menuitem', { name: 'Change a figure' }).click();
  await page.getByRole('dialog', { name: 'The figures of: The dates' }).getByRole('button', { name: 'Integration complete: earliest, if the rest goes to plan' }).click();
  const panel = page.getByRole('dialog', { name: 'Integration complete: earliest, if the rest goes to plan' });
  const say = async (day: string) => {
    await panel.getByRole('textbox', { name: 'Say something else' }).fill(day);
    await panel.getByRole('button', { name: 'Save', exact: true }).click();
  };
  await say('2027-05-21');
  await expect(panel).toBeHidden();
  // Taken back and changed again before the page has read either, it is kept: the last change to the report was her own.
  const arrive = await holdReads(page, { onceChanged: true });
  await page.getByRole('button', { name: 'Undo', exact: true }).last().click();
  const figure = page.getByRole('article').getByRole('row', { name: /Integration complete/ });
  await figure.getByRole('button', { name: '30 May, open where it comes from' }).click();
  await say('2027-05-20');
  arrive();
  await expect(panel).toBeHidden();
  await expect(page.getByText('You see 20 May 2027 because Hana Aziz changed it. The records say 30 May 2027.').first()).toBeVisible();
  await expect(page.getByRole('article').getByRole('row', { name: /Integration complete/ }).getByRole('button', { name: '20 May, open where it comes from' })).toBeVisible();
});

test('C3: an internal risk Hana adds to a client progress report is ours alone beside the sheet, and Layla approves only once it is to go anyway', async ({ page, browser }) => {
  await signInAs(page, USERS.hana.email, null);
  const { id } = await createReport(page.request, 'client_progress');
  ids.c3 = id;
  await worded(page.request, id);
  await page.goto(`/report/reports/${id}`);
  // Marked safe to share outside, Annex A's risk is on the client's report, and nothing beside it asks.
  const sheet = page.getByRole('article', { name: TO_QAMAR });
  await expect(sheet.getByText(ANNEX_ROW)).toBeVisible();
  await expect(page.getByText('It is in this report only if you say so.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Add a part' }).click();
  await page.getByRole('dialog', { name: 'Add a part' }).getByRole('listitem').filter({ hasText: drawn(PENALTY) }).getByRole('button', { name: /^Add: / }).click();
  // On the sheet among the risks, and named again by the note that asks.
  await expect(sheet.getByRole('row').filter({ hasText: drawn(PENALTY_ROW) })).toBeVisible();
  await expect(page.getByText('It is in this report only if you say so.')).toBeVisible();
  // The co-manager prepares; only the project manager approves.
  await expect(page.getByRole('button', { name: /^(Approve the report|Settle \d+ parts?)$/ })).toHaveCount(0);
  await expect(page.getByText('Layla Haddad approves it')).toBeVisible();

  const layla = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pm = await layla.newPage();
  await signInAs(pm, USERS.layla.email, `/report/reports/${id}`);
  await expect(pm.getByRole('button', { name: /^Settle \d+ parts?$/ })).toBeVisible();
  await expect(pm.getByRole('button', { name: 'Approve the report', exact: true })).toHaveCount(0);
  // The opening lost the paragraph that named the design, whose day in the contract has passed. The paper says it first of all from the records, so nothing asks about it.
  await expect(pm.getByRole('article', { name: TO_QAMAR }).getByText(/^Solution design accepted.? was due on 7\sMarch and isn’t done yet\.$/)).toBeVisible();
  await expect(pm.getByRole('button', { name: 'Settle 1 part', exact: true })).toBeVisible();
  // Words of a person that pass over it do take that place, and then the note beside them says so, by itself or with what else the opening waits for.
  const { version } = await trpc<{ version: number }>(pm.request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
  await trpc(pm.request, 'reports.editWords', { id, version, language: 'en', summary: 'Integration complete is the next milestone, due on 30 April 2027.', points: [] }, 'mutation');
  await pm.reload();
  await expect(pm.getByText(/Solution design accepted.? was due on 7\sMarch\s2027 and isn’t done\./)).toBeVisible();
  await expect(pm.getByRole('button', { name: 'Settle 2 parts', exact: true })).toBeVisible();
  await pm.getByRole('button', { name: /^(Keep the words|Leave it as it is)$/ }).click();
  await expect(pm.getByRole('button', { name: 'Settle 1 part', exact: true })).toBeVisible();
  await pm.getByRole('button', { name: 'Give it anyway', exact: true }).click();
  await pm.getByRole('button', { name: 'Approve the report', exact: true }).click();
  await expect(pm.getByRole('heading', { name: 'Give it to Qamar Health Cluster' })).toBeVisible();
  const content = await trpc<{ includedOnPurpose: string[]; status: string }>(pm.request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
  expect(content.status).toBe('approved');
  expect(content.includedOnPurpose).toHaveLength(1);
  await layla.close();
});

test('C3: Layla approves the monthly report, which holds the budget, and marks it given to Omar; the team and observer ticks are off with their reasons, and a direct call sharing it with the team is refused', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await approveOnPage(page, ids.monthly!);
  await page.getByRole('button', { name: /^(Another day, or other people|Say who it goes to)$/ }).click();
  const panel = page.getByRole('dialog', { name: 'How it was given' });
  const readers = panel.getByRole('group', { name: 'Who else reads it in Almodeer' });
  // Off, with the reasons under them in words.
  const team = readers.getByRole('checkbox', { name: /^The team/ });
  await expect(team).toBeDisabled();
  await expect(team).toContainText('Holds budget figures, which the team does not see.');
  const observers = readers.getByRole('checkbox', { name: /^Observers/ });
  await expect(observers).toBeDisabled();
  await expect(observers).toContainText('Holds budget figures, which observers do not see.');
  // A direct call ticking the team is refused by the database, for the same reasons.
  const options = await trpc<{ version: number; recipients: { name: string; pick: unknown }[] }>(page.request, 'reportDelivery.sendOptions', { id: ids.monthly }, 'query');
  const omar = options.recipients.find((r) => r.name === USERS.omar.name)!;
  const refused = await trpcRefusal(page.request, 'reportDelivery.markSent', { id: ids.monthly, version: options.version, sentOn: '2027-03-10', share: ['sponsor', 'team'], recipients: [omar.pick] }, 'mutation');
  expect(refused.message).toBe('shareRefused');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  // Given to Omar, and read by the sponsor in the app.
  await markSentOnPage(page, [{ name: USERS.omar.name, party: 'Sarab Systems' }], ['The sponsor']);
  const sent = await trpc<{ status: string }>(page.request, 'reports.get', { projectId: DEMO.project, id: ids.monthly, locale: 'en' }, 'query');
  expect(sent.status).toBe('sent');
});

/** Every screen passes axe in both languages and appearances: Reports, a report with something of ours alone in it, and the panel that adds to it. */
for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test(`the report screens are accessible in ${locale}, ${appearance}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: appearance, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await presetLook(page, locale, appearance);
      await signInAs(page, USERS.layla.email, null);
      // A draft holding a risk that is ours alone, which waits beside the sheet.
      const { id } = await createReport(page.request, 'client_progress');
      await worded(page.request, id);
      const report = await trpc<{ version: number; entryChoices: { id: string; title: string }[] }>(page.request, 'reports.get', { projectId: DEMO.project, id, locale }, 'query');
      const penalty = report.entryChoices.find((e) => e.title === PENALTY)!;
      await trpc(page.request, 'reports.setEntries', { id, version: report.version, add: [penalty.id], remove: [] }, 'mutation');
      await page.goto('/report/reports');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectAccessible(page);
      await page.goto(`/report/reports/${id}`);
      await expect(page.getByRole('button', { name: locale === 'ar' ? 'تسليمه مع ذلك' : 'Give it anyway' })).toBeVisible();
      await expectAccessible(page);
      await page.getByRole('button', { name: locale === 'ar' ? 'إضافة جزء' : 'Add a part' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectAccessible(page);
      await ctx.close();
    });
  }
}
