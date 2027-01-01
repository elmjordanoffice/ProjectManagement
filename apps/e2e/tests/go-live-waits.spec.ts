import { messages, scheduleWords, unlinkedWords, waitForText, type Locale } from '@almodeer/i18n';
import { expect, test, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { USERS, drawn, presetLook, signInAs, trpc } from './helpers';

/**
 * A go-live that no work leads to yet (docs/reports-and-sponsor.md section 6.3): the contract gives it 30 September, the plan's work
 * ends two months later, and nothing is linked to it. One project, read and mended once in each language, on a fresh database.
 * - Plan, Today, the Schedule, What if, Project health, Report and the project's line in the sidebar give go-live no day but the
 *   contract's, and Report gives the project no status. Each says why, the Schedule once, and the first four offer what to do about it.
 *   No work is said to hold go-live, on the Schedule or in the panel of the last of it.
 * - One press, on Plan or on Today, makes go-live wait for the last of the work. Every page then says when it lands, and there is
 *   a status.
 */

const STONE = 'Service in use';
const WORK = [
  ['Agree the design', 60],
  ['Build the search', 70],
  ['Train the staff', 60],
] as const;
const LAST = WORK.at(-1)![0];

/** What Project health says while nothing leads there (`without`), what a page says of go-live's day where it has one (`lands`), and of the work it rests on (`holds`): neither while nothing leads there, and both after. */
const GIVEN = {
  en: { contract: '30 September', ends: '30 November', without: '1 contract milestone has no work before it yet', lands: /go-live (lands|stays)|(?<!when )go-live will be|stays where it is|on the day the contract asks|on the contract’s date/i, holds: /holds? go-live/i },
  ar: { contract: '30 سبتمبر', ends: '30 نوفمبر', without: 'مَعلَم واحد في العقد لا عمل قبله بعد', lands: /موعد التشغيل \d|فموعد التشغيل|يبقى التشغيل|في الموعد الذي يطلبه العقد|في موعد العقد/, holds: /(تحدد|تحددان) موعد التشغيل/ },
} as const;

let project: { id: string; stone: string; last: string };

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  resetDatabase();
  const page = await browser.newPage();
  await signInAs(page, USERS.layla.email, null);
  const about = { name: 'Pharmacy search', code: 'PHS', client: 'Wadi Ghaim Pharmacies', ourParty: null, startsOn: '2027-03-01', finishesOn: '2027-09-30', template: 'blank', approach: 'step_by_step', managerId: null, clientPart: 'our_side', people: [], language: 'en' };
  const { projectId } = await trpc<{ projectId: string }>(page.request, 'newProject.create', about, 'mutation');
  const add = async (task: object) => (await trpc<{ id: string }>(page.request, 'plan.addTask', { projectId, ...task }, 'mutation')).id;
  const stone = await add({ name: STONE, milestone: true, deadline: '2027-09-30' });
  let before: string | null = null;
  for (const [name, duration] of WORK) {
    const id: string = await add({ name, duration });
    if (before) await trpc(page.request, 'plan.addLink', { predecessorId: before, successorId: id }, 'mutation');
    before = id;
  }
  project = { id: projectId, stone, last: before! };
  await page.close();
});

const open = (page: Page, path: string) => page.goto(`${path}${path.includes('?') ? '&' : '?'}in=${project.id}`);

/** All that the page says, as it is read: without the marks that hold a name or a hyphen together. */
const words = async (page: Page) => (await page.locator('body').innerText()).replace(/[\u2060\u2066-\u2069\u200e\u200f]/g, '').replace(/\s+/g, ' ');

interface Read {
  path: string;
  /** What has to be done before the page says it. */
  first?: (page: Page) => Promise<unknown>;
}

const PAGES = (locale: Locale): Record<'plan' | 'today' | 'planned' | 'schedule' | 'whatIf' | 'health' | 'report', Read> => ({
  plan: { path: '/plan' },
  today: { path: '/today' },
  // The Schedule as it opens, and read from today.
  planned: { path: '/plan/schedule' },
  schedule: { path: '/plan/schedule', first: (page) => page.getByRole('button', { name: scheduleWords(locale, '2027-03-10').reading.today, exact: true }).click() },
  whatIf: { path: '/plan/what-if' },
  health: { path: '/report/health' },
  report: { path: '/report' },
});

async function read(page: Page, { path, first }: Read): Promise<void> {
  await open(page, path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expect(page.getByRole('main').getByTestId('loading')).toHaveCount(0);
  await first?.(page);
}

for (const [locale, presses] of [
  ['en', 'plan'],
  ['ar', 'today'],
] as const) {
  test(`Go-live has no day and the project no status until work leads to it, and then both, in ${locale === 'en' ? 'English' : 'Arabic'}`, async ({ page }) => {
    test.setTimeout(240_000);
    await presetLook(page, locale, 'light');
    await signInAs(page, USERS.layla.email, null);
    // As the project was made, whatever the other language's journey linked.
    const { links } = await trpc<{ links: { id: string; version: number; successorId: string }[] }>(page.request, 'plan.get', { projectId: project.id }, 'query');
    for (const { id, version } of links.filter(({ successorId }) => successorId === project.stone)) await trpc(page.request, 'plan.removeLink', { linkId: id, version }, 'mutation');

    const says = unlinkedWords(locale);
    const { contract, ends, without, lands, holds } = GIVEN[locale];
    const status = messages(locale).reporting.status.words;
    const aStatus = new RegExp([status.on_track, status.at_risk, status.off_track].join('|'), 'i');
    // On an Arabic page the name of the task stands in a mark of its own, or in the page's own isolation.
    const wait = page.getByRole('main').getByRole('button', { name: new RegExp(`^${drawn(waitForText(locale, LAST)).replace(/[\u2068\u2069]/g, '').replace(LAST, `\u2068?${LAST}\u2069?`)}$`) });
    const choose = page.getByRole('main').getByRole('button', { name: drawn(says.act), exact: true });
    const pages = PAGES(locale);

    // While no work leads to it, no page gives go-live a day, and each says why.
    for (const [name, at] of Object.entries(pages) as [keyof typeof pages, Read][]) {
      await read(page, at);
      if (name !== 'report') {
        // Project health counts the milestones of the contract without work, go-live among them.
        const why = name === 'health' ? page.getByRole('main').getByRole('heading', { name: without, exact: true }) : page.getByRole('main').getByText(new RegExp(`^${drawn(says.title)}\\.?$`));
        await expect(why.first(), name).toBeVisible();
        if (name === 'schedule') await expect(why).toHaveCount(1);
        if (name !== 'health') await expect(name === 'schedule' ? choose : wait, name).toBeVisible();
      }
      const said = await words(page);
      expect(said, name).not.toMatch(lands);
      expect(said, name).not.toMatch(holds);
      if (name === 'report') expect(said).not.toMatch(aStatus);
      if (name === 'plan' || name === 'schedule') for (const day of [contract, ends]) expect(said, name).toContain(day);
    }

    const lastOpen = async () => {
      await open(page, `/plan/schedule?task=${project.last}`);
      await expect(page.getByRole('dialog', { name: LAST })).toBeVisible();
    };
    await lastOpen();
    expect(await words(page)).not.toMatch(holds);

    // What comes before it is chosen in the milestone's own panel, which opens where a task is found and says whose it is.
    await read(page, pages.plan);
    await choose.click();
    const panel = page.getByRole('dialog').filter({ hasText: STONE });
    await expect(panel.getByRole('textbox').or(panel.getByRole('searchbox')).or(panel.getByRole('combobox')).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);

    // One press, and it waits for the last of the work.
    await read(page, pages[presses]);
    await wait.click();
    await expect(wait).toHaveCount(0);
    const after = await trpc<{ keyDate: { expected: string; unlinked?: object } }>(page.request, 'plan.get', { projectId: project.id }, 'query');
    expect(after.keyDate).toMatchObject({ expected: '2027-11-30' });
    expect(after.keyDate.unlinked).toBeUndefined();
    for (const name of ['plan', 'schedule'] as const) {
      await read(page, pages[name]);
      await expect(page.getByRole('main').getByText(drawn(says.title)), name).toHaveCount(0);
      await expect.poll(() => words(page), name).toMatch(lands);
      expect(await words(page), name).toContain(ends);
    }
    await lastOpen();
    await expect.poll(() => words(page)).toMatch(holds);
    await read(page, pages.report);
    await expect.poll(() => words(page)).toMatch(aStatus);
  });
}
