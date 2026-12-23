import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, USERS, confirmDates, confirmFacts, confirmRegisters, ensureReading, finishDesigns, startRegisters, trpc } from './helpers';
import { failAnswer, rewriteAnswer } from './shot-states';
import { dependencyRaisedOn } from './database-clock';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 4b's Not heard yet and private review (docs/foresight.md
 * sections 8 and 9), on QPP on Wednesday 10 March 2027 with the contract read, its dates confirmed and
 * the dependencies confirmed, as journey F7 sets them up, the dependency raised on 24 February 2027:
 * Run → Not heard yet, its "We heard" and "Not needed" sheets; Today with the review's locked cards and
 * the three soonest lines; the review of Solution design accepted and of Project kick-off (whose
 * sections are empty); "Your private reviews"; with both designs done, so the client's review can start,
 * Report → Health's "Parties gone quiet" and the message to Qamar Health Cluster that "Prepare a message"
 * drafts; on 24 March, Yousef Karim's Today with Layla's
 * ask for word; and Not heard yet's error state. Each shot leaves what the next ones expect, in this order.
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
  /** A path, or one worked out before the app opens, in the shot's language when it matters (`ar`). */
  path: string | ((request: APIRequestContext, ar: boolean) => Promise<string>);
  as?: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  /** Before the page opens: the answers it gets on its way to the server. */
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** Puts the two designs back as seeded, while a shot has them done. */
let designsBack: ((request: APIRequestContext) => Promise<void>) | null = null;

/** The project as journey F7 has it, on 10 March 2027; each step is skipped once done. */
async function radar(request: APIRequestContext): Promise<void> {
  await moveDay(request, '2027-03-10');
  await designsBack?.(request);
  designsBack = null;
  await ensureReading(request);
  await confirmFacts(request);
  await confirmDates(request);
  await startRegisters(request);
  await confirmRegisters(request, ['dependencies']);
  // Journey F7 drafts the registers on 24 February 2027; the matrix drafted them on 10 March for the registers' own shots.
  await dependencyRaisedOn('The client’s written approval of the hosting company.', '2027-02-24');
}

/** Both designs done, so the client's review can start: nothing is asked of Qamar Health Cluster before. */
async function reviewCanStart(request: APIRequestContext): Promise<void> {
  await radar(request);
  designsBack = await finishDesigns(request);
}

type Line = { key: string; kind: string; name: string; asked: unknown };

/** Layla's ask for word on Write the solution design document, on 24 March 2027, once. */
async function askedYousef(request: APIRequestContext): Promise<void> {
  await radar(request);
  await moveDay(request, '2027-03-24');
  const { lines } = await trpc<{ lines: Line[] }>(request, 'notHeard.list', { projectId: DEMO.project }, 'query');
  const sdd = lines.find((l) => l.kind === 'commitment' && l.name === 'Write the solution design document')!;
  if (!sdd.asked) await trpc(request, 'notHeard.askForWord', { projectId: DEMO.project, key: sdd.key }, 'mutation');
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

/**
 * Layla's review of Solution design accepted with Deputy's hand-written habit suggested in the shot's language,
 * as the app asks in the reader's: asked again when the language changes, which replaces the earlier one.
 */
async function suggested(request: APIRequestContext, ar: boolean): Promise<string> {
  const path = await designReview(request);
  const id = path.split('/').pop()!;
  type Review = { suggestion: { state: string; habit: string | null } | null };
  const inLanguage = async () => {
    const s = (await trpc<Review>(request, 'privateReview.get', { id }, 'query')).suggestion;
    return s?.state === 'done' && /[\u0600-\u06FF]/.test(s.habit ?? '') === ar;
  };
  if (!(await inLanguage())) {
    await trpc(request, 'privateReview.suggestHabit', { id, language: ar ? 'ar' : 'en' }, 'mutation');
    await expect.poll(inLanguage, { timeout: 60_000, intervals: [500] }).toBe(true);
  }
  return path;
}
const notHeard = (page: Page, ar: boolean) => h1(page, 'Not heard yet', 'لم يصلنا بعد', ar);
const review = (page: Page, ar: boolean) => h1(page, 'Your private review', 'مراجعتك الخاصة', ar);
/** Brings an element to the top of the page, below the bar along the top. */
const toTop = (locator: ReturnType<Page['locator']>) =>
  locator.first().evaluate((el) => {
    (el as HTMLElement).style.scrollMarginTop = '96px';
    el.scrollIntoView({ block: 'start' });
  });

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
        await page.getByRole('button', { name: ar ? /^وصلنا الخبر، ولا شيء يُسجَّل: / : /^We heard; nothing to record: / }).first().click();
        await expect(page.getByRole('dialog')).toBeVisible();
      },
    },
    {
      name: 'not-heard-not-needed',
      signedIn: true,
      path: '/run/not-heard',
      prepare: radar,
      ready: async (page, ar) => {
        await notHeard(page, ar);
        // The duty under clause 5.1, whose plan task is done and which is now the first line: the manager says it is not needed.
        await page.getByRole('button', { name: ar ? /^لا حاجة: .*Name a project sponsor/ : /^Not needed: Name a project sponsor/ }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
      },
    },
    {
      // The project manager's Today, at its foresight cards: the private review's locked cards, then Not heard yet's three soonest lines.
      name: 'today-foresight',
      signedIn: true,
      path: '/today',
      prepare: async (request) => void (await reviews(request)),
      ready: async (page, ar) => {
        await expect(page.getByRole('heading', { level: 2, name: ar ? 'لم يصلنا بعد' : 'Not heard yet' })).toBeVisible();
        const card = page.getByRole('button', { name: ar ? /^فتح مراجعتك: / : /^Open your review: / });
        await expect(card.first()).toBeVisible();
        await page.waitForLoadState('networkidle');
        // Wider screens show the review's cards and the three lines together; a phone shows the lines, its review cards just above.
        const phone = (page.viewportSize()?.width ?? 0) < 600;
        await toTop(phone ? page.getByRole('heading', { level: 2, name: ar ? 'لم يصلنا بعد' : 'Not heard yet' }) : page.getByText(ar ? /^مراجعتك الخاصة لـ/ : /^Your private review of /));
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
        await late.evaluate((el, block) => el.scrollIntoView({ block }), phone(page) ? ('end' as const) : ('start' as const));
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
        await expect(page.getByRole('alert').getByText(ar ? 'تعذّر تحميل مراجعتك الخاصة.' : 'Your private review couldn’t load.')).toBeVisible({ timeout: 20_000 });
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
        await expect(page.getByRole('alert').getByText(ar ? 'تعذّر تحميل مراجعاتك الخاصة.' : 'Your private reviews couldn’t load.')).toBeVisible({ timeout: 20_000 });
      },
    },
    {
      // Report → Health's stakeholders ring with its reasons open: Qamar Health Cluster among the parties gone quiet (section 8.5).
      name: 'parties-gone-quiet',
      signedIn: true,
      path: '/report/health?ring=stakeholders',
      prepare: reviewCanStart,
      ready: async (page) => {
        await expect(page.getByRole('button', { name: /Qamar Health Cluster/ }).first()).toBeVisible();
        await toTop(page.getByTestId('ring-reasons'));
      },
    },
    {
      // "Prepare a message" on Qamar's line drafts the message, which reaches no one until Layla approves it and marks it sent.
      name: 'not-heard-message',
      signedIn: true,
      path: '/run/not-heard',
      prepare: reviewCanStart,
      ready: async (page, ar) => {
        await notHeard(page, ar);
        const party = page.getByRole('listitem').filter({ hasText: 'Qamar Health Cluster' }).first();
        const prepare = party.getByRole('button', { name: ar ? /^إعداد رسالة: / : /^Prepare a message: / });
        if (await prepare.count()) await prepare.first().click();
        else await party.getByRole('button', { name: ar ? 'فتح الرسالة' : 'Open the message' }).click();
        // The message is written in the contract's language, English here, whatever the reader's.
        await expect(page.getByRole('dialog', { name: /^Request for word: / })).toBeVisible();
      },
    },
    {
      // On 24 March 2027 Layla asks Yousef Karim for word on Write the solution design document; he reads it on his Today, beside the commitment.
      name: 'today-ask-for-word',
      signedIn: true,
      as: 'yousef',
      path: '/today',
      prepare: askedYousef,
      ready: async (page, ar) => {
        const note = page.getByText(ar ? /^طلبُ إفادة من .+ عن .?«Write the solution design document».?\.$/ : 'Layla Haddad asks for word on Write the solution design document.');
        await expect(note).toBeVisible();
        await toTop(note);
      },
    },
    {
      // Not heard yet when its lines cannot be read: what happened, and a retry.
      name: 'not-heard-error',
      signedIn: true,
      path: '/run/not-heard',
      prepare: radar,
      before: (page) => failAnswer(page, 'notHeard.list'),
      ready: async (page, ar) => {
        await expect(page.getByRole('alert').filter({ hasText: ar ? 'تعذّر تحميل «لم يصلنا بعد».' : 'Not heard yet couldn’t load.' })).toBeVisible({ timeout: 30_000 });
      },
    },
  ];
}
