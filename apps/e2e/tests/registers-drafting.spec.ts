import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, answerPoints, confirmRegisters, drawn, expectAccessible, expectPage, exportFromPanel, heading, listedEntry, preparePlanSet, said, searchField, setLanguage, sheetWords, signInAs, spareOnToday, startRegisters, trpc } from './helpers';

/**
 * Step 3b's drafting, gap checks, memory and the plans drawn from the registers
 * (docs/spaces-and-registers.md section 18.3: R2, R3, R8 and R9; R1's start is in startup.spec.ts, where
 * the registers start before the plan set is drafted from them). Deputy's drafts are HAND-WRITTEN
 * fixtures (fixtures/demo-registers.ts), never a model.
 *
 * It runs after the 1b journeys and the contract's journeys (living.spec.ts), which leave the risks,
 * stakeholders, letters and communication items confirmed and the four plans approved, and after the
 * money journeys (money.spec.ts), whose R7 raises a risk from a decision's consequence.
 */

const ANNEX_RISK = 'Scope disputes because Annex A is missing.';
const HOSTING_RISK = 'The production environment is late because hosting is not approved.';
const SPONSOR = 'The client names its sponsor and single point of contact on time.';
const ENVIRONMENTS = 'Test environments of the hospital information system are available when integration starts.';
const ANNEX = 'Annex A, once found, matches the scope in the agreement.';
const ANNEX_REASON = 'Annex A is being chased through the open question to Qamar.';
/** The same, as a page draws it: "Annex A" stays on one line. */
const ANNEX_REASON_DRAWN = ANNEX_REASON.replace('.', '\\.').replaceAll(' ', '\\s');
const APPROVAL = 'The client’s written approval of the hosting company.';
/** The comment journey R3 adds: new evidence, which Deputy's hand-written answer turns into two changes to the dependency. */
const CHASING = 'Layla Haddad is chasing the client’s written approval of the hosting company; Bayan Hosting is ready to build the environment once it arrives.';
const CRITERIA_REASON = 'The client signs each deliverable off on the acceptance form the scope statement sets out.';
/** What Deputy drafted from the seed's evidence (fixtures/demo-registers.ts): an issue from Dana's check-in, and a dependency from Yousef's comment. */
const BOOKING = 'The booking flow needs a further design round with the clinicians.';
const INTERFACE = 'The interface specification of the hospital information system.';
/** Dana's check-in of 4 March 2027, as seeded: the issue drafted from it keeps none of its words. */
const DANA_NOTE = 'The booking flow needs another round with the clinicians.';

type Entry = {
  id: string;
  title: string;
  description: string | null;
  owner: { id: string } | null;
  named: { id: string }[];
  status: string;
  reviewOn: string | null;
  closedOn: string | null;
  sharing: string;
  fields: Record<string, unknown>;
  version: number;
};
const entries = async (request: APIRequestContext, view: 'risks' | 'assumptions' | 'dependencies') =>
  (await trpc<{ entries: Entry[] }>(request, 'registers.entries', { projectId: DEMO.project, view }, 'query')).entries;

/** Corrects a confirmed entry in its register, as the project manager does there: only the fields given change. */
async function correct(request: APIRequestContext, e: Entry, fields: Record<string, unknown>) {
  await trpc(
    request,
    'registers.correct',
    {
      entryId: e.id,
      version: e.version,
      entry: { title: e.title, description: e.description, ownerPersonId: e.owner?.id ?? null, namedPersonIds: e.named.map((p) => p.id), reviewOn: e.reviewOn, sharing: e.sharing },
      fields: { ...e.fields, ...fields },
      status: e.status,
      closedOn: e.closedOn,
    },
    'mutation',
  );
}

/** Opens a space's home and returns what its call to keep the registers current answered: whether Deputy was asked. */
async function prepareOnOpening(page: Page, path: string): Promise<{ drafted: number; asked: boolean }> {
  const answered = page.waitForResponse((r) => r.url().includes('/trpc/') && decodeURIComponent(r.url()).includes('drafting.prepare'));
  await page.goto(path);
  const response = await answered;
  const procedures = decodeURIComponent(new URL(response.url()).pathname).split('/trpc/')[1]!.split(',');
  const body = (await response.json()) as { result: { data: { json: unknown } } } | { result: { data: { json: unknown } } }[];
  return (Array.isArray(body) ? body : [body])[procedures.indexOf('drafting.prepare')]!.result.data.json as { drafted: number; asked: boolean };
}

/** The gap checks, every group of them, opened from their count on Plan's own page. */
async function gapChecks(page: Page): Promise<Locator> {
  await page.goto('/plan');
  await page.getByRole('main').getByRole('button', { name: /^\d+ gaps?$/ }).click();
  const things = page.getByRole('dialog', { name: 'Gaps to look at' });
  // It says what it holds, the kinds of gap and the records they are in.
  await expect(things.getByText(/^\d+ kinds? of gap in \d+ records?$/)).toBeVisible();
  await expect(things.getByRole('list', { name: 'Gaps to look at' })).toBeVisible();
  return things;
}

/** Opens the dismissed checks, which wait behind their count under the others. */
async function openDismissed(things: Locator) {
  const toggle = things.getByRole('button', { name: /^Dismissed · \d+$/ });
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  await expect(things.getByRole('list', { name: 'Dismissed' })).toBeVisible();
}

/** Dismisses the checks of a group with one reason, leaving out the lines named in `keep`. */
async function dismiss(page: Page, things: Locator, line: string, reason: string, keep: RegExp[] = []) {
  await things.getByRole('button', { name: new RegExp(`^Dismiss( all)?: ${line.replace(/[.]/g, '\\.')}$`) }).click();
  // The reason is asked for in the row itself.
  const why = things.getByRole('textbox', { name: 'Why it needs no fix' });
  await expect(why).toBeVisible();
  for (const k of keep) await things.getByRole('checkbox', { name: k }).click();
  // Without one nothing is dismissed.
  await things.getByRole('button', { name: /^Dismiss( all)?$/ }).click();
  await expect(things.getByText('Write the reason, in up to 500 characters.')).toBeVisible();
  await why.fill(reason);
  await things.getByRole('button', { name: /^Dismiss( all)?$/ }).click();
  await expect(why).toBeHidden();
}

test('R2: gap checks run on confirmed entries only, group on Plan’s own page, and keep a dismissal’s reason, shown again when the check comes back', async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await startRegisters(page.request);

  // Drafted assumptions count for nothing until they are confirmed.
  let things = await gapChecks(page);
  const past = /^\d+ assumptions are past their verify-\u2060?by date/;
  await expect(things.getByText(past)).toHaveCount(0);
  await expect(things.getByText(`No date is set to verify the assumption “${ANNEX}”`)).toHaveCount(0);

  // Confirmed, the one whose verify-by date has passed and the one with no date are one grouped line. The
  // third rests on work that is done, so it is asked whether it held instead of being called late.
  await confirmRegisters(page.request, ['assumptions']);
  things = await gapChecks(page);
  const two = '2 assumptions are past their verify-by date or have none, 1 of them past it.';
  const held = `The work that rests on this assumption is done. Did it hold? “${SPONSOR}”`;
  await expect(things.getByText(past)).toHaveText(drawn(two));
  await expect(things.getByText(held)).toBeVisible();
  await things.getByRole('button', { name: 'Show the 2 assumptions' }).click();
  await expect(things.getByText(`No date is set to verify the assumption “${ANNEX}”`)).toBeVisible();

  // Verifying the sponsor assumption answers its question, and the other two stay.
  const sponsor = (await entries(page.request, 'assumptions')).find((e) => e.title === SPONSOR)!;
  await trpc(page.request, 'registers.setStatus', { entryId: sponsor.id, version: sponsor.version, status: 'confirmed', reviewed: false, reviewOn: null, note: null }, 'mutation');
  things = await gapChecks(page);
  await expect(things.getByText(drawn(two))).toBeVisible();
  await expect(things.getByText(held)).toHaveCount(0);

  // The Annex A check is dismissed with a reason, which shows under Dismissed; the other stays open.
  await dismiss(page, things, two, ANNEX_REASON, [/^The assumption “Test environments/]);
  await expect(page.getByText('1 check dismissed.')).toBeVisible();
  await expect(things.getByText(new RegExp(`^The assumption “${ENVIRONMENTS.replace('.', '\\.')}” was to be verified by .+, and it is still open\\.$`))).toBeVisible();
  await openDismissed(things);
  const dismissed = things.getByRole('list', { name: 'Dismissed' });
  const annex = dismissed.getByRole('listitem').filter({ hasText: `No date is set to verify the assumption “${ANNEX}”` });
  await expect(annex).toContainText(new RegExp(`Dismissed by Layla\\sHaddad on .+: ${ANNEX_REASON_DRAWN}`));

  // When the facts change (the assumption gets a verify-by date, and it has passed), the check comes back showing that reason.
  const annexEntry = (await entries(page.request, 'assumptions')).find((e) => e.title === ANNEX)!;
  await correct(page.request, annexEntry, { confirmBy: '2027-03-05' });
  things = await gapChecks(page);
  await expect(things.getByText(drawn('2 assumptions are past their verify-by date.'))).toBeVisible();
  await things.getByRole('button', { name: 'Show the 2 assumptions' }).click();
  await expect(things.getByText(new RegExp(`^Dismissed before, by Layla\\sHaddad on .+: ${ANNEX_REASON_DRAWN}$`))).toBeVisible();
  // It has left Dismissed, which now holds nothing.
  await expect(things.getByRole('button', { name: /^Dismissed · / })).toHaveCount(0);

  // "Dismiss all" dismisses the checklist's grouped line with one reason, and each deliverable keeps its own dismissal.
  const criteria = '5 deliverables have no acceptance criteria.';
  await expect(things.getByText(criteria)).toBeVisible();
  await dismiss(page, things, criteria, CRITERIA_REASON);
  await expect(page.getByText('5 checks dismissed.')).toBeVisible();
  await openDismissed(things);
  await expect(things.getByText(criteria)).toHaveCount(0);
  const kept = dismissed.getByRole('listitem').filter({ hasText: /^The deliverable “.+” has no acceptance criteria\./ });
  await expect(kept).toHaveCount(5);
  for (let i = 0; i < 5; i++) await expect(kept.nth(i)).toContainText(CRITERIA_REASON);

  // A deliverable's dismissal is reopened on its own.
  await kept.first().getByRole('button', { name: /^Reopen: / }).click();
  await expect(said(page, 'The check is open again.')).toBeVisible();
  await expect(kept).toHaveCount(4);
});

test('R3: the managers confirm a draft Deputy wrote, apply a change it proposes, and a change read before the entry moved on is refused', async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await startRegisters(page.request);

  // Deputy's dependency waits to be confirmed, before everything else in the list, said to be Deputy's hand-written test
  // answer; its own page confirms it, and it is an entry with a number.
  await page.goto('/plan/risks?view=raid&filter=dependencies');
  const draft = listedEntry(page, APPROVAL, 'To confirm');
  await expect(draft).toContainText('A dependency to confirm');
  await draft.click();
  await expect(heading(page, APPROVAL)).toBeVisible();
  await expect(page.getByText('Drafted by Deputy', { exact: true })).toBeVisible();
  await expect(page.getByText(drawn('Hand-written test answer'), { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText(/^Confirmed as D\d+$/)).toBeVisible();
  await expect(draft).toHaveCount(0);
  await expect(listedEntry(page, APPROVAL)).toBeVisible();

  // Layla's comment on the hosting task is new evidence: opening Run asks Deputy once, and its answer
  // proposes two changes to the confirmed dependency, each waiting for a manager, neither written into it.
  type Plan = { tasks: { id: string; name: string }[] };
  const task = (await trpc<Plan>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((x) => x.name === 'Production environment ready')!;
  await trpc(page.request, 'tasks.addComment', { taskId: task.id, body: CHASING, files: [] }, 'mutation');
  await page.goto('/run');
  type State = { visible: boolean; proposals: number; deputy: { running: boolean } };
  await expect.poll(async () => (await trpc<State>(page.request, 'drafting.state', { projectId: DEMO.project }, 'query')).proposals, { timeout: 60_000, intervals: [500] }).toBe(2);

  // Today's "drafts to confirm" counts the two changes with the drafts, and opens Plan's own page with its
  // drafts over it, where each register's drafts open it and the proposed changes are listed themselves.
  await page.goto('/today');
  await spareOnToday(page, /^\d+ drafts to confirm$/).click();
  await expect(page).toHaveURL(/\/plan\?focus=drafts-to-confirm$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Drafts to confirm' })).toBeInViewport();
  await expect(page.getByRole('list', { name: 'Changes proposed' }).getByRole('button')).toHaveCount(2);
  await expectAccessible(page);
  // Closed, they leave Plan's page under them, at its own address.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Drafts to confirm' })).toHaveCount(0);
  await expect(page).toHaveURL(/\/plan$/);
  // Deputy's panel holds each draft of an entry in its own words, and the proposed changes after them.
  await page.getByRole('button', { name: /^Deputy/ }).click();
  const deputy = page.getByRole('complementary', { name: 'Deputy' });
  const work = deputy.getByRole('list', { name: 'Drafted for you' });
  const draftOf = work.getByRole('listitem').filter({ hasText: BOOKING });
  await expect(draftOf).toContainText('An issue');
  const more = deputy.getByRole('button', { name: /^\d+ more$/ });
  if (await more.isVisible()) await more.click();
  const changes = work.getByRole('listitem').filter({ has: page.getByText('2 proposed changes', { exact: true }) });
  await expect(changes).toContainText('A proposed change edits a confirmed entry.');
  await expectAccessible(page);
  const waiting = async () => (await trpc<{ drafts: { title: string }[] }>(page.request, 'registers.drafts', { projectId: DEMO.project }, 'query')).drafts.map((d) => d.title);
  const before = await waiting();

  // One opens in the panel itself: Dana's own words beside it, who owns it, and whose name it goes in under.
  await draftOf.getByRole('button').click();
  const one = page.getByRole('complementary', { name: 'An issue' });
  await expect(one.getByRole('heading', { level: 3, name: BOOKING })).toBeVisible();
  await expect(one).toContainText(drawn('From Dana Yassin’s check-in, 4 March'));
  await expect(one).toContainText(DANA_NOTE);
  await expect(one.getByRole('button', { name: 'Owner: Dana Yassin' })).toBeVisible();
  await expect(one.getByText('Put together from the project’s own records. You record it in your own name.')).toBeVisible();
  await expectAccessible(page);

  // Set aside by a slip, it is put back where it was.
  await one.getByRole('button', { name: 'Set aside' }).click();
  await expect(one.getByRole('button', { name: 'Undo' })).toBeVisible();
  expect(await waiting()).toEqual(before.filter((title) => title !== BOOKING));
  await one.getByRole('button', { name: 'Undo' }).click();
  await expect(one.getByRole('button', { name: 'Record as an issue' })).toBeVisible();
  expect(await waiting()).toEqual(before);

  // Its own page is one press away, where the rest of it is read and changed.
  await one.getByRole('link', { name: 'Open it' }).click();
  await expect(page).toHaveURL(/\/plan\/risks\?view=raid&filter=issues&entry=/);
  await expect(heading(page, BOOKING)).toBeVisible();
  await page.goto('/plan/risks?view=raid&filter=issues');
  await expect(listedEntry(page, BOOKING, 'To confirm')).toBeVisible();

  // The changes stand on the entry itself, each beside what it says now and in Deputy's name; making one changes the entry.
  await page.goto('/plan/risks?view=raid&filter=dependencies');
  await listedEntry(page, APPROVAL).click();
  await expect(page.getByRole('heading', { name: '2 changes are proposed' })).toBeVisible();
  await expect(page.getByText('Proposed by Deputy', { exact: true })).toHaveCount(2);
  const main = page.getByRole('main');
  await expect(main).toContainText('Layla Haddad is chasing the approval');
  await expect(main).toContainText('The comment names Bayan Hosting as the company waiting for the approval.');
  await expect(main).toContainText('The client’s written approval of Bayan Hosting as the hosting company.');
  const { proposals } = await trpc<{ proposals: { id: string; changes: Record<string, unknown> | null }[] }>(page.request, 'registers.proposals', { projectId: DEMO.project }, 'query');
  await page.getByRole('button', { name: 'Make the change: Owner', exact: true }).click();
  await expect(page.getByText('Layla Haddad, owner', { exact: true })).toBeVisible();

  // The other was read before that change, so it says so and can only be left. Made all the same, it is refused, changes
  // nothing and goes.
  await expect(page.getByRole('heading', { name: 'A change is proposed' })).toBeVisible();
  await expect(page.getByText('The entry changed after this was proposed.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Make the change/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Leave it as it is: What is needed', exact: true })).toBeVisible();
  const other = proposals.find((p) => !p.changes || !('owner_person_id' in p.changes))!;
  expect(await trpc<{ outcome: string }>(page.request, 'registers.applyProposal', { proposalId: other.id, reason: null }, 'mutation')).toMatchObject({ outcome: 'stale' });
  await page.reload();
  await expect(page.getByText('Layla Haddad, owner', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^A change is proposed|changes are proposed$/ })).toHaveCount(0);

  type Dependency = { title: string; owner: { name: string } | null; fields: { needed: string | null } };
  const [dependency] = (await trpc<{ entries: Dependency[] }>(page.request, 'registers.entries', { projectId: DEMO.project, view: 'dependencies' }, 'query')).entries.filter((e) => e.title === APPROVAL);
  expect(dependency!.owner?.name).toBe('Layla Haddad');
  expect(dependency!.fields.needed).not.toBe('The client’s written approval of Bayan Hosting as the hosting company.');

  // Opening Run again asks Deputy nothing: no evidence has arrived since that run.
  expect(await prepareOnOpening(page, '/run')).toMatchObject({ asked: false });
});

test('R3: Omar reads the issue drafted from Dana’s check-in without it or its words; the late dependency counts on Today; a duplicate set aside leaves every list and the export', async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');

  // From the seed's evidence Deputy drafted an issue from Dana's check-in, owned by Dana. Layla confirms it;
  // the managers read where it came from.
  await page.goto('/plan/risks?view=raid&filter=issues');
  await listedEntry(page, BOOKING, 'To confirm').click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText(/^Confirmed as I\d+$/)).toBeVisible();
  const main = page.getByRole('main');
  await expect(main.getByText('Dana Yassin, owner', { exact: true })).toBeVisible();
  await expect(main.getByText(drawn('Dana Yassin’s check-in of 4 March 2027'), { exact: true })).toBeVisible();
  const checkIn = main.getByText(/check-\u2060?in/);
  await expect(checkIn.first()).toBeVisible();

  // Omar, the sponsor, opens it and reads neither the check-in nor its words.
  await page.context().clearCookies();
  await signInAs(page, USERS.omar.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/risks?view=raid&filter=issues');
  await listedEntry(page, BOOKING).click();
  await expect(main.getByText('Dana Yassin, owner', { exact: true })).toBeVisible();
  await expect(checkIn).toHaveCount(0);
  await expect(main).not.toContainText(DANA_NOTE.slice(0, -1));
  await expect(main).not.toContainText('another round');
  await expect(main).not.toContainText(/at risk|will miss/i);

  // Layla confirms the interface specification, which Deputy drafted from Yousef's comment: needed by
  // 25 January 2027, it is past its date, and Today counts it among the entries past their date.
  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, null);
  await page.goto('/plan/risks?view=raid&filter=dependencies');
  await listedEntry(page, INTERFACE, 'To confirm').click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText(/^Confirmed as D\d+$/)).toBeVisible();
  const late = listedEntry(page, INTERFACE, 'Past their date');
  await expect(late).toContainText('eeded by 25 January');
  await expect(late.getByRole('img', { name: 'past its date' })).toBeVisible();
  // Yousef wrote the comment it comes from, and owns it.
  const [interfaceEntry] = (await entries(page.request, 'dependencies')).filter((e) => e.title === INTERFACE);
  const { parties } = await trpc<{ parties: { people: { id: string; name: string }[] }[] }>(page.request, 'projects.people', { projectId: DEMO.project }, 'query');
  const yousef = parties.flatMap((p) => p.people).find((p) => p.name === 'Yousef Karim')!;
  await trpc(
    page.request,
    'registers.correct',
    {
      entryId: interfaceEntry!.id,
      version: interfaceEntry!.version,
      entry: { title: INTERFACE, description: interfaceEntry!.description, ownerPersonId: yousef.id, namedPersonIds: [], reviewOn: null, sharing: interfaceEntry!.sharing },
      fields: interfaceEntry!.fields,
      status: interfaceEntry!.status,
      closedOn: null,
    },
    'mutation',
  );
  await page.goto('/today');
  // It has a tile of its own. Where the page has none left for it, it stands with what else needs her: pressed, it comes to the front.
  const about = main.getByTestId(/^tile/).filter({ hasText: INTERFACE });
  await expect(about).toHaveCount(1);
  const behind = about.getByRole('button', { name: `Show it first: ${INTERFACE}`, exact: true });
  if (await behind.isVisible()) {
    await behind.click();
    await expect(about.getByRole('heading', { level: 3, name: INTERFACE })).toBeVisible();
  }
  await expect(about).toContainText('A dependency is past its date');
  await expect(about).toContainText('Its date was 25 January');
  const opens = { name: 'Open the dependency', exact: true };
  await about.getByRole('link', opens).or(about.getByRole('button', opens)).click();
  await expect(page).toHaveURL(/\/plan\/risks\?view=raid&filter=dependencies/);
  // Under its name, the page is headed by how long ago it was needed. It was drafted from a comment, on a day as people write it.
  await expect(heading(page, 'Needed 44 days ago')).toBeVisible();
  await expect(main.getByText(INTERFACE, { exact: true }).first()).toBeVisible();
  await expect(main.getByText(/^A comment on Write the solution design document, \d{1,2}\s\w+\s\d{4}$/)).toBeVisible();
  await expect(late).toBeVisible();

  // A duplicate of the hosting approval, confirmed by mistake, is set aside with its reason: it leaves the
  // list, its count, the full table and the export.
  const count = page.getByText(/^\d+ entries, /);
  const before = (await count.innerText()).trim();
  const many = (words: string) => Number(/^\d+/.exec(words)![0]);
  const [approval] = (await entries(page.request, 'dependencies')).filter((e) => e.title === APPROVAL);
  const duplicate = `${APPROVAL.slice(0, -1)}, again.`;
  await trpc(
    page.request,
    'registers.create',
    { projectId: DEMO.project, kind: 'dependency', entry: { title: duplicate, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' }, fields: approval!.fields },
    'mutation',
  );
  await page.reload();
  await expect(count).toHaveText(new RegExp(`^${many(before) + 1} entries, `));
  await listedEntry(page, duplicate).click();
  await page.getByRole('button', { name: 'Set aside', exact: true }).click();
  const reason = page.getByRole('dialog', { name: 'Set it aside' });
  await reason.getByRole('textbox', { name: 'Why' }).fill('A duplicate of the hosting approval.');
  await reason.getByRole('button', { name: 'Set it aside', exact: true }).click();
  await expect(reason).toBeHidden();
  await expect(listedEntry(page, duplicate)).toHaveCount(0);
  await expect(count).toHaveText(before);
  const file = sheetWords((await exportFromPanel(page, page.getByRole('button', { name: 'Export', exact: true }), 'Excel', 'English')).bytes);
  expect(file).toContain(INTERFACE);
  expect(file).not.toContain(duplicate);
  await page.goto('/plan/risks/table');
  const log = page.getByRole('table', { name: 'Full table' });
  await expect(log.getByRole('row').filter({ hasText: INTERFACE })).toBeVisible();
  await expect(log.getByRole('row').filter({ hasText: duplicate })).toHaveCount(0);
});

/**
 * Opens search and types: returns the hits the server answered with, once it has, so
 * what is missing is missing from the answer and not only from the screen.
 */
async function find(page: Page, words: string): Promise<string> {
  // The shortcut works once the app's shell is up.
  await expect(page.getByRole('button', { name: 'Search' })).toBeVisible();
  await page.keyboard.press('Control+k');
  // The app batches the queries it asks at once into one request, "/trpc/a,b,…", so search may come anywhere in the list.
  const asks = (url: string) => new URL(url).pathname.replace(/^\/trpc\//, '').split(',').includes('search.find');
  const answered = page.waitForResponse((r) => r.url().includes('/trpc/') && asks(r.url()) && decodeURIComponent(r.url()).includes(`"query":"${words}"`));
  await searchField(page).fill(words);
  const response = await answered;
  expect(response.ok()).toBe(true);
  return response.text();
}

/** Search's rows of one kind of result. */
const rows = (page: Page, kind: string) => page.locator(`[id^="palette-${kind}-"]`);

test('R8: project memory finds the risk about Annex A, its issue and the contract’s passages for Layla, an Arabic decision however its hamza and ta marbuta are typed, and only what each person may read', async ({ page }) => {
  await signInAs(page, USERS.layla.email, '/today');
  await setLanguage(page.request, 'en');
  await find(page, 'Annex');
  await expect(rows(page, 'risk').filter({ hasText: ANNEX_RISK })).toHaveCount(1);
  await expect(rows(page, 'issue').filter({ hasText: 'Annex A is missing' })).toHaveCount(1);
  await expect(rows(page, 'passage').first()).toBeVisible();
  await page.keyboard.press('Escape');
  // The decision is found by Layla, who decided it.
  await find(page, 'design review');
  await expect(rows(page, 'decision').filter({ hasText: 'design review' })).toHaveCount(1);
  await page.keyboard.press('Escape');
  // An Arabic decision is found with «الاشعار», typed without the hamza, and with «الاستضافه», its ta marbuta typed as ha (J8).
  const arabic = await trpc<{ id: string }>(
    page.request,
    'decisions.create',
    { projectId: DEMO.project, question: ARABIC_DECISION, context: null, decideBy: null, taskId: null, involved: [], options: [] },
    'mutation',
  );
  for (const typed of ['الاشعار', 'الاستضافه']) {
    await find(page, typed);
    await expect(rows(page, 'decision').filter({ hasText: ARABIC_DECISION })).toHaveCount(1);
    await page.keyboard.press('Escape');
  }
  // The client's request from R6 is found by Layla.
  await find(page, 'trainers');
  await expect(rows(page, 'request')).toHaveCount(1);
  await page.keyboard.press('Escape');

  // Yousef neither owns nor is named in the risk, and reads none of the reading's issues and no change request.
  await signInAs(page, USERS.yousef.email, '/today');
  await setLanguage(page.request, 'en');
  const yousef = await find(page, 'Annex');
  expect(yousef).not.toContain(ANNEX_RISK);
  expect(yousef).not.toContain('"kind":"issue"');
  await expect(rows(page, 'risk')).toHaveCount(0);
  await expect(rows(page, 'issue')).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect(await find(page, 'trainers')).not.toContain('"kind":"request"');
  await expect(rows(page, 'request')).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Rami, the vendor's representative, finds no decision, in either language.
  await signInAs(page, USERS.rami.email, '/today');
  await setLanguage(page.request, 'en');
  for (const typed of ['design review', 'الاستضافه']) {
    expect(await find(page, typed)).not.toContain('"kind":"decision"');
    await expect(rows(page, 'decision')).toHaveCount(0);
    await page.keyboard.press('Escape');
  }

  // The Arabic decision was asked only to be found: Layla deletes it, as an open decision may be.
  await signInAs(page, USERS.layla.email, null);
  const made = await trpc<{ decision: { version: number } }>(page.request, 'decisions.get', { projectId: DEMO.project, id: arabic.id }, 'query');
  await trpc(page.request, 'decisions.remove', { id: arabic.id, version: made.decision.version }, 'mutation');
});

/** A decision asked in Arabic, with the hamza on «الإشعار» and the ta marbuta of «الاستضافة». */
const ARABIC_DECISION = 'متى نرسل الإشعار إلى شركة الاستضافة؟';

type PlanPage = {
  version: { id: string; number: number; status: string; composed: boolean; rowVersion: number; content: { sections: Record<string, { rows?: { cells: Record<string, string> }[] }> } } | null;
  versions: { id: string; status: string }[];
  review: { status: string } | null;
  points: { id: string; rowVersion: number; response: string }[];
};
const planOf = (request: APIRequestContext, kind: string, versionId?: string) =>
  trpc<PlanPage>(request, 'plans.get', { projectId: DEMO.project, kind, ...(versionId ? { versionId } : {}) }, 'query');

test('R9: the risk register is a copy of the register approved as it was; an edit there shows as changed since approval, and approving again keeps a new copy', async ({ page, request }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  const oldResponse = 'Ask for the written approval now and agree a date for it with the client.';
  const newResponse = 'Ask for the written approval this week, and agree its date at the steering committee.';
  // R7 raised and confirmed a risk from a decision's consequence, so the register has moved on since it was approved:
  // it is approved again as it stands (opening it composes the new draft), and this journey starts from a copy equal to it.
  if ((await planOf(page.request, 'risks')).version?.status === 'draft') await preparePlanSet(page.request, { approve: ['risks'] });
  const approved = (await planOf(page.request, 'risks')).version!;
  expect(approved).toMatchObject({ status: 'approved', composed: true });
  const newest = approved.number + 1;
  const versions = page.getByRole('button', { name: /^Versions: / });
  const changed = page.getByRole('list', { name: 'Changed since approval' });

  await page.goto('/plan/plans/risks');
  await expect(heading(page, 'Risk register')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Approved', exact: true })).toBeVisible();
  await expect(page.getByText('It is a copy of the register as it was that day.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the register' })).toHaveAttribute('href', '/plan/risks');
  await expect(page.getByText(oldResponse)).toBeVisible();
  await expect(changed).toHaveCount(0);
  // Its editor, a new version and having it written again are the register's now.
  await expect(page.getByRole('button', { name: /^Change / })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Start version / })).toHaveCount(0);
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Download' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Have it written again' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  // Layla edits the hosting risk in its register: opening the plan composes a new draft, and says what changed.
  const hosting = (await entries(page.request, 'risks')).find((e) => e.title === HOSTING_RISK)!;
  await correct(page.request, hosting, { response: newResponse });
  await page.reload();
  await expect(versions).toHaveAccessibleName(`Versions: Draft, version ${newest}`);
  await expect(page.getByRole('heading', { name: 'Written in its register' })).toBeVisible();
  await expect(page.getByText('Approving again keeps a new copy.')).toBeVisible();
  await expect(changed.getByRole('listitem')).toHaveText([`Changed: \u2068${HOSTING_RISK}\u2069`]);
  await expect(page.getByText(newResponse)).toBeVisible();

  // The approved version still reads as it was approved, and says the register has moved on.
  await versions.click();
  await page.getByRole('menuitemradio', { name: new RegExp(`^Version ${approved.number}, approved `) }).click();
  await expect(page.getByText(`Version ${newest} is a draft. This one stays in force until that is approved.`)).toBeVisible();
  await expect(page.getByText(oldResponse)).toBeVisible();
  await expect(page.getByText(newResponse)).toHaveCount(0);
  await expect(changed.getByRole('listitem')).toHaveText([`Changed: \u2068${HOSTING_RISK}\u2069`]);
  await page.getByRole('button', { name: `See version ${newest}` }).click();
  await expect(page.getByText(newResponse)).toBeVisible();

  // The second opinion and the approval work as for any plan.
  await page.getByRole('button', { name: /^(Ask for a second opinion|Ask again)$/ }).click();
  await expect(page.getByText(/^(No second opinion yet|Something here changed since\.)$/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Deputy is checking it' })).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByRole('button', { name: /^Settle / })).toBeVisible();
  await expect.poll(async () => (await planOf(page.request, 'risks')).review?.status, { timeout: 60_000, intervals: [500] }).toBe('succeeded');
  // R7's risk has no owner yet, so the check that names it is adjusted with a reason rather than accepted.
  await answerPoints(page.request, (await planOf(page.request, 'risks')).points);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Every point is settled' })).toBeVisible();
  await page.getByRole('button', { name: `Approve version ${newest}` }).click();
  const panel = page.getByRole('dialog', { name: `Approve version ${newest}` });
  await expect(panel.getByText('Nothing is sent to the client.')).toBeVisible();
  await panel.getByRole('button', { name: 'Approve it' }).click();
  await expect(page.getByText('Approved. The team and the sponsor can read it').first()).toBeAttached();
  await expect(changed).toHaveCount(0);
  await expect(page.getByText('It is a copy of the register as it was that day.')).toBeVisible();
  await versions.click();
  await page.getByRole('menuitemradio', { name: `Version ${approved.number}, replaced` }).click();
  await expect(page.getByText('A newer version took its place.')).toBeVisible();

  // Omar, the sponsor, reads the composed stakeholder register: no assessment, and no rating of anyone on our side.
  expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.omar.email } })).ok()).toBe(true);
  const shared = await planOf(request, 'stakeholders');
  expect(shared.version).toMatchObject({ status: 'approved', composed: true });
  const rows = shared.version!.content.sections.register!.rows!;
  expect(rows.length).toBeGreaterThan(0);
  for (const r of rows) expect(r.cells).toMatchObject({ needs: '', engagement: '' });
  expect(rows.find((r) => r.cells.name === USERS.omar.name)!.cells.influence).toBe('');
  expect(rows.find((r) => r.cells.name === USERS.hana.name)!.cells.influence).toBe('');

  // Yousef reads every approved version of the matrix, and no version of the three registers that hold other people's entries.
  expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.yousef.email } })).ok()).toBe(true);
  const matrix = await planOf(request, 'responsibilities');
  expect(matrix.version).toMatchObject({ status: 'approved', composed: true });
  for (const kind of ['risks', 'stakeholders', 'communication']) {
    const p = await planOf(request, kind);
    expect(p.version).toBeNull();
    expect(p.versions).toEqual([]);
  }
  await signInAs(page, USERS.yousef.email, '/plan/plans');
  await expectPage(page, 'Charter and plans');
  await expect(page.locator('a[href="/plan/plans/responsibilities"]').first()).toBeVisible();
  await expect(page.locator('a[href="/plan/plans/stakeholders"]')).toHaveCount(0);
  await expect(page.getByText('Stakeholder register', { exact: true })).toHaveCount(0);
  // The risk register and the communication plan are links to their registers, where Yousef sees their own entries.
  const kept = page.getByRole('region', { name: 'Kept in their registers' });
  await expect(kept.getByRole('link', { name: 'Risk register' })).toHaveAttribute('href', '/plan/risks');
  await expect(kept.getByRole('link', { name: 'Communication plan' })).toHaveAttribute('href', '/plan/stakeholders?view=communication');
  await expect(kept.getByText('You see the entries you own or are named in.')).toBeVisible();
});
