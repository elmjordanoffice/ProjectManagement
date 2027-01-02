import { ar, en, formatDate, riskPageWords, type Messages } from '@almodeer/i18n';
import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import { asked, more } from './decision-pages';
import { show, shownBy } from './plan-pages';
import { CONTRACT_ISSUES, DEMO, USERS, confirmDates, confirmFacts, drawn, ensureReading, expectAccessible, expectPage, exportFromPanel, heading, listedEntry, mainNav, managersOnly, notShared, presetLook, setIssue, setLanguage, sheetWords, signInAs, trpc, zipEntry, pageIn, plansPageNames, plansPages, viewOf } from './helpers';

/**
 * The register pages of Plan (docs/spaces-and-registers.md sections 3.3, 6, 12, 14, 16 and 18.3): every
 * register opens on its sentence and its visual, with the plain list under it and the full table and
 * the export one tap away, in English and Arabic, and risks, issues and what we rely on are one list
 * with the entry that bites first open beside it (docs/ui/pages/workbench.md section 6); the owner of a
 * risk records "Still likely" in one tap and its review date moves to the next progress report, seen
 * among the risks and in the whole list alike (R4); the managers add, correct and set aside, and decide
 * an open issue from its own page (section 10); each role is offered only the pages and views that hold
 * an entry it may read (S2, R11); on a phone the list and each entry are pages of their own; and the
 * files open (R10).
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
type Entry = { id: string; title: string; version: number; label: string | null; reviewOn: string | null; fields: { response?: string | null } };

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
  // Off the app first: an open page loads itself again once somebody else is signed in, which would break off the way to the next one.
  if (path !== null) await page.goto('about:blank');
  await page.context().clearCookies();
  await signInAs(page, USERS[who].email, null);
  await setLanguage(page.request, 'en');
  if (path !== null) await page.goto(path);
}

/** What Stakeholders opens on once Qamar has its report and Bayan nothing. */
const UNREACHED = /^No message planned\s*for one party$/;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const row = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^${escape(drawn(title))}`) }).first();

test('every register opens on its sentence and its visual, with its plain list, and the full table one tap away', async ({ page }) => {
  test.setTimeout(180_000);
  await signInAs(page, USERS.layla.email, null);
  // Deputy's letters, confirmed with the risks in journey R1, give every deliverable one person to answer for it.
  await page.goto('/plan/team?view=responsibilities');
  await expect(heading(page, /^Every deliverable\s+has its person$/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Responsibilities' }).getByRole('listitem').filter({ hasText: 'Production release' })).toBeVisible();
  await page.getByRole('link', { name: 'Full table, person by person' }).click();
  await expect(heading(page, 'Responsibilities')).toBeVisible();
  await expect(page.getByRole('columnheader', { name: /Yousef/ })).toBeVisible();
  // Scope and quality opens on the deliverables that can't be accepted yet. Journey R2 gave a reason why the five need no criteria
  // and opened one of them again, so one lacks them and is offered the way to write them. Go-live was delivered and accepted in the
  // journey of the cancelled payment request, and the production release with it, so that one says so; the three others say that no
  // criteria are needed.
  await page.goto('/plan/scope');
  await expect(heading(page, 'One deliverable lacks acceptance criteria')).toBeVisible();
  const deliverables = page.getByRole('main').getByRole('list', { name: 'The deliverables' });
  await expect(deliverables.getByRole('button', { name: 'Production release', exact: true })).toBeVisible();
  await expect(deliverables.getByRole('button', { name: /^Write the criteria: / })).toHaveCount(1);
  await expect(deliverables.getByRole('listitem').filter({ hasText: 'Production release' })).toContainText(/Accepted 4\sMar/);
  await expect(deliverables.getByText('No criteria needed', { exact: true })).toHaveCount(3);
  await expect(deliverables.getByRole('listitem')).toHaveCount(5);
  // The benefits the contract gives can be measured from go-live on.
  await page.goto('/plan/scope?view=benefits');
  await expect(heading(page, drawn('Benefits are measured after go-live'))).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: `Open ${T.bookings.replace(/\.$/, '')}` })).toBeVisible();
  // The lessons Almodeer drafted from what happened lead, as many as the managers have not answered yet, and those written down follow.
  const { entries: written, drafts } = await trpc<{ entries: Entry[]; drafts: Entry[] }>(page.request, 'registers.entries', { projectId: DEMO.project, view: 'lessons' }, 'query');
  await page.goto('/run/lessons');
  await expect(heading(page, drafts.length === 1 ? /^One\slesson\s+waits to be confirmed$/ : new RegExp(`^${drafts.length === 2 ? '(Two|2)' : drafts.length}\\slessons\\s+wait to be confirmed$`))).toBeVisible();
  const toConfirm = page.getByRole('list', { name: 'To confirm', exact: true });
  await expect(toConfirm.getByRole('button', { name: /^Confirm it: / })).toHaveCount(drafts.length);
  await expect(toConfirm.getByRole('button', { name: /^Confirm it: Solution\sdesign\saccepted\swas\sdue\son\s7\sMarch\s2027/ })).toBeVisible();
  const kept = page.getByRole('list', { name: 'Written down', exact: true });
  await expect(kept.getByRole('listitem')).toHaveCount(written.length);
  await expect(kept.getByRole('button', { name: T.lesson })).toBeVisible();
  // Stakeholders opens on whom the communication plan misses, what each party hears and when, and how to deal with each person.
  await page.goto('/plan/stakeholders');
  await expect(heading(page, UNREACHED)).toBeVisible();
  const told = (party: string) => page.getByRole('list', { name: 'What they are told', exact: true }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: party }) });
  await expect(told('Qamar Health Cluster').getByRole('button', { name: T.report, exact: true })).toBeVisible();
  await expect(told('Qamar Health Cluster').getByText('11 March', { exact: true })).toBeVisible();
  // It has its days from the contract, so nobody is asked for a first one.
  await expect(told('Qamar Health Cluster').getByRole('button', { name: `Change its days: ${T.report}`, exact: true })).toBeVisible();
  await expect(told('Bayan Hosting').getByText('No message planned', { exact: true })).toBeVisible();
  await expect(page.getByRole('list', { name: 'How to deal with each person' }).getByRole('listitem').filter({ hasText: 'Salma Rahman' })).toContainText('Manage closely');
  await page.goto('/plan/stakeholders/table?view=messages');
  await expect(page.getByRole('table', { name: 'Messages' })).toContainText(drawn(T.standup));
});

test('a full table is found again as it was left, once a decision was opened from it', async ({ page }) => {
  // So low that the last row is out of sight at the top of the table.
  await page.setViewportSize({ width: 1280, height: 320 });
  await signInAs(page, USERS.layla.email, '/run/decisions/table');
  const table = page.getByRole('table', { name: 'Full table' });
  const first = table.getByRole('columnheader').first();
  await first.getByRole('button').click();
  await expect(first).toHaveAttribute('aria-sort', 'ascending');
  const last = table.locator('[data-row]').last();
  const named = await last.innerText();
  await last.scrollIntoViewIfNeeded();
  // The table stands in what scrolls, with the line under it.
  const down = () => table.evaluate((x) => x.parentElement!.parentElement!.scrollTop);
  const left = await down();
  expect(left).toBeGreaterThan(0);
  // Pressed at once, while the browser still tells of the scroll.
  await last.click();
  await expect(table).toHaveCount(0);
  // On a slow device the rows get their heights late, and the table waits for them.
  const slow = await page.context().newCDPSession(page);
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 12 });
  await page.goBack();
  await expect(first).toHaveAttribute('aria-sort', 'ascending');
  await expect(table.locator('[data-row]').last()).toHaveText(named);
  await expect.poll(async () => Math.abs((await down()) - left)).toBeLessThan(4);
  await expect(table.locator('[data-row]').last()).toBeFocused();
  // It was pressed with a pointer, so the keyboard waits there without a ring.
  await expect(table.locator('[data-row]').last()).toHaveCSS('outline-style', 'none');
});

// It needs nothing of the tests before it, so it stands ahead of those that one failure stops.
test('two managers set the days of one report at once: the second is told what the first set, what she didn’t touch follows it, and nothing is written over unseen', async ({ browser }) => {
  const [layla, hana] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];
  await switchTo(layla, 'layla', null);
  await switchTo(hana, 'hana', null);
  // No report has its days while the contract's two rhythms stand open.
  await setIssue(layla.request, CONTRACT_ISSUES.rhythms, 'resolved', 'Every two weeks, and the committee reads the same report.');
  const what = 'A note on delivery to the client';
  const { parties } = await trpc<{ parties: { id: string; kind: string }[] }>(hana.request, 'projects.people', { projectId: DEMO.project }, 'query');
  const client = parties.find((p) => p.kind === 'client')!.id;
  const item = { what, audiencePartyId: client, audienceGroup: null, purpose: null, frequency: 'Every two weeks', channel: null, ownerPersonId: null, namedPersonIds: [], kind: 'report', language: null, obligationFactId: null, sharing: 'internal' };
  await trpc(hana.request, 'communication.add', { projectId: DEMO.project, item }, 'mutation');
  const { items } = await trpc<{ items: { id: string; version: number; what: string }[] }>(hana.request, 'communication.items', { projectId: DEMO.project }, 'query');
  const { id: itemId } = items.find((one) => one.what === what)!;
  type Rule = { id: string; itemId: string | null; version: number; every: { n: number; unit: string }; firstOn: string; remindDays: number };
  const rule = async () => (await trpc<{ rules: Rule[] }>(hana.request, 'reports.rules', { projectId: DEMO.project }, 'query')).rules.find((one) => one.itemId === itemId);

  await layla.goto('/report/reports');
  await layla.getByRole('button', { name: new RegExp(`^Set the days of: .*${what}`) }).click();
  const days = layla.getByRole('dialog', { name: 'The days of this report' });
  await days.getByRole('textbox', { name: 'The first one' }).fill('24 March 2027');
  // Hana sets them first, from her own window.
  await trpc(hana.request, 'reports.schedule', { itemId, version: null, kind: 'client_progress', audiencePartyId: client, language: 'en', templateId: null, every: { n: 1, unit: 'months' }, firstOn: '2027-03-31', remindDays: 3 }, 'mutation');
  await days.getByRole('button', { name: 'Set these days', exact: true }).click();
  await expect(days.getByRole('alert')).toContainText('Someone changed “The first one” while you were writing.');
  await expect(days.getByText(/Now: .*31\sMarch/)).toBeVisible();
  await expect(days.getByText('Every month', { exact: true })).toBeVisible();
  expect(await rule()).toMatchObject({ every: { n: 1, unit: 'months' }, firstOn: '2027-03-31', remindDays: 3 });
  // Knowing it, Layla keeps her own first day, and the rest stays as Hana has it.
  await days.getByRole('button', { name: 'Set these days', exact: true }).click();
  await expect(days).toHaveCount(0);
  const kept = (await rule())!;
  expect(kept).toMatchObject({ every: { n: 1, unit: 'months' }, firstOn: '2027-03-24', remindDays: 3 });

  // Hana stops them and sets others while Layla changes them: the others are what stands now, and a second press saves over them.
  await layla.getByRole('button', { name: new RegExp(`^Change the days of: .*${what}`) }).click();
  await days.getByRole('textbox', { name: 'The first one' }).fill('26 March 2027');
  await trpc(hana.request, 'reports.stopSchedule', { id: kept.id, version: kept.version }, 'mutation');
  await trpc(hana.request, 'reports.schedule', { itemId, version: null, kind: 'client_progress', audiencePartyId: client, language: 'en', templateId: null, every: { n: 3, unit: 'weeks' }, firstOn: '2027-04-07', remindDays: 4 }, 'mutation');
  await days.getByRole('button', { name: 'Set these days', exact: true }).click();
  await expect(days.getByRole('alert')).toContainText('Someone changed “The first one” while you were writing.');
  await expect(days.getByText(/Now: .*7\sApril/)).toBeVisible();
  await days.getByRole('button', { name: 'Set these days', exact: true }).click();
  await expect(days).toHaveCount(0);
  const last = (await rule())!;
  expect(last).toMatchObject({ every: { n: 3, unit: 'weeks' }, firstOn: '2027-03-26', remindDays: 4 });

  // The plan as it was, for the tests after this one.
  await trpc(hana.request, 'reports.stopSchedule', { id: last.id, version: last.version }, 'mutation');
  const now = (await trpc<{ items: { id: string; version: number }[] }>(hana.request, 'communication.items', { projectId: DEMO.project }, 'query')).items.find((one) => one.id === itemId)!;
  await trpc(hana.request, 'registers.setAside', { table: 'communication_item', id: itemId, version: now.version, reason: 'Only for this test' }, 'mutation');
  await Promise.all([layla, hana].map((page) => page.context().close()));
});

/** How many entries the list holds and how many need attention, in its own line. */
const inHand = (page: Page, words: string) => page.getByText(words, { exact: true });

test('risks, issues and what we rely on are one list by when each bites, with the full table and the map one tap away', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/risks');
  // The four risks (R7 raised one from a decision's consequence, with no owner yet), the two open
  // assumptions past their date, and the interface specification, needed by 25 January 2027 and still
  // waiting. The third open assumption has someone to verify it by a day still to come, so it needs nothing.
  await expect(inHand(page, '12 entries, 7 need attention')).toBeVisible();
  await expect(listedEntry(page, T.interface, 'Past their date')).toBeVisible();
  await expect(listedEntry(page, T.hosting, 'In the next month')).toBeVisible();
  await expect(listedEntry(page, T.testing, 'No date')).toBeVisible();
  const shows = page.getByRole('group', { name: 'What to show' });
  for (const [show, words, held] of [
    ['Risks', '6 entries, 4 need attention', T.testing],
    // The issue has no review date, so it needs nothing.
    ['Issues', '1 entry, none needs attention', T.booking],
    // The sponsor assumption was verified in journey R2, so it is closed.
    ['Relied on', '5 entries, 3 need attention', T.environments],
  ] as const) {
    await shows.getByRole('button', { name: show, exact: true }).click();
    await expect(inHand(page, words), show).toBeVisible();
    await expect(listedEntry(page, held), show).toBeVisible();
  }
  await expect(listedEntry(page, T.sponsor, 'Closed')).toBeVisible();
  // The addresses the registers had still open what they opened.
  for (const [path, words] of [
    ['/plan/risks?view=raid', '12 entries, 7 need attention'],
    ['/plan/risks?view=raid&filter=issues', '1 entry, none needs attention'],
    ['/plan/risks?view=raid&filter=dependencies', '5 entries, 3 need attention'],
  ] as const) {
    await page.goto(path);
    await expect(inHand(page, words), path).toBeVisible();
  }

  // The full table, one tap away, holds every register with its columns, and any of them alone.
  await page.goto('/plan/risks');
  await page.getByRole('link', { name: 'Full table', exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/risks\/table$/);
  await expect(page.getByText('13 in the log, 1 of them closed', { exact: true })).toBeVisible();
  const table = page.getByRole('table', { name: 'Full table' });
  await expect(table.getByRole('rowheader').filter({ hasText: /^(Risks|Issues|Assumptions|Dependencies)\s*\d+$/ })).toHaveText([/^Risks\s*6$/, /^Assumptions\s*3$/, /^Issues\s*1$/, /^Dependencies\s*2$/]);
  await expect(table.getByRole('row').filter({ hasText: T.hosting })).toContainText('Possible, major');
  await page.getByRole('button', { name: 'Columns' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Early sign' }).click();
  await page.keyboard.press('Escape');
  await expect(table.getByRole('columnheader', { name: 'Early sign' })).toBeVisible();
  await page.getByRole('group', { name: 'Which entries' }).getByRole('button', { name: /^Dependencies/ }).click();
  await expect(table.getByRole('row').filter({ hasText: T.hosting })).toHaveCount(0);
  await table.getByRole('columnheader', { name: 'Date' }).getByRole('button').click();
  await expect(table.getByRole('columnheader', { name: 'Date' })).toHaveAttribute('aria-sort', 'ascending');

  // The map names its risks where they stand, all but the one nobody has rated yet, and one of them opens its page with every field and its sources.
  await page.goto('/plan/risks/table?as=map');
  await expect(page.getByText('5 on the map, 3 over the line', { exact: true })).toBeVisible();
  await page.getByRole('group', { name: /on the map/ }).getByRole('button', { name: new RegExp(`^${escape(T.hosting)}`) }).click();
  await expect(page).toHaveURL(/entry=/);
  const main = page.getByRole('main');
  await expect(main.getByText(/^Risk R3, raised /)).toBeVisible();
  // Its response is whichever the drafting journeys left (R9 corrects it), so it is known by its early sign and its source.
  await expect(main.getByText('No approval a month before the environment is due.')).toBeVisible();
  await expect(main.getByText('No date for approving the hosting company')).toBeVisible();
});

test('One thing of an entry is changed where it stands in the full table, from the keyboard, and kept, undone and done again', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInAs(page, USERS.layla.email, '/plan/risks/table?show=risks');
  const table = page.getByRole('table', { name: 'Full table' });
  const row = table.getByRole('row').filter({ hasText: T.hosting });
  const name = row.getByRole('button', { name: new RegExp(`^R\\d+\\s*${escape(T.hosting)}`) });
  const cell = row.getByRole('button', { name: /^What we do:/ });
  const after = 'Get the approval in writing before the environment is ordered.';
  // The cell shows its words, shortened where its column is narrow with the whole behind them, and is heard with the column's name before them.
  const shown = cell.locator('> [aria-hidden=true]');
  const heard = (words: string) => new RegExp(`^What we do: ${escape(words)}$`);
  const before = (await entriesOf(page.request, 'risks')).find((e) => e.title === T.hosting)?.fields.response ?? '';
  await expect(cell).toHaveAccessibleName(heard(before));
  const holds = async (words: string) => {
    await expect(cell).toHaveAccessibleName(heard(words));
    await expect(shown).toContainText(words);
  };
  const retype = async (words: string) => {
    // On a row's name End is the table's end, so the arrow goes into the row first; there End is its last cell. Which one
    // that is depends on the journeys before this one: Effect has a column as soon as one entry says what came of it.
    await name.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('End');
    const cells = row.locator('[data-cell]');
    await expect(cells.last()).toBeFocused();
    const past = await cells.evaluateAll((all) => all.length - 1 - all.findIndex((one) => (one as HTMLElement).dataset.cell === 'response'));
    for (let i = 0; i < past; i++) await page.keyboard.press('ArrowLeft');
    await expect(cell).toBeFocused();
    await page.keyboard.press('Enter');
    const field = page.getByRole('textbox', { name: /^What we do/ });
    await expect(field).toBeFocused();
    await page.keyboard.type(words);
    await page.keyboard.press('Enter');
    // The keyboard is on the cell again, and its words are there in the press.
    await expect(cell).toBeFocused();
    await holds(words);
  };
  const landed = () => page.waitForResponse((answer) => answer.url().includes('registers.change') && answer.ok());

  let kept = landed();
  await retype(after);
  await kept;
  await page.reload();
  await holds(after);

  kept = landed();
  await retype(before);
  await kept;
  kept = landed();
  await page.keyboard.press('Control+z');
  await holds(after);
  await kept;
  kept = landed();
  await page.keyboard.press('Control+y');
  await holds(before);
  await kept;

  // Someone else's change arrives first: theirs stands, the cell says that this one wasn't saved, and its words are in it again.
  const theirs = 'The client answers by Sunday.';
  const { id: entryId, version } = (await entriesOf(page.request, 'risks')).find((e) => e.title === T.hosting)!;
  let go!: () => void;
  const seen = new Promise<void>((resolve) => (go = resolve));
  await page.route(
    /registers\.change/,
    async (route) => {
      await seen;
      await trpc(page.request, 'registers.change', { entryId, version, entry: {}, fields: { response: theirs } }, 'mutation');
      await route.continue();
    },
    { times: 1 },
  );
  await retype(after);
  go();
  await expect(shown).toContainText(theirs);
  await expect(shown).toContainText('Not saved. Open it to see your words.');
  await expect(cell).toHaveAccessibleName(/Not saved\. Open it to see your words\.$/);
  await page.keyboard.press('Enter');
  const again = page.getByRole('textbox', { name: /^What we do/ });
  await expect(again).toHaveValue(after);
  await page.keyboard.press('Escape');
  await holds(theirs);
  kept = landed();
  await retype(before);
  await kept;

  // Escape goes back to the row's name, whose Enter still opens the entry.
  await cell.focus();
  await page.keyboard.press('Escape');
  await expect(name).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/entry=/);
});

test('R4: the risk’s owner records “Still likely” in one tap, and its review date moves to the next progress report, among the risks and in the whole list', async ({ page }) => {
  // The project manager reads the date the tap will set: the next written progress report under clause 6.2.
  await signInAs(page, USERS.layla.email, '/plan/risks?show=risks');
  await listedEntry(page, T.testing).click();
  const main = page.getByRole('main');
  const answers = main.getByRole('group', { name: 'Where it stands today' });
  const moves = main.getByText('“Still likely” moves its review to 11 March, the next progress report.', { exact: true });
  await expect(moves).toBeVisible();
  await answers.getByRole('button', { name: 'Still likely', exact: true }).click();
  // What was said stands in the question's place.
  await expect(main.getByText('Still likely, said today', { exact: true })).toBeVisible();
  await expect(answers).toHaveCount(0);
  await expect(main.getByText('Last reviewed on 10 March', { exact: true })).toBeVisible();

  // Yousef owns the hosting risk. The contract's rules are the managers', but the next report's date
  // reaches every reader of the registers (app.next_report_date), so one tap records the review and
  // moves the next one there, with no date to choose.
  await switchTo(page, 'yousef', '/plan/risks?show=risks');
  await expect(inHand(page, '1 entry, 1 needs attention')).toBeVisible();
  await listedEntry(page, T.hosting).click();
  await expect(moves).toBeVisible();
  await answers.getByRole('button', { name: 'Still likely', exact: true }).click();
  await expect(main.getByText('Still likely, said today', { exact: true })).toBeVisible();
  await expect(main.getByText('When will you look at it again?')).toHaveCount(0);
  await expect(main.getByText('11 March', { exact: true })).toBeVisible();
  // One row seen two ways: the whole list opens the same entry with the same date.
  await page.goto('/plan/risks');
  await listedEntry(page, T.hosting).click();
  await expect(main.getByText('11 March', { exact: true })).toBeVisible();
  // Yousef sets the status of no one else's entry, and reads no other risk.
  await expect(listedEntry(page, T.testing)).toHaveCount(0);
  const [risk] = (await entriesOf(page.request, 'risks')).filter((e) => e.title === T.hosting);
  expect(risk!.reviewOn).toBe('2027-03-11');
});

test('the managers add an entry, correct it, mark one safe to share outside and set a duplicate aside with its reason', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/risks?show=risks');
  const main = page.getByRole('main');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const form = page.getByRole('dialog', { name: 'A new risk' });
  // Nothing is kept without a name for it.
  await form.getByRole('button', { name: 'Add the risk', exact: true }).click();
  await expect(form.getByText('Say it in a few words first')).toBeVisible();
  await form.getByRole('textbox', { name: 'What could go wrong?' }).fill('Testers are not trained in time.');
  // The first few of our people are in sight, and the rest are a press away.
  await form.getByRole('button', { name: 'Someone else', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Yousef Karim', exact: true }).click();
  await expect(form.getByRole('button', { name: 'Yousef Karim', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await form.getByRole('button', { name: 'More about it', exact: true }).click();
  await form.getByRole('textbox', { name: 'What we’ll do about it' }).fill('Book the training sessions with the client this month.');
  await form.getByRole('button', { name: 'Add the risk', exact: true }).click();
  // Confirmed when saved, numbered next, and open beside the list with a way back.
  await expect(main.getByText('R7 added', { exact: true })).toBeVisible();
  await expect(form).toHaveCount(0);
  await expect(main.getByText('Risk R7, raised today', { exact: true })).toBeVisible();
  await expect(main.getByText('Yousef Karim, owner', { exact: true })).toBeVisible();
  await expect(inHand(page, '7 entries, 4 need attention')).toBeVisible();

  await main.getByRole('button', { name: 'Correct', exact: true }).click();
  const correct = page.getByRole('dialog', { name: 'Correct the risk' });
  await correct.getByRole('textbox', { name: 'What could go wrong?' }).fill('Testers are not trained before user acceptance testing.');
  await correct.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(correct).toHaveCount(0);
  const corrected = listedEntry(page, 'Testers are not trained before user acceptance testing.');
  await expect(corrected).toBeVisible();
  await main.getByRole('button', { name: 'Set aside', exact: true }).click();
  const reason = page.getByRole('dialog', { name: 'Set it aside' });
  await reason.getByRole('textbox', { name: 'Why' }).fill('A duplicate of the integration risk.');
  await reason.getByRole('button', { name: 'Set it aside', exact: true }).click();
  // It leaves the list and its count.
  await expect(corrected).toHaveCount(0);
  await expect(inHand(page, '6 entries, 4 need attention')).toBeVisible();

  // The Annex A risk is marked safe to share outside: the project manager's export of only those entries holds it alone.
  await listedEntry(page, T.annex).click();
  await expect(main.getByText(/^Risk R2, raised /)).toBeVisible();
  await main.getByRole('button', { name: 'Correct', exact: true }).click();
  // Correcting shows every field at once.
  await correct.getByRole('group', { name: 'Who can see it' }).getByRole('button', { name: 'Safe to share outside', exact: true }).click();
  await correct.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(correct).toHaveCount(0);
  await expect(main.getByText('Safe to share outside the team', { exact: true })).toBeVisible();

  // Someone else changes the same words, and another thing, while the panel is open: what theirs says now is under the field, and
  // the manager's own take its place once that was seen. What the manager didn't touch stays as they left it.
  type Said = { response: string | null; earlySign: string | null };
  const stands = async () => (await trpc<{ entries: (Entry & { fields: Said })[] }>(page.request, 'registers.entries', { projectId: DEMO.project, view: 'risks' }, 'query')).entries.find((e) => e.title === T.annex)!;
  const change = async (fields: Partial<Said>) => {
    const { id: entryId, version } = await stands();
    await trpc(page.request, 'registers.change', { entryId, version, fields }, 'mutation');
  };
  const { response, earlySign } = (await stands()).fields;
  const [mine, theirs, sign] = ['Agree the scope line by line with the client.', 'Ask the client for Annex A by Sunday.', 'The client asks for something the agreement doesn’t name.'];
  await main.getByRole('button', { name: 'Correct', exact: true }).click();
  const field = correct.getByRole('textbox', { name: 'What we’ll do about it' });
  await field.fill(mine);
  await change({ response: theirs, earlySign: sign });
  await correct.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(correct.getByRole('alert')).toContainText('Someone changed “What we’ll do about it” while you were writing.');
  await expect(correct.getByText(`Now: ${theirs}`, { exact: true })).toBeVisible();
  await expect(field).toHaveValue(mine);
  await expect(correct.getByRole('textbox', { name: 'The first sign of it' })).toHaveValue(sign);
  await correct.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(correct).toHaveCount(0);
  expect((await stands()).fields).toMatchObject({ response: mine, earlySign: sign });
  await change({ response, earlySign });
});

test('an open issue is decided from its page: the decision opens on its page beside the issue, and the same one opens again while it is open', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/plan/risks?view=raid&filter=issues');
  await listedEntry(page, T.booking).click();
  const decide = page.getByRole('main').getByRole('button', { name: 'Decide this issue', exact: true });
  await decide.click();
  const main = page.getByRole('main');
  await expect(asked(page, T.booking)).toBeVisible();
  await expect(page).toHaveURL(/\/run\/decisions\/[0-9a-f-]{36}$/);
  const id = page.url().split('/').pop()!;
  // The issue sits beside the question, as the issue log holds it; its options come from the managers or Deputy, never from code.
  const settles = main.getByRole('list', { name: 'The issue it settles' });
  await expect(settles.getByRole('link', { name: T.booking })).toBeVisible();
  await expect(settles).toContainText('Open in the issue log');
  await expect(main.getByText(/Worded by Almodeer/)).toHaveCount(0);
  await expect(main.getByRole('button', { name: 'Ask Deputy for options', exact: true })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Write an option', exact: true })).toBeVisible();

  // While it is open, deciding the issue again opens the same decision.
  await page.goto('/plan/risks?view=raid&filter=issues');
  await listedEntry(page, T.booking).click();
  await decide.click();
  await expect(page).toHaveURL(new RegExp(`/run/decisions/${id}$`));
  await expect(asked(page, T.booking)).toBeVisible();

  // A question that is still open can be deleted; the issue stays open in its log, to be decided when the managers choose.
  await more(page, 'Delete the question');
  await page.getByRole('dialog', { name: 'Delete the question?' }).getByRole('button', { name: 'Delete the question', exact: true }).click();
  await expectPage(page, 'Decisions');
  const log = await trpc<{ decisions: { id: string }[] }>(page.request, 'decisions.list', { projectId: DEMO.project }, 'query');
  expect(log.decisions.some((d) => d.id === id)).toBe(false);
});

test('R10: the risk register exports to Excel, Word and PDF in English and Arabic, the documents with the 5 by 5 map, and only the safe entries when the project manager asks', async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, '/plan/risks?show=risks');
  const file = (format: 'Excel' | 'Word' | 'PDF', language: 'English' | 'Arabic', safe = false) => exportFromPanel(page, page.getByRole('main').getByRole('button', { name: 'Export', exact: true }), format, language, safe);
  const excel = await file('Excel', 'English');
  expect(excel.name).toBe('QPP Risk register 2027-03-10 EN.xlsx');
  expect(excel.bytes.subarray(0, 2).toString()).toBe('PK');
  expect(sheetWords(excel.bytes)).toContain(T.hosting);
  const arabic = await file('Excel', 'Arabic');
  expect(arabic.name).toBe('QPP سجل المخاطر 2027-03-10 AR.xlsx');
  for (const language of ['English', 'Arabic'] as const) {
    const word = await file('Word', language);
    expect(word.bytes.subarray(0, 2).toString()).toBe('PK');
    // The 5 by 5 map is in the document, drawn as the app draws it.
    expect(zipEntry(word.bytes, 'word/document.xml')).toContain('<w:drawing>');
    const pdf = await file('PDF', language);
    expect(pdf.bytes.subarray(0, 5).toString()).toBe('%PDF-');
  }
  const safe = await file('Excel', 'English', true);
  const words = sheetWords(safe.bytes);
  expect(words).toContain(T.annex);
  expect(words).not.toContain(T.hosting);
  // The stakeholder register is never safe to share outside, so it offers no such choice.
  await page.goto('/plan/stakeholders');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Stakeholder register' });
  await expect(sheet.getByRole('button', { name: 'Download', exact: true })).toBeVisible();
  await expect(sheet.getByText('Only entries safe to share outside')).toHaveCount(0);
  await page.keyboard.press('Escape');
  // Nor do the responsibility matrix and the quality checklist, whose rows nothing marks safe to share outside.
  await page.goto('/plan/scope');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const checklist = page.getByRole('dialog', { name: 'Export the deliverables' });
  await expect(checklist.getByRole('button', { name: 'Excel', exact: true })).toBeVisible();
  await expect(checklist.getByText('Only entries safe to share outside')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.goto('/plan/team?view=responsibilities');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const parts = page.getByRole('dialog', { name: /^Responsibility matrix/ });
  await expect(parts.getByRole('button', { name: 'Download', exact: true })).toBeVisible();
  await expect(parts.getByText('Only entries safe to share outside')).toHaveCount(0);
  await page.keyboard.press('Escape');
});

test('Undo after giving a deliverable another milestone puts the one it had back', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await ensureReading(page.request);
  await confirmFacts(page.request);
  await page.goto('/plan/scope');
  const deliverable = async () => {
    await page.getByRole('main').getByRole('list', { name: 'The deliverables' }).getByRole('button', { name: 'Production release', exact: true }).click();
    return page.getByRole('dialog', { name: 'Production release' });
  };
  /** Gives it a milestone of the plan by its name. */
  const give = async (panel: Locator, name: string) => {
    await panel.getByRole('button', { name: /^(Change|Link to a milestone)$/ }).click();
    await panel.getByRole('button', { name: /^Its milestone: / }).click();
    await page.getByRole('menuitemradio', { name }).click();
    await panel.getByRole('button', { name: 'Link it', exact: true }).click();
    await expect(panel).toHaveCount(0);
  };
  const said = page.getByRole('main').getByText('One milestone linked', { exact: true });
  const [first, second] = ['Solution design accepted', 'Integration complete'];
  await give(await deliverable(), first);
  await expect(said).toBeVisible();
  let panel = await deliverable();
  await expect(panel.getByText(first)).toBeVisible();
  await give(panel, second);
  panel = await deliverable();
  await expect(panel.getByText(second)).toBeVisible();
  await page.keyboard.press('Escape');
  await said.locator('xpath=ancestor::*[.//button][1]').getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(said).toHaveCount(0);
  panel = await deliverable();
  await expect(panel.getByText(first)).toBeVisible();
  // As it was, for the journeys after this one.
  await panel.getByRole('button', { name: 'Change', exact: true }).click();
  await panel.getByRole('button', { name: 'Take the link off' }).click();
  await expect(page.getByRole('main').getByText('The link is off', { exact: true })).toBeVisible();
});

test('S2 and R11: each role is offered only the register pages and views that hold an entry it may read', async ({ page }) => {
  test.setTimeout(180_000);
  // A register's page is offered once its entries are known to hold one the person may read, so the list is read
  // once the pages this role is offered have come.
  const planPages = async (offered: readonly string[] = []) => {
    await mainNav(page).getByRole('link', { name: 'Plan', exact: true }).click();
    await expectPage(page, 'Plan');
    for (const name of offered) await expect(plansPages(page).getByRole('link', { name, exact: true })).toBeVisible();
    return plansPageNames(page);
  };
  await switchTo(page, 'layla', '/today');
  /** Whoever has a stake is a view of People, which stands beside the team only where there is somebody or a message for them to read. */
  const stakeholders = async () => {
    await page.goto('/plan/team');
    await expectPage(page, 'People');
    await expect(viewOf(page, 'Stakeholders')).toBeVisible();
  };
  /** The lessons are a view of Decisions, for whoever reads one of them. */
  const lessons = async () => {
    await page.goto('/run/decisions');
    await expectPage(page, 'Decisions');
    await expect(viewOf(page, 'Lessons')).toBeVisible();
  };
  const all = ['Scope and quality', 'Risks', 'People'];
  expect(await planPages(all)).toEqual(expect.arrayContaining(all));
  await stakeholders();
  await lessons();

  // Yousef owns a risk and a dependency, is named in the lesson and the stand-up, and holds R on two deliverables.
  await switchTo(page, 'yousef', '/today');
  const yousef = await planPages(['Risks', 'People']);
  expect(yousef).toEqual(expect.arrayContaining(['Risks', 'People']));
  expect(yousef).not.toContain('Scope and quality');
  await stakeholders();
  await lessons();
  await page.goto('/plan/stakeholders');
  // He reads no stakeholder row (decision E37): the page holds the communication plan alone, and only his messages.
  await expect(heading(page, /^One message goes out\s*with your name$/)).toBeVisible();
  await expect(page.getByText('How to deal with each person')).toHaveCount(0);
  await expect(row(page, T.standup)).toBeVisible();
  await expect(row(page, T.report)).toHaveCount(0);
  await page.goto('/plan/risks?view=raid&filter=dependencies');
  await expect(inHand(page, '1 entry, 1 needs attention')).toBeVisible();
  await expect(listedEntry(page, T.interface, 'Past their date')).toBeVisible();
  await expect(page.getByRole('group', { name: 'What to show' }).getByRole('button', { name: 'Issues', exact: true })).toHaveCount(0);
  // He reads the whole matrix, and gives no letter.
  await page.goto('/plan/team?view=responsibilities');
  await expectPage(page, 'People');
  const design = page.getByRole('list', { name: 'Responsibilities' }).getByRole('listitem').filter({ hasText: 'Solution design document' });
  await design.getByRole('button', { name: /^Solution design document/ }).click();
  await expect(design).toContainText(/Does the work\s*Yousef\sKarim/);
  await expect(page.getByRole('button', { name: /^Change|^Choose/ })).toHaveCount(0);

  // Omar, the sponsor, reads every confirmed entry, read-only, and the stakeholders through the shared view.
  await switchTo(page, 'omar', '/today');
  const omar = await planPages(all);
  expect(omar).toEqual(expect.arrayContaining(all));
  await stakeholders();
  await lessons();
  await page.goto('/plan/stakeholders');
  // No assessment and no rating of our side reaches the sponsor: Hana is listed without a place, and nobody's silence is counted.
  const people = page.getByRole('list', { name: 'Who has a stake in it' });
  await expect(people.getByRole('listitem').filter({ hasText: 'Salma Rahman' })).toContainText('Manage closely');
  await expect(people.getByRole('listitem').filter({ hasText: 'Hana Aziz' })).toHaveText(/^HA\s*Hana\sAziz\s*·\s*PMO analyst$/);
  for (const words of ['Managers only', 'Since their last word']) await expect(page.getByText(words), words).toHaveCount(0);
  await page.goto('/plan/risks?show=risks');
  await expect(inHand(page, '6 entries, 4 need attention')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add', exact: true })).toHaveCount(0);
  await listedEntry(page, T.testing).click();
  await expect(page.getByRole('main').getByText(/^Risk R1, raised /)).toBeVisible();
  for (const name of ['Correct', 'Set aside', 'Still likely']) await expect(page.getByRole('button', { name, exact: true }), name).toHaveCount(0);

  // Clients, vendors and the owner without a project role are offered no register page, and an address says only that it isn't here or isn't shared, with the way back to Plan.
  for (const who of ['salma', 'rami', 'faris'] as const) {
    await switchTo(page, who, '/today');
    const pages = await planPages();
    for (const name of ['Scope and quality', 'Risks']) expect(pages, who).not.toContain(name);
    // The owner has no Run at all.
    if (who !== 'faris') await page.goto('/run/commitments');
    if (who !== 'faris') await expectPage(page, 'Commitments', who);
    await expect(mainNav(page).getByRole('link', { name: /^(Decisions|Lessons)$/ }), who).toHaveCount(0);
    // People is the team alone for them, so it has no other views.
    await page.goto('/plan/team');
    await expectPage(page, 'People', who);
    await expect(page.getByRole('main').getByRole('group', { name: 'Views', exact: true }), who).toHaveCount(0);
    await page.goto('/plan/risks');
    const main = page.getByRole('main');
    await expect(main.getByText('This isn’t here, or it isn’t shared with you.'), who).toBeVisible();
    await expect(main.getByRole('link', { name: 'Plan', exact: true }), who).toHaveAttribute('href', '/plan');
    await expect(main.getByRole('list'), who).toHaveCount(0);
    for (const at of ['/plan/scope', '/plan/scope?view=benefits', '/plan/scope/changes/01a2309e-0000-7000-8000-00000000dead', '/plan/stakeholders', '/plan/stakeholders/table']) {
      await page.goto(at);
      await expect(notShared(page), `${who} at ${at}`).toBeVisible();
    }
    // A page that only managers ever have says so, as it gives nothing away.
    await page.goto('/plan/scope/benefits/import');
    await expect(managersOnly(page), who).toBeVisible();
    expect(await entriesOf(page.request, 'raid'), who).toEqual([]);
  }
});

test('on a phone, the list is a page and so is each entry, and the one control over the list says which of it is shown', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await switchTo(page, 'layla', '/today');
  await mainNav(page).getByRole('link', { name: 'Plan', exact: true }).click();
  await pageIn(plansPages(page), 'Risks').click();
  await expect(heading(page, 'Risks')).toBeVisible();
  // What it holds and the first entries fit the first screen, and no entry is open.
  await expect(inHand(page, '12 entries, 7 need attention')).toBeInViewport();
  await expect(listedEntry(page, T.interface, 'Past their date')).toBeInViewport();
  await expect(shownBy(page)).toBeInViewport();
  await show(page, 'Issues');
  await expect(shownBy(page)).toHaveText('Issues');
  await expect(page).toHaveURL(/show=issues/);
  await expect(inHand(page, '1 entry, none needs attention')).toBeVisible();
  // An entry takes the page, and the way back gives the list as it was.
  await listedEntry(page, T.booking).click();
  await expect(heading(page, T.booking)).toBeVisible();
  await expect(heading(page, 'Risks')).toHaveCount(0);
  await page.goBack();
  await expect(inHand(page, '1 entry, none needs attention')).toBeVisible();
  // The keyboard is back on the entry it came from.
  await expect(listedEntry(page, T.booking)).toBeFocused();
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

test('an entry’s page, the full table, the map and the panels pass the accessibility checks in both languages and appearances, and Arabic reads right to left', async ({ browser }) => {
  test.setTimeout(240_000);
  await inEveryLook(browser, '/plan/risks', async (page, m) => {
    const p = m.registerPages;
    const w = riskPageWords(m === ar ? 'ar' : 'en', '2027-03-10');
    // What it holds is said in the app's own words, in the person's language.
    await expect(inHand(page, w.inHand(12, 7))).toBeVisible();
    await listedEntry(page, T.hosting).click();
    await expect(page.getByRole('group', { name: w.stands }).getByRole('button', { name: p.tap.stillLikely })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('main').getByRole('button', { name: w.export, exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: p.exports.download })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await page.getByRole('main').getByRole('button', { name: w.add, exact: true }).click();
    await expect(page.getByRole('dialog', { name: w.panel.title.risk })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: w.table, exact: true }).click();
    await expect(page.getByRole('table', { name: w.log.title })).toBeVisible();
    await expectAccessible(page);
    await page.goto('/plan/risks/table?as=map');
    await expect(page.getByText(w.mapSaid(5, 3), { exact: true })).toBeVisible();
    await expectAccessible(page);
    if (m === ar) {
      expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');
      await page.goto('/plan/stakeholders?view=communication');
      await expect(heading(page, /^لا رسالة مخططة\s*لطرف واحد$/)).toBeVisible();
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
