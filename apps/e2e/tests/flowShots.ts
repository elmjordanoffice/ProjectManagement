import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { lastLookedAgo } from './database-clock';
import { trpc, USERS } from './helpers';
import { DEMO_DAY, ensureJabalFlow, FLOW_MOVES, JABAL_SAHR, moveItem } from './jabal-sahr';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of step 3f-b's continuous flow and converting (docs/delivery-and-agile.md
 * sections 14 and 15), on Jabal Sahr clinics booking as the journeys leave it on Wednesday 17 March
 * 2027: Run → Flow's Board, Flow over time and Item age; How the work runs with Convert; the Convert
 * preview; and, on Run → Tasks, the sprints kept read-only "From when the project worked in sprints",
 * one of them opened. The project is made the first time a shot needs it. The views' states before
 * enough has moved are on two projects of their own, in continuous flow from the start.
 */
export interface FlowShot {
  name: string;
  signedIn: boolean;
  path: string;
  as: keyof typeof USERS;
  project: (request: APIRequestContext) => Promise<string>;
  /** Run first, as the person signed in, before the project is opened. */
  prepare?: (request: APIRequestContext) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** Brings a part of the page to the middle of the screen, so the shot shows it whole where it fits. */
async function toCentre(page: Page, id: string) {
  const target = page.getByTestId(id);
  await expect(target).toBeVisible();
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
}

const project = (request: APIRequestContext) => ensureJabalFlow(request);

/**
 * A project of Jabal Sahr Clinics in continuous flow from the start, made from the Continuous flow
 * template through the New project route, the first time a shot needs it; with `moves`, three items, two
 * of them moved into In progress on the last two working days: too few days for Flow over time to draw.
 * Fictional, written by us.
 */
async function flowProject(request: APIRequestContext, name: string, code: string, moves: boolean): Promise<string> {
  const listed = await trpc<{ id: string; name: string }[]>(request, 'projects.list', undefined, 'query');
  const found = listed.find((p) => p.name === name);
  if (found) {
    await moveDay(request, FLOW_MOVES.at(-1)!.on);
    return found.id;
  }
  await moveDay(request, DEMO_DAY);
  const { projectId } = await trpc<{ projectId: string }>(
    request,
    'newProject.create',
    {
      name, code, client: JABAL_SAHR.client, ourParty: null, startsOn: '2027-03-07', finishesOn: '2027-06-24', template: 'flow', approach: 'flow',
      managerId: null, clientPart: 'our_side', people: [], language: 'en',
    },
    'mutation',
  );
  if (moves) {
    for (const item of EARLY_ITEMS) await trpc(request, 'backlog.add', { projectId, kind: 'task', name: item, parentId: null, criteria: [] }, 'mutation');
    for (const [on, item] of [['2027-03-16', EARLY_ITEMS[0]], ['2027-03-17', EARLY_ITEMS[1]]] as const) {
      await moveDay(request, on);
      await moveItem(request, projectId, item, 'In progress');
    }
  }
  await moveDay(request, FLOW_MOVES.at(-1)!.on);
  return projectId;
}

const EARLY_ITEMS = ['Send a reminder the day before', 'Let patients confirm by reply', 'List the reminders sent'] as const;

/**
 * Jabal Sahr pharmacy, in continuous flow from 24 January 2027, with six weeks of moves: eleven items
 * finished in five of the last six weeks, so the forecast by the week draws and Item age draws its line
 * for 85 of every 100 finished items; one item in progress since 3 February, past that line; two more in
 * progress; two to do. Every item is in Release 1, which delivers the milestone "Reservations live".
 * Fictional, written by us.
 */
const HISTORY: readonly { name: string; moves: readonly [string, 'In progress' | 'Done'][] }[] = [
  { name: 'Load the pharmacy list', moves: [['2027-02-07', 'In progress'], ['2027-02-08', 'Done']] },
  { name: 'Show opening hours', moves: [['2027-02-07', 'In progress'], ['2027-02-09', 'Done']] },
  { name: 'List the medicines', moves: [['2027-02-14', 'In progress'], ['2027-02-15', 'Done']] },
  { name: 'Search by medicine', moves: [['2027-02-14', 'In progress'], ['2027-02-16', 'Done']] },
  { name: 'Reserve a medicine', moves: [['2027-02-21', 'In progress'], ['2027-02-22', 'Done']] },
  { name: 'Cancel a reservation', moves: [['2027-02-21', 'In progress'], ['2027-02-22', 'Done']] },
  { name: 'Send a pickup reminder', moves: [['2027-02-22', 'In progress'], ['2027-02-23', 'Done']] },
  { name: 'Show stock by branch', moves: [['2027-02-28', 'In progress'], ['2027-03-01', 'Done']] },
  { name: 'Mark a reservation collected', moves: [['2027-02-28', 'In progress'], ['2027-03-02', 'Done']] },
  { name: 'List the day’s pickups', moves: [['2027-03-07', 'In progress'], ['2027-03-08', 'Done']] },
  { name: 'Export the pickups', moves: [['2027-03-08', 'In progress'], ['2027-03-09', 'Done']] },
  { name: 'Check insurance cover', moves: [['2027-02-03', 'In progress']] },
  { name: 'Show prices', moves: [['2027-03-15', 'In progress']] },
  { name: 'Translate the labels', moves: [['2027-03-16', 'In progress']] },
  { name: 'Add a branch map', moves: [] },
  { name: 'Refill a prescription', moves: [] },
];

async function historyProject(request: APIRequestContext): Promise<string> {
  const name = 'Jabal Sahr pharmacy';
  const listed = await trpc<{ id: string; name: string }[]>(request, 'projects.list', undefined, 'query');
  const found = listed.find((p) => p.name === name);
  if (found) {
    await moveDay(request, FLOW_MOVES.at(-1)!.on);
    return found.id;
  }
  await moveDay(request, DEMO_DAY);
  const { projectId } = await trpc<{ projectId: string }>(
    request,
    'newProject.create',
    {
      name, code: 'JSP', client: JABAL_SAHR.client, ourParty: null, startsOn: '2027-01-24', finishesOn: '2027-06-24', template: 'flow', approach: 'flow',
      managerId: null, clientPart: 'our_side', people: [], language: 'en',
    },
    'mutation',
  );
  await moveDay(request, '2027-02-01');
  // Release 1 delivers the milestone "Reservations live", which the forecast by the week is read against.
  const live = await trpc<{ id: string }>(request, 'plan.addTask', { projectId, name: 'Reservations live', milestone: true, start: '2027-04-29', deadline: '2027-04-29' }, 'mutation');
  const release = await trpc<{ id: string }>(request, 'releases.create', { projectId, name: null, milestoneId: live.id, plannedOn: '2027-04-29' }, 'mutation');
  for (const item of HISTORY) {
    const added = await trpc<{ id: string; version: number }>(request, 'backlog.add', { projectId, kind: 'task', name: item.name, parentId: null, criteria: [] }, 'mutation');
    await trpc(request, 'backlog.setRelease', { projectId, taskId: added.id, version: added.version, releaseId: release.id }, 'mutation');
  }
  const moves = HISTORY.flatMap((item) => item.moves.map(([on, to]) => ({ on, item: item.name, to }))).sort((a, b) => a.on.localeCompare(b.on));
  for (const m of moves) {
    await moveDay(request, m.on);
    await moveItem(request, projectId, m.item, m.to);
  }
  await moveDay(request, FLOW_MOVES.at(-1)!.on);
  return projectId;
}

const history = (request: APIRequestContext) => historyProject(request);

/** Qamar patient portal, the demo's project run step by step, for the preview of converting to Mixed; nothing is converted. */
async function qamar(request: APIRequestContext): Promise<string> {
  await ensureJabalFlow(request);
  const listed = await trpc<{ id: string; name: string }[]>(request, 'projects.list', undefined, 'query');
  return listed.find((p) => p.name === 'Qamar patient portal')!.id;
}
const empty = (request: APIRequestContext) => flowProject(request, 'Jabal Sahr lab results', 'JSL', false);
const early = (request: APIRequestContext) => flowProject(request, 'Jabal Sahr reminders', 'JSR', true);

export function flowShots(): FlowShot[] {
  return [
    { name: 'flow-board', signedIn: true, as: 'layla', path: '/run/flow', project, ready: (p) => expect(p.getByTestId('flow-sentence')).toBeVisible() },
    {
      // The chart itself, named by its title, not the first picture on the page.
      name: 'flow-over-time',
      signedIn: true,
      as: 'layla',
      path: '/run/flow?view=over-time',
      project,
      ready: async (p) => {
        await expect(p.getByTestId('flow-over-time-title')).toBeVisible();
        await expect(p.getByTestId('flow-over-time').getByRole('img').first()).toBeVisible();
      },
    },
    { name: 'flow-item-age', signedIn: true, as: 'layla', path: '/run/flow?view=age', project, ready: (p) => expect(p.getByTestId('item-age-title')).toBeVisible() },
    { name: 'how-the-work-runs-convert', signedIn: true, as: 'layla', path: '/settings/project', project, ready: (p) => toCentre(p, 'convert-open') },
    {
      name: 'convert-preview',
      signedIn: true,
      as: 'layla',
      path: '/settings/project',
      project,
      ready: async (p) => {
        await p.getByTestId('convert-open').click();
        await expect(p.getByTestId('convert-preview')).toBeVisible();
      },
    },
    { name: 'kept-sprints', signedIn: true, as: 'layla', path: '/run/tasks?view=list', project, ready: (p) => toCentre(p, 'kept-sprints') },
    {
      // One of the sprints kept, opened: what it planned and did, its review and its retrospective, read-only.
      name: 'kept-sprint-record',
      signedIn: true,
      as: 'layla',
      path: '/run/tasks?view=list',
      project,
      ready: async (p, isAr) => {
        await toCentre(p, 'kept-sprints');
        await p.getByTestId('kept-sprints').getByText(isAr ? /^الدورة 1/ : /^Sprint 1/).first().click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
    // The three views before anything has moved, on a project made in continuous flow: nothing on the board yet.
    { name: 'flow-board-empty', signedIn: true, as: 'layla', path: '/run/flow', project: empty, ready: (p) => expect(p.getByTestId('flow-board-empty')).toBeVisible() },
    { name: 'flow-over-time-empty', signedIn: true, as: 'layla', path: '/run/flow?view=over-time', project: empty, ready: (p) => expect(p.getByTestId('flow-over-time-title')).toBeVisible() },
    { name: 'flow-item-age-empty', signedIn: true, as: 'layla', path: '/run/flow?view=age', project: empty, ready: (p) => expect(p.getByTestId('item-age-title')).toBeVisible() },
    // Two working days hold a move: too few for Flow over time to draw, and two items in progress for Item age.
    { name: 'flow-over-time-early', signedIn: true, as: 'layla', path: '/run/flow?view=over-time', project: early, ready: (p) => expect(p.getByTestId('flow-over-time-title')).toBeVisible() },
    { name: 'flow-item-age-early', signedIn: true, as: 'layla', path: '/run/flow?view=age', project: early, ready: (p) => expect(p.getByTestId('item-age-title')).toBeVisible() },
    // Eleven items finished: Item age's line for 85 of every 100, and one item past it, "Older than most".
    {
      name: 'flow-item-age-line',
      signedIn: true,
      as: 'layla',
      path: '/run/flow?view=age',
      project: history,
      ready: async (p, isAr) => {
        await expect(p.getByTestId('item-age-title')).toBeVisible();
        await expect(p.getByTestId('item-age').getByText(isAr ? /أقدم من أغلب البنود/ : /Older than most/).first()).toBeVisible();
      },
    },
    // The forecast by the week (section 14.4): drawn with five weeks of finished items, and too early on Jabal Sahr clinics booking.
    { name: 'flow-forecast', signedIn: true, as: 'layla', path: '/report/health', project: history, ready: (p) => toCentre(p, 'release-1') },
    { name: 'flow-forecast-early', signedIn: true, as: 'layla', path: '/report/health', project, ready: (p) => toCentre(p, 'release-1') },
    // Converting a project run step by step to Mixed: the preview grouped by phase, once a phase is chosen.
    {
      name: 'convert-preview-mixed',
      signedIn: true,
      as: 'layla',
      path: '/settings/project',
      project: qamar,
      ready: async (p, isAr) => {
        await p.getByTestId('convert-open').click();
        const sheet = p.getByRole('dialog');
        await sheet.getByRole('radio', { name: isAr ? /^مختلط/ : /^Mixed/ }).check();
        await sheet.getByRole('switch').nth(2).click();
        // The preview itself, from its answer to the first phase's rows.
        const preview = sheet.getByTestId('convert-preview');
        await expect(preview).toBeVisible();
        await preview.evaluate((el) => el.scrollIntoView({ block: 'start' }));
      },
    },
    {
      // Since you last looked, after the conversions: how the status is set changed (section 15). Layla last looked
      // five days ago, before them, so the snapshots of the rule's new version fall after her look.
      name: 'since-rule-changed',
      signedIn: true,
      as: 'layla',
      path: '/today',
      project,
      prepare: async (request) => {
        await ensureJabalFlow(request);
        await lastLookedAgo(USERS.layla.email, '5 days', 'today', JABAL_SAHR.project);
      },
      ready: async (p, isAr) => {
        // Today keeps Since you last looked under "Show more".
        await p.getByRole('button', { name: isAr ? 'عرض المزيد' : 'Show more' }).click();
        const since = p.getByTestId('since-today');
        const line = since.getByText(isAr ? /تغيّرت طريقة تحديد الحالة/ : /How the status is set changed/).first();
        await expect(line).toBeVisible();
        await since.evaluate((el) => el.scrollIntoView({ block: 'start' }));
      },
    },
  ];
}
