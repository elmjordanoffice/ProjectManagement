import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO } from '../../../packages/db/seed/demo';
import { planId } from '../../../packages/db/seed/plan';
import { playProgress } from '../fixtures/foresight-progress';
import { trpc, USERS } from './helpers';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 4a's finish forecast chances and progress history
 * (docs/foresight.md sections 4 and 5; written to docs/design-review/phase-4a/after): on the seeded
 * Qamar patient portal on 10 March 2027, Report → Health with "Too early for chances", how the chances
 * are worked out with the five stretches listed, the sponsor's home with the same line, and the task sheet
 * with Requirements workshops' actual dates; then, with QPP's hand-written fixture progress played to
 * Sunday 28 March 2027, the forecast with its chances drawn, a dot per stretch. They come last: the last
 * moves the demo's day.
 */
export interface ForecastShot {
  name: string;
  signedIn: boolean;
  path: string;
  as: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** Brings a part of the page to the top, or the middle, of the screen, so the shot shows it whole where it fits. */
async function toTop(page: Page, id: string, block: 'start' | 'center' = 'start') {
  const target = page.getByTestId(id);
  await expect(target).toBeVisible();
  await target.evaluate((el, b) => el.scrollIntoView({ block: b }), block);
}

/** Opens "How this forecast is worked out" on a card, then the stretches. */
async function openMethod(page: Page, card: string, ar: boolean) {
  await page.getByTestId(card).getByRole('button', { name: ar ? 'كيف يُحسب هذا التوقّع' : 'How this forecast is worked out' }).click();
  await expect(page.getByTestId('forecast-chances-method')).toBeVisible();
  await page.getByTestId('forecast-stretches-toggle').click();
  await expect(page.getByTestId('forecast-stretches')).toBeVisible();
}

/** QPP's fixture progress played to Sunday 28 March 2027, once: its design is then done. */
export async function playedTo28March(request: APIRequestContext) {
  const plan = await trpc<{ tasks: { id: string; percentComplete: number }[] }>(request, 'plan.get', { projectId: DEMO.project }, 'query');
  if (plan.tasks.find((t) => t.id === planId('sdd'))!.percentComplete < 100) {
    await playProgress((procedure, input, kind) => trpc(request, procedure, input, kind), (day) => moveDay(request, day), '2027-03-10', '2027-03-28');
  }
  await moveDay(request, '2027-03-28');
}

export function forecastShots(): ForecastShot[] {
  return [
    {
      name: 'forecast-too-early',
      signedIn: true,
      path: '/report/health',
      as: 'layla',
      ready: async (page) => {
        await expect(page.getByTestId('health-forecast-chances')).toBeVisible();
        await toTop(page, 'health-forecast');
      },
    },
    {
      name: 'forecast-stretches',
      signedIn: true,
      path: '/report/health',
      as: 'layla',
      ready: async (page, ar) => {
        await openMethod(page, 'health-forecast', ar);
        await toTop(page, 'forecast-chances-method');
      },
    },
    {
      name: 'forecast-outside-view',
      signedIn: true,
      path: '/report/health',
      as: 'layla',
      ready: async (page) => {
        await toTop(page, 'health-outside');
      },
    },
    {
      name: 'forecast-sponsor',
      signedIn: true,
      path: '/sponsor',
      as: 'omar',
      ready: async (page) => {
        await expect(page.getByTestId('sponsor-chances')).toBeVisible();
      },
    },
    {
      name: 'task-actual-dates',
      signedIn: true,
      path: '/plan/schedule',
      as: 'yousef',
      ready: async (page, ar) => {
        // The row's button opens the task: "Open: {name}" on the Schedule's grid, the row itself in a phone's outline.
        await page.getByRole('button', { name: /^([^:]+: )?Requirements workshops( |$)/ }).first().click();
        // On a phone the sheet's sections start folded: "When" opens to show the dates, the actual ones among them.
        const sheet = page.getByRole('dialog', { name: 'Requirements workshops' });
        const title = new RegExp(`^${ar ? 'الموعد' : 'When'}( |$)`);
        await expect(sheet.getByRole('heading', { name: title })).toBeVisible();
        const when = sheet.getByRole('button', { name: title });
        if (await when.isVisible()) await when.click();
        await toTop(page, 'task-actual', 'center');
      },
    },
    {
      name: 'forecast-chances',
      signedIn: true,
      path: '/report/health',
      as: 'layla',
      prepare: playedTo28March,
      ready: async (page) => {
        await expect(page.getByTestId('health-forecast-chances')).toBeVisible();
        await toTop(page, 'health-forecast');
      },
    },
  ];
}
