import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { whatIfScenarios, WHAT_IF_NAMES, type WhatIfKey } from '../fixtures/what-if';
import { confirmRegisters, DEMO, setUpContract, startRegisters, trpc } from './helpers';
import { playedTo28March } from './forecastShots';

/**
 * The screenshot matrix's shots of the time machine (docs/foresight.md section 6), on the Qamar patient
 * portal on Wednesday 10 March 2027, with the contract and the dependency log confirmed as journey F4
 * has them: the list with no scenario, a new scenario, the loading state, "Hosting approved seven weeks
 * late" worked out, the penalty's question, the penalty read both ways, moving work after go-live with
 * its change request, the list of four, Compare, and an applied scenario with its Undo. Each shot leaves
 * what the next ones expect, in this order.
 */
export interface WhatIfShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  prepare?: (request: APIRequestContext) => Promise<void>;
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** The contract read and confirmed, and the dependency log confirmed, as the project manager; each step skipped once done. */
async function setUp(request: APIRequestContext): Promise<void> {
  await setUpContract(request);
  await startRegisters(request);
  await confirmRegisters(request, ['dependencies']);
}

type Plan = { plan: { schedule: { tasks: { id: string; name: string }[]; links: { id: string; predecessorId: string; successorId: string }[] }; dependencies: { id: string; title: string }[] } };
type Listed = { scenarios: { id: string; name: string; state: string; version: number }[] };

/** The four fixture scenarios, kept once, by their names. */
async function scenarios(request: APIRequestContext): Promise<Record<WhatIfKey, string>> {
  await setUp(request);
  const kept = (await trpc<Listed>(request, 'whatIf.list', { projectId: DEMO.project }, 'query')).scenarios;
  const ids = {} as Record<WhatIfKey, string>;
  for (const key of Object.keys(WHAT_IF_NAMES) as WhatIfKey[]) {
    const found = kept.find((k) => k.name === WHAT_IF_NAMES[key]);
    if (found) ids[key] = found.id;
  }
  if (Object.keys(ids).length === Object.keys(WHAT_IF_NAMES).length) return ids;
  // The records are read only to make the scenarios not kept yet: once one is applied, the plan's links are its own.
  const { plan } = await trpc<Plan>(request, 'whatIf.get', { projectId: DEMO.project, id: null }, 'query');
  const task = (name: string) => plan.schedule.tasks.find((t) => t.name === name)!.id;
  const all = whatIfScenarios({
    task,
    link: (from, to) => plan.schedule.links.find((l) => l.predecessorId === task(from) && l.successorId === task(to))!.id,
    dependency: (words) => plan.dependencies.find((d) => d.title.includes(words))!.id,
  });
  for (const key of Object.keys(all) as WhatIfKey[]) {
    if (ids[key]) continue;
    const s = all[key];
    ids[key] = (await trpc<{ id: string }>(request, 'whatIf.save', { projectId: DEMO.project, id: null, version: null, name: s.name, changes: s.changes, base: 'plan' }, 'mutation')).id;
  }
  return ids;
}

/** Go-live named as the date the delay penalty counts from, once. */
async function anchored(request: APIRequestContext): Promise<Record<WhatIfKey, string>> {
  const ids = await scenarios(request);
  type Page = { result: { money: { penalties: { penaltyId: string; anchor: unknown }[] } }; plan: { schedule: { tasks: { id: string; name: string }[] } } };
  const page = await trpc<Page>(request, 'whatIf.get', { projectId: DEMO.project, id: ids.holidays }, 'query');
  const penalty = page.result.money.penalties[0]!;
  if (!penalty.anchor) {
    const golive = page.plan.schedule.tasks.find((t) => t.name === 'Go-live')!.id;
    await trpc(request, 'whatIf.setPenaltyAnchor', { projectId: DEMO.project, penaltyId: penalty.penaltyId, taskId: golive }, 'mutation');
  }
  return ids;
}

/** "Start the build while the design is reviewed" applied to the Schedule, once. */
async function applied(request: APIRequestContext): Promise<string> {
  const ids = await anchored(request);
  const kept = (await trpc<Listed>(request, 'whatIf.list', { projectId: DEMO.project }, 'query')).scenarios.find((s) => s.id === ids.overlap)!;
  if (kept.state !== 'applied') await trpc(request, 'whatIf.applyToSchedule', { projectId: DEMO.project, id: ids.overlap, version: kept.version }, 'mutation');
  return `/plan/what-if/${ids.overlap}`;
}

/** Every applied scenario undone, so the shots after the time machine's read the Schedule as seeded. */
export async function undoApplied(request: APIRequestContext): Promise<void> {
  const kept = (await trpc<Listed>(request, 'whatIf.list', { projectId: DEMO.project }, 'query')).scenarios;
  for (const s of kept.filter((k) => k.state === 'applied')) await trpc(request, 'whatIf.undo', { projectId: DEMO.project, id: s.id }, 'mutation');
}

const sentence = (p: Page) => expect(p.getByTestId('scenario-sentence').first()).toBeVisible();
const fromServer = (p: Page, ar: boolean) => expect(p.getByText(ar ? 'حُسب على الخادم.' : 'Worked out on the server.').first()).toBeVisible();
const scrollTo = (p: Page, testId: string) => p.getByTestId(testId).first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
/** On a phone the full result opens as a sheet, under the pinned first sentence. */
async function fullResult(p: Page, ar: boolean): Promise<void> {
  if ((p.viewportSize()?.width ?? 0) >= 600) return;
  await p.getByRole('button', { name: ar ? 'عرض النتيجة كاملة' : 'Show the full result' }).click();
  await expect(p.getByRole('dialog')).toBeVisible();
}

export function whatIfShots(): WhatIfShot[] {
  return [
    // Before any scenario is kept: first, on the contract and the dependency log as F4 begins.
    { name: 'what-if-empty', signedIn: true, path: '/plan/what-if', prepare: setUp, ready: (p) => expect(p.getByTestId('what-if-answer')).toBeVisible() },
    { name: 'what-if-new', signedIn: true, path: '/plan/what-if/new', prepare: setUp, ready: async (p, ar) => fromServer(p, ar) },
    {
      name: 'what-if-loading',
      signedIn: true,
      path: '/plan/what-if/new',
      prepare: setUp,
      // The scenario's page held back, so its designed loading state shows.
      before: async (p) => {
        await p.route(/\/trpc\/[^?]*whatIf\.get/, () => undefined);
      },
      ready: async (p) => {
        await expect(p.getByRole('navigation').first()).toBeVisible();
        await p.waitForTimeout(800);
      },
    },
    {
      name: 'what-if-scenario',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await scenarios(r)).hosting}`,
      ready: async (p, ar) => {
        await sentence(p);
        await fromServer(p, ar);
      },
    },
    {
      name: 'what-if-penalty-question',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await scenarios(r)).holidays}`,
      ready: async (p, ar) => {
        await fullResult(p, ar);
        await expect(p.getByTestId('penalty-question')).toBeVisible();
        await scrollTo(p, 'penalty-question');
      },
    },
    {
      name: 'what-if-penalty',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await anchored(r)).holidays}`,
      ready: async (p, ar) => {
        await fullResult(p, ar);
        await expect(p.getByTestId('penalty')).toBeVisible();
        await scrollTo(p, 'penalty');
      },
    },
    {
      name: 'what-if-scope',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await anchored(r)).messaging}`,
      ready: async (p, ar) => {
        await sentence(p);
        await expect(p.getByRole('button', { name: ar ? 'صياغة طلب تغيير' : 'Draft a change request' })).toBeVisible();
      },
    },
    { name: 'what-if-list', signedIn: true, path: '/plan/what-if', prepare: async (r) => void (await anchored(r)), ready: async (p) => expect(p.getByTestId('scenario-row')).toHaveCount(Object.keys(WHAT_IF_NAMES).length) },
    {
      name: 'what-if-compare',
      signedIn: true,
      path: async (r) => {
        const ids = await anchored(r);
        return `/plan/what-if/compare?ids=${[ids.hosting, ids.overlap, ids.holidays].join(',')}`;
      },
      ready: async (p) => {
        await expect(p.getByTestId('compare-sentence')).toBeVisible();
        await expect(p.getByTestId('compare-column').first()).toBeVisible();
      },
    },
    // Last: applying changes the Schedule, which every shot before reads as seeded.
    {
      name: 'what-if-applied',
      signedIn: true,
      path: applied,
      ready: async (p, ar) => {
        await sentence(p);
        await expect(p.getByRole('button', { name: ar ? 'تراجع' : 'Undo', exact: true }).first()).toBeVisible();
      },
    },
  ];
}

/**
 * A scenario's chances (docs/foresight.md section 6.3), once the Qamar patient portal has eight stretches:
 * "Holidays from 16 to 20 May 2027" with QPP's fixture progress played to 28 March 2027, its Schedule
 * replayed at each stretch's pace beside the plan as it is. It moves the day, so it comes after every
 * shot of 10 March.
 */
export function whatIfChancesShot(): WhatIfShot {
  return {
    name: 'what-if-chances',
    signedIn: true,
    path: async (r) => {
      const ids = await anchored(r);
      // On the Schedule as seeded: a scenario the shots before applied is undone first.
      await undoApplied(r);
      await playedTo28March(r);
      return `/plan/what-if/${ids.holidays}`;
    },
    ready: async (p, ar) => {
      await fullResult(p, ar);
      await expect(p.getByTestId('scenario-chances')).toBeVisible();
      await fromServer(p, ar);
      await scrollTo(p, 'key-date');
    },
  };
}

