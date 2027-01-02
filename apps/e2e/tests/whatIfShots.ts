import { expect, request as requests, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { whatIfPageWords } from '@almodeer/i18n';
import { REVIEW_LONGER, whatIfScenarios, WHAT_IF_NAMES, type WhatIfKey } from '../fixtures/what-if';
import { PORT } from '../server-env';
import { confirmRegisters, DEMO, setUpContract, startRegisters, trpc, USERS, whole } from './helpers';
import { playedTo28March } from './forecastShots';
import { exactly } from './plan-pages';
import { anyCount, DAY, loads, localeOf, notLoaded, toTop, within, wordsOf } from './shot-page';
import { failAnswer } from './shot-states';

/**
 * The screenshot matrix's shots of What if (docs/foresight.md section 6), on the Qamar patient
 * portal on Wednesday 10 March 2027, with the contract and the dependency log confirmed as journey F4
 * has them: the page with nothing kept and the questions it offers, what can be tried, each kind of
 * change that no other shot has, as it is first tried, the loading state, the page when it can't be
 * read and a change whose figures the server can't check, "Hosting approved seven weeks late" worked
 * out, a phone's handle held mid-drag, the penalty's question, the penalty read both ways, moving work
 * after go-live with its change request, the four that are kept, three of them side by side with the
 * fourth named under them, one that was moved with its Undo, and the move refused once Hana Aziz
 * changed a task it touches. Each shot leaves what the next ones expect, in this order.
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

/** Every applied scenario undone, so the shots after What if's read the Schedule as seeded. */
export async function undoApplied(request: APIRequestContext): Promise<void> {
  const kept = (await trpc<Listed>(request, 'whatIf.list', { projectId: DEMO.project }, 'query')).scenarios;
  for (const s of kept.filter((k) => k.state === 'applied')) await trpc(request, 'whatIf.undo', { projectId: DEMO.project, id: s.id }, 'mutation');
}

const main = (p: Page) => p.getByRole('main');
const words = (ar: boolean) => whatIfPageWords(localeOf(ar), DAY);

/** A change is there with the end date that answers it, and the server's figures have replaced the app's: the answer is no longer busy. */
async function answered(p: Page, ar: boolean): Promise<void> {
  await whole(p, words(ar).name);
  await expect(main(p).locator('[aria-busy="false"]').first()).toBeVisible();
  await expect(main(p).locator('[aria-busy="true"]')).toHaveCount(0);
}
/** The end date the change gives, which answers what it asks. */
const answer = (p: Page) => main(p).locator('[aria-busy]').getByRole('heading', { level: 2 }).first();
/** A row under the answer opens the money that the change moves. */
async function money(p: Page, ar: boolean): Promise<Locator> {
  const { title } = words(ar).money;
  await answered(p, ar);
  await main(p).getByRole('button', { name: title, exact: true }).click();
  const panel = p.getByRole('dialog', { name: title });
  await expect(panel).toBeVisible();
  return panel;
}
/** Side by side, each that is shown opens by its name. */
const shown = (p: Page, key: WhatIfKey) => {
  const name = within(WHAT_IF_NAMES[key]);
  return main(p).getByRole('link', { name }).or(main(p).getByRole('button', { name })).first();
};
const SIDE = ['hosting', 'overlap', 'holidays'] as const;
const compared = async (r: APIRequestContext) => {
  const ids = await anchored(r);
  return `/plan/what-if/compare?ids=${SIDE.map((key) => ids[key]).join(',')}`;
};

/** "Start the build while the design is reviewed" undone and worked out again, so it can be applied. */
async function workedOutAgain(request: APIRequestContext): Promise<string> {
  const ids = await anchored(request);
  await undoApplied(request);
  const kept = (await trpc<Listed>(request, 'whatIf.list', { projectId: DEMO.project }, 'query')).scenarios.find((s) => s.id === ids.overlap)!;
  const all = await trpc<{ scenario: { version: number; changes: unknown[] } }>(request, 'whatIf.get', { projectId: DEMO.project, id: ids.overlap }, 'query');
  await trpc(request, 'whatIf.save', { projectId: DEMO.project, id: ids.overlap, version: all.scenario.version, name: kept.name, changes: all.scenario.changes, base: 'plan' }, 'mutation');
  return `/plan/what-if/${ids.overlap}`;
}

/**
 * Build appointment booking changed by Hana Aziz while the scenario is open, so applying it is refused.
 * Her change is to the task's notes, which move no date, so the Schedule the shots after this one read is as seeded.
 */
async function hanaChangesBooking(): Promise<void> {
  const hana = await requests.newContext({ baseURL: `http://localhost:${PORT}` });
  try {
    expect((await hana.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } })).ok()).toBe(true);
    const task = (await trpc<{ tasks: { id: string; name: string; version: number; notes: string | null }[] }>(hana, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((t) => t.name === 'Build appointment booking')!;
    const notes = task.notes === 'Two more screens to build.' ? 'Two more screens to build, as agreed.' : 'Two more screens to build.';
    await trpc(hana, 'plan.updateTask', { taskId: task.id, version: task.version, notes }, 'mutation');
  } finally {
    await hana.dispose();
  }
}

/** A new scenario with Client review of the design's length set, as the phone's slider starts it. */
async function reviewLonger(request: APIRequestContext): Promise<string> {
  await setUp(request);
  const { plan } = await trpc<Plan>(request, 'whatIf.get', { projectId: DEMO.project, id: null }, 'query');
  const review = plan.schedule.tasks.find((t) => t.name === REVIEW_LONGER.task)!.id;
  return `/plan/what-if/new?name=${encodeURIComponent('Client review takes longer')}&change=duration&task=${review}`;
}

/** Drags the handle from its value to another and holds it there, not let go: the question names those days, and what answers it is worked out for them. */
async function holdSlider(p: Page, ar: boolean): Promise<void> {
  const slider = p.getByRole('slider');
  const before = (await answer(p).textContent()) ?? '';
  await expect(slider).toHaveAttribute('aria-valuenow', String(REVIEW_LONGER.from));
  await slider.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = (await slider.boundingBox())!;
  const y = box.y + box.height / 2;
  // The pointer's place and the days it gives are read from the page as it moves, from the side the scale starts at.
  const rtl = (await p.evaluate(() => document.documentElement.dir)) === 'rtl';
  const x = (along: number) => (rtl ? box.x + box.width - along : box.x + along);
  let along = box.width * 0.1;
  await p.mouse.move(x(along), y);
  await p.mouse.down();
  while (Number(await slider.getAttribute('aria-valuenow')) !== REVIEW_LONGER.to && along < box.width) await p.mouse.move(x((along += 3)), y);
  await expect(slider).toHaveAttribute('aria-valuenow', String(REVIEW_LONGER.to));
  const { count, workdays } = words(ar);
  await expect(main(p).getByRole('group').filter({ has: slider }).last()).toHaveAttribute('aria-label', new RegExp(count(workdays, REVIEW_LONGER.to)));
  await expect(answer(p)).not.toHaveText(before);
  await answered(p, ar);
}

/** One kind of change tried from the list of them, worked out with what it starts from. */
const tried = (kind: 'duration' | 'start' | 'weekdays' | 'duty' | 'assumption' | 'cost'): WhatIfShot => ({
  name: `what-if-${kind}`,
  signedIn: true,
  path: '/plan/what-if',
  prepare: async (r) => {
    await setUp(r);
    // What it rests on is confirmed first: the assumption log is Deputy's draft until then.
    if (kind === 'assumption') await confirmRegisters(r, ['assumptions']);
  },
  ready: async (p, ar) => {
    const { name, try: tries, trying } = words(ar);
    await whole(p, name);
    await main(p).getByRole('button', { name: tries, exact: true }).click();
    await p
      .getByRole('dialog', { name: trying.title })
      .getByRole('button', { name: new RegExp(exactly(wordsOf(ar).m.whatIf.kinds[kind])) })
      .click();
    await answered(p, ar);
  },
});

export function whatIfShots(): WhatIfShot[] {
  return [
    {
      // Before anything is kept: first, on the contract and the dependency log as F4 begins. The questions are of this project's own plan.
      name: 'what-if-empty',
      signedIn: true,
      path: '/plan/what-if',
      prepare: setUp,
      ready: async (p, ar) => {
        const w = words(ar);
        await whole(p, w.name);
        await expect(main(p).getByRole('heading', { level: 2, name: w.start.title, exact: true })).toBeVisible();
        await expect(main(p).getByRole('list').getByRole('button').first()).toBeVisible();
      },
    },
    {
      // What can be tried, by what it changes.
      name: 'what-if-try',
      signedIn: true,
      path: '/plan/what-if',
      prepare: setUp,
      ready: async (p, ar) => {
        const { name, try: tries, trying } = words(ar);
        await whole(p, name);
        await main(p).getByRole('button', { name: tries, exact: true }).click();
        const panel = p.getByRole('dialog', { name: trying.title });
        await expect(panel.getByText(trying.work, { exact: true })).toBeVisible();
        await expect(panel.getByText(trying.waits, { exact: true })).toBeVisible();
      },
    },
    ...(['duration', 'start', 'weekdays', 'duty', 'assumption', 'cost'] as const).map(tried),
    {
      name: 'what-if-loading',
      signedIn: true,
      path: '/plan/what-if',
      prepare: setUp,
      // The plan's figures held back, so the page's shape shows.
      before: async (p) => {
        await p.route(/\/trpc\/[^?]*whatIf\.get/, () => undefined);
      },
      ready: (p) => loads(main(p)),
    },
    { name: 'what-if-error', signedIn: true, path: '/plan/what-if', prepare: setUp, before: (p) => failAnswer(p, 'whatIf.dates'), ready: (p, ar) => notLoaded(main(p), ar) },
    {
      // The page is here and the server can't be asked about the change: its dates are the app's own, and it says so.
      name: 'what-if-unchecked',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await scenarios(r)).hosting}`,
      before: (p) => failAnswer(p, 'whatIf.workOut'),
      ready: async (p, ar) => {
        await expect(main(p).getByText(words(ar).answer.failed, { exact: true })).toBeVisible({ timeout: 30_000 });
        await answered(p, ar);
      },
    },
    {
      name: 'what-if-scenario',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await scenarios(r)).hosting}`,
      ready: async (p, ar) => {
        await answered(p, ar);
        // How many of the contract's dates it would miss, which opens into the dates themselves.
        const { answer: says, count } = words(ar);
        await main(p).getByRole('button', { name: new RegExp(`^${count(says.missed, 6).replace(/\s/g, '\\s')}`) }).click();
        await expect(p.getByRole('list', { name: says.dates }).getByRole('listitem').first()).toBeVisible();
      },
    },
    {
      // The phone's live handle (gate item 9), held mid-drag: the answer has already moved, and is the server's.
      name: 'what-if-slider-drag',
      signedIn: true,
      path: reviewLonger,
      ready: async (p, ar) => {
        await answered(p, ar);
        await holdSlider(p, ar);
      },
    },
    {
      name: 'what-if-penalty-question',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await scenarios(r)).holidays}`,
      ready: async (p, ar) => {
        const { question } = wordsOf(ar).m.whatIf;
        const panel = await money(p, ar);
        const asks = panel.getByText(question.title, { exact: true });
        await expect(asks).toBeVisible();
        await expect(panel.getByRole('radio').first()).toBeVisible();
        await toTop(asks);
      },
    },
    {
      name: 'what-if-penalty',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await anchored(r)).holidays}`,
      ready: async (p, ar) => {
        const { results } = wordsOf(ar).m.whatIf;
        const panel = await money(p, ar);
        await panel.getByRole('button', { name: results.penaltyHow, exact: true }).click();
        await expect(panel.getByRole('table', { name: results.penaltyTable }).getByRole('row').nth(1)).toBeVisible();
        await toTop(panel.getByRole('heading', { name: results.penalty, exact: true }));
      },
    },
    {
      name: 'what-if-scope',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await anchored(r)).messaging}`,
      ready: async (p, ar) => {
        await answered(p, ar);
        await expect(p.getByRole('button', { name: words(ar).bar.request, exact: true })).toBeVisible();
      },
    },
    {
      // All that is kept, each with what it does to the end date: beside the open one on a wide screen, under its name on the others.
      name: 'what-if-list',
      signedIn: true,
      path: '/plan/what-if',
      prepare: async (r) => void (await anchored(r)),
      ready: async (p, ar) => {
        const { label } = words(ar).list;
        await answered(p, ar);
        const beside = p.getByRole('navigation', { name: label });
        if (await beside.isVisible()) return expect(beside.getByRole('link')).toHaveCount(Object.keys(WHAT_IF_NAMES).length);
        await main(p).getByRole('button', { name: new RegExp(`^${exactly(label)}`) }).click();
        await expect(p.getByRole('menuitem').or(p.getByRole('menuitemradio'))).toHaveCount(Object.keys(WHAT_IF_NAMES).length);
      },
    },
    {
      // Three beside the plan as it is. The fourth is named under them, with the way to change which are shown.
      name: 'what-if-compare',
      signedIn: true,
      path: compared,
      ready: async (p, ar) => {
        const { name, side } = words(ar);
        await whole(p, name);
        await expect(main(p).getByText(side.asIs, { exact: true }).first()).toBeVisible();
        for (const key of SIDE) await expect(shown(p, key)).toBeVisible();
        await expect(main(p).getByText(side.hidden, { exact: true })).toBeVisible();
        await expect(main(p).getByRole('button', { name: side.swap, exact: true })).toBeVisible();
      },
    },
    {
      // Which three are shown is chosen in a menu, where a fourth can't be ticked.
      name: 'what-if-compare-swap',
      signedIn: true,
      path: compared,
      ready: async (p, ar) => {
        const { name, side } = words(ar);
        await whole(p, name);
        await main(p).getByRole('button', { name: side.swap, exact: true }).click();
        const ways = p.getByRole('menu').getByRole('menuitemcheckbox');
        await expect(ways).toHaveCount(Object.keys(WHAT_IF_NAMES).length);
        await expect(ways.filter({ hasText: within(WHAT_IF_NAMES.messaging) })).toHaveAttribute('aria-disabled', 'true');
      },
    },
    // Last: moving it into the Schedule changes what every shot before reads as seeded.
    {
      name: 'what-if-applied',
      signedIn: true,
      path: applied,
      ready: async (p, ar) => {
        await whole(p, words(ar).name);
        await expect(answer(p)).toBeVisible();
        await expect(p.getByRole('button', { name: words(ar).bar.undo, exact: true })).toBeVisible();
      },
    },
    {
      // Then the move refused, whole, once Hana Aziz changed a task it touches since it was worked out again.
      name: 'what-if-apply-refused',
      signedIn: true,
      path: workedOutAgain,
      // The page hears of nobody else's changes, so it still offers the move that the server refuses.
      before: async (p) => {
        await p.route(/\/api\/projects\/[^/]+\/events/, (route) => route.abort());
      },
      ready: async (p, ar) => {
        const { bar, count } = words(ar);
        const { refused } = wordsOf(ar).m.whatIf.apply;
        await answered(p, ar);
        await hanaChangesBooking();
        await p.getByRole('button', { name: anyCount((n) => count(bar.move, n)) }).click();
        await expect(main(p).getByText(within(refused))).toBeVisible();
      },
    },
  ];
}

/**
 * A change's chances (docs/foresight.md section 6.3), once the Qamar patient portal has eight stretches:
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
      // On the Schedule as seeded: one that the shots before moved is taken back first.
      await undoApplied(r);
      await playedTo28March(r);
      return `/plan/what-if/${ids.holidays}`;
    },
    ready: async (p, ar) => {
      await answered(p, ar);
      // They stand under the contract's dates once those are shown at the pace so far.
      await p.getByRole('button', { name: words(ar).answer.pace, exact: true }).click();
      const [each] = wordsOf(ar).m.foresight.chances.each.split('{');
      const chances = main(p).getByText(within(each!)).first();
      await expect(chances).toBeVisible();
      await chances.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    },
  };
}
