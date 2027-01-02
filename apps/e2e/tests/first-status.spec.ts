import { headlines, itWaitsForText, postLaneWords, scheduleWords, slipLateness, unlinkedAllWords, unlinkedItsWords, unlinkedLine, type Locale } from '@almodeer/i18n';
import { expect, test, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { USERS, drawn, presetLook, signInAs, trpc } from './helpers';

/**
 * A project as it is first made (docs/reports-and-sponsor.md sections 6.3 and 9.3, E185), once in each language, each on a project
 * of its own: its contract sets three milestones, its work ends two months after go-live is due, and only go-live has work before it.
 * - It has no status yet. The project manager and the sponsor read why, by when that counts, and what the status becomes; nowhere does it say
 *   that the project is on track.
 * - The two other milestones look on time nowhere: the Schedule and the sponsor's page say that no work leads to them, and Today has
 *   the two as one thing to do. One press links the work that fits one of them, and the other is left to a person.
 * - Once the plan ends in time the project is on track at once, and once it doesn't again, there is no status again.
 */

const NAME = { en: 'Clinic search', ar: 'Clinic search two' } as const;
const GO_LIVE = 'Service in use';
const FITS = 'Solution design accepted';
const NONE = 'First clinics live';
const WORK = [
  ['Solution design', 60],
  ['Build the search', 70],
  ['Train the staff', 60],
] as const;

const SAYS = {
  en: {
    none: /no status (yet|for)/i,
    lands: `${GO_LIVE} lands 61 days after its contract date. If that stays so, the status is Off track from 24 March.`,
    track: /on track/i,
  },
  ar: {
    none: /لا حالة/,
    lands: `يقع موعد ${GO_LIVE} بعد موعد العقد بـ61 يومًا. وإذا بقي الأمر كذلك، تصبح الحالة «خارج المسار» من 24 مارس.`,
    track: /في المسار الصحيح/,
  },
} as const;

/** All that the page says, as it is read: without the marks that hold a name or a hyphen together. */
const words = async (page: Page) => (await page.locator('body').innerText()).replace(/[\u2060\u2066-\u2069\u200e\u200f]/g, '').replace(/\s+/g, ' ');

test.beforeAll(() => {
  test.setTimeout(180_000);
  resetDatabase();
});

for (const locale of ['en', 'ar'] as const satisfies readonly Locale[]) {
  test(`A new project has no status while its go-live lands late, and no milestone without work looks on time, in ${locale === 'en' ? 'English' : 'Arabic'}`, async ({ page, browser }) => {
    test.setTimeout(240_000);
    const { none, lands, track } = SAYS[locale];
    await presetLook(page, locale, 'light');
    await signInAs(page, USERS.layla.email, null);
    const about = { name: NAME[locale], code: locale === 'en' ? 'CSA' : 'CSB', client: 'Wadi Ghaim Pharmacies', ourParty: null, startsOn: '2027-03-01', finishesOn: '2027-09-30', template: 'blank', approach: 'step_by_step', managerId: null, clientPart: 'our_side', people: [], language: locale };
    const { projectId } = await trpc<{ projectId: string }>(page.request, 'newProject.create', about, 'mutation');
    const add = async (task: object) => (await trpc<{ id: string }>(page.request, 'plan.addTask', { projectId, ...task }, 'mutation')).id;
    const taskNow = async (id: string) => (await trpc<{ tasks: { id: string; version: number }[] }>(page.request, 'plan.get', { projectId }, 'query')).tasks.find((task) => task.id === id)!;
    const change = async (id: string, to: object) => trpc(page.request, 'plan.updateTask', { taskId: id, version: (await taskNow(id)).version, ...to }, 'mutation');
    for (const [name, deadline, deadlineSource] of [
      [FITS, '2027-05-20', 'Annex B, M2'],
      [NONE, '2027-07-15', 'Annex B, M3'],
    ] as const) await change(await add({ name, milestone: true, deadline }), { deadlineSource });
    const goLive = await add({ name: GO_LIVE, milestone: true, deadline: '2027-09-30' });
    const work: string[] = [];
    for (const [name, duration] of WORK) work.push(await add({ name, duration }));
    for (const [i, before] of work.entries()) await trpc(page.request, 'plan.addLink', { predecessorId: before, successorId: work[i + 1] ?? goLive }, 'mutation');

    const sponsor = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await presetLook(sponsor, locale, 'light');
    await signInAs(sponsor, USERS.omar.email, null);
    const { id: invited } = await trpc<{ id: string }>(page.request, 'invitations.create', { email: USERS.omar.email, orgRole: 'member', projectId, projectRole: 'sponsor' }, 'mutation');
    await trpc(sponsor.request, 'invitations.accept', { id: invited }, 'mutation');

    // The sponsor's own page names its project itself: they have two, and without one it opens on both.
    const read = async (on: Page, path: string) => {
      await on.goto(`${path}?${path === '/sponsor' ? 'project' : 'in'}=${projectId}`);
      await expect(on.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await expect(on.getByRole('main').getByTestId('loading')).toHaveCount(0);
    };

    // The manager and the sponsor read the same: no status, why, and the day that would bring one.
    for (const [on, path] of [
      [page, '/report'],
      [sponsor, '/sponsor'],
    ] as const) {
      await read(on, path);
      await expect.poll(() => words(on), path).toContain(lands);
      const said = await words(on);
      expect(said, path).toMatch(none);
      expect(said, path).not.toMatch(track);
    }
    const its = unlinkedItsWords(locale);
    expect(await words(sponsor)).toContain(its.title);
    // With two projects their first page is All my projects, which says the same of this one, beside when it lands.
    await sponsor.goto('/sponsor');
    await expect.poll(() => words(sponsor)).toContain(`${NAME[locale]} ${headlines.project.none({ locale, today: '2027-03-10' }).lines[0]!} `);

    // Today has both as one thing, which opens them, and says of neither the project nor a date that it is on track.
    const all = unlinkedAllWords(locale);
    await read(page, '/today');
    await expect.poll(() => words(page)).toContain(unlinkedLine(locale, [FITS, NONE]));
    expect(await words(page)).not.toMatch(track);
    await page.getByRole('main').getByRole('button', { name: drawn(all.act), exact: true }).click();
    const both = page.getByRole('dialog');
    await expect(both).toContainText(FITS);
    await expect(both).toContainText(NONE);
    await page.keyboard.press('Escape');
    await expect(both).toHaveCount(0);

    // The Schedule says it once for both.
    const line = page.getByRole('main').getByTestId('milestones-without-work');
    await read(page, '/plan/schedule');
    await expect(line).toContainText(drawn(unlinkedLine(locale, [FITS, NONE])));

    // One press links the work that fits one of them; for the other a person chooses.
    await line.getByRole('button', { name: drawn(all.act), exact: true }).click();
    const list = page.getByRole('dialog');
    await expect(list.getByRole('button', { name: drawn(its.act), exact: true })).toHaveCount(1);
    const wait = list.getByRole('button', { name: new RegExp(`^${itWaitsForText(locale, WORK[0][0]).replace(/[\u2068\u2069]/g, '').replace(WORK[0][0], `\u2068?${WORK[0][0]}\u2069?`)}$`) });
    await expect(wait).toHaveCount(1);
    await wait.click();
    await expect(wait).toHaveCount(0);
    const plan = await trpc<{ tasks: { name: string; unlinked?: boolean; expected: string | null }[] }>(page.request, 'plan.get', { projectId }, 'query');
    expect(plan.tasks.filter((task) => task.unlinked).map((task) => [task.name, task.expected])).toEqual([[NONE, null]]);
    await read(page, '/plan/schedule');
    await expect(line).toContainText(NONE);
    await expect(line).not.toContainText(FITS);
    await read(page, '/today');
    await expect.poll(() => words(page)).toContain(unlinkedLine(locale, [NONE]).replace(/[\u2066-\u2069]/g, ''));
    await read(page, '/plan/schedule');
    await page.getByRole('button', { name: scheduleWords(locale, '2027-03-10').reading.today, exact: true }).click();
    await expect(line).toContainText(NONE);

    // A plan that ends in time is on track at once, for both; one that doesn't again has no status again.
    await change(work[1]!, { duration: 5 });
    await read(sponsor, '/sponsor');
    await expect.poll(() => words(sponsor)).toMatch(track);
    expect(await words(sponsor)).not.toContain(lands);
    await change(work[1]!, { duration: 70 });
    await read(sponsor, '/sponsor');
    await expect.poll(() => words(sponsor)).toContain(lands);
    expect(await words(sponsor)).not.toMatch(track);
    await sponsor.context().close();
  });
}

/** The page is told that the status last changed two weeks ago; the rest is the server's own answer. */
async function lastChangedOn(page: Page, on: string): Promise<void> {
  await page.route(
    (url) => url.pathname.includes('status.read'),
    async (route) => {
      const response = await route.fetch();
      const at = decodeURIComponent(new URL(route.request().url()).pathname).split('/trpc/')[1]!.split(',').indexOf('status.read');
      const body = (await response.json()) as unknown;
      const answer = (Array.isArray(body) ? body[at] : body) as { result?: { data: { json: { updated: { on: string; at: string } } } } };
      if (answer.result) answer.result.data.json.updated = { on, at: `${on}T06:00:00.000Z` };
      await route.fulfill({ response, json: body });
    },
  );
}

test('Report counts its days from today, not from the day the status last changed, for the project manager and the team', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await presetLook(page, 'en', 'light');
  await signInAs(page, USERS.layla.email, null);
  const { id: projectId } = (await trpc<{ id: string; code: string }[]>(page.request, 'projects.list', undefined, 'query')).find(({ code }) => code === 'QPP')!;
  // The sponsor was to say this two days ago.
  const [omar] = await trpc<{ personId: string }[]>(page.request, 'decisions.sponsors', { projectId }, 'query');
  const question = 'Open the first clinics before the summer';
  const made = await trpc<{ id: string; version: number }>(page.request, 'decisions.create', { projectId, question, context: null, decideBy: '2027-03-08', taskId: null, involved: [], options: [], ask: { personId: omar!.personId, asks: 'approve' } }, 'mutation');
  await trpc(page.request, 'decisions.addressSponsor', { id: made.id, version: made.version, personId: omar!.personId, asks: 'approve', decideBy: '2027-03-08', ask: true }, 'mutation');

  // The sponsor's Report is Stages alone until one is sent to them, and is then the page that the team has.
  const team = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await presetLook(team, 'en', 'light');
  await signInAs(team, USERS.yousef.email, null);
  // From 10 January to 31 August, a quarter is used on 10 March, and two weeks before a fifth was.
  const used = (today: string) => postLaneWords('en', { kind: 'time', start: '2027-01-10', today, due: { on: '2027-08-31' }, lands: { plan: '2027-08-31', pace: null } }).used;
  for (const on of [page, team]) {
    await lastChangedOn(on, '2027-02-24');
    await on.goto(`/report?in=${projectId}`);
    await expect(on.getByRole('main').getByTestId('tile-lead')).toBeVisible();
    await expect.poll(() => words(on)).toContain(used('2027-03-10'));
    expect(await words(on)).not.toContain(used('2027-02-24'));
  }
  await expect(page.getByRole('main').getByText(question).first()).toBeVisible();
  await expect(page.getByRole('main').getByText(drawn(slipLateness('en', 2)), { exact: true })).toBeVisible();
  // An open page may ask for the status again at any moment, which is the server's to answer and not this test's any more.
  for (const on of [page, team]) await on.unrouteAll({ behavior: 'wait' });
  await team.context().close();
});
