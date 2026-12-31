import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { interpolate, sprintPageWords } from '@almodeer/i18n';
import { drawn, trpc, USERS, whole } from './helpers';
import { openStandup } from './ritualShots';
import { DAY, like, localeOf, toTop, wordsOf } from './shot-page';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of the states of work in sprints that Wadi Ghaim refill app on 10 March
 * 2027 does not show (docs/delivery-and-agile.md sections 6.2, 8, 9, 10 and 12): the sprint,
 * the backlog and the releases empty, loading and with too little data, the stand-up with items to answer, the
 * team's with answers, the board past a column's limit, the product owner's Accept and Return (and Return
 * asking why), and a retrospective's notes turned into a task and a lesson.
 *
 * The charts' early states are on projects of their own in Sprints, made by Layla Haddad through the
 * app's routes, each once for the run, fictional and written by us: Kiosk app, before its first sprint
 * (empty); Kiosk app, first sprint (a sprint started with no item, the next one planned, items with no
 * release); Kiosk app, two sprints closed (done per sprint with two sprints closed, a release too early
 * to forecast and one delivered); Kiosk app, nothing done (three sprints closed with nothing done); and Kiosk
 * app, now in continuous flow (the sprints it keeps from before, on Run → Tasks).
 * Laying out and closing their sprints moves the server's pinned day, which each shot sets again before
 * the app opens.
 *
 * The rest are on Wadi Ghaim refill app and change it, through the same routes, in the order the shots
 * are listed: the product owner's answers are shown first, then Reem Khatib returns Lina Farouk's bug,
 * whose stand-up then asks about it; the team's answers are recorded; three cards move into review;
 * and two of Sprint 3's retrospective notes become a task and a lesson. So these shots come last in the
 * matrix, after every other shot of the project.
 */
export interface AgileStateShot {
  name: string;
  signedIn: boolean;
  path: string;
  as: keyof typeof USERS;
  /** Before the app opens, as the project manager: the project the app opens on, set up as the shot needs it. */
  project: (request: APIRequestContext) => Promise<string>;
  /** Before the app opens, on the page itself: such as holding back an answer, so its loading state shows. */
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

type Item = { id: string; name: string; version: number; status: string };
type BacklogPage = { groups: { current: { items: Item[] } | null; next: { items: Item[] } | null; notInSprint: Item[]; done: Item[] } };
type Sprint = { id: string; number: number; version: number; state: string; startsOn: string; endsOn: string };

/** Signs the request context in as someone, as the development sign-in does. */
async function signIn(request: APIRequestContext, who: keyof typeof USERS): Promise<void> {
  expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS[who].email } })).ok()).toBe(true);
}

async function projectId(request: APIRequestContext, code: string): Promise<string | null> {
  return (await trpc<{ id: string; code: string }[]>(request, 'projects.list', undefined, 'query')).find((p) => p.code === code)?.id ?? null;
}

/** A project in Sprints, made by Layla Haddad unless it is there already; `made` is whether it was made now. */
async function kiosk(request: APIRequestContext, code: string, name: string): Promise<{ id: string; made: boolean }> {
  const known = await projectId(request, code);
  if (known) return { id: known, made: false };
  const made = await trpc<{ projectId: string }>(
    request,
    'newProject.create',
    { name, code, client: 'Wadi Ghaim Pharmacies', ourParty: null, startsOn: '2027-03-14', finishesOn: '2027-07-29', template: 'sprints', approach: 'sprints', managerId: null, clientPart: 'our_side', people: [], language: 'en' },
    'mutation',
  );
  return { id: made.projectId, made: true };
}

const items = async (request: APIRequestContext, id: string): Promise<Item[]> => {
  const g = (await trpc<BacklogPage>(request, 'backlog.page', { projectId: id }, 'query')).groups;
  return [...(g.current?.items ?? []), ...(g.next?.items ?? []), ...g.notInSprint, ...g.done];
};
const item = async (request: APIRequestContext, id: string, name: string): Promise<Item> => (await items(request, id)).find((i) => i.name === name)!;

/** Adds a story with its estimate, and its release when given, at the top of "Not in a sprint". */
async function story(request: APIRequestContext, id: string, name: string, points: number, releaseId?: string): Promise<void> {
  const added = await trpc<{ id: string; version: number }>(request, 'backlog.add', { projectId: id, kind: 'story', name, parentId: null, criteria: [] }, 'mutation');
  const estimated = await trpc<{ version: number }>(request, 'backlog.estimate', { projectId: id, taskId: added.id, version: added.version, estimate: points }, 'mutation');
  if (releaseId) await trpc(request, 'backlog.setRelease', { projectId: id, taskId: added.id, version: estimated.version, releaseId }, 'mutation');
}

const sprint = (request: APIRequestContext, id: string, number: number) => trpc<{ sprint: Sprint }>(request, 'sprints.one', { projectId: id, number }, 'query').then((r) => r.sprint);

async function plan(request: APIRequestContext, id: string, name: string, number: number): Promise<void> {
  const it = await item(request, id, name);
  await trpc(request, 'backlog.plan', { projectId: id, taskId: it.id, version: it.version, sprintId: (await sprint(request, id, number)).id }, 'mutation');
}

async function start(request: APIRequestContext, id: string, number: number): Promise<void> {
  const s = await sprint(request, id, number);
  await trpc(request, 'sprints.start', { projectId: id, sprintId: s.id, version: s.version }, 'mutation');
}

/** Moves a story to the board's Done column. */
async function done(request: APIRequestContext, id: string, name: string): Promise<void> {
  const board = await trpc<{ columns: { id: string; category: string; items: { id: string; name: string; version: number }[] }[] }>(request, 'sprints.board', { projectId: id }, 'query');
  const card = board.columns.flatMap((c) => c.items).find((i) => i.name === name)!;
  await trpc(request, 'sprints.moveItem', { projectId: id, taskId: card.id, version: card.version, columnId: board.columns.find((c) => c.category === 'done')!.id }, 'mutation');
}

/** Moves the server's day to a sprint's last day, so what is finished then is finished within it. */
async function lastDayOf(request: APIRequestContext, id: string, number: number): Promise<void> {
  await moveDay(request, (await sprint(request, id, number)).endsOn);
}

/** Closes the running sprint on its last day, each unfinished item going on to the next sprint. */
async function close(request: APIRequestContext, id: string, number: number): Promise<void> {
  const s = await sprint(request, id, number);
  await moveDay(request, s.endsOn);
  const sheet = await trpc<{ unfinished: { item: { id: string } }[]; next: { id: string } | null }>(request, 'sprints.closeSheet', { projectId: id }, 'query');
  const choices = Object.fromEntries(sheet.unfinished.map((u) => [u.item.id, 'next']));
  await trpc(request, 'sprints.close', { projectId: id, sprintId: s.id, version: s.version, choices, next: sheet.next?.id ?? null }, 'mutation');
}

async function release(request: APIRequestContext, id: string, plannedOn: string | null): Promise<string> {
  return (await trpc<{ id: string }>(request, 'releases.create', { projectId: id, name: null, milestoneId: null, plannedOn }, 'mutation')).id;
}

/** Kiosk app, before its first sprint: no sprint, no item and no release. */
let empty: Promise<string> | null = null;
const emptyProject = (request: APIRequestContext) => (empty ??= kiosk(request, 'PKE', 'Kiosk app, before its first sprint').then((p) => p.id));

/** Kiosk app, first sprint: Sprint 1 started with no item, Sprint 2 planned, and three stories in no sprint and no release. */
let first: Promise<string> | null = null;
const firstSprint = (request: APIRequestContext) =>
  (first ??= (async () => {
    const { id, made } = await kiosk(request, 'PKN', 'Kiosk app, first sprint');
    if (!made) return id;
    await moveDay(request, '2027-03-10');
    await trpc(request, 'sprints.addUntil', { projectId: id, until: '2027-04-30' }, 'mutation');
    await start(request, id, 1);
    for (const [name, points] of [
      ['Find the nearest kiosk', 5],
      ['Pay at the kiosk', 3],
      ['Print the receipt', 2],
    ] as const)
      await story(request, id, name, points);
    return id;
  })());

/**
 * Kiosk app, two sprints closed, on Thursday 8 April 2027: Sprint 1 planned 8 points and finished 5,
 * Sprint 2 finished the 3 carried into it and 2 more; Release 1 waits for a third sprint before it is
 * forecast, and Release 2 was delivered on 8 April.
 */
let two: Promise<string> | null = null;
const twoClosed = (request: APIRequestContext) =>
  (two ??= (async () => {
    const { id, made } = await kiosk(request, 'PKV', 'Kiosk app, two sprints closed');
    if (!made) return id;
    await moveDay(request, '2027-03-10');
    await trpc(request, 'sprints.addUntil', { projectId: id, until: '2027-05-31' }, 'mutation');
    const r1 = await release(request, id, '2027-05-06');
    const r2 = await release(request, id, '2027-04-08');
    for (const [name, points, r] of [
      ['Kiosk staff restock the paper', 8, r1],
      ['Print the receipt', 3, r1],
      ['Choose the language at the kiosk', 2, r2],
      ['Pay at the kiosk', 3, r1],
      ['Find the nearest kiosk', 5, r1],
    ] as const)
      await story(request, id, name, points, r);
    await plan(request, id, 'Find the nearest kiosk', 1);
    await plan(request, id, 'Pay at the kiosk', 1);
    await start(request, id, 1);
    await lastDayOf(request, id, 1);
    await done(request, id, 'Find the nearest kiosk');
    await close(request, id, 1);
    await plan(request, id, 'Choose the language at the kiosk', 2);
    await start(request, id, 2);
    await lastDayOf(request, id, 2);
    await done(request, id, 'Pay at the kiosk');
    await done(request, id, 'Choose the language at the kiosk');
    await close(request, id, 2);
    const r = await trpc<{ release: { id: string; version: number } }>(request, 'releases.get', { projectId: id, number: 2 }, 'query');
    await trpc(request, 'releases.deliver', { projectId: id, releaseId: r.release.id, version: r.release.version, deliveredOn: '2027-04-08', reviewRuleId: null }, 'mutation');
    await moveDay(request, '2027-03-10');
    return id;
  })());

/** Kiosk app, nothing done, on Thursday 22 April 2027: three sprints closed with nothing finished, and Release 1 not forecast. */
let none: Promise<string> | null = null;
const nothingDone = (request: APIRequestContext) =>
  (none ??= (async () => {
    const { id, made } = await kiosk(request, 'PKZ', 'Kiosk app, nothing done');
    if (!made) return id;
    await moveDay(request, '2027-03-10');
    await trpc(request, 'sprints.addUntil', { projectId: id, until: '2027-05-31' }, 'mutation');
    const r1 = await release(request, id, '2027-05-20');
    await story(request, id, 'Pay at the kiosk', 3, r1);
    await story(request, id, 'Find the nearest kiosk', 5, r1);
    for (const n of [1, 2, 3]) {
      await start(request, id, n);
      await close(request, id, n);
    }
    await moveDay(request, '2027-03-10');
    return id;
  })());

/**
 * Kiosk app, now in continuous flow, on Sunday 28 March 2027: Sprint 1 finished 5 of its 8 points and has its review and its
 * retrospective; the work changed on the day it closed, so Sprints 2 and 3 never started.
 */
let changed: Promise<string> | null = null;
const nowFlow = (request: APIRequestContext) =>
  (changed ??= (async () => {
    const { id, made } = await kiosk(request, 'PKF', 'Kiosk app, now in continuous flow');
    if (!made) return id;
    await moveDay(request, '2027-03-10');
    await trpc(request, 'sprints.addUntil', { projectId: id, until: '2027-04-30' }, 'mutation');
    await story(request, id, 'Pay at the kiosk', 3);
    await story(request, id, 'Find the nearest kiosk', 5);
    await plan(request, id, 'Find the nearest kiosk', 1);
    await plan(request, id, 'Pay at the kiosk', 1);
    await start(request, id, 1);
    await lastDayOf(request, id, 1);
    await done(request, id, 'Find the nearest kiosk');
    const { id: sprintId } = await sprint(request, id, 1);
    await close(request, id, 1);
    await trpc(request, 'sprintReview.save', { projectId: id, sprintId, heldOn: '2027-03-25', people: [], nextLine: null, version: null }, 'mutation');
    const retro = await trpc<{ id: string }>(request, 'retrospective.save', { projectId: id, sprintId, heldOn: '2027-03-25', version: null }, 'mutation');
    for (const [list, text] of [
      ['helped', 'Trying each screen on a real kiosk.'],
      ['held_back', 'Waiting two days for the card reader.'],
    ] as const)
      await trpc(request, 'retrospective.addNote', { projectId: id, retrospectiveId: retro.id, list, text }, 'mutation');
    const preview = await trpc<{ projectVersion: number; mark: string }>(request, 'approach.conversion', { projectId: id, to: 'flow' }, 'query');
    await trpc(request, 'approach.convert', { projectId: id, to: 'flow', version: preview.projectVersion, mark: preview.mark, language: 'en' }, 'mutation');
    await moveDay(request, '2027-03-10');
    return id;
  })());

/** A project on the day its shot reads it, which the server's pinned day gives. */
const on = (day: string, project: (request: APIRequestContext) => Promise<string>) => async (request: APIRequestContext) => {
  const id = await project(request);
  await moveDay(request, day);
  return id;
};

/** Wadi Ghaim refill app on 10 March 2027, as the fixture leaves it until these shots change it. */
const wadi = on('2027-03-10', (request) => ensureWadiGhaim(request));

/** Reem Khatib, the client's product owner, returns Lina Farouk's bug, which goes back into progress. */
let returned: Promise<void> | null = null;
const BUG = 'The refill list shows expired prescriptions';
async function bugReturned(request: APIRequestContext): Promise<string> {
  const id = await wadi(request);
  returned ??= (async () => {
    const bug = await item(request, id, BUG);
    if (bug.status !== 'done') return;
    await signIn(request, 'reem');
    await trpc(request, 'backlog.accept', { projectId: id, taskId: bug.id, outcome: 'returned', reason: 'Expired prescriptions still show on older phones.' }, 'mutation');
    await signIn(request, 'layla');
  })();
  await returned;
  return id;
}

type Team = { sprint: { id: string } | null; people: { id: string; name: string; items: { id: string; done: boolean }[] }[] };
type Mine = { sprint: { id: string }; personId: string; items: { id: string; done: boolean }[]; answer: unknown } | null;

/**
 * The stand-up of 10 March, answered: Lina Farouk says her returned bug is stuck; Yousef Karim records the
 * answers Tariq Habib and Sami Odeh gave him in the room. Dana Yassin's is still to come.
 */
let answered: Promise<void> | null = null;
async function standupAnswered(request: APIRequestContext): Promise<string> {
  const id = await bugReturned(request);
  answered ??= (async () => {
    await signIn(request, 'lina');
    const mine = await trpc<Mine>(request, 'standup.mine', { projectId: id }, 'query');
    if (mine && !mine.answer) {
      const bug = mine.items.find((i) => !i.done)!;
      await trpc(request, 'commitments.checkIn', { projectId: id, taskId: bug.id, personId: mine.personId, confidence: 'at_risk' }, 'mutation');
      await trpc(request, 'standup.answer', { projectId: id, sprintId: mine.sprint.id, personId: null, todayLine: 'Testing the fix on an older phone.', stuck: [{ taskId: bug.id, line: 'Waiting for an older test phone from the client.' }], version: null }, 'mutation');
    }
    await signIn(request, 'yousef');
    const team = await trpc<Team>(request, 'standup.team', { projectId: id }, 'query');
    for (const [name, line] of [
      ['Tariq Habib', 'Finishing the branch choice on the map.'],
      ['Sami Odeh', 'Showing the branches’ hours on the map.'],
    ] as const) {
      const p = team.people.find((x) => x.name === name)!;
      for (const it of p.items.filter((i) => !i.done)) await trpc(request, 'commitments.checkIn', { projectId: id, taskId: it.id, personId: p.id, confidence: 'likely' }, 'mutation');
      await trpc(request, 'standup.answer', { projectId: id, sprintId: team.sprint!.id, personId: p.id, todayLine: line, stuck: [], version: null }, 'mutation');
    }
    await signIn(request, 'layla');
  })();
  await answered;
  return id;
}

/** Three of Sprint 4's cards move into review, past its limit of three: two from In progress, one back from Done. */
let moved: Promise<void> | null = null;
async function pastLimit(request: APIRequestContext): Promise<string> {
  const id = await standupAnswered(request);
  moved ??= (async () => {
    type Board = { columns: { id: string; preset: string | null; count: number; items: { id: string; name: string; version: number }[] }[] };
    const review = (b: Board) => b.columns.find((c) => c.preset === 'in_review')!;
    for (const name of ['Choose a branch for pick-up', 'Show each branch’s opening hours', 'Reorder a refill from the prescription history']) {
      const board = await trpc<Board>(request, 'sprints.board', { projectId: id }, 'query');
      if (review(board).count >= 4) break;
      const card = board.columns.flatMap((c) => c.items).find((i) => i.name === name)!;
      if (review(board).items.some((i) => i.id === card.id)) continue;
      await trpc(request, 'sprints.moveItem', { projectId: id, taskId: card.id, version: card.version, columnId: review(board).id }, 'mutation');
    }
  })();
  await moved;
  return id;
}

/** Two of Sprint 3's retrospective notes become what they can: the try a task in Sprint 4 for Lina Farouk, the hold-up a draft lesson. */
let converted: Promise<void> | null = null;
async function notesConverted(request: APIRequestContext): Promise<string> {
  const id = await pastLimit(request);
  converted ??= (async () => {
    type Note = { id: string; text: string; became: unknown };
    type Retro = { lists: Record<'helped' | 'held_back' | 'try', Note[]>; next: { id: string } | null; people: { id: string; name: string }[] };
    await signIn(request, 'yousef');
    const retro = await trpc<Retro>(request, 'retrospective.get', { projectId: id, number: 3 }, 'query');
    const tryNote = retro.lists.try[0]!;
    if (!tryNote.became) await trpc(request, 'retrospective.toTask', { projectId: id, noteId: tryNote.id, sprintId: retro.next!.id, ownerId: retro.people.find((p) => p.name === 'Lina Farouk')?.id ?? null }, 'mutation');
    const heldBack = retro.lists.held_back[0]!;
    if (!heldBack.became) await trpc(request, 'retrospective.toLesson', { projectId: id, noteId: heldBack.id }, 'mutation');
    await signIn(request, 'layla');
  })();
  await converted;
  return id;
}

/** Holds back every answer of a route, so the page stays loading for its shot. */
const hold = (procedure: string) => async (page: Page) => {
  await page.route(new RegExp(`/trpc/[^?]*\\b${procedure.replace('.', '\\.')}\\b`), () => undefined);
};

/** The sprints a project keeps from before, in its list of tasks, at the middle of the picture. */
async function keptSprints(p: Page, ar: boolean): Promise<Locator> {
  await whole(p, wordsOf(ar).m.nav.tasks);
  const kept = p.getByTestId('kept-sprints');
  await expect(kept.getByRole('listitem').first()).toBeVisible();
  await kept.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  return kept;
}

const main = (page: Page) => page.getByRole('main');
const words = (ar: boolean) => sprintPageWords(localeOf(ar), DAY);

/** A page of the work in sprints with nothing on its way, and what the shot is of on it. */
async function page(p: Page, name: string, shows: (main: Locator) => Locator) {
  await whole(p, name);
  await expect(shows(main(p)).first()).toBeVisible();
}

/** A page still loading: its shape in place of what is on its way. */
const loading = (p: Page) => expect(main(p).getByTestId('loading').first()).toBeVisible();

const releaseName = (ar: boolean, number: string) => interpolate(wordsOf(ar).m.agile.release.name, { number });

/** A release on its page, with what its shot says of it, which more can follow. */
const release1 = (p: Page, ar: boolean, says: (title: { tooEarly: string; nothingDone: string }) => string) =>
  page(p, releaseName(ar, '1'), (all) => all.getByText(new RegExp(like(says(wordsOf(ar).m.agile.release.title)).source.slice(0, -1))));

/** What is finished and waits for the client's product owner, over their own Today. */
async function acceptance(p: Page, ar: boolean): Promise<Locator> {
  const { m } = wordsOf(ar);
  await whole(p, m.nav.spaces.today);
  await main(p).getByRole('button', { name: drawn(m.day.matter.acceptItems), exact: true }).click();
  const panel = p.getByRole('dialog', { name: m.rituals.today.waitingTitle });
  await expect(panel.getByRole('listitem').first()).toBeVisible();
  return panel;
}
/** The button that accepts or returns one of them, which says whose item it is. */
const answers = (panel: Locator, way: string) => panel.getByRole('button', { name: new RegExp(`^${way}: `) });

export function agileStateShots(): AgileStateShot[] {
  return [
    // The backlog with nothing in it: what belongs there, with adding as its one button.
    {
      name: 'backlog-empty',
      signedIn: true,
      as: 'layla',
      path: '/plan/backlog',
      project: on('2027-03-10', emptyProject),
      ready: (p, ar) => page(p, words(ar).backlog.title, (all) => all.getByRole('heading', { name: like(words(ar).backlog.empty.title) })),
    },
    // The releases before there is one: what a release is for.
    {
      name: 'releases-none',
      signedIn: true,
      as: 'layla',
      path: '/plan/backlog?view=releases',
      project: on('2027-03-10', emptyProject),
      ready: (p, ar) => page(p, words(ar).backlog.title, (all) => all.getByRole('heading', { name: like(words(ar).backlog.releases.none.title) })),
    },
    // A sprint started with no item in it: the burndown says so and draws nothing.
    {
      name: 'burndown-no-items',
      signedIn: true,
      as: 'layla',
      path: '/run/sprint?view=sprint',
      project: on('2027-03-10', firstSprint),
      ready: (p, ar) => page(p, words(ar).sprint({ number: 1, name: null }), (all) => all.getByText(words(ar).left.noItems.title, { exact: true })),
    },
    // A planned sprint with nothing in it so far: it says that it hasn't started.
    {
      name: 'burndown-not-started',
      signedIn: true,
      as: 'layla',
      path: '/run/sprint/2',
      project: on('2027-03-10', firstSprint),
      ready: (p, ar) => page(p, words(ar).sprint({ number: 2, name: null }), (all) => all.getByText(like(words(ar).one.emptyYet.words))),
    },
    // Items in no release and no sprint that is running.
    {
      name: 'backlog-no-release',
      signedIn: true,
      as: 'layla',
      path: '/plan/backlog',
      project: on('2027-03-10', firstSprint),
      ready: (p, ar) => page(p, words(ar).backlog.title, (all) => all.getByTestId('backlog-list').getByText('Print the receipt', { exact: true })),
    },
    // Two sprints closed: the average waits for a third, and the bars are drawn.
    {
      name: 'velocity-few',
      signedIn: true,
      as: 'layla',
      path: '/plan/backlog?view=releases',
      project: on('2027-04-08', twoClosed),
      ready: async (p, ar) => {
        await page(p, words(ar).backlog.title, (all) => all.getByTestId('velocity').getByRole('img'));
        await toTop(p.getByTestId('velocity'));
      },
    },
    // A release too early to forecast: its progress is drawn, with no likely date.
    {
      name: 'release-too-early',
      signedIn: true,
      as: 'layla',
      path: '/plan/backlog/releases/1',
      project: on('2027-04-08', twoClosed),
      ready: (p, ar) => release1(p, ar, (title) => title.tooEarly),
    },
    // A release delivered: it says when, and nothing is left to forecast.
    {
      name: 'release-delivered',
      signedIn: true,
      as: 'layla',
      path: '/plan/backlog/releases/2',
      project: on('2027-04-08', twoClosed),
      ready: (p, ar) => page(p, releaseName(ar, '2'), (all) => all.getByText(words(ar).backlog.one.facts.delivered, { exact: true })),
    },
    // Three sprints closed with nothing finished: no date is given.
    {
      name: 'release-nothing-done',
      signedIn: true,
      as: 'layla',
      path: '/plan/backlog/releases/1',
      project: on('2027-04-22', nothingDone),
      ready: (p, ar) => release1(p, ar, (title) => title.nothingDone),
    },
    // The sprints kept once the work no longer runs in them: one that ran, and two that never started.
    { name: 'kept-sprints', signedIn: true, as: 'layla', path: '/run/tasks?view=list', project: on('2027-03-28', nowFlow), ready: async (p, ar) => void (await keptSprints(p, ar)) },
    // The one that ran, opened: what it planned and did, its review and its retrospective, read-only.
    {
      name: 'kept-sprint-record',
      signedIn: true,
      as: 'layla',
      path: '/run/tasks?view=list',
      project: on('2027-03-28', nowFlow),
      ready: async (p, ar) => {
        await (await keptSprints(p, ar)).getByRole('button').first().click();
        await expect(p.getByRole('dialog').getByTestId('kept-sprint-record')).toBeVisible();
      },
    },
    // Loading, each shaped like what it stands in for and still under reduced motion: the sprint, the backlog, and a release.
    { name: 'sprint-loading', signedIn: true, as: 'yousef', path: '/run/sprint', project: wadi, before: hold('sprints.current'), ready: loading },
    { name: 'backlog-loading', signedIn: true, as: 'layla', path: '/plan/backlog', project: wadi, before: hold('backlog.page'), ready: loading },
    { name: 'release-loading', signedIn: true, as: 'layla', path: '/plan/backlog/releases/1', project: wadi, before: hold('releases.get'), ready: loading },
    // The product owner's answers: each done item with Accept and Return.
    {
      name: 'po-answers',
      signedIn: true,
      as: 'reem',
      path: '/today',
      project: wadi,
      ready: async (p, ar) => {
        const panel = await acceptance(p, ar);
        await expect(answers(panel, words(ar).waiting.accept).first()).toBeVisible();
        await expect(answers(panel, words(ar).waiting.return).first()).toBeVisible();
      },
    },
    // Return asks why, before the item goes back into progress.
    {
      name: 'po-return',
      signedIn: true,
      as: 'reem',
      path: '/today',
      project: wadi,
      ready: async (p, ar) => {
        const panel = await acceptance(p, ar);
        await answers(panel, words(ar).waiting.return).last().click();
        await expect(panel.getByRole('textbox', { name: words(ar).waiting.why })).toBeVisible();
      },
    },
    // Lina Farouk's stand-up with the returned bug to answer: how sure she is, with "Stuck" pressed and what would help asked.
    {
      name: 'standup-items',
      signedIn: true,
      as: 'lina',
      path: '/today',
      project: bugReturned,
      ready: async (p, ar) => {
        const { standup } = words(ar);
        const panel = await openStandup(p, ar);
        const stuck = panel.getByRole('button', { name: standup.levels.stuck, exact: true }).first();
        await stuck.click();
        await expect(stuck).toHaveAttribute('aria-pressed', 'true');
        await expect(panel.getByRole('textbox', { name: standup.help })).toBeVisible();
      },
    },
    // The team's stand-up with answers in: the stuck one, and two recorded as told to the team lead.
    {
      name: 'standup-summary-answers',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint?view=standup',
      project: standupAnswered,
      ready: (p, ar) => page(p, words(ar).sprint({ number: 4, name: null }), (all) => all.getByRole('list', { name: words(ar).standup.answers }).getByRole('listitem').nth(2)),
    },
    // The board past a column's limit: In review holds 4 with 3 allowed. A phone shows that column from the board's switch.
    {
      name: 'board-over-limit',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint?view=board',
      project: pastLimit,
      ready: async (p, ar) => {
        const w = words(ar);
        await whole(p, w.sprint({ number: 4, name: null }));
        const choose = main(p).getByRole('group', { name: w.board.column, exact: true });
        if (await choose.count()) await choose.getByRole('button', { name: ar ? /^قيد المراجعة/ : /^In review/ }).click();
        await expect(main(p).getByText(w.held(4, 3), { exact: true }).first()).toBeVisible();
      },
    },
    // Sprint 3's retrospective with a try made a task in Sprint 4 and a hold-up made a draft lesson.
    {
      name: 'retro-became',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint/3/retrospective',
      project: notesConverted,
      ready: async (p, ar) => {
        await expect(p.getByRole('heading', { level: 1 })).toBeVisible();
        const lesson = p.getByTestId('retro-held_back').getByText(wordsOf(ar).m.rituals.retro.becameLesson, { exact: true });
        await expect(lesson.first()).toBeVisible();
        await toTop(p.getByTestId('retro-held_back'));
      },
    },
  ];
}
