import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { dayWords, rehearsalPageWords, stagesPageWords, whatIfPageWords } from '@almodeer/i18n';
import { DEMO, spareOnToday, trpc, USERS, whole } from './helpers';
import { ensureRehearsalRecords, rehearseQpp } from './rehearsal-fixture';
import { anyCount, DAY, localeOf, notLoaded, phoneSized, todayReady, toTop, within } from './shot-page';
import { failAnswer, rewriteAnswer } from './shot-states';

/**
 * The screenshot matrix's shots of the rehearsal room (docs/foresight.md section 7): QPP rehearsed with
 * Deputy's HAND-WRITTEN ways (apps/e2e/fixtures/demo-rehearsal.ts) in the language of the shot, labelled
 * as such on the page; its ways answered; every sign in the records under them; how the ways are chosen;
 * "Open in What if…" opening the change of a way, the hosting approval seven weeks late as the lesson
 * says; an earlier rehearsal, read-only; a new project in Starting up never rehearsed, with the room's
 * first day, Today's offer and Starting up's item; and the room when it can't be read. Each QPP shot
 * rehearses afresh, so the latest rehearsal is in the shot's language and answered as the shot needs.
 * While Deputy joins the signs, when it could not, and when the room could not load, are reached on the
 * page's way to the server (shot-states.ts), as a run with hand-written answers finishes at once.
 */
export interface RehearsalShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext, ar: boolean) => Promise<string>);
  as?: keyof typeof USERS;
  project?: (request: APIRequestContext) => Promise<string>;
  /** Before the page opens: the answers it gets on its way to the server. */
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** The latest rehearsal as the room's answer carries it, with Deputy still working or stopped, its ways not yet there. */
const deputyIs = (page: Page, state: 'waiting' | 'failed') =>
  rewriteAnswer(page, 'rehearsal.get', (data) => {
    const room = data as { rehearsal: Record<string, unknown> | null };
    return { ...room, rehearsal: room.rehearsal && { ...room.rehearsal, waysState: state, ways: [], kept: null, dropped: null, handWritten: false } };
  });

const ROOM = '/plan/rehearsal';
const NEW_CODE = 'RHB';

type Room = { rehearsal: { ways: { id: string }[] } };

/** A fresh rehearsal of QPP in the shot's language, as Layla. */
async function fresh(request: APIRequestContext, ar: boolean): Promise<string> {
  await ensureRehearsalRecords(request);
  return rehearseQpp(request, ar ? 'ar' : 'en');
}

/** Answers the four ways of a rehearsal as section 7.4 lets the managers. */
async function answerAll(request: APIRequestContext, rehearsalId: string, ar: boolean): Promise<void> {
  const room = await trpc<Room>(request, 'rehearsal.get', { projectId: DEMO.project, rehearsalId }, 'query');
  const [a, b, c, d] = room.rehearsal.ways;
  const language = ar ? 'ar' : 'en';
  await trpc(request, 'rehearsal.answer', { itemId: a!.id, answer: 'risk', language }, 'mutation');
  await trpc(request, 'rehearsal.answer', { itemId: b!.id, answer: 'tried', language }, 'mutation');
  await trpc(request, 'rehearsal.answer', { itemId: c!.id, answer: 'covered', reason: ar ? 'يسأل الخطر R1 العميل عن الموعد الذي يسري.' : 'R1 already asks the client which date governs.', language }, 'mutation');
  await trpc(request, 'rehearsal.answer', { itemId: d!.id, answer: 'not_likely', reason: ar ? 'لا عطلة رسمية قبل التشغيل هذا العام.' : 'No public holiday falls before go-live this year.', language }, 'mutation');
}

/** A new project in Starting up, made once by Maha Qasim with Layla as its project manager, never rehearsed. */
async function newProject(request: APIRequestContext): Promise<string> {
  const projects = await trpc<{ id: string; code: string | null }[]>(request, 'projects.list', undefined, 'query');
  const found = projects.find((p) => p.code === NEW_CODE);
  if (found) return found.id;
  const maha = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.maha.email } });
  expect(maha.ok()).toBe(true);
  const { members } = await trpc<{ members: { userId: string; email: string }[] }>(request, 'organisation.members', undefined, 'query');
  const layla = members.find((m) => m.email === USERS.layla.email)!.userId;
  const created = await trpc<{ projectId: string }>(
    request,
    'newProject.create',
    { name: 'Harbour clinic booking', code: NEW_CODE, client: null, ourParty: null, startsOn: null, finishesOn: null, template: 'blank', approach: 'step_by_step', managerId: layla, clientPart: 'our_side', people: [], language: 'en' },
    'mutation',
  );
  const back = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  expect(back.ok()).toBe(true);
  return created.projectId;
}

/** The words of the room. */
const roomWords = (ar: boolean) => rehearsalPageWords(localeOf(ar), DAY);

/** The room says first how it stands, and nothing on it is on its way. */
async function room(page: Page, ar: boolean) {
  // A new contract's ways are worked out from the whole plan as the room first opens, and until then it has no heading.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
  await whole(page, roomWords(ar).title);
}

/** What is asked about: a line each, which its name opens. */
const asked = (page: Page) => page.getByRole('main').getByRole('listitem').getByRole('heading', { level: 2 }).getByRole('button');

/** The room with its four ways. */
async function ways(page: Page, ar: boolean) {
  await room(page, ar);
  await expect(asked(page)).toHaveCount(4, { timeout: 20_000 });
}

export function rehearsalShots(): RehearsalShot[] {
  return [
    {
      name: 'rehearsal-ways',
      signedIn: true,
      path: async (request, ar) => {
        await fresh(request, ar);
        return ROOM;
      },
      ready: async (page, ar) => {
        await ways(page, ar);
        // None has been answered. A phone leaves it to the first one, which stands open with every answer still to choose.
        if (!phoneSized(page)) await expect(page.getByText(roomWords(ar).noneYet, { exact: true })).toBeVisible();
        await expect(page.getByRole('group', { name: roomWords(ar).yours, exact: true }).getByRole('button')).toHaveCount(4);
        await expect(asked(page).first()).toHaveAttribute('aria-expanded', 'true');
      },
    },
    {
      name: 'rehearsal-chosen',
      signedIn: true,
      path: async (request, ar) => {
        await fresh(request, ar);
        return ROOM;
      },
      ready: async (page, ar) => {
        const { more } = roomWords(ar).ways;
        await ways(page, ar);
        await page.getByRole('button', { name: more, exact: true }).click();
        await expect(page.getByRole('dialog', { name: more })).toBeVisible();
      },
    },
    {
      // Each of the four answers given once, and one of them open to say what was answered.
      name: 'rehearsal-answered',
      signedIn: true,
      path: async (request, ar) => {
        await answerAll(request, await fresh(request, ar), ar);
        return ROOM;
      },
      ready: async (page, ar) => {
        const w = roomWords(ar);
        await ways(page, ar);
        await expect(page.getByText(w.allAnswered, { exact: true })).toBeVisible();
        const covered = asked(page).nth(2);
        await covered.click();
        await expect(covered).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByRole('main').getByRole('button', { name: w.changing, exact: true })).toBeVisible();
      },
    },
    {
      // "Open in What if…" on the hosting way: the approval arriving late as a change to the plan, not kept yet.
      name: 'rehearsal-try-scenario',
      signedIn: true,
      path: async (request, ar) => {
        await fresh(request, ar);
        return ROOM;
      },
      ready: async (page, ar) => {
        const w = whatIfPageWords(localeOf(ar), DAY);
        await ways(page, ar);
        const hosting = page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2 }) }).nth(1);
        await hosting.getByRole('heading', { level: 2 }).getByRole('button').click();
        await hosting.getByRole('button', { name: new RegExp(`^${within(roomWords(ar).answers.tried.words).source}`) }).click();
        // The approval arrives seven weeks after it is needed, as the earlier project's lesson says it did.
        await expect(page).toHaveURL(/\/plan\/what-if\/new\?.*&on=2027-05-03&/);
        await whole(page, w.name);
        // The server's figures have replaced the app's: the answer is no longer busy.
        await expect(page.getByRole('main').locator('[aria-busy="false"]').first()).toBeVisible();
        await expect(page.getByRole('main').locator('[aria-busy="true"]')).toHaveCount(0);
        await expect(page.getByRole('button', { name: w.bar.keep, exact: true })).toBeEnabled();
      },
    },
    {
      name: 'rehearsal-signs',
      signedIn: true,
      path: async (request, ar) => {
        await fresh(request, ar);
        return ROOM;
      },
      ready: async (page, ar) => {
        const w = roomWords(ar);
        await ways(page, ar);
        await page.getByRole('button', { name: anyCount((n) => w.showSigns(n)) }).click();
        const signs = page.getByRole('main').locator('#signs');
        await expect(signs.getByRole('heading', { name: w.signs, exact: true })).toBeVisible();
        await expect(signs.getByRole('listitem').first()).toBeVisible();
        await toTop(signs);
        await page.mouse.move(0, 0);
      },
    },
    {
      name: 'rehearsal-earlier',
      signedIn: true,
      path: async (request, ar) => {
        const earlier = await fresh(request, ar);
        await answerAll(request, earlier, ar);
        await rehearseQpp(request, ar ? 'ar' : 'en');
        return `${ROOM}/${earlier}`;
      },
      ready: async (page, ar) => {
        const w = roomWords(ar);
        await ways(page, ar);
        await expect(page.getByRole('link', { name: w.ways.latest, exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: w.changing, exact: true })).toHaveCount(0);
      },
    },
    {
      name: 'rehearsal-deputy-working',
      signedIn: true,
      path: async (request, ar) => {
        await fresh(request, ar);
        return ROOM;
      },
      before: (page) => deputyIs(page, 'waiting'),
      ready: async (page, ar) => {
        await room(page, ar);
        await expect(page.getByRole('main').getByRole('status').filter({ hasText: roomWords(ar).deputy.waiting })).toBeVisible();
      },
    },
    {
      name: 'rehearsal-deputy-failed',
      signedIn: true,
      path: async (request, ar) => {
        await fresh(request, ar);
        return ROOM;
      },
      before: (page) => deputyIs(page, 'failed'),
      ready: async (page, ar) => {
        await room(page, ar);
        await expect(page.getByRole('main').getByRole('alert').filter({ hasText: roomWords(ar).deputy.failed })).toBeVisible();
      },
    },
    { name: 'rehearsal-error', signedIn: true, path: ROOM, before: (page) => failAnswer(page, 'rehearsal.get'), ready: (page, ar) => notLoaded(page.getByRole('main'), ar) },
    {
      // A new project with no contract and no Schedule: what a rehearsal reads, and that there is none of it yet.
      name: 'rehearsal-never',
      signedIn: true,
      project: newProject,
      path: ROOM,
      ready: async (page, ar) => {
        const w = roomWords(ar);
        await room(page, ar);
        await expect(page.getByRole('link', { name: w.addContract, exact: true })).toBeVisible();
        await expect(page.getByRole('list', { name: w.reads.title }).getByRole('listitem')).toHaveCount(3);
      },
    },
    {
      // Today offers the rehearsal with what else there is to do when there is time.
      name: 'rehearsal-today-offer',
      signedIn: true,
      project: newProject,
      path: '/today',
      ready: async (page, ar) => {
        await todayReady(page, ar);
        const offer = spareOnToday(page, within(dayWords(localeOf(ar), DAY).laterOf('rehearse', 1)));
        await expect(offer).toBeVisible();
        await offer.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    {
      name: 'rehearsal-stages',
      signedIn: true,
      project: newProject,
      path: '/report/stages',
      ready: async (page, ar) => {
        const item = page.getByRole('listitem').filter({ hasText: stagesPageWords(localeOf(ar)).todo.rehearsalHeld });
        await expect(item).toBeVisible();
        await item.scrollIntoViewIfNeeded();
      },
    },
  ];
}
