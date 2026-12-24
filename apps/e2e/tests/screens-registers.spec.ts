import { ar, en, formatDate, isolate, type Messages } from '@almodeer/i18n';
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { DEMO, USERS, confirmDates, confirmFacts, drawn, ensureReading, expectAccessible, exportFrom, heading, mainNav, presetLook, setLanguage, sheetWords, signInAs, trpc, zipEntry } from './helpers';

/**
 * The register pages of Plan (docs/spaces-and-registers.md sections 3.3, 6, 12, 14, 16 and 18.3): every
 * register opens on its sentence and its visual, with the plain list under it and the full table and
 * the export one tap away, in English and Arabic; the owner of a risk records "Still likely" in one
 * tap and its review date moves to the next progress report, seen in the risk register and the RAID
 * log alike (R4); the managers add, correct and set aside, and decide an open issue of the issue log
 * from its sheet (section 10); each role is offered only the pages and
 * views that hold an entry it may read (S2, R11); on a phone every register is a tab, a pill and at
 * most two choices away; and the files open (R10).
 *
 * The file runs after the contract's journeys (the second "journeys" project), once the facts are
 * confirmed and journey J1 has set the contract's dates, and after the drafting journeys
 * (registers-drafting.spec.ts), so it starts from what they leave: the risks, assumptions, the
 * hosting dependency, the stakeholders, the matrix and the communication plan as Deputy's
 * hand-written answers drafted them and the managers confirmed them, the sponsor assumption
 * verified and the Annex A assumption given a date, and the risk the money journeys' R7 raised from a
 * decision's consequence, with no owner yet. What is still missing or only a draft is entered here by
 * hand, each confirmed when saved.
 */
test.describe.configure({ mode: 'serial' });

const T = {
  testing: 'The testing release is planned for the wrong one of its two dates.',
  annex: 'Scope disputes because Annex A is missing.',
  hosting: 'The production environment is late because hosting is not approved.',
  integration: 'Integration slips while test environments are unavailable.',
  penalty: 'A late go-live triggers the delay penalty.',
  sponsor: 'The client names its sponsor and single point of contact on time.',
  environments: 'Test environments of the hospital information system are available when integration starts.',
  annexMatches: 'Annex A, once found, matches the scope in the agreement.',
  testData: 'The client supplies anonymised test data before testing starts.',
  booking: 'The booking flow needs a further design round with the clinicians.',
  approval: 'The client’s written approval of the hosting company.',
  interface: 'The interface specification of the hospital information system.',
  lesson: 'A single review workshop settles comments faster.',
  bookings: 'Patients book appointments without calling the clinic.',
  results: 'Patients see their test results and request prescription renewals in the portal.',
  report: 'Send the Client a written progress report',
  steering: 'Report progress to the steering committee',
  standup: 'Team stand-up',
  breach: 'Notify the Client of any personal data breach',
} as const;

type People = Record<string, string>;
type Fact = { id: string; kind: string; reviewStatus: string; fields: Record<string, unknown> };
type Entry = { id: string; title: string; version: number; label: string | null; reviewOn: string | null };

const entriesOf = async (request: APIRequestContext, view: string) =>
  (await trpc<{ entries: Entry[] }>(request, 'registers.entries', { projectId: DEMO.project, view }, 'query')).entries;

/**
 * The registers of section 18.2 entered by the project manager through the API, each confirmed when
 * saved: the five risks, the four assumptions that are kept, the issue, the two dependencies, a lesson,
 * the two benefits resting on the production release, the four messages, three stakeholders rated by
 * the managers and some of the matrix's letters. Each part is skipped once it is there.
 */
async function enterRegisters(request: APIRequestContext) {
  const { parties } = await trpc<{ parties: { id: string; kind: string; name: string; people: { id: string; name: string }[] }[] }>(request, 'projects.people', { projectId: DEMO.project }, 'query');
  const people: People = Object.fromEntries(parties.flatMap((p) => p.people.map((pe) => [pe.name, pe.id])));
  const client = parties.find((p) => p.kind === 'client')!.id;
  const facts = (await trpc<Fact[]>(request, 'reading.items', { projectId: DEMO.project }, 'query')).filter((f) => f.reviewStatus === 'confirmed' || f.reviewStatus === 'corrected');
  const fact = (kind: string, words: string) => facts.find((f) => f.kind === kind && JSON.stringify(f.fields).includes(words))!;
  const entry = (title: string, ownerName: string | null, reviewOn: string | null, named: string[] = [], sharing = 'internal') => ({
    title,
    description: null,
    ownerPersonId: ownerName ? people[ownerName]! : null,
    namedPersonIds: named.map((n) => people[n]!),
    reviewOn,
    sharing,
  });
  const create = (kind: string, e: ReturnType<typeof entry>, fields: Record<string, unknown>) => trpc<{ id: string }>(request, 'registers.create', { projectId: DEMO.project, kind, entry: e, fields }, 'mutation');
  const have = new Set((await entriesOf(request, 'raid')).map((e) => e.title));
  const risk = (likelihood: number, impact: number, response: string, earlySign: string) => ({ likelihood, impact, cause: null, effect: null, response, earlySign });
  for (const [title, owner, l, i, response, sign] of [
    [T.testing, 'Layla Haddad', 4, 4, 'Get the agreed date in writing from the client before the design is accepted.', 'The client’s test plan names a different week.'],
    [T.annex, 'Layla Haddad', 3, 4, 'Ask the client for Annex A this week and record the scope we assume until it arrives.', 'A request arrives for a feature we cannot place in the contract.'],
    [T.hosting, 'Yousef Karim', 3, 4, 'Ask for the written approval now and agree a date for it with the client.', 'No approval a month before the environment is due.'],
    [T.integration, 'Sami Odeh', 3, 3, 'Build against the documented interfaces with stubs, and escalate access after a week.', 'Access not granted by the date the contract gives the client.'],
    [T.penalty, 'Omar Saleh', 2, 4, 'Track the critical path weekly and hold time back before go-live.', 'The critical path loses more than a week.'],
  ] as const) {
    if (!have.has(title)) await create('risk', entry(title, owner, '2027-03-15'), risk(l, i, response, sign));
  }
  for (const [title, confirmBy] of [
    [T.sponsor, '2027-01-10'],
    [T.environments, '2027-03-01'],
    [T.annexMatches, null],
    [T.testData, '2027-06-07'],
  ] as const) {
    if (!have.has(title)) await create('assumption', entry(title, 'Layla Haddad', null), { restsOn: null, whoCanConfirm: null, confirmBy });
  }
  if (!have.has(T.booking)) await create('issue', entry(T.booking, 'Dana Yassin', null), { impact: null, action: null });
  if (!have.has(T.approval)) await create('dependency', entry(T.approval, 'Layla Haddad', null), { onPartyId: client, onPersonId: null, needed: null, neededBy: '2027-03-15', direction: 'we_wait' });
  if (!have.has(T.interface)) await create('dependency', entry(T.interface, 'Yousef Karim', null), { onPartyId: client, onPersonId: null, needed: null, neededBy: '2027-01-25', direction: 'we_wait' });
  if (!(await entriesOf(request, 'lessons')).some((e) => e.title === T.lesson)) {
    await create('lesson', entry(T.lesson, 'Hana Aziz', null, ['Yousef Karim']), { whatHappened: 'The design review ran as one workshop.', learned: null, nextTime: null });
  }
  const benefits = new Set((await entriesOf(request, 'benefits')).map((e) => e.title));
  const production = fact('deliverable', 'Production release');
  for (const [title, measure] of [
    [T.bookings, 'Bookings made through the portal, compared with bookings by phone.'],
    [T.results, 'Results viewed and renewal requests received through the portal.'],
  ] as const) {
    if (benefits.has(title)) continue;
    const { id } = await create('benefit', entry(title, 'Omar Saleh', null), { measure, startingValue: null, target: null, targetDate: null });
    await trpc(request, 'registers.link', { projectId: DEMO.project, from: { type: 'register_entry', id }, to: { type: 'deliverable', factId: production.id }, relation: 'depends_on' }, 'mutation');
  }
  const items = new Set((await trpc<{ items: { what: string }[] }>(request, 'communication.items', { projectId: DEMO.project }, 'query')).items.map((i) => i.what));
  const team = ['Yousef Karim', 'Dana Yassin', 'Tariq Habib', 'Sami Odeh', 'Lina Farouk'];
  for (const [what, party, group, frequency, owner, named, kind, obligation] of [
    [T.report, client, null, 'Every two weeks', 'Hana Aziz', [], 'report', 'written progress report'],
    [T.steering, null, 'Sponsors on both sides', 'Monthly', 'Layla Haddad', [], 'meeting', 'steering committee'],
    [T.standup, null, 'Delivery team', 'Daily', 'Yousef Karim', team, 'meeting', null],
    [T.breach, client, null, 'Within 24 hours of becoming aware of it', 'Layla Haddad', [], 'message', 'personal data breach'],
  ] as const) {
    if (items.has(what)) continue;
    await trpc(
      request,
      'communication.add',
      {
        projectId: DEMO.project,
        item: {
          what,
          audiencePartyId: party,
          audienceGroup: group,
          purpose: null,
          frequency,
          channel: null,
          ownerPersonId: people[owner]!,
          namedPersonIds: named.map((n) => people[n]!),
          kind,
          language: null,
          obligationFactId: obligation ? fact('obligation', obligation).id : null,
          sharing: 'internal',
        },
      },
      'mutation',
    );
  }
  const rows = new Set((await trpc<{ rows: { person: { name: string } | null }[] }>(request, 'stakeholders.list', { projectId: DEMO.project }, 'query')).rows.map((r) => r.person?.name));
  for (const [name, influence, interest, owner] of [
    ['Salma Rahman', 'high', 'high', 'Layla Haddad'],
    ['Khalid Mansour', 'medium', 'low', null],
    ['Rami Aoun', 'medium', 'high', null],
    ['Hana Aziz', null, null, null],
  ] as const) {
    if (rows.has(name)) continue;
    await trpc(request, 'stakeholders.add', { projectId: DEMO.project, who: { kind: 'person', personId: people[name]! }, ratings: { role: null, influence, interest, relationshipOwnerId: owner ? people[owner]! : null } }, 'mutation');
  }
  const letters = await trpc<{ letters: unknown[] }>(request, 'matrix.letters', { projectId: DEMO.project }, 'query');
  if (letters.letters.length === 0) {
    const design = fact('deliverable', 'Solution design document');
    for (const [deliverable, person, letter] of [
      [design, 'Layla Haddad', 'A'],
      [design, 'Yousef Karim', 'R'],
      [design, 'Dana Yassin', 'R'],
      [production, 'Layla Haddad', 'A'],
      [production, 'Yousef Karim', 'R'],
    ] as const) {
      await trpc(request, 'matrix.setLetter', { projectId: DEMO.project, subject: { kind: 'deliverable', factId: deliverable.id }, personId: people[person]!, letter }, 'mutation');
    }
  }
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await ensureReading(page.request);
  await confirmFacts(page.request);
  await confirmDates(page.request);
  await enterRegisters(page.request);
  await ctx.close();
});

/** Signs out whoever is signed in, then signs someone else in, reading in English. */
async function switchTo(page: Page, who: keyof typeof USERS, path: string | null) {
  await page.context().clearCookies();
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, 'en');
  if (path !== null) await page.goto(path);
}

/** The card whose title is the page's sentence. */
const answer = (page: Page, sentence: string | RegExp) => page.getByRole('heading', { level: 2, name: sentence });
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const row = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^${escape(title)}`) }).first();
/** The names of a list's links or buttons, in order. */
const namesIn = async (page: Page, list: string, role: 'link' | 'button' = 'link') => (await page.getByRole('main').getByRole('list', { name: list }).getByRole(role).allInnerTexts()).map((t) => t.split('\n')[0]!.trim());

test('every register opens on its sentence and its visual, with its plain list, and the full table one tap away', async ({ page }) => {
  test.setTimeout(180_000);
  await signInAs(page, USERS.layla.email, '/plan/risks');
  await expect(heading(page, 'Risks and issues')).toBeVisible();
  const pages: [string, string, string | null][] = [
    ['/plan/risks', '4 risks need attention.', T.testing],
    // The four risks (R7 raised one from a decision's consequence, with no owner yet), the two open
    // assumptions past their date, and the interface specification, needed by 25 January 2027 and still
    // waiting. The third open assumption has someone to verify it by a day still to come, so it needs nothing.
    ['/plan/risks?view=raid', '7 entries need attention.', T.interface],
    // The issue has no review date, so its sentence says nothing of one.
    ['/plan/risks?view=raid&filter=issues', '1 open issue.', T.booking],
    // The sponsor assumption was verified in journey R2.
    ['/plan/risks?view=raid&filter=assumptions', '3 assumptions not yet verified, 2 past their date.', T.environments],
    ['/plan/risks?view=raid&filter=dependencies', '2 dependencies still waiting, 1 past its date.', T.interface],
    ['/plan/stakeholders', '1 person to manage closely: Salma Rahman.', 'Salma Rahman'],
    ['/plan/stakeholders?view=communication', 'Next: a report to Qamar Health Cluster on 11 March 2027.', T.report],
    // Deputy's letters, confirmed with the risks in journey R1, give every deliverable one person accountable.
    ['/plan/team?view=responsibilities', 'Every deliverable has one person accountable.', null],
    ['/plan/decisions?view=lessons', '2 lessons recorded; the latest on 10 March 2027.', T.lesson],
  ];
  for (const [path, sentence, first] of pages) {
    await page.goto(path);
    await expect(answer(page, sentence), path).toBeVisible();
    // The visual carries the sentence as its accessible name, so the answer is said once.
    if (!path.includes('responsibilities')) await expect(page.locator(`[aria-label^="${sentence.replace(/"/g, '\\"')}"]`).first(), path).toBeVisible();
    if (first) await expect(row(page, first), path).toBeVisible();
  }
  // Scope and quality opens on the deliverables that can't be accepted yet. Journey R2 gave a reason why the five need no criteria
  // and opened one of them again, so one lacks them and is offered the way to write them; the four others say that none are needed.
  await page.goto('/plan/scope');
  await expect(heading(page, 'One deliverable lacks acceptance criteria')).toBeVisible();
  const deliverables = page.getByRole('main').getByRole('list', { name: 'The deliverables' });
  await expect(deliverables.getByRole('button', { name: 'Production release', exact: true })).toBeVisible();
  await expect(deliverables.getByRole('button', { name: /^Write the criteria: / })).toHaveCount(1);
  await expect(deliverables.getByText('No criteria needed', { exact: true })).toHaveCount(4);
  // The benefits the contract gives can be measured from go-live on.
  await page.goto('/plan/scope?view=benefits');
  await expect(heading(page, drawn('Benefits are measured after go-live'))).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: `Open ${T.bookings.replace(/\.$/, '')}` })).toBeVisible();
  // The communication plan says what it holds and whom it misses under the next message.
  await page.goto('/plan/stakeholders?view=communication');
  await expect(page.getByText('3 regular messages and 1 notice; nothing reaches Bayan Hosting.')).toBeVisible();

  // The full table, one tap away, holds every column in the register's order and sorts.
  await page.goto('/plan/risks');
  await page.getByRole('button', { name: 'Full table', exact: true }).click();
  const table = page.getByRole('dialog', { name: 'Full table: Risk register' });
  await expect(table.getByRole('columnheader')).toHaveText([
    'Number', 'Risk', 'Cause', 'Effect', 'Likelihood', 'Impact', 'Owner', 'Response', 'Early sign', 'Review on', 'Last reviewed', 'Status', 'Tasks it threatens', 'Sources', 'Safe to share outside',
  ]);
  await expect(table.getByRole('row').filter({ hasText: T.hosting })).toContainText('Possible');
  await table.getByRole('button', { name: 'Number' }).click();
  await expect(table.getByRole('columnheader', { name: 'Number' })).toHaveAttribute('aria-sort', 'ascending');
  await page.keyboard.press('Escape');

  // A cell of the map lists its risks; tapping a risk opens its sheet with every field and its sources.
  await page.getByRole('button', { name: /^Likelihood Likely, impact Major: 1 risk/ }).click();
  await expect(row(page, T.testing)).toBeVisible();
  await expect(row(page, T.hosting)).toHaveCount(0);
  await page.getByRole('button', { name: 'Show every risk' }).click();
  await row(page, T.hosting).click();
  const sheet = page.getByRole('dialog', { name: `R3 · ${T.hosting}` });
  // Its response is whichever the drafting journeys left (R9 corrects it), so the sheet is known by its early sign and its source.
  await expect(sheet.getByText('No approval a month before the environment is due.')).toBeVisible();
  await expect(sheet.getByText('No date for approving the hosting company')).toBeVisible();
  await expect(page).toHaveURL(/entry=/);
});

test('R4: the risk’s owner records “Still likely” in one tap, and its review date moves to the next progress report, in the risk register and the RAID log', async ({ page }) => {
  // The project manager reads the date the tap will set: the next written progress report under clause 6.2.
  await signInAs(page, USERS.layla.email, '/plan/risks');
  await row(page, T.testing).click();
  const testing = page.getByRole('dialog', { name: `R1 · ${T.testing}` });
  await expect(testing.getByText('Next review on 11 March 2027, the next progress report.')).toBeVisible();
  await testing.getByRole('button', { name: 'Still likely', exact: true }).click();
  await expect(page.getByText('Reviewed. Next review on 11 March 2027.')).toBeVisible();
  await expect(testing.getByText('Last reviewed on 10 March 2027')).toBeVisible();
  await page.keyboard.press('Escape');

  // Yousef owns the hosting risk. The contract's rules are the managers', but the next report's date
  // reaches every reader of the registers (app.next_report_date), so one tap records the review and
  // moves the next one there, with no date to choose.
  await switchTo(page, 'yousef', '/plan/risks');
  await expect(answer(page, '1 risk needs attention.')).toBeVisible();
  await row(page, T.hosting).click();
  const hosting = page.getByRole('dialog', { name: `R3 · ${T.hosting}` });
  await expect(hosting.getByText('Next review on 11 March 2027, the next progress report.')).toBeVisible();
  await hosting.getByRole('button', { name: 'Still likely', exact: true }).click();
  await expect(page.getByText('Reviewed. Next review on 11 March 2027.')).toBeVisible();
  await expect(hosting.getByText('Choose when to review it next.')).toHaveCount(0);
  await expect(hosting.getByRole('textbox', { name: 'Next review' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(row(page, T.hosting)).toContainText('Review on 11 Mar 2027');
  // One row seen through two views: the RAID log shows the same date, from the same entry.
  await page.goto('/plan/risks?view=raid');
  await expect(row(page, T.hosting)).toContainText('Review on 11 Mar 2027');
  // Yousef sets the status of no one else's entry, and reads no other risk.
  await expect(row(page, T.testing)).toHaveCount(0);
  const [risk] = (await entriesOf(page.request, 'risks')).filter((e) => e.title === T.hosting);
  expect(risk!.reviewOn).toBe('2027-03-11');
});

test('the managers add an entry, correct it, mark one safe to share outside and set a duplicate aside with its reason', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/risks');
  await page.getByRole('button', { name: 'Add a risk', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'Add a risk' });
  await form.getByRole('textbox', { name: 'Title' }).fill('Testers are not trained in time.');
  await form.getByRole('radiogroup', { name: 'Likelihood' }).getByRole('radio', { name: 'Possible' }).click();
  await form.getByRole('radiogroup', { name: 'Impact' }).getByRole('radio', { name: 'Moderate' }).click();
  await form.getByRole('textbox', { name: 'Response' }).fill('Book the training sessions with the client this month.');
  await form.getByRole('radiogroup', { name: 'Owner' }).getByRole('radio', { name: 'Yousef Karim' }).click();
  await form.getByRole('textbox', { name: 'Review on' }).fill('2027-03-25');
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Added.')).toBeVisible();
  // Confirmed when saved, and numbered next.
  await row(page, 'Testers are not trained in time.').click();
  const sheet = page.getByRole('dialog', { name: 'R7 · Testers are not trained in time.' });
  await sheet.getByRole('button', { name: 'Correct', exact: true }).first().click();
  const correct = page.getByRole('dialog', { name: 'Correct' });
  await correct.getByRole('textbox', { name: 'Title' }).fill('Testers are not trained before user acceptance testing.');
  await correct.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  const corrected = page.getByRole('dialog', { name: 'R7 · Testers are not trained before user acceptance testing.' });
  await corrected.getByRole('button', { name: 'Set aside', exact: true }).click();
  const reason = page.getByRole('dialog', { name: 'Set this entry aside' });
  await reason.getByRole('textbox', { name: 'Reason' }).fill('A duplicate of the integration risk.');
  await reason.getByRole('button', { name: 'Set aside', exact: true }).click();
  await expect(page.getByText('Set aside.')).toBeVisible();
  // It leaves the register, the sentence and the visual.
  await expect(row(page, 'Testers are not trained before user acceptance testing.')).toHaveCount(0);
  await expect(answer(page, '4 risks need attention.')).toBeVisible();

  // The Annex A risk is marked safe to share outside: the project manager's export of only those entries holds it alone.
  await row(page, T.annex).click();
  await page.getByRole('dialog', { name: `R2 · ${T.annex}` }).getByRole('button', { name: 'Correct', exact: true }).first().click();
  const share = page.getByRole('dialog', { name: 'Correct' });
  await share.getByRole('radio', { name: 'Safe to share outside' }).click();
  await share.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.keyboard.press('Escape');
});

test('an open issue of the issue log is decided from its sheet: the decision opens on its page beside the issue, and the same one opens again while it is open', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/risks?view=raid&filter=issues');
  await row(page, T.booking).click();
  const sheet = page.getByRole('dialog', { name: new RegExp(`${escape(T.booking)}$`) });
  await sheet.getByRole('button', { name: 'Decide this issue', exact: true }).click();
  await expect(heading(page, T.booking)).toBeVisible();
  await expect(page).toHaveURL(/\/plan\/decisions\/[0-9a-f-]{36}$/);
  const id = page.url().split('/').pop()!;
  // The issue sits beside the question, as the issue log holds it; its options come from the managers or Deputy, never from code.
  await expect(page.getByText(`${isolate(T.booking)} · Open in the issue log`).first()).toBeVisible();
  await expect(page.getByText('Worded by Almodeer')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ask Deputy for options', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add an option', exact: true })).toBeVisible();

  // While it is open, deciding the issue again opens the same decision.
  await page.goto('/plan/risks?view=raid&filter=issues');
  await row(page, T.booking).click();
  await sheet.getByRole('button', { name: 'Decide this issue', exact: true }).click();
  await expect(heading(page, T.booking)).toBeVisible();
  expect(page.url().split('/').pop()).toBe(id);

  // An open decision can be deleted; the issue stays open in its log, to be decided when the managers choose.
  await page.getByRole('button', { name: 'Delete the decision', exact: true }).click();
  await page.getByRole('dialog', { name: 'Delete this open decision' }).getByRole('button', { name: 'Delete the decision', exact: true }).click();
  await expect(page.getByText('Deleted.')).toBeVisible();
  const log = await trpc<{ decisions: { id: string }[] }>(page.request, 'decisions.list', { projectId: DEMO.project }, 'query');
  expect(log.decisions.some((d) => d.id === id)).toBe(false);
});

test('R10: the risk register exports to Excel, Word and PDF in English and Arabic, the documents with the 5 by 5 map, and only the safe entries when the project manager asks', async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, '/plan/risks');
  await expect(answer(page, '4 risks need attention.')).toBeVisible();
  const excel = await exportFrom(page, 'Excel', 'English');
  expect(excel.name).toBe('QPP Risk register 2027-03-10 EN.xlsx');
  expect(excel.bytes.subarray(0, 2).toString()).toBe('PK');
  expect(sheetWords(excel.bytes)).toContain(T.hosting);
  const arabic = await exportFrom(page, 'Excel', 'Arabic');
  expect(arabic.name).toBe('QPP سجل المخاطر 2027-03-10 AR.xlsx');
  for (const language of ['English', 'Arabic'] as const) {
    const word = await exportFrom(page, 'Word', language);
    expect(word.bytes.subarray(0, 2).toString()).toBe('PK');
    // The 5 by 5 map is in the document, drawn as the app draws it.
    expect(zipEntry(word.bytes, 'word/document.xml')).toContain('<w:drawing>');
    const pdf = await exportFrom(page, 'PDF', language);
    expect(pdf.bytes.subarray(0, 5).toString()).toBe('%PDF-');
  }
  const safe = await exportFrom(page, 'Excel', 'English', true);
  const words = sheetWords(safe.bytes);
  expect(words).toContain(T.annex);
  expect(words).not.toContain(T.hosting);
  // The stakeholder register is never safe to share outside, so it offers no such choice.
  await page.goto('/plan/stakeholders');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Export: Stakeholder register' });
  await expect(sheet.getByRole('switch', { name: 'Only entries safe to share outside' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  // Nor do the responsibility matrix and the quality checklist, whose rows nothing marks safe to share outside.
  await page.goto('/plan/team?view=responsibilities');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const matrix = page.getByRole('dialog', { name: /^Export: / });
  await expect(matrix.getByRole('radio', { name: 'Excel', exact: true })).toBeVisible();
  await expect(matrix.getByRole('switch', { name: 'Only entries safe to share outside' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.goto('/plan/scope');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Export', exact: true }).click();
  const checklist = page.getByRole('dialog', { name: 'Export the deliverables' });
  await expect(checklist.getByRole('button', { name: 'Excel', exact: true })).toBeVisible();
  await expect(checklist.getByText('Only entries safe to share outside')).toHaveCount(0);
  await page.keyboard.press('Escape');
});

test('S2 and R11: each role is offered only the register pages and views that hold an entry it may read', async ({ page }) => {
  test.setTimeout(180_000);
  // A register's page is offered once its entries are known to hold one the person may read, so the list is read
  // once the pages this role is offered have come.
  const planPages = async (offered: readonly string[] = []) => {
    await mainNav(page).getByRole('link', { name: 'Plan', exact: true }).click();
    await expect(heading(page, 'Plan')).toBeVisible();
    const list = page.getByRole('main').getByRole('list', { name: 'Pages in Plan' });
    for (const name of offered) await expect(list.getByRole('link', { name, exact: true })).toBeVisible();
    return namesIn(page, 'Pages in Plan');
  };
  await switchTo(page, 'layla', '/today');
  const all = ['Scope and quality', 'Risks and issues', 'Team and roles', 'Stakeholders', 'Decisions and lessons'];
  expect(await planPages(all)).toEqual(expect.arrayContaining(all));

  // Yousef owns a risk and a dependency, is named in the lesson and the stand-up, and holds R on two deliverables.
  await switchTo(page, 'yousef', '/today');
  const yousef = await planPages(['Risks and issues', 'Team and roles', 'Stakeholders', 'Decisions and lessons']);
  expect(yousef).toEqual(expect.arrayContaining(['Risks and issues', 'Team and roles', 'Stakeholders', 'Decisions and lessons']));
  expect(yousef).not.toContain('Scope and quality');
  await page.goto('/plan/stakeholders');
  // He reads no stakeholder row (decision E37): the page holds the communication plan alone, and only his messages.
  await expect(answer(page, '1 message.')).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Views' })).toHaveCount(0);
  await expect(row(page, T.standup)).toBeVisible();
  await expect(row(page, T.report)).toHaveCount(0);
  await page.goto('/plan/risks?view=raid&filter=dependencies');
  await expect(answer(page, '1 dependency still waiting, past its date.')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Issues', exact: true })).toHaveCount(0);
  // He reads the whole matrix, and gives no letter.
  await page.goto('/plan/team?view=responsibilities');
  await expect(answer(page, /deliverables? needs? one person accountable|Every deliverable/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Solution design document, Yousef Karim: Responsible/ })).toBeDisabled();

  // Omar, the sponsor, reads every confirmed entry, read-only, and the stakeholders through the shared view.
  await switchTo(page, 'omar', '/today');
  const omar = await planPages(all);
  expect(omar).toEqual(expect.arrayContaining(all));
  await page.goto('/plan/stakeholders');
  await expect(answer(page, '1 person to manage closely: Salma Rahman.')).toBeVisible();
  // No assessment and no rating of our side reaches the sponsor: Hana is listed off the map, unrated.
  await expect(page.getByText('Internal: managers only')).toHaveCount(0);
  await expect(row(page, 'Hana Aziz')).toBeVisible();
  await page.goto('/plan/risks');
  await expect(answer(page, '4 risks need attention.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a risk' })).toHaveCount(0);
  await row(page, T.testing).click();
  await expect(page.getByRole('dialog', { name: `R1 · ${T.testing}` }).getByRole('button', { name: 'Correct' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Clients, vendors and the owner without a project role are offered no register page, and an address opens Plan's home.
  for (const who of ['salma', 'rami', 'faris'] as const) {
    await switchTo(page, who, '/today');
    const pages = await planPages();
    for (const name of ['Scope and quality', 'Risks and issues', 'Stakeholders', 'Decisions and lessons']) expect(pages, who).not.toContain(name);
    for (const at of ['/plan/risks', '/plan/scope', '/plan/scope?view=benefits', '/plan/scope/benefits/import']) {
      await page.goto(at);
      await expect(heading(page, 'Plan'), `${who} at ${at}`).toBeVisible();
    }
    expect(await entriesOf(page.request, 'raid'), who).toEqual([]);
  }
});

test('on a phone, every register is its tab, its pill, then at most two choices, both shown without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await switchTo(page, 'layla', '/today');
  await mainNav(page).getByRole('link', { name: 'Plan', exact: true }).click();
  await page.getByRole('list', { name: 'Pages in Plan' }).getByRole('link', { name: 'Risks and issues', exact: true }).click();
  await expect(heading(page, 'Risks and issues')).toBeVisible();
  // The risk register is the page's first view: no choice. Its sentence and map fit the first screen.
  await expect(answer(page, '4 risks need attention.')).toBeInViewport();
  // The RAID log is one choice, and the issue log a second, its chip right under the views.
  await page.getByRole('radio', { name: 'RAID log', exact: true }).click();
  const chip = page.getByRole('radio', { name: 'Issues', exact: true });
  await expect(chip).toBeInViewport();
  await expect(page.getByRole('radio', { name: 'Dependencies', exact: true })).toBeInViewport();
  await chip.click();
  await expect(answer(page, '1 open issue.')).toBeVisible();
  await expect(page).toHaveURL(/view=raid&filter=issues/);
});

/** A look at a screen in each language and appearance, each in a fresh context with reduced motion, as the accessibility project checks the rest. */
async function inEveryLook(browser: Browser, path: string, look: (page: Page, m: Messages) => Promise<void>) {
  for (const locale of ['en', 'ar'] as const) {
    for (const appearance of ['light', 'dark'] as const) {
      const context = await browser.newContext({ reducedMotion: 'reduce' });
      const page = await context.newPage();
      await presetLook(page, locale, appearance);
      await signInAs(page, USERS.layla.email, path);
      await look(page, { en, ar }[locale]);
      await page.goto('about:blank');
      await setLanguage(page.request, 'en');
      await context.close();
    }
  }
}

test('an entry’s sheet, the full table and the export sheet pass the accessibility checks in both languages and appearances, and Arabic reads right to left', async ({ browser }) => {
  test.setTimeout(240_000);
  await inEveryLook(browser, '/plan/risks', async (page, m) => {
    const p = m.registerPages;
    await expect(heading(page, p.pages.risks)).toBeVisible();
    // The sentence is the app's own, in the person's language.
    await expect(answer(page, m === ar ? '4 مخاطر تحتاج إلى انتباه.' : '4 risks need attention.')).toBeVisible();
    await row(page, T.hosting).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: p.tap.stillLikely })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: p.fullTable, exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: p.export, exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: p.exports.download })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    if (m === ar) {
      expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
      await page.goto('/plan/stakeholders?view=communication');
      await expect(page.getByText(`3 رسائل منتظمة وإشعار واحد، ولا يصل شيء منها إلى ${isolate('Bayan Hosting')}.`)).toBeVisible();
    }
  });
});

test('On an Arabic page an English name and an Arabic date each stand whole, on lines of their own', async ({ page }) => {
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'ar');
  await page.goto('/plan/budget?view=costs');
  await page.getByRole('button', { name: /^Design costs for February/ }).click();
  const cost = page.getByRole('dialog', { name: 'Design costs for February' });
  // The 28 of «28 فبراير 2027» never joins an English name before it, and the name of who typed the cost keeps its order.
  await expect(cost.getByText(formatDate('ar', '2027-02-28', 'long'), { exact: true })).toBeVisible();
  await expect(cost.getByRole('button', { name: 'Design', exact: true })).toBeVisible();
  await expect(cost.getByText('من إدخال Hana Aziz', { exact: true })).toBeVisible();
  await setLanguage(page.request, 'en');
});
