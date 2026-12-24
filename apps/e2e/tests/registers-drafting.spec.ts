import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { DEMO, USERS, answerPoints, confirmRegisters, expectAccessible, exportFrom, heading, preparePlanSet, searchField, setLanguage, sheetWords, signInAs, spareOnToday, startRegisters, trpc, tile } from './helpers';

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
const APPROVAL = 'The client’s written approval of the hosting company.';
/** The comment journey R3 adds: new evidence, which Deputy's hand-written answer turns into two changes to the dependency. */
const CHASING = 'Layla Haddad is chasing the client’s written approval of the hosting company; Bayan Hosting is ready to build the environment once it arrives.';
const CRITERIA_REASON = 'The client signs each deliverable off on the acceptance form the scope statement sets out.';
/** What Deputy drafted from the seed's evidence (fixtures/demo-registers.ts): an issue from Dana's check-in, and a dependency from Yousef's comment. */
const BOOKING = 'The booking flow needs a further design round with the clinicians.';
const INTERFACE = 'The interface specification of the hospital information system.';
/** Dana's check-in of 4 March 2027, as seeded: the issue drafted from it keeps none of its words. */
const DANA_NOTE = 'The booking flow needs another round with the clinicians.';
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

/** The gap checks on Plan's home, with every group shown: the home lists the first three and says how many more there are. */
async function gapChecks(page: Page): Promise<Locator> {
  await page.goto('/plan');
  const things = page.getByTestId('plan-things');
  // The list is named by what it holds, the kinds of gap and the records they are in.
  await expect(things.getByRole('list', { name: /^\d+ kinds? of gap in \d+ records?$/ })).toBeVisible();
  const more = things.getByRole('button', { name: /^Show \d+ more$/ });
  if ((await more.count()) > 0) await more.click();
  return things;
}

/** Opens the dismissed checks, which wait behind their count on Plan's home. */
async function openDismissed(things: Locator) {
  const toggle = things.getByRole('button', { name: /^Dismissed · \d+$/ });
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  await expect(things.getByRole('list', { name: 'Dismissed' })).toBeVisible();
}

/** Dismisses the checks of a group with one reason, leaving out the lines named in `keep`. */
async function dismiss(page: Page, things: Locator, line: string, reason: string, keep: RegExp[] = []) {
  await things.getByRole('button', { name: new RegExp(`^Dismiss( all)?: ${line.replace(/[.]/g, '\\.')}$`) }).click();
  const sheet = page.getByRole('dialog', { name: /^Dismiss (this check|these checks)$/ });
  await expect(sheet).toBeVisible();
  for (const k of keep) await sheet.getByRole('checkbox', { name: k }).click();
  // A reason is asked for: without one nothing is dismissed.
  await sheet.getByRole('button', { name: /^Dismiss( all)?$/ }).click();
  await expect(sheet.getByText('Write the reason, in up to 500 characters.')).toBeVisible();
  await sheet.getByLabel('Why it needs no fix').fill(reason);
  await sheet.getByRole('button', { name: /^Dismiss( all)?$/ }).click();
  await expect(sheet).toBeHidden();
}

test('R2: gap checks run on confirmed entries only, group on Plan’s home, and keep a dismissal’s reason, shown again when the check comes back', async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await startRegisters(page.request);

  // Drafted assumptions count for nothing until they are confirmed.
  let things = await gapChecks(page);
  await expect(things.getByText(/^\d+ assumptions are past their verify-by date/)).toHaveCount(0);
  await expect(things.getByText(`No date is set to verify the assumption “${ANNEX}”`)).toHaveCount(0);

  // Confirmed, the one whose verify-by date has passed and the one with no date are one grouped line. The
  // third rests on work that is done, so it is asked whether it held instead of being called late.
  await confirmRegisters(page.request, ['assumptions']);
  things = await gapChecks(page);
  const two = '2 assumptions are past their verify-by date or have none, 1 of them past it.';
  const held = `The work that rests on this assumption is done. Did it hold? “${SPONSOR}”`;
  await expect(things.getByText(two)).toBeVisible();
  await expect(things.getByText(held)).toBeVisible();
  await things.getByRole('button', { name: 'Show the 2 assumptions' }).click();
  await expect(things.getByText(`No date is set to verify the assumption “${ANNEX}”`)).toBeVisible();

  // Verifying the sponsor assumption answers its question, and the other two stay.
  const sponsor = (await entries(page.request, 'assumptions')).find((e) => e.title === SPONSOR)!;
  await trpc(page.request, 'registers.setStatus', { entryId: sponsor.id, version: sponsor.version, status: 'confirmed', reviewed: false, reviewOn: null, note: null }, 'mutation');
  things = await gapChecks(page);
  await expect(things.getByText(two)).toBeVisible();
  await expect(things.getByText(held)).toHaveCount(0);

  // The Annex A check is dismissed with a reason, which shows under Dismissed; the other stays open.
  await dismiss(page, things, two, ANNEX_REASON, [/^The assumption “Test environments/]);
  await expect(page.getByText('1 check dismissed.')).toBeVisible();
  await expect(things.getByText(new RegExp(`^The assumption “${ENVIRONMENTS.replace('.', '\\.')}” was to be verified by .+, and it is still open\\.$`))).toBeVisible();
  await openDismissed(things);
  const dismissed = things.getByRole('list', { name: 'Dismissed' });
  const annex = dismissed.getByRole('listitem').filter({ hasText: `No date is set to verify the assumption “${ANNEX}”` });
  await expect(annex).toContainText(new RegExp(`Dismissed by Layla Haddad on .+: ${ANNEX_REASON.replace('.', '\\.')}`));

  // When the facts change (the assumption gets a verify-by date, and it has passed), the check comes back showing that reason.
  const annexEntry = (await entries(page.request, 'assumptions')).find((e) => e.title === ANNEX)!;
  await correct(page.request, annexEntry, { confirmBy: '2027-03-05' });
  things = await gapChecks(page);
  await expect(things.getByText('2 assumptions are past their verify-by date.')).toBeVisible();
  await things.getByRole('button', { name: 'Show the 2 assumptions' }).click();
  await expect(things.getByText(new RegExp(`^Dismissed before, by Layla Haddad on .+: ${ANNEX_REASON.replace('.', '\\.')}$`))).toBeVisible();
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
  await expect(page.getByText('The check is open again.')).toBeVisible();
  await expect(kept).toHaveCount(4);
});

test('R3: the managers confirm a draft Deputy wrote, apply a change it proposes, and a change read before the entry moved on is refused', async ({ page }) => {
  test.setTimeout(120_000);
  await signInAs(page, USERS.layla.email, null);
  await setLanguage(page.request, 'en');
  await startRegisters(page.request);

  // Deputy's dependency waits under "Drafts to confirm", said to be Deputy's hand-written test answer; its sheet confirms it.
  await page.goto('/plan/risks?view=raid&filter=dependencies');
  const drafts = page.getByRole('list', { name: 'Drafts to confirm' });
  const draft = drafts.getByRole('button', { name: new RegExp(`^${APPROVAL}`) });
  await expect(draft).toContainText('Drafted by Deputy · Hand-written test answer');
  await draft.click();
  const sheet = page.getByRole('dialog', { name: APPROVAL });
  await expect(sheet.getByText('Draft', { exact: true })).toBeVisible();
  await sheet.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Confirmed.').filter({ visible: true })).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(drafts.getByRole('button', { name: new RegExp(`^${APPROVAL}`) })).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Dependency log' }).getByRole('button', { name: new RegExp(APPROVAL) })).toBeVisible();

  // Layla's comment on the hosting task is new evidence: opening Run asks Deputy once, and its answer
  // proposes two changes to the confirmed dependency, each waiting for a manager, neither written into it.
  type Plan = { tasks: { id: string; name: string }[] };
  const task = (await trpc<Plan>(page.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((x) => x.name === 'Production environment ready')!;
  await trpc(page.request, 'tasks.addComment', { taskId: task.id, body: CHASING, files: [] }, 'mutation');
  await page.goto('/run');
  type State = { visible: boolean; proposals: number; deputy: { running: boolean } };
  await expect.poll(async () => (await trpc<State>(page.request, 'drafting.state', { projectId: DEMO.project }, 'query')).proposals, { timeout: 60_000, intervals: [500] }).toBe(2);

  // Today's "drafts to confirm" counts the two changes with the drafts, and opens Plan's home at its
  // drafts, where each register's drafts open it and the proposed changes are listed themselves.
  await page.goto('/today');
  await spareOnToday(page, /^\d+ drafts to confirm$/).click();
  await expect(page).toHaveURL(/\/plan\?focus=drafts-to-confirm$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Drafts to confirm' })).toBeInViewport();
  await expect(page.getByRole('list', { name: 'Changes proposed' }).getByRole('button')).toHaveCount(2);
  await expectAccessible(page);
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
  await expect(one).toContainText('From Dana Yassin’s check-in, 4 March');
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
  await expect(page.getByRole('dialog', { name: BOOKING })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('list', { name: 'Drafts to confirm' }).getByRole('button', { name: new RegExp(`^${escape(BOOKING)}`) })).toBeVisible();

  await page.goto('/plan/risks?view=raid&filter=dependencies');
  const proposed = page.getByRole('list', { name: 'Changes proposed' }).getByRole('button');
  await expect(proposed).toHaveCount(2);
  const owner = proposed.filter({ hasText: 'Layla Haddad is chasing the approval' });
  await expect(owner).toContainText('Proposed by Deputy · Hand-written test answer');
  await expect(proposed.filter({ hasText: 'The comment names Bayan Hosting as the company waiting for the approval.' })).toContainText('Proposed by Deputy · Hand-written test answer');

  // The change beside the entry as it reads now, in words; applying it changes the entry.
  await owner.click();
  const change = page.getByRole('dialog', { name: new RegExp(`${APPROVAL}$`) });
  await expect(change.getByRole('heading', { name: 'Owner' })).toBeVisible();
  await expect(change.getByText('No owner', { exact: true })).toBeVisible();
  await expect(change.getByText('Layla Haddad', { exact: true })).toBeVisible();
  await change.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.getByText('Applied.').filter({ visible: true })).toHaveCount(1);

  // The other was read before that change, so it is out of date in place of its reason, and applying it changes nothing.
  await expect(proposed).toHaveCount(1);
  await expect(proposed).toContainText('Out of date: the entry changed after this was proposed.');
  await expect(proposed).not.toContainText('names Bayan Hosting');
  await proposed.click();
  const stale = page.getByRole('dialog', { name: new RegExp(`${APPROVAL}$`) });
  await expect(stale.getByText('Out of date: the entry changed after this was proposed.')).toBeVisible();
  await expect(stale.getByRole('heading', { name: 'What is needed' })).toBeVisible();
  await expect(stale.getByText('The client’s written approval of Bayan Hosting as the hosting company.')).toBeVisible();
  await stale.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(stale).toBeHidden();
  await expect(page.getByText('Out of date: the entry changed after this was proposed.', { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(page.getByRole('list', { name: 'Changes proposed' })).toHaveCount(0);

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
  await page.getByRole('list', { name: 'Drafts to confirm' }).getByRole('button', { name: new RegExp(`^${escape(BOOKING)}`) }).click();
  const draft = page.getByRole('dialog', { name: BOOKING });
  await draft.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Confirmed.').filter({ visible: true })).toHaveCount(1);
  await page.keyboard.press('Escape');
  const issueRow = page.getByRole('list', { name: 'Issue log' }).getByRole('button', { name: new RegExp(escape(BOOKING)) });
  await issueRow.click();
  const managed = page.getByRole('dialog', { name: new RegExp(`${escape(BOOKING)}$`) });
  await expect(managed).toContainText('Dana Yassin');
  await expect(managed.getByText(/^From a check-in by Dana Yassin on /)).toBeVisible();
  await page.keyboard.press('Escape');

  // Omar, the sponsor, opens it and reads neither the check-in nor its words.
  await page.context().clearCookies();
  await signInAs(page, USERS.omar.email, null);
  await setLanguage(page.request, 'en');
  await page.goto('/plan/risks?view=raid&filter=issues');
  await page.getByRole('button', { name: new RegExp(escape(BOOKING)) }).first().click();
  const sponsor = page.getByRole('dialog', { name: new RegExp(`${escape(BOOKING)}$`) });
  await expect(sponsor).toContainText('Dana Yassin');
  await expect(sponsor.getByText(/From a check-in/)).toHaveCount(0);
  await expect(sponsor).not.toContainText(DANA_NOTE.slice(0, -1));
  await expect(sponsor).not.toContainText('another round');
  await expect(sponsor).not.toContainText(/at risk|will miss/i);
  await page.keyboard.press('Escape');

  // Layla confirms the interface specification, which Deputy drafted from Yousef's comment: needed by
  // 25 January 2027, it is past its date, and Today counts it among the entries past their date.
  await page.context().clearCookies();
  await signInAs(page, USERS.layla.email, null);
  await page.goto('/plan/risks?view=raid&filter=dependencies');
  await page.getByRole('list', { name: 'Drafts to confirm' }).getByRole('button', { name: new RegExp(`^${escape(INTERFACE)}`) }).click();
  await page.getByRole('dialog', { name: INTERFACE }).getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Confirmed.').filter({ visible: true })).toHaveCount(1);
  await page.keyboard.press('Escape');
  const late = page.getByRole('list', { name: 'Dependency log' }).getByRole('button', { name: new RegExp(escape(INTERFACE)) });
  await expect(late).toContainText('Needed by 25 Jan 2027');
  await expect(late).toContainText('Late');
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
  // The page has no tile left for it, so it stands with what else needs her: pressed, it comes to the front.
  const others = tile(page, '2 more things need you');
  await others.getByRole('button', { name: `Show it first: ${INTERFACE}`, exact: true }).click();
  await expect(others.getByRole('heading', { level: 3, name: INTERFACE })).toBeVisible();
  await expect(others).toContainText('A dependency is past its date. Its date was 25 January');
  await others.getByRole('button', { name: 'Open the dependency', exact: true }).click();
  await expect(page).toHaveURL(/\/plan\/risks\?view=raid&filter=dependencies/);
  await expect(page.getByRole('dialog', { name: INTERFACE })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('list', { name: 'Dependency log' }).getByRole('button', { name: new RegExp(escape(INTERFACE)) })).toContainText('Late');

  // A duplicate of the hosting approval, confirmed by mistake, is set aside with its reason: it leaves the
  // dependency log, the RAID log, their sentences and visuals, and the export.
  const sentence = '2 dependencies still waiting, 1 past its date.';
  const answer = (text: string) => page.getByRole('heading', { level: 2, name: text });
  await expect(answer(sentence)).toBeVisible();
  const [approval] = (await entries(page.request, 'dependencies')).filter((e) => e.title === APPROVAL);
  const duplicate = `${APPROVAL.slice(0, -1)}, again.`;
  await trpc(
    page.request,
    'registers.create',
    { projectId: DEMO.project, kind: 'dependency', entry: { title: duplicate, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' }, fields: approval!.fields },
    'mutation',
  );
  await page.reload();
  await expect(answer('3 dependencies still waiting, 1 past its date.')).toBeVisible();
  await page.getByRole('list', { name: 'Dependency log' }).getByRole('button', { name: new RegExp(`^${escape(duplicate)}`) }).click();
  await page.getByRole('dialog', { name: new RegExp(`${escape(duplicate)}$`) }).getByRole('button', { name: 'Set aside', exact: true }).click();
  const reason = page.getByRole('dialog', { name: 'Set this entry aside' });
  await reason.getByRole('textbox', { name: 'Reason' }).fill('A duplicate of the hosting approval.');
  await reason.getByRole('button', { name: 'Set aside', exact: true }).click();
  await expect(page.getByText('Set aside.').filter({ visible: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: new RegExp(`^${escape(duplicate)}`) })).toHaveCount(0);
  await expect(answer(sentence)).toBeVisible();
  await expect(page.locator(`[aria-label^="${sentence}"]`).first()).toBeVisible();
  const file = sheetWords((await exportFrom(page, 'Excel', 'English')).bytes);
  expect(file).toContain(INTERFACE);
  expect(file).not.toContain(duplicate);
  await page.goto('/plan/risks?view=raid');
  await expect(page.getByRole('button', { name: new RegExp(`^${escape(INTERFACE)}`) }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(`^${escape(duplicate)}`) })).toHaveCount(0);
  expect(sheetWords((await exportFrom(page, 'Excel', 'English')).bytes)).not.toContain(duplicate);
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
  const approvedVersion = new RegExp(`^Version ${approved.number}\\b`);

  await page.goto('/plan/plans/risks');
  await expect(heading(page, 'Risk register')).toBeVisible();
  await expect(page.getByText(/^Edited in the risk register: this plan is composed from its confirmed entries/)).toBeVisible();
  await expect(page.getByTestId('frozen-copy')).toHaveText(/^Approved on .+: a copy of the register as it was then$/);
  await expect(page.getByText(oldResponse)).toBeVisible();
  // Its editor, "Start a new version" and "Draft again" are the register's now.
  await expect(page.getByRole('button', { name: /^Edit: / })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start a new version' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Draft again' })).toHaveCount(0);

  // Layla edits the hosting risk in its register: opening the plan composes a new draft, and says what changed.
  const hosting = (await entries(page.request, 'risks')).find((e) => e.title === HOSTING_RISK)!;
  await correct(page.request, hosting, { response: newResponse });
  await page.reload();
  const changed = page.getByTestId('changed-since-approval');
  await expect(changed).toContainText('Changed since approval. Approving again keeps a new copy.');
  await expect(changed.getByRole('listitem')).toHaveText([`Changed: ${HOSTING_RISK}`]);
  await expect(page.getByText(newResponse)).toBeVisible();

  // The approved version still reads as it was approved, and says the register has moved on.
  await page.getByRole('link', { name: approvedVersion }).click();
  await expect(page.getByText(`You are looking at version ${approved.number}.`)).toBeVisible();
  await expect(page.getByText(oldResponse)).toBeVisible();
  await expect(page.getByText(newResponse)).toHaveCount(0);
  await expect(changed.getByRole('listitem')).toHaveText([`Changed: ${HOSTING_RISK}`]);
  await page.getByRole('button', { name: 'Back to the current version' }).click();

  // The second opinion and the approval work as for any plan.
  await page.getByRole('button', { name: /^(Ask for a second opinion|Ask again)$/ }).click();
  await expect(page.getByText('Reviewing the plan').first()).toBeVisible();
  await expect(page.getByText('Reviewing the plan')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.getByRole('heading', { level: 3, name: 'Deputy’s points' })).toBeVisible();
  await expect.poll(async () => (await planOf(page.request, 'risks')).review?.status, { timeout: 60_000, intervals: [500] }).toBe('succeeded');
  // R7's risk has no owner yet, so the check that names it is adjusted with a reason rather than accepted.
  await answerPoints(page.request, (await planOf(page.request, 'risks')).points);
  await page.reload();
  await expect(page.getByText('Every point is answered.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Approve the risk register' });
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('You approved the risk register.')).toBeVisible();
  await expect(changed).toHaveCount(0);
  await expect(page.getByTestId('frozen-copy')).toBeVisible();
  await page.getByRole('link', { name: approvedVersion }).click();
  await expect(page.getByText('Replaced', { exact: true })).toBeVisible();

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
  await expect(heading(page, 'Charter and plans')).toBeVisible();
  await expect(page.locator('a[href="/plan/plans/responsibilities"]')).toBeVisible();
  await expect(page.locator('a[href="/plan/plans/stakeholders"]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: 'Stakeholder register' })).toHaveCount(0);
  // The risk register and the communication plan are links to their registers, where Yousef sees their own entries.
  const plans = page.getByRole('main');
  await expect(plans.locator('a[href="/plan/risks"]')).toContainText('Risk register');
  await expect(plans.locator('a[href="/plan/stakeholders?view=communication"]')).toContainText('Communication plan');
  await expect(plans.locator('a[href="/plan/risks"]')).toContainText('This plan is kept live in its register, where you see the entries you own or are named in.');
});
