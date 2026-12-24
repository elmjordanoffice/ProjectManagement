/**
 * Wadi Ghaim refill app (docs/delivery-and-agile.md sections 22.1 and 22.2): demo data, fictional and
 * written by us. The second demo project, Mixed, of Sarab Systems for Wadi Ghaim Pharmacies, played
 * through the server's own routes in process, as apps/server/test calls them, one day at a time with
 * the project's day pinned to the day played, so every item's history carries the day it would have
 * had, every status the rule records after a change carries its day, and every chart is drawn from
 * rows the routes wrote. Its ceremonies follow (wadi-ghaim-ceremonies.ts).
 *
 * It plays from Thursday 31 December 2026 to Wednesday 10 March 2027: Layla Haddad creates the project
 * through the New project route with its people, those with an account join by accepting their
 * invitations, and Layla sets how the work runs; then the outline with Build running in ten sprints and
 * the contract's three milestones, two releases, the Schedule's baseline, four epics and the backlog
 * with its estimates, owners and releases, Release 1 shared with Wadi Ghaim Pharmacies, Discovery done,
 * Sprints 1 to 3 played and closed, and Sprint 4 as it stands on 10 March.
 *
 * - `demo`: Sprints 1 to 3 finished 13, 18 and 17 points, Reem Khatib accepting every done item in the
 *   app on each sprint's last day; Sprint 4 started with 19, a bug of 2 was added on Wednesday 3 March,
 *   and 12 points are done by 10 March, its four done items waiting for Reem's answer.
 * - `slow`, for the server's status tests only: the same project, made the same way under its own name
 *   and code, but its first three sprints finished 6, 9 and 9 points, Sprint 4 has 4 done, and no item
 *   is answered. Its likely finish moves to Thursday 2 December 2027.
 *
 * The contract's milestones are added to the Schedule by hand, as a project manager adds milestones: the
 * reading that would offer them runs only with Deputy on (journey F5 walks that), and the fixture plays
 * with Deputy off.
 */
import { createTRPCClient, httpLink } from '@trpc/client';
import superjson from 'superjson';
import { DEMO } from '@almodeer/db';
import { ORG_HEADER, type createApp } from '../src/app';
import type { AppRouter } from '../src/router';

type App = ReturnType<typeof createApp>['app'];
type Api = ReturnType<typeof clientOf>;

export type WgPerson = 'layla' | 'hana' | 'yousef' | 'omar' | 'lina' | 'reem';
type Owner = 'tariq' | 'dana' | 'sami' | 'lina';

export const WG_PROJECT = { client: 'Wadi Ghaim Pharmacies', startsOn: '2027-01-03', finishesOn: '2027-07-29' } as const;

/** The names each variant is created with; the slow fixture is the same project under its own name and code. */
export const WG_VARIANTS = {
  demo: { name: 'Wadi Ghaim refill app', code: 'WGR' },
  slow: { name: 'Wadi Ghaim refill app, slow fixture', code: 'WGS' },
} as const;
export type WgVariant = keyof typeof WG_VARIANTS;
export const WG_DEFINITION_OF_DONE = ['Meets its acceptance criteria.', 'Reviewed by someone who did not build it.'];
export const WG_TODAY = '2027-03-10';

/**
 * Our people and the client's, as the New project page's third step adds them: each with the role they
 * hold, and an account for those the demo seed has one for (`joins`), who join by accepting an
 * invitation. Dana Yassin, Tariq Habib, Sami Odeh and Bilal Saad have no account.
 */
const PEOPLE = [
  { key: 'hana', name: 'Hana Aziz', title: 'PMO analyst', email: 'hana@sarab.example', role: 'co_manager', joins: true },
  { key: 'yousef', name: 'Yousef Karim', title: 'Technical lead', email: 'yousef@sarab.example', role: 'team', joins: true },
  { key: 'omar', name: 'Omar Saleh', title: 'Delivery director', email: 'omar@sarab.example', role: 'sponsor', joins: true },
  { key: 'lina', name: 'Lina Farouk', title: 'Test lead', email: 'lina@sarab.example', role: 'team', joins: true },
  { key: 'dana', name: 'Dana Yassin', title: 'UX designer', email: 'dana@sarab.example', role: 'team', joins: false },
  { key: 'tariq', name: 'Tariq Habib', title: 'Software engineer', email: 'tariq@sarab.example', role: 'team', joins: false },
  { key: 'sami', name: 'Sami Odeh', title: 'Integration engineer', email: 'sami@sarab.example', role: 'team', joins: false },
  { key: 'reem', name: 'Reem Khatib', title: 'Digital products manager', email: 'reem@wadi-ghaim.example', role: 'client_rep', joins: true },
  { key: 'bilal', name: 'Bilal Saad', title: 'Pharmacy operations lead', email: 'bilal@wadi-ghaim.example', role: 'client_rep', joins: false },
] as const;

export const WG_EPICS = [
  { key: 'refill', name: 'Refill ordering' },
  { key: 'review', name: 'Pharmacist review' },
  { key: 'pickup', name: 'Pick-up and payment' },
  { key: 'branch', name: 'Branch tools' },
] as const;
type EpicKey = (typeof WG_EPICS)[number]['key'];

interface Item {
  key: string;
  name: string;
  kind: 'story' | 'bug' | 'task';
  epic: EpicKey | null;
  release: 1 | 2 | null;
  points: number | null;
  owner: Owner | null;
  criteria: string[];
}

const story = (key: string, name: string, epic: EpicKey, release: 1 | 2, points: number, owner: Owner | null, criteria: string[]): Item => ({
  key,
  name,
  kind: 'story',
  epic,
  release,
  points,
  owner,
  criteria,
});

/** The backlog in its order, as Yousef Karim writes it on 31 December 2026; the bug comes on 3 March 2027. */
export const WG_ITEMS: readonly Item[] = [
  story('s1a', 'Sign in with a phone number', 'refill', 1, 5, 'tariq', ['A patient signs in with a code sent to their phone.', 'A wrong code three times locks sign-in for ten minutes.']),
  story('s1b', 'See my prescriptions', 'refill', 1, 5, 'dana', ['Lists each prescription with its medicine and its last refill.', 'Shows prescriptions from every branch of Wadi Ghaim Pharmacies.']),
  story('s1c', 'Request a refill', 'refill', 1, 3, 'sami', ['A patient asks for a refill of a listed prescription.', 'The request reaches the pharmacist’s queue at once.']),
  story('s1d', 'Get a message when a refill is approved', 'review', 1, 3, 'lina', ['A message reaches the patient when the pharmacist approves.', 'The message names the branch and the pick-up day.']),
  story('s2a', 'Pharmacist sees the refill queue', 'review', 1, 5, 'sami', ['The queue lists requests oldest first.', 'Each request shows the patient and the medicine.']),
  story('s2b', 'Pharmacist checks the prescription', 'review', 1, 5, 'tariq', ['The pharmacist sees the prescription’s doctor and date.', 'An expired prescription is marked before approval.']),
  story('s2c', 'Cancel a refill request', 'refill', 1, 2, 'dana', ['A patient cancels a request before it is approved.', 'The pharmacist’s queue drops the cancelled request.']),
  story('s2d', 'Choose a pick-up time', 'pickup', 1, 3, 'lina', ['A patient picks a time within the branch’s hours.', 'Times already full are not offered.']),
  story('s3a', 'Choose a branch for pick-up', 'pickup', 1, 3, 'tariq', ['Shows the branches near the patient.', 'A patient can change the branch until approval.']),
  story('s3b', 'Save a favourite branch', 'pickup', 1, 2, 'dana', ['A patient marks one branch as their favourite.', 'New requests start at the favourite branch.']),
  story('s3c', 'Pharmacist adds a note to a refill', 'review', 1, 5, 'sami', ['The pharmacist adds a note the patient can read.', 'The note shows on the patient’s request.']),
  story('s3d', 'Refill reminders', 'refill', 1, 5, 'lina', ['A patient chooses to be reminded before a refill runs out.', 'A reminder names the medicine and the day.']),
  story('s3e', 'See the price before ordering', 'pickup', 1, 3, 'tariq', ['Shows the price and what insurance covers.', 'The price matches what the branch charges.']),
  story('s3f', 'Pharmacist rejects a refill with a reason', 'review', 1, 2, 'dana', ['The pharmacist chooses a reason from a list or writes one.', 'The patient sees the reason.']),
  story('s4a', 'Reorder a refill from the prescription history', 'refill', 1, 5, 'tariq', ['One tap reorders a past prescription.', 'The reorder keeps the last branch and pick-up time.']),
  story('s4b', 'See when a refill is ready', 'refill', 1, 3, 'dana', ['The patient sees the refill ready for pick-up.', 'The ready time shows in the patient’s language.']),
  story('s4c', 'Pharmacist approves or queries a refill', 'review', 1, 5, 'sami', ['The pharmacist approves, or asks the patient a question.', 'A question waits for the patient’s answer before approval.']),
  story('s4d', 'Pay on pick-up or online', 'pickup', 1, 2, 'dana', []),
  story('s4e', 'Show each branch’s opening hours', 'pickup', 1, 1, 'sami', ['Hours show for every branch.', 'Today’s hours come first.']),
  story('b1', 'Pay with a saved card', 'pickup', 1, 5, null, ['A patient saves a card for later payments.', 'A saved card can be removed.']),
  story('b2', 'Order a refill for a family member', 'refill', 1, 8, null, ['A patient adds a family member’s prescription with their consent.', 'Each request shows whose prescription it is for.']),
  story('b3', 'Pharmacist sees the refill history', 'review', 1, 5, null, ['Lists a patient’s past refills with their dates.', 'Shows who approved each refill.']),
  story('b4', 'Show a pick-up code at the counter', 'pickup', 1, 3, null, ['The patient shows a code at the counter.', 'The code works once.']),
  story('b5', 'Cancel a pick-up', 'pickup', 1, 3, null, ['A patient cancels a pick-up before the day.', 'The branch sees the cancellation.']),
  story('b6', 'Switch between Arabic and English', 'refill', 1, 3, null, ['Every screen reads in Arabic and in English.', 'The choice is kept for the next visit.']),
  story('r2a', 'Branch stock of each medicine', 'branch', 2, 8, null, ['Branch staff see the stock of each medicine.', 'Stock goes down when a refill is collected.']),
  story('r2b', 'Branch staff see the day’s pick-ups', 'branch', 2, 8, null, ['Lists the day’s pick-ups by time.', 'Shows which refills are ready.']),
  story('r2c', 'Mark a refill as collected', 'branch', 2, 5, null, ['Branch staff mark a refill collected at the counter.', 'The patient’s history shows it collected.']),
  story('r2d', 'Branch manager’s daily summary', 'branch', 2, 8, null, ['Counts the day’s refills requested, ready and collected.', 'Arrives each morning.']),
  story('r2e', 'Move a refill to another branch', 'branch', 2, 8, null, ['Branch staff move a refill to another branch.', 'The patient is told the new branch.']),
  story('r2f', 'Branch staff set the opening hours', 'branch', 2, 5, null, ['Branch staff set the hours for each day.', 'Patients see the new hours at once.']),
  story('r2g', 'Print a pick-up slip', 'branch', 2, 3, null, ['Prints the patient’s name, the medicine and the code.', 'Fits a receipt printer.']),
  story('r2h', 'Branch staff search for a patient', 'branch', 2, 5, null, ['Finds a patient by name or phone number.', 'Shows only the branch’s own patients.']),
  story('r2i', 'Hold a refill past its pick-up day', 'branch', 2, 5, null, ['Branch staff hold a refill for up to three more days.', 'The patient is told the new last day.']),
  story('r2j', 'Branch report of uncollected refills', 'branch', 2, 5, null, ['Lists refills not collected after their last day.', 'Can be exported to Excel.']),
  { key: 'pipeline', name: 'Set up the build pipeline', kind: 'task', epic: null, release: null, points: null, owner: null, criteria: ['Every change is built and tested.'] },
];

/** The bug Lina Farouk finds during Sprint 4. */
export const WG_BUG: Item = {
  key: 'bug',
  name: 'The refill list shows expired prescriptions',
  kind: 'bug',
  epic: 'refill',
  release: 1,
  points: 2,
  owner: 'lina',
  criteria: ['Expired prescriptions are left out of the refill list.'],
};

type Column = 'to_do' | 'in_progress' | 'in_review' | 'done';

/**
 * How each sprint was played: what was planned into it at its start (besides what the last close
 * carried into it), what was added, each move by day, and where each unfinished item went at its close.
 */
interface SprintPlay {
  goal: string;
  planned: string[];
  moves: { item: string; on: string; to: Column }[];
  /** Whether the sprint closes on its last day; the running sprint does not. */
  closes: boolean;
  /** Unfinished items at the close: to the next sprint, or back to the backlog. */
  carried: Record<string, 'next' | 'backlog'>;
  /** Reem accepts every done item on the sprint's last day, in the app, before it closes. */
  accepted: boolean;
  /** The day Lina Farouk finds the bug, which joins the running sprint. */
  found?: string;
}

/** The sprints' goals, the same in both variants: Yousef Karim sets each at planning. */
const GOALS = [
  'A patient signs in, sees their prescriptions and asks for a refill.',
  'Pharmacists see, check and answer refill requests.',
  'A patient chooses where and when to collect a refill.',
  'Reorder in one tap and know when a refill is ready.',
] as const;

export const WG_SPRINTS: SprintPlay[] = [
  {
    goal: GOALS[0],
    planned: ['s1a', 's1b', 's1c', 's1d'],
    moves: [{ item: 's1c', on: '2027-01-21', to: 'done' }, { item: 's1a', on: '2027-01-25', to: 'done' }, { item: 's1b', on: '2027-01-27', to: 'done' }],
    closes: true,
    carried: { s1d: 'backlog' },
    accepted: true,
  },
  {
    goal: GOALS[1],
    planned: ['s1d', 's2a', 's2b', 's2c', 's2d'],
    moves: [
      { item: 's1d', on: '2027-02-02', to: 'done' },
      { item: 's2c', on: '2027-02-03', to: 'done' },
      { item: 's2a', on: '2027-02-07', to: 'done' },
      { item: 's2d', on: '2027-02-09', to: 'done' },
      { item: 's2b', on: '2027-02-11', to: 'done' },
    ],
    closes: true,
    carried: {},
    accepted: true,
  },
  {
    goal: GOALS[2],
    planned: ['s3a', 's3b', 's3c', 's3d', 's3e', 's3f'],
    moves: [
      { item: 's3b', on: '2027-02-16', to: 'done' },
      { item: 's3f', on: '2027-02-17', to: 'done' },
      { item: 's3c', on: '2027-02-21', to: 'done' },
      { item: 's3e', on: '2027-02-23', to: 'done' },
      { item: 's3d', on: '2027-02-25', to: 'done' },
    ],
    closes: true,
    carried: { s3a: 'next' },
    accepted: true,
  },
  {
    goal: GOALS[3],
    planned: ['s4a', 's4b', 's4c', 's4d', 's4e'],
    moves: [
      { item: 's3a', on: '2027-02-28', to: 'in_progress' },
      { item: 's4c', on: '2027-03-01', to: 'in_progress' },
      { item: 's4a', on: '2027-03-02', to: 'done' },
      { item: 's4b', on: '2027-03-04', to: 'done' },
      { item: 's4e', on: '2027-03-07', to: 'in_progress' },
      { item: 's4d', on: '2027-03-08', to: 'done' },
      { item: 'bug', on: '2027-03-08', to: 'done' },
      { item: 's4c', on: '2027-03-09', to: 'in_review' },
    ],
    closes: false,
    carried: {},
    accepted: false,
    found: '2027-03-03',
  },
];

/** The slow fixture's sprints: the same backlog, finishing 6, 9 and 9 points, then 4 so far, each carrying on what it did not finish; nothing is answered. */
export const WG_SLOW_SPRINTS: SprintPlay[] = [
  {
    goal: GOALS[0],
    planned: ['s1a', 's1b', 's1c', 's1d'],
    moves: [{ item: 's1c', on: '2027-01-24', to: 'done' }, { item: 's1d', on: '2027-01-27', to: 'done' }],
    closes: true,
    carried: { s1a: 'next', s1b: 'next' },
    accepted: false,
  },
  {
    goal: GOALS[1],
    planned: ['s2a', 's2c', 's3b'],
    moves: [{ item: 's2c', on: '2027-02-04', to: 'done' }, { item: 's1b', on: '2027-02-09', to: 'done' }, { item: 's3b', on: '2027-02-11', to: 'done' }],
    closes: true,
    carried: { s1a: 'next', s2a: 'next' },
    accepted: false,
  },
  {
    goal: GOALS[2],
    planned: ['s2d', 's3e', 's4b', 's3a'],
    moves: [{ item: 's2d', on: '2027-02-18', to: 'done' }, { item: 's3e', on: '2027-02-22', to: 'done' }, { item: 's4b', on: '2027-02-25', to: 'done' }],
    closes: true,
    carried: { s1a: 'next', s2a: 'next', s3a: 'next' },
    accepted: false,
  },
  {
    goal: GOALS[3],
    planned: ['s4e', 's3f', 's3c'],
    moves: [{ item: 's3a', on: '2027-03-02', to: 'done' }, { item: 's4e', on: '2027-03-08', to: 'done' }],
    closes: false,
    carried: {},
    accepted: false,
  },
];

/** The ids the play wrote, for the tests and the journeys that read the project. */
export interface WadiGhaimIds {
  project: string;
  code: string;
  partyUs: string;
  partyClient: string;
  people: Record<string, string>;
  tasks: Record<'discovery' | 'agree' | 'write' | 'build' | 'rollout' | 'train' | 'rollOut' | 'firstRelease' | 'fullRelease' | 'rolloutComplete', string>;
  releases: Record<1 | 2, string>;
  epics: Record<EpicKey, string>;
  items: Record<string, string>;
  sprints: Record<number, string>;
  columns: Record<Column, string>;
}

/** A tRPC client over the app in process, signed in with a session's cookie, acting in the demo organisation. */
export function clientOf(app: App, cookie: string) {
  return createTRPCClient<AppRouter>({
    links: [
      httpLink({
        url: 'http://localhost/trpc',
        transformer: superjson,
        headers: () => ({ cookie, [ORG_HEADER]: DEMO.org }),
        fetch: ((url: string, init?: RequestInit) => app.fetch(new Request(url, init))) as never,
      }),
    ],
  });
}

/** Signs in through the development endpoint and returns the session's cookie. */
export async function signInDev(app: App, email: string, origin: string): Promise<string> {
  const res = await app.fetch(
    new Request('http://localhost/api/auth/dev/sign-in', { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify({ email }) }),
  );
  if (res.status !== 200) throw new Error(`Development sign-in failed for ${email}: ${res.status}`);
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}

export interface PlayOptions {
  app: App;
  /** The server's settings, whose pinned day the play moves day by day. */
  env: { ALMODEER_TODAY?: string; APP_ORIGIN: string };
  /** The demo, or the slow fixture of the server's status tests. */
  variant?: WgVariant;
}

/** Plays Wadi Ghaim refill app's history from 31 December 2026 to 10 March 2027 through the server's routes. */
export async function playWadiGhaim(o: PlayOptions): Promise<WadiGhaimIds> {
  const variant = o.variant ?? 'demo';
  const U = DEMO.users;
  const cookies = new Map<WgPerson, string>();
  for (const who of ['layla', 'hana', 'yousef', 'omar', 'lina', 'reem'] as const) cookies.set(who, await signInDev(o.app, U[who].email, o.env.APP_ORIGIN));
  const as = (who: WgPerson): Api => clientOf(o.app, cookies.get(who)!);
  const on = (day: string) => {
    o.env.ALMODEER_TODAY = day;
  };
  const layla = as('layla');
  const yousef = as('yousef');
  const lina = as('lina');
  const reem = as('reem');

  // Thursday 31 December 2026: Layla Haddad creates the project from the Mixed template, with the client taking part in the sprints and the people of the sheet's third step.
  on('2026-12-31');
  const made = await layla.newProject.create.mutate({
    ...WG_VARIANTS[variant],
    client: WG_PROJECT.client,
    ourParty: null,
    startsOn: WG_PROJECT.startsOn,
    finishesOn: WG_PROJECT.finishesOn,
    template: 'mixed',
    approach: 'mixed',
    managerId: null,
    clientPart: 'with_client',
    people: PEOPLE.map((p) => ({ name: p.name, email: p.email, roleTitle: p.title, role: p.role })),
    language: 'en',
  });
  const project = made.projectId;
  const parties = { us: made.ourPartyId, client: made.clientPartyId! };
  // Those with an account join through their invitations, each to their own party.
  for (const p of PEOPLE) {
    if (!p.joins) continue;
    const guest = p.role === 'client_rep';
    const invited = await layla.invitations.create.mutate({ email: p.email, orgRole: guest ? 'guest' : 'member', projectId: project, projectRole: p.role, partyId: guest ? parties.client : undefined });
    await as(p.key as WgPerson).invitations.accept.mutate({ id: invited.id });
  }
  const people = Object.fromEntries((await layla.projects.people.query({ projectId: project })).parties.flatMap((pa) => pa.people.map((pe) => [pe.name, pe.id] as const)));
  const person = (key: string) => people[PEOPLE.find((p) => p.key === key)?.name ?? 'Layla Haddad']!;

  // How the work runs: two-week sprints in points, the client taking part with Reem Khatib as product owner, Yousef Karim as team lead, and the team's definition of done.
  const setup = (await layla.approach.get.query({ projectId: project })).setup!;
  const setUp = await layla.approach.setup.mutate({
    projectId: project,
    version: setup.version,
    sprintWeeks: 2,
    estimates: 'points',
    clientPart: 'with_client',
    productOwnerId: person('reem'),
    teamLeadId: person('yousef'),
  });
  await layla.approach.definitionOfDone.mutate({ projectId: project, version: setUp.version, lines: WG_DEFINITION_OF_DONE });
  // The board's four default columns, with In review holding three at most.
  const board = await layla.sprints.board.query({ projectId: project });
  const columns = Object.fromEntries(board.columns.map((c) => [c.preset!, c.id])) as Record<Column, string>;
  const review = board.columns.find((c) => c.preset === 'in_review')!;
  await layla.sprints.setColumn.mutate({ projectId: project, columnId: review.id, version: review.version, name: null, limit: 3 });

  // The outline: Discovery step by step, Build in sprints, Rollout step by step, and the contract's three milestones.
  const add = async (name: string, extra: { parentId?: string; duration?: number; milestone?: boolean; deadline?: string } = {}) =>
    (await layla.plan.addTask.mutate({ projectId: project, name, ...extra })).id;
  const discovery = await add('Discovery');
  const agree = await add('Agree the refill journeys with the pharmacists', { parentId: discovery, duration: 5 });
  const write = await add('Write the first backlog', { parentId: discovery, duration: 5 });
  const build = await add('Build');
  const rollout = await add('Rollout');
  const train = await add('Train pharmacy staff', { parentId: rollout, duration: 10 });
  const rollOut = await add('Roll out to the branches', { parentId: rollout, duration: 20 });
  const milestones = [
    { name: 'First release accepted', due: '2027-04-29', source: 'Clause 3.2' },
    { name: 'Full release accepted', due: '2027-07-01', source: 'Clause 3.3' },
    { name: 'Rollout complete', due: '2027-07-29', source: 'Clause 3.4' },
  ];
  const milestoneIds: string[] = [];
  for (const m of milestones) {
    const id = await add(m.name, { milestone: true, deadline: m.due });
    const version = (await layla.plan.get.query({ projectId: project })).tasks.find((t) => t.id === id)!.version;
    await layla.plan.updateTask.mutate({ taskId: id, version, deadlineSource: m.source, owedToPartyId: parties.client });
    milestoneIds.push(id);
  }
  const [firstRelease, fullRelease, rolloutComplete] = milestoneIds as [string, string, string];
  await layla.plan.addLinks.mutate({
    projectId: project,
    links: [
      { predecessorId: agree, successorId: write },
      { predecessorId: write, successorId: build },
      { predecessorId: build, successorId: train },
      { predecessorId: train, successorId: rollOut },
      { predecessorId: rollOut, successorId: rolloutComplete },
    ],
  });
  for (const [task, who] of [[agree, 'dana'], [write, 'yousef'], [train, 'hana'], [rollOut, 'tariq']] as const) {
    await layla.plan.assign.mutate({ taskId: task, assignees: [{ personId: person(who), allocation: 100 }], expected: [] });
  }
  const buildVersion = (await layla.plan.get.query({ projectId: project })).tasks.find((t) => t.id === build)!.version;
  await layla.sprints.phase.mutate({ projectId: project, taskId: build, version: buildVersion, plannedSprints: 10 });
  // The releases, each delivering a contract milestone, which the Schedule then plans on the release's planned date.
  const r1 = (await layla.releases.create.mutate({ projectId: project, name: null, milestoneId: firstRelease, plannedOn: '2027-04-08' })).id;
  const r2 = (await layla.releases.create.mutate({ projectId: project, name: null, milestoneId: fullRelease, plannedOn: '2027-06-03' })).id;

  // Layla approves the Schedule as it stands: its baseline, with Build one block of its ten sprints and each release's milestone on its planned date.
  await layla.plan.saveBaseline.mutate({ projectId: project });

  // Yousef Karim, the team lead, writes the epics and the backlog. Each item goes to the top of what is not in a sprint, so the last written is first.
  const epics = {} as Record<EpicKey, string>;
  for (const e of WG_EPICS) epics[e.key] = (await yousef.backlog.add.mutate({ projectId: project, kind: 'epic', name: e.name, parentId: build, criteria: [] })).id;
  const items: Record<string, string> = {};
  for (const i of [...WG_ITEMS].reverse()) {
    items[i.key] = (await yousef.backlog.add.mutate({ projectId: project, kind: i.kind, name: i.name, parentId: i.epic ? epics[i.epic] : build, criteria: i.criteria })).id;
  }
  const version = async (id: string) => (await layla.backlog.item.query({ projectId: project, taskId: id })).item.version;
  const prepare = async (i: Item) => {
    const id = items[i.key]!;
    if (i.points !== null) await yousef.backlog.estimate.mutate({ projectId: project, taskId: id, version: await version(id), estimate: i.points });
    if (i.release) await layla.backlog.setRelease.mutate({ projectId: project, taskId: id, version: await version(id), releaseId: i.release === 1 ? r1 : r2 });
    if (i.owner) await layla.plan.assign.mutate({ taskId: id, assignees: [{ personId: person(i.owner), allocation: 100 }], expected: [] });
  };
  for (const i of WG_ITEMS) await prepare(i);
  // Layla shares Release 1 with Wadi Ghaim Pharmacies, once for what is added to it later.
  await layla.backlog.share.mutate({ projectId: project, partyId: parties.client, subject: 'release', id: r1 });

  // Discovery's two tasks, done on time.
  const done = async (task: string, day: string) => {
    on(day);
    const v = (await layla.plan.get.query({ projectId: project })).tasks.find((t) => t.id === task)!.version;
    await layla.plan.setProgressMany.mutate({ projectId: project, tasks: [{ taskId: task, version: v, status: 'done' }] });
  };
  await done(agree, '2027-01-07');
  await done(write, '2027-01-14');

  // The sprints, each from a Sunday to the second Thursday after it, laid across Build when it was marked.
  const sprintIds: Record<number, string> = {};
  for (const s of (await layla.backlog.page.query({ projectId: project })).sprints) sprintIds[s.number] = s.id;
  const move = async (key: string, to: Column, day: string) => {
    on(day);
    // Lina Farouk moves her own items; Yousef Karim, the team lead, moves those of the people without an account.
    const who = [...WG_ITEMS, WG_BUG].find((i) => i.key === key)!.owner === 'lina' ? lina : yousef;
    await who.sprints.moveItem.mutate({ projectId: project, taskId: items[key]!, version: await version(items[key]!), columnId: columns[to] });
  };
  // Lina finds the bug; Yousef estimates it, Layla puts it in Release 1 for Lina, and Yousef adds it to the running sprint.
  const findBug = async (day: string, sprintId: string) => {
    on(day);
    items.bug = (await lina.backlog.add.mutate({ projectId: project, kind: 'bug', name: WG_BUG.name, parentId: epics.refill, criteria: WG_BUG.criteria })).id;
    await prepare(WG_BUG);
    await yousef.backlog.plan.mutate({ projectId: project, taskId: items.bug, version: await version(items.bug), sprintId });
  };
  for (const play of variant === 'demo' ? WG_SPRINTS : WG_SLOW_SPRINTS) {
    const sprint = (await layla.sprints.planning.query({ projectId: project })).sprint!;
    on(sprint.startsOn);
    for (const key of play.planned) await yousef.backlog.plan.mutate({ projectId: project, taskId: items[key]!, version: await version(items[key]!), sprintId: sprint.id });
    const planned = (await layla.sprints.planning.query({ projectId: project })).sprint!;
    const withGoal = await yousef.sprints.setGoal.mutate({ projectId: project, sprintId: planned.id, version: planned.version, goal: play.goal });
    await yousef.sprints.start.mutate({ projectId: project, sprintId: planned.id, version: withGoal.version });
    for (const m of play.moves) {
      if (play.found && !items.bug && m.on > play.found) await findBug(play.found, sprint.id);
      await move(m.item, m.to, m.on);
    }
    if (!play.closes) continue;
    // On the sprint's last day Reem Khatib accepts every done item in the app, in the demo, and Yousef closes the sprint.
    on(sprint.endsOn);
    if (play.accepted) for (const m of play.moves) if (m.to === 'done') await reem.backlog.accept.mutate({ projectId: project, taskId: items[m.item]!, outcome: 'accepted', reason: null });
    const { sprint: active, next } = await yousef.sprints.closeSheet.query({ projectId: project });
    const choices = Object.fromEntries(Object.entries(play.carried).map(([key, choice]) => [items[key]!, choice]));
    await yousef.sprints.close.mutate({ projectId: project, sprintId: active.id, version: active.version, choices, next: next?.id ?? null });
  }

  on(WG_TODAY);
  return {
    project,
    code: WG_VARIANTS[variant].code,
    partyUs: parties.us,
    partyClient: parties.client,
    people,
    tasks: { discovery, agree, write, build, rollout, train, rollOut, firstRelease, fullRelease, rolloutComplete },
    releases: { 1: r1, 2: r2 },
    epics,
    items,
    sprints: sprintIds,
    columns,
  };
}
