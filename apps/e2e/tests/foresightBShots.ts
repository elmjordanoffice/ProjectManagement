import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, USERS, confirmDates, confirmFacts, confirmRegisters, ensureReading, startRegisters, trpc } from './helpers';
import { failAnswer, rewriteAnswer } from './shot-states';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 4b's Not heard yet and private review (docs/foresight.md
 * sections 8 and 9), on QPP on Wednesday 10 March 2027 with the contract read, its dates confirmed and
 * the dependencies confirmed, as journey F7 sets them up: Run → Not heard yet, its "We heard" sheet and
 * a message to Qamar Health Cluster; Today with the three soonest lines and the review's locked cards;
 * the review of Solution design accepted and of Project kick-off (whose sections are empty); "Your
 * private reviews"; and, on 24 March, Yousef Karim's Today with Layla's ask for word.
 *
 * The review opens with its habit; on a phone it is one section per screen, and a shot pages to what was
 * caught late. "Suggest a habit" is shot as it is offered, with Deputy's HAND-WRITTEN suggestion
 * (apps/e2e/fixtures/demo-habit.ts) labelled as such, while Deputy works, when it stopped, when code
 * dropped what it suggested, and when asking failed; the review and the list of reviews are shot when
 * they could not load. The states a run with hand-written answers does not reach by itself are reached
 * on the page's way to the server (shot-states.ts).
 */
export interface ForesightShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as?: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  /** Before the page opens: the answers it gets on its way to the server. */
  before?: (page: Page) => Promise<void>;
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
const phone = (page: Page) => (page.viewportSize()?.width ?? 0) < 600;
const designReview = async (request: APIRequestContext) => `/today/review/${(await reviews(request)).get('Solution design accepted')}`;
/** The review's habit section, which opens the review. */
const habit = (page: Page, ar: boolean) => expect(page.getByRole('heading', { name: ar ? 'عادة واحدة للعمل عليها' : 'One habit to work on' })).toBeVisible();
const toSuggestion = (page: Page) => page.getByTestId('habit-suggestion').evaluate((el) => el.scrollIntoView({ block: 'center' }));
/** The suggestion as the review's answer carries it, in the state a shot needs. */
const suggestionIs = (page: Page, state: 'waiting' | 'failed' | 'dropped' | null) =>
  rewriteAnswer(page, 'privateReview.get', (data) => ({
    ...(data as object),
    suggestOffered: true,
    suggestion: state ? { state, habit: null, reasoning: null, facts: [], fixed: null, handWritten: false } : null,
  }));

/** Layla's review of Solution design accepted with Deputy's hand-written habit suggested, once. */
async function suggested(request: APIRequestContext): Promise<string> {
  const path = await designReview(request);
  const id = path.split('/').pop()!;
  type Review = { suggestion: { state: string } | null };
  const state = async () => (await trpc<Review>(request, 'privateReview.get', { id }, 'query')).suggestion?.state;
  if ((await state()) !== 'done') {
    await trpc(request, 'privateReview.suggestHabit', { id, language: 'en' }, 'mutation');
    await expect.poll(state, { timeout: 60_000, intervals: [500] }).toBe('done');
  }
  return path;
}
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
      // As it opens, before anything was suggested: the habit first, with Suggest a habit offered.
      name: 'private-review',
      signedIn: true,
      path: designReview,
      before: (page) => suggestionIs(page, null),
      ready: async (page, ar) => {
        await review(page, ar);
        await habit(page, ar);
        await expect(page.getByRole('button', { name: ar ? 'اقتراح عادة' : 'Suggest a habit', exact: true })).toBeVisible();
      },
    },
    {
      // What was caught late: on a phone, two screens on with Next; wider, the section scrolled to.
      name: 'private-review-caught-late',
      signedIn: true,
      path: designReview,
      ready: async (page, ar) => {
        await review(page, ar);
        const late = page.getByRole('heading', { name: ar ? 'رُصد متأخرًا' : 'Caught late' });
        if (phone(page)) {
          await page.getByRole('button', { name: ar ? /^التالي: رُصد مبكرًا/ : /^Next: Caught early/ }).click();
          await page.getByRole('button', { name: ar ? /^التالي: رُصد متأخرًا/ : /^Next: Caught late/ }).click();
          await expect(page.getByTestId('review-position')).toHaveText(ar ? 'القسم 3 من 5' : 'Section 3 of 5');
        }
        await expect(late).toBeVisible();
        await late.evaluate((el) => el.scrollIntoView({ block: phone(page) ? 'end' : 'start' }));
      },
    },
    {
      name: 'private-review-suggested',
      signedIn: true,
      path: suggested,
      ready: async (page, ar) => {
        await review(page, ar);
        await expect(page.getByTestId('habit-hand-written')).toBeVisible();
        await expect(page.getByText(ar ? 'يقترح النائب' : 'Deputy suggests', { exact: true })).toBeVisible();
        await toSuggestion(page);
      },
    },
    {
      name: 'private-review-suggest-working',
      signedIn: true,
      path: designReview,
      before: (page) => suggestionIs(page, 'waiting'),
      ready: async (page, ar) => {
        await review(page, ar);
        await expect(page.getByTestId('habit-suggestion').getByText(ar ? 'يقرأ النائب وقائع هذه المراجعة…' : 'Deputy is reading this review’s facts…')).toBeVisible();
        await toSuggestion(page);
      },
    },
    {
      name: 'private-review-suggest-failed',
      signedIn: true,
      path: designReview,
      before: (page) => suggestionIs(page, 'failed'),
      ready: async (page, ar) => {
        await review(page, ar);
        await expect(page.getByTestId('habit-suggestion').getByRole('alert')).toBeVisible();
        await toSuggestion(page);
      },
    },
    {
      name: 'private-review-suggest-dropped',
      signedIn: true,
      path: designReview,
      before: (page) => suggestionIs(page, 'dropped'),
      ready: async (page, ar) => {
        await review(page, ar);
        await expect(page.getByTestId('habit-suggestion').getByRole('button', { name: ar ? 'طلب اقتراح آخر' : 'Ask for another' })).toBeVisible();
        await toSuggestion(page);
      },
    },
    {
      // Asking could not reach the server: said in place, with the way to ask again.
      name: 'private-review-suggest-error',
      signedIn: true,
      path: designReview,
      before: async (page) => {
        await suggestionIs(page, null);
        await failAnswer(page, 'privateReview.suggestHabit');
      },
      ready: async (page, ar) => {
        await review(page, ar);
        await page.getByRole('button', { name: ar ? 'اقتراح عادة' : 'Suggest a habit', exact: true }).click();
        await expect(page.getByTestId('habit-suggestion').getByRole('alert')).toBeVisible();
        await toSuggestion(page);
        await page.mouse.move(0, 0);
      },
    },
    {
      name: 'private-review-error',
      signedIn: true,
      path: designReview,
      before: (page) => failAnswer(page, 'privateReview.get'),
      ready: async (page, ar) => {
        await expect(page.getByRole('alert').getByText(ar ? 'تعذّر تحميل مراجعتك الخاصة. يمكن المحاولة مرة أخرى.' : 'Your private review couldn’t load. Try again.')).toBeVisible({ timeout: 20_000 });
      },
    },
    {
      name: 'private-review-empty',
      signedIn: true,
      path: async (request) => `/today/review/${(await reviews(request)).get('Project kick-off')}`,
      ready: async (page, ar) => {
        await review(page, ar);
        await habit(page, ar);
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
    {
      name: 'private-reviews-error',
      signedIn: true,
      path: async (request) => {
        await reviews(request);
        return '/today/review';
      },
      before: (page) => failAnswer(page, 'privateReview.list'),
      ready: async (page, ar) => {
        await expect(page.getByRole('alert').getByText(ar ? 'تعذّر تحميل مراجعاتك الخاصة. يمكن المحاولة مرة أخرى.' : 'Your private reviews couldn’t load. Try again.')).toBeVisible({ timeout: 20_000 });
      },
    },
  ];
}
