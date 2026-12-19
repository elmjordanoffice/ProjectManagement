import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, USERS, confirmDates, confirmFacts, confirmRegisters, ensureReading, startRegisters, trpc } from './helpers';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 4b's Not heard yet and private review (docs/foresight.md
 * sections 8 and 9), on QPP on Wednesday 10 March 2027 with the contract read, its dates confirmed and
 * the dependencies confirmed, as journey F7 sets them up: Run → Not heard yet, its "We heard" sheet and
 * a message to Qamar Health Cluster; Today with the three soonest lines and the review's locked cards;
 * the review of Solution design accepted and of Project kick-off (whose sections are empty); "Your
 * private reviews"; and, on 24 March, Yousef Karim's Today with Layla's ask for word.
 */
export interface ForesightShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as?: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** The project as journey F7 has it, on 10 March 2027; each step is skipped once done. */
async function radar(request: APIRequestContext): Promise<void> {
  await moveDay(request, '2027-03-10');
  await ensureReading(request);
  await confirmFacts(request);
  await confirmDates(request);
  await startRegisters(request);
  await confirmRegisters(request, ['dependencies']);
}

/** Layla's reviews, prepared as opening Today prepares them, by milestone. */
async function reviews(request: APIRequestContext): Promise<Map<string, string>> {
  await radar(request);
  await trpc(request, 'privateReview.prepare', { projectId: DEMO.project }, 'mutation');
  const list = await trpc<{ id: string; milestone: string }[]>(request, 'privateReview.list', { projectId: DEMO.project }, 'query');
  return new Map(list.map((r) => [r.milestone, r.id]));
}

const h1 = (page: Page, en: string, ar: string, isAr: boolean) => expect(page.getByRole('heading', { level: 1, name: isAr ? ar : en })).toBeVisible();
const notHeard = (page: Page, ar: boolean) => h1(page, 'Not heard yet', 'لم يصلنا بعد', ar);
const review = (page: Page, ar: boolean) => h1(page, 'Your private review', 'مراجعتك الخاصة', ar);

export function foresightBShots(): ForesightShot[] {
  return [
    {
      name: 'not-heard',
      signedIn: true,
      path: '/run/not-heard',
      prepare: radar,
      ready: async (page, ar) => {
        await notHeard(page, ar);
        await expect(page.getByText('Qamar Health Cluster').first()).toBeVisible();
      },
    },
    {
      name: 'not-heard-heard-sheet',
      signedIn: true,
      path: '/run/not-heard',
      prepare: radar,
      ready: async (page, ar) => {
        await notHeard(page, ar);
        await page.getByRole('button', { name: ar ? /^الرد على/ : /^Answer / }).first().click();
        await page.getByRole('menuitem', { name: ar ? 'وصلنا الخبر، ولا شيء يُسجَّل' : 'We heard; nothing to record' }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
      },
    },
    {
      name: 'today-foresight',
      signedIn: true,
      path: '/today',
      prepare: async (request) => void (await reviews(request)),
      ready: async (page, ar) => {
        await expect(page.getByRole('heading', { level: 2, name: ar ? 'لم يصلنا بعد' : 'Not heard yet' })).toBeVisible();
      },
    },
    {
      name: 'private-review',
      signedIn: true,
      path: async (request) => `/today/review/${(await reviews(request)).get('Solution design accepted')}`,
      ready: async (page, ar) => {
        await review(page, ar);
        await expect(page.getByRole('heading', { name: ar ? 'رُصد متأخرًا' : 'Caught late' })).toBeVisible();
      },
    },
    {
      name: 'private-review-empty',
      signedIn: true,
      path: async (request) => `/today/review/${(await reviews(request)).get('Project kick-off')}`,
      ready: async (page, ar) => {
        await review(page, ar);
        await expect(page.getByText(ar ? 'لم يُرصد شيء متأخرًا في هذه الفترة.' : 'Nothing in this period was caught late.')).toBeVisible();
      },
    },
    {
      name: 'private-reviews',
      signedIn: true,
      path: async (request) => {
        await reviews(request);
        return '/today/review';
      },
      ready: (page, ar) => h1(page, 'Your private reviews', 'مراجعاتك الخاصة', ar),
    },
  ];
}
