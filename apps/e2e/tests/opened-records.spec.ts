import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { commitmentPageWords, en as m, teamPageWords, waitWords, whatIfPageWords } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { newColleague } from './database-clock';
import { DEMO, USERS, presetLook, said, signInAs, trpc } from './helpers';
import { lateReading, leave, type LateReading } from './late-reading';

/**
 * What a press or a link names may be newer than the reading it is looked for in (`src/lib/looked.ts`). A person, an entry of
 * Risks and issues, a change in What if and somebody's promises are each asked for once more, with nothing said meanwhile but
 * that they are on their way. Only that answer says that one isn't here, and Commitments never shows somebody else instead. The
 * file makes the database afresh.
 */

const TODAY = '2027-03-10';
const NEVER = '01a2309e-0000-7000-8000-000000000001';
const VIEWS = [
  { on: 'a desktop', size: { width: 1440, height: 900 } },
  { on: 'a phone', size: { width: 390, height: 844 } },
] as const;

/** Layla, whose device keeps what she read there before somebody else adds to it. */
async function before(browser: Browser, size: { width: number; height: number }, at: string, ...asks: [procedure: string, of?: Record<string, unknown>]): Promise<{ page: Page; reading: LateReading }> {
  const page = await (await browser.newContext({ viewport: size, hasTouch: size.width < 700, reducedMotion: 'reduce' })).newPage();
  await presetLook(page, 'en', 'light');
  const reading = await lateReading(page, ...asks);
  await signInAs(page, USERS.layla.email, at);
  await reading.kept();
  return { page, reading };
}

const onItsWay = (page: Page) => page.getByRole('main').getByTestId('loading').first();
const heads = (page: Page, words: string) => page.getByRole('main').getByRole('heading', { level: 2, name: words });

const addEntry = async (request: APIRequestContext, title: string) =>
  (
    await trpc<{ id: string }>(
      request,
      'registers.create',
      {
        projectId: DEMO.project,
        kind: 'assumption',
        entry: { title, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' },
        fields: { restsOn: null, whoCanConfirm: null, confirmBy: '2027-03-20' },
      },
      'mutation',
    )
  ).id;

const keepChange = async (request: APIRequestContext, words: string) =>
  (await trpc<{ id: string }>(request, 'whatIf.save', { projectId: DEMO.project, id: null, version: null, name: words, changes: [{ kind: 'daysOff', from: '2027-05-16', to: '2027-05-20' }], base: 'plan' }, 'mutation')).id;

test.beforeAll(() => {
  test.setTimeout(300_000);
  resetDatabase();
});

for (const [i, { on, size }] of VIEWS.entries()) {
  test.describe(`on ${on}`, () => {
    test('somebody who joined after the people were read has their panel, which waits for them, and one who isn’t among them closes it with a word', async ({ browser }) => {
      const { page, reading } = await before(browser, size, '/plan/team', 'projects.people');
      const { person } = teamPageWords('en', TODAY);
      const [joined, never] = i ? ['Tala Odeh', 'Samer Issa'] : ['Dina Saab', 'Karim Nader'];
      const panel = (title: string) => page.getByRole('dialog', { name: title });
      const about = (somebody: string) => page.getByRole('main').getByRole('button', { name: waitWords('en', TODAY).about(somebody), exact: true });

      reading.older();
      await page.goto(`/run/commitments?who=${await newColleague(joined)}`);
      reading.hold();
      await about(joined).click();
      await expect(panel(m.team.title)).toBeVisible();
      await reading.waits();
      await expect(said(page, person.gone)).toHaveCount(0);
      reading.now();
      await expect(panel(joined)).toContainText(person.noEmail);
      await expect(said(page, person.gone)).toHaveCount(0);

      // The next one never comes into what the page reads.
      reading.older();
      await page.goto(`/run/commitments?who=${await newColleague(never)}`);
      await about(never).click();
      await expect(said(page, person.gone)).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await leave(page);
    });

    test('an entry that was recorded after the log was read opens from a link to it, and only a fresh log says that one isn’t here', async ({ browser }) => {
      const { page, reading } = await before(browser, size, '/plan/risks?view=raid', 'registers.entries', { view: 'raid' });
      const title = `The list of clinics is final, ${i + 1}`;
      // The log itself isn't the entry: that is open, and says when it is to be checked.
      const entry = page.getByRole('main').getByText(title).and(page.locator(':not(li *)'));
      const id = await addEntry(page.request, title);
      reading.hold();
      await page.goto(`/plan/risks?view=raid&entry=${id}`);
      await reading.waits();
      await expect(onItsWay(page)).toBeVisible();
      await expect(said(page, m.common.notFound)).toHaveCount(0);

      // No answer comes: it may well be here, and can be asked for again.
      reading.fail();
      await expect(page.getByRole('main').getByRole('button', { name: m.common.retry })).toBeVisible();
      await expect(said(page, m.common.notFound)).toHaveCount(0);
      reading.now();
      await page.getByRole('main').getByRole('button', { name: m.common.retry }).click();
      await expect(entry).toBeVisible();
      await expect(page.getByRole('heading', { level: 1, name: '10 days left to check it' })).toBeVisible();

      await page.goto(`/plan/risks?view=raid&entry=${NEVER}`);
      await expect(said(page, m.common.notFound)).toBeVisible();
      await leave(page);
    });

    test('a change that a colleague kept after What if was read opens from a link to it, and only a fresh reading says that one is no longer kept', async ({ browser }) => {
      const w = whatIfPageWords('en', TODAY);
      const { page, reading } = await before(browser, size, '/plan/what-if', 'whatIf.dates');
      const kept = `Everyone is off that week, ${i + 1}`;
      const id = await keepChange(page.request, kept);
      reading.hold();
      await page.goto(`/plan/what-if/${id}`);
      await reading.waits();
      await expect(onItsWay(page)).toBeVisible();
      await expect(said(page, w.gone)).toHaveCount(0);
      reading.now();
      await expect(page.getByRole('main').getByText(kept).first()).toBeVisible();
      await expect(said(page, w.gone)).toHaveCount(0);

      await page.goto(`/plan/what-if/${NEVER}`);
      await expect(said(page, w.gone)).toBeVisible();
      await leave(page);
    });

    test('Commitments shows the person who was asked for and never somebody else, or says that they aren’t here over the list', async ({ browser }) => {
      const w = commitmentPageWords('en', TODAY);
      const { page, reading } = await before(browser, size, '/run/commitments', 'commitments.list');
      const { gone } = teamPageWords('en', TODAY).person;
      const joined = i ? 'Rana Haddad' : 'Sami Aziz';
      const somebody = page.getByRole('main').getByRole('heading', { level: 2 });
      const id = await newColleague(joined);
      reading.hold();
      await page.goto(`/run/commitments?who=${id}`);
      await reading.waits();
      // The page has what it read earlier, and the person isn't in it.
      await expect(page.getByRole('main').getByRole('heading', { level: 1, name: w.title })).toBeVisible();
      await expect(onItsWay(page)).toBeVisible();
      await expect(somebody).toHaveCount(0);
      await expect(said(page, gone)).toHaveCount(0);
      reading.now();
      await expect(heads(page, waitWords('en', TODAY).heads(joined).waitsFor)).toBeVisible();

      for (const locale of ['en', 'ar'] as const) {
        await trpc(page.request, 'me.updatePreferences', { locale }, 'mutation');
        await presetLook(page, locale, 'light');
        await page.goto(`/run/commitments?who=${NEVER}`);
        await expect(said(page, teamPageWords(locale, TODAY).person.gone)).toBeVisible();
        // Under it stands the list, by why each commitment stands where it does.
        await expect(page.getByRole('main').getByText(commitmentPageWords(locale, TODAY).groups.open).first()).toBeVisible();
        await expect(heads(page, waitWords(locale, TODAY).heads(null).waitsFor)).toHaveCount(0);
      }
      await trpc(page.request, 'me.updatePreferences', { locale: 'en' }, 'mutation');
      await leave(page);
    });
  });
}
