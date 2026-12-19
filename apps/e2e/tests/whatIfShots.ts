import { expect, request as requests, type APIRequestContext, type Page } from '@playwright/test';
import { REVIEW_LONGER, whatIfScenarios, WHAT_IF_NAMES, type WhatIfKey } from '../fixtures/what-if';
import { PORT } from '../server-env';
import { confirmRegisters, DEMO, setUpContract, startRegisters, trpc, USERS } from './helpers';
import { playedTo28March } from './forecastShots';

/**
 * The screenshot matrix's shots of the time machine (docs/foresight.md section 6), on the Qamar patient
 * portal on Wednesday 10 March 2027, with the contract and the dependency log confirmed as journey F4
 * has them: the list with no scenario, a new scenario with no change yet, the loading state, the error
 * state of the list, a scenario and Compare, "Hosting approved seven weeks late" worked out, a phone's
 * slider held mid-drag, the penalty's question, the penalty read both ways, moving work after go-live
 * with its change request, the list of four, the fourth chosen to compare refused, Compare, an applied
 * scenario with its Undo, and the apply refused once Hana Aziz changed a task it touches. Each shot
 * leaves what the next ones expect, in this order.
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
/** The server's figures have replaced the app's: the answer is no longer busy. */
const fromServer = (p: Page) => expect(p.getByTestId('scenario-answer').first()).toHaveAttribute('aria-busy', 'false');
/** A route of the time machine answered with an error, every time, so the page's designed error state shows once its retries are spent. */
const failing = (route: RegExp) => async (p: Page) => {
  await p.route(route, (r) => r.fulfill({ status: 503, json: { error: 'unavailable' } }));
};
const errorShown = async (p: Page) => {
  await expect(p.getByTestId('what-if-error')).toBeVisible({ timeout: 20_000 });
  await expect(p.getByRole('button', { name: /^(Try again|إعادة المحاولة)$/ })).toBeVisible();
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

/** Drags the first slider from its value to another and holds it there, not let go: the pinned sentence has followed the finger. */
async function holdSlider(p: Page): Promise<void> {
  const slider = p.getByTestId('days-0');
  const sentence = p.getByTestId('scenario-sentence').first();
  const before = (await sentence.textContent()) ?? '';
  await expect(slider).toHaveAttribute('aria-valuenow', String(REVIEW_LONGER.from));
  // In the middle of the screen, clear of the first sentence pinned at the top.
  await slider.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = (await slider.boundingBox())!;
  const max = Number(await slider.getAttribute('aria-valuemax'));
  const min = Number(await slider.getAttribute('aria-valuemin'));
  const rtl = (await p.evaluate(() => document.documentElement.dir)) === 'rtl';
  const x = (v: number) => box.x + (rtl ? 1 - (v - min) / (max - min) : (v - min) / (max - min)) * box.width;
  const drag = async () => {
    await p.mouse.move(x(REVIEW_LONGER.from), box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(x(REVIEW_LONGER.to) + (rtl ? -1 : 1), box.y + box.height / 2, { steps: 8 });
  };
  await drag();
  // Where the first sentence grows a line as the finger moves, the page under the finger shifts and the drag can fall
  // short; the slider's own keys then take it the rest of the way, still held, so the shot holds the value it names.
  const now = Number(await slider.getAttribute('aria-valuenow'));
  if (now !== REVIEW_LONGER.to) {
    await slider.focus();
    const ahead = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    for (let i = 0; i < Math.abs(REVIEW_LONGER.to - now); i++) await p.keyboard.press(now < REVIEW_LONGER.to ? ahead : back);
  }
  await expect(slider).toHaveAttribute('aria-valuenow', String(REVIEW_LONGER.to));
  await expect(sentence).not.toHaveText(before);
}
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
    // With no change yet, nothing is worked out: the page asks for one.
    { name: 'what-if-new', signedIn: true, path: '/plan/what-if/new', prepare: setUp, ready: (p) => expect(p.getByTestId('scenario-empty')).toBeVisible() },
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
        await expect(p.getByRole('progressbar').first()).toBeVisible();
      },
    },
    // The designed error states: the list, a scenario and Compare, each answered with an error once its retries are spent.
    { name: 'what-if-list-error', signedIn: true, path: '/plan/what-if', prepare: setUp, before: failing(/\/trpc\/[^?]*whatIf\.list/), ready: errorShown },
    { name: 'what-if-scenario-error', signedIn: true, path: '/plan/what-if/new', prepare: setUp, before: failing(/\/trpc\/[^?]*whatIf\.get/), ready: errorShown },
    {
      name: 'what-if-compare-error',
      signedIn: true,
      path: async (r) => {
        const ids = await scenarios(r);
        return `/plan/what-if/compare?ids=${[ids.hosting, ids.overlap].join(',')}`;
      },
      before: failing(/\/trpc\/[^?]*whatIf\.compare/),
      ready: errorShown,
    },
    {
      name: 'what-if-scenario',
      signedIn: true,
      path: async (r) => `/plan/what-if/${(await scenarios(r)).hosting}`,
      ready: async (p) => {
        await sentence(p);
        await fromServer(p);
      },
    },
    // The phone's live slider (gate item 9), held mid-drag: the pinned first sentence has already moved, worked out in the app.
    {
      name: 'what-if-slider-drag',
      signedIn: true,
      path: reviewLonger,
      ready: async (p) => {
        await fromServer(p);
        await holdSlider(p);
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
    // A fourth chosen to compare: refused in words, and Compare held back.
    {
      name: 'what-if-compare-refused',
      signedIn: true,
      path: '/plan/what-if',
      prepare: async (r) => void (await anchored(r)),
      ready: async (p) => {
        await expect(p.getByTestId('scenario-row')).toHaveCount(Object.keys(WHAT_IF_NAMES).length);
        for (const box of await p.getByRole('checkbox').all()) await box.click();
        await expect(p.getByTestId('compare-refused')).toBeVisible();
        await p.getByTestId('compare-refused').scrollIntoViewIfNeeded();
      },
    },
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
        await expect(p.getByTestId('applied-banner').getByRole('button', { name: ar ? 'تراجع' : 'Undo', exact: true })).toBeVisible();
      },
    },
    // Then the apply refused, whole, once Hana Aziz changed a task it touches since it was worked out again.
    {
      name: 'what-if-apply-refused',
      signedIn: true,
      path: workedOutAgain,
      ready: async (p, ar) => {
        await fromServer(p);
        await hanaChangesBooking();
        await p.getByRole('button', { name: ar ? 'تطبيق على الجدول الزمني' : 'Apply to the Schedule' }).click();
        await p.getByRole('dialog').getByRole('button', { name: ar ? 'تطبيق' : 'Apply', exact: true }).click();
        await expect(p.getByTestId('apply-refused')).toBeVisible();
        await expect(p.getByRole('dialog')).toHaveCount(0);
        // Read again, the scenario is stale: Apply is gone, and the refusal sits in the banner at the top.
        await expect(p.getByRole('button', { name: ar ? 'تطبيق على الجدول الزمني' : 'Apply to the Schedule' })).toHaveCount(0);
        await p.getByTestId('stale-banner').evaluate((el) => el.scrollIntoView({ block: 'center' }));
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
      await fromServer(p);
      await fullResult(p, ar);
      await expect(p.getByTestId('scenario-chances')).toBeVisible();
      await scrollTo(p, 'key-date');
    },
  };
}

