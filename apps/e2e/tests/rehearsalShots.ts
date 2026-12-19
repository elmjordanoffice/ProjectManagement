import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, trpc, USERS } from './helpers';
import { ensureRehearsalRecords, rehearseQpp } from './rehearsal-fixture';
import { failAnswer, rewriteAnswer } from './shot-states';

/**
 * The screenshot matrix's shots of the rehearsal room (docs/foresight.md section 7), into
 * docs/design-review/phase-4b/after: QPP rehearsed with Deputy's HAND-WRITTEN ways (apps/e2e/fixtures/
 * demo-rehearsal.ts) in the language of the shot, labelled as such on the page; its ways answered;
 * the signs Almodeer found shown; "Try it in the time machine" opening the time machine's new scenario with
 * the way's change set, the hosting approval seven weeks late as the lesson says; an earlier rehearsal,
 * read-only; a new project in Starting up never rehearsed, with the room's empty state, Today's offer and
 * Starting up's readiness item; and the room's error state. Each QPP shot rehearses afresh, so the latest
 * rehearsal is in the shot's language and answered as the shot needs.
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

const title = (page: Page, ar: boolean) => expect(page.getByRole('heading', { level: 1, name: ar ? 'غرفة التمرين' : 'Rehearsal room' })).toBeVisible();
const ways = async (page: Page, ar: boolean) => {
  await title(page, ar);
  await expect(page.getByTestId('rehearsal-way')).toHaveCount(4, { timeout: 20_000 });
};

export function rehearsalShots(): RehearsalShot[] {
  return [
    {
      name: 'rehearsal-ways',
      signedIn: true,
      path: async (request, ar) => {
        await fresh(request, ar);
        return ROOM;
      },
      ready: ways,
    },
    {
      name: 'rehearsal-answered',
      signedIn: true,
      path: async (request, ar) => {
        await answerAll(request, await fresh(request, ar), ar);
        return ROOM;
      },
      ready: async (page, ar) => {
        await ways(page, ar);
        await expect(page.getByTestId('rehearsal-answer')).toHaveCount(4);
        await page.getByTestId('rehearsal-way').nth(2).scrollIntoViewIfNeeded();
      },
    },
    {
      // "Try it in the time machine" on the hosting way: the time machine's new scenario with the way's name and its change set, not yet kept.
      name: 'rehearsal-try-scenario',
      signedIn: true,
      path: async (request, ar) => {
        await fresh(request, ar);
        return ROOM;
      },
      ready: async (page, ar) => {
        await ways(page, ar);
        await page.getByTestId('rehearsal-way').nth(1).getByRole('button', { name: ar ? 'تجربته في آلة الزمن' : 'Try it in the time machine', exact: true }).click();
        // The approval arrives seven weeks after it is needed, as the earlier project's lesson says it did.
        await expect(page).toHaveURL(/\/plan\/what-if\/new\?.*&on=2027-05-03&/);
        await expect(page.getByTestId('scenario-sentence').first()).toBeVisible();
        // The server's figures have replaced the app's: the answer is no longer busy.
        await expect(page.getByTestId('scenario-answer').first()).toHaveAttribute('aria-busy', 'false');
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
        await ways(page, ar);
        await page.getByRole('button', { name: ar ? /^عرض المؤشرات/ : /^Show the \d+ signs$/ }).click();
        await page.getByTestId('rehearsal-sign').first().scrollIntoViewIfNeeded();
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
        await ways(page, ar);
        await expect(page.getByText(ar ? 'تمرين سابق: للقراءة فقط.' : 'An earlier rehearsal: read-only.')).toBeVisible();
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
        await title(page, ar);
        await expect(page.getByTestId('rehearsal-deputy-working')).toBeVisible();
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
        await title(page, ar);
        await expect(page.getByTestId('rehearsal-deputy-failed')).toBeVisible();
      },
    },
    {
      name: 'rehearsal-error',
      signedIn: true,
      path: ROOM,
      before: (page) => failAnswer(page, 'rehearsal.get'),
      ready: async (page, ar) => {
        await expect(page.getByRole('alert').getByText(ar ? /^تعذّر تحميل غرفة التمرين/ : /^The rehearsal room couldn’t load/)).toBeVisible({ timeout: 20_000 });
      },
    },
    {
      name: 'rehearsal-never',
      signedIn: true,
      project: newProject,
      path: ROOM,
      ready: async (page, ar) => {
        await title(page, ar);
        await expect(page.getByText(ar ? /^لم يُجرَ التمرين بعد/ : /^Not rehearsed yet/)).toBeVisible();
      },
    },
    {
      name: 'rehearsal-today-offer',
      signedIn: true,
      project: newProject,
      path: '/today',
      ready: async (page) => {
        await expect(page.getByTestId('rehearsal-offer')).toBeVisible();
        // Today's sentence above, then the offer whole above the tab bar: the offer at the screen's middle.
        await page.getByTestId('rehearsal-offer').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    {
      name: 'rehearsal-stages',
      signedIn: true,
      project: newProject,
      path: '/report/stages',
      ready: async (page, ar) => {
        const item = page.getByRole('listitem').filter({ hasText: ar ? 'التمرين على ما قد يُخفق المشروع' : 'Rehearse how the project could fail' });
        await expect(item).toBeVisible();
        await item.scrollIntoViewIfNeeded();
      },
    },
  ];
}
