import { expect, type APIRequestContext, type Page } from '@playwright/test';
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
    { name: 'flow-board-empty', signedIn: true, as: 'layla', path: '/run/flow', project: empty, ready: (p) => expect(p.getByTestId('flow-sentence')).toBeVisible() },
    { name: 'flow-over-time-empty', signedIn: true, as: 'layla', path: '/run/flow?view=over-time', project: empty, ready: (p) => expect(p.getByTestId('flow-over-time-title')).toBeVisible() },
    { name: 'flow-item-age-empty', signedIn: true, as: 'layla', path: '/run/flow?view=age', project: empty, ready: (p) => expect(p.getByTestId('item-age-title')).toBeVisible() },
    // Two working days hold a move: too few for Flow over time to draw, and two items in progress for Item age.
    { name: 'flow-over-time-early', signedIn: true, as: 'layla', path: '/run/flow?view=over-time', project: early, ready: (p) => expect(p.getByTestId('flow-over-time-title')).toBeVisible() },
    { name: 'flow-item-age-early', signedIn: true, as: 'layla', path: '/run/flow?view=age', project: early, ready: (p) => expect(p.getByTestId('item-age-title')).toBeVisible() },
  ];
}
