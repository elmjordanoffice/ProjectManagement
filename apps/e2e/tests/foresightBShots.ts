import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { heardWords, mineDayWords, partsWords, reviewPageWords } from '@almodeer/i18n';
import { DEMO, DESIGN_ACCEPTED, USERS, confirmDates, confirmFacts, confirmRegisters, darkTile, drawn, ensureReading, finishDesigns, startRegisters, trpc, whole } from './helpers';
import { exactly } from './plan-pages';
import { DAY, like, localeOf, notLoaded, SDD, todayReady, toTop, within, wordsOf } from './shot-page';
import { answerAsDone, failAnswer, rewriteAnswer } from './shot-states';
import { dependencyRaisedOn } from './database-clock';
import { dayIs } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 4b's Not heard yet and private review (docs/foresight.md
 * sections 8 and 9), on QPP on Wednesday 10 March 2027 with the contract read, its dates confirmed and
 * the dependencies confirmed, as journey F7 sets them up, the dependency raised on 24 February 2027:
 * Not heard yet, how a word was heard asked on the page, and one that isn't needed with its way back;
 * the review of Solution design accepted and of Project kick-off, which the reviews open on by
 * themselves; with both designs done, so the client's review can start, Qamar Health Cluster under
 * Stakeholders on Project health and the message to them; on 24 March, Yousef Karim's Today with
 * Layla's ask for word; and each page when it can't be read. Each shot leaves what the next ones
 * expect, in this order.
 *
 * "Suggest one more" is shot as it is offered, with Deputy's HAND-WRITTEN suggestion
 * (apps/e2e/fixtures/demo-habit.ts) labelled as such, while Deputy works, when it stopped, when code
 * dropped what it suggested, and when asking failed. The states a run with hand-written answers does
 * not reach by itself are reached on the page's way to the server (shot-states.ts).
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

/** The day and the two designs as seeded. A shot that fails asks for it at once: the worker after it knows nothing of what it had done. */
export async function asSeeded(request: APIRequestContext): Promise<void> {
  await dayIs(request, DAY);
  await designsBack?.(request);
  designsBack = null;
}

/** The project as journey F7 has it, on 10 March 2027; each step is skipped once done. */
async function radar(request: APIRequestContext): Promise<void> {
  await asSeeded(request);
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

/** The day Layla asks Yousef Karim for word. */
const ASKED = '2027-03-24';

/** Layla's ask for word on Write the solution design document, once. */
async function askedYousef(request: APIRequestContext): Promise<void> {
  await radar(request);
  await dayIs(request, ASKED);
  const { lines } = await trpc<{ lines: Line[] }>(request, 'notHeard.list', { projectId: DEMO.project }, 'query');
  const sdd = lines.find((l) => l.kind === 'commitment' && l.name === SDD)!;
  if (!sdd.asked) await trpc(request, 'notHeard.askForWord', { projectId: DEMO.project, key: sdd.key }, 'mutation');
}

/** Layla's reviews, prepared as opening Today prepares them, by milestone. */
async function reviews(request: APIRequestContext): Promise<Map<string, string>> {
  await radar(request);
  await trpc(request, 'privateReview.prepare', { projectId: DEMO.project }, 'mutation');
  const list = await trpc<{ id: string; milestone: string }[]>(request, 'privateReview.list', { projectId: DEMO.project }, 'query');
  return new Map(list.map((r) => [r.milestone, r.id]));
}

const KICKOFF = 'Project kick-off';
const reviewPath = (milestone: string) => async (request: APIRequestContext) => `/today/review/${(await reviews(request)).get(milestone)}`;
const designReview = reviewPath(DESIGN_ACCEPTED);

/** A review stands whole: its milestone, what became of it, and the habit for next time. */
async function review(page: Page, ar: boolean, milestone?: string) {
  const w = reviewPageWords(localeOf(ar), DAY);
  await whole(page, w.name);
  await expect(page.getByRole('heading', { level: 1, ...(milestone ? { name: drawn(milestone), exact: true } : {}) })).toBeVisible();
  await expect(page.getByRole('main').getByRole('heading', { level: 2, name: w.next.title, exact: true })).toBeVisible();
}

/** Deputy's part of the habits, in the middle of the picture, with the choices over it. */
async function toSuggestion(page: Page): Promise<Locator> {
  const part = page.getByTestId('habit-suggestion');
  await part.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  return part;
}

/** Deputy could not be asked, or gave nothing to keep: it says so, with the way to ask again. */
async function saysWhy(page: Page, ar: boolean, says: string) {
  const part = await toSuggestion(page);
  await expect(part.getByRole('alert').getByText(says, { exact: true })).toBeVisible();
  await expect(part.getByRole('button', { name: wordsOf(ar).m.common.retry, exact: true })).toBeVisible();
}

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
const LAYLA = 'Layla Haddad';
const QAMAR = 'Qamar Health Cluster';

/** Not heard yet has said how long, and each silence is there with what can be done about it. */
async function notHeard(page: Page, ar: boolean) {
  await whole(page, wordsOf(ar).m.nav.commitments);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(silences(page).first()).toBeVisible();
}
const silences = (page: Page) => page.getByRole('main').getByRole('group').filter({ has: page.getByRole('heading', { level: 2 }) });
/** The contract's duty under a clause, whose own name is the contract's words. */
const duty = (page: Page, ar: boolean) => silences(page).filter({ hasText: within(heardWords(localeOf(ar), DAY).kinds.dutyClause) }).first();
/** A way that is named with the thing it is about. */
const about = (silence: Locator, way: string, ar: boolean) => silence.getByRole('button', { name: like(heardWords(localeOf(ar), DAY).ways.about.replace('{way}', way)) });

export function foresightBShots(): ForesightShot[] {
  return [
    { name: 'not-heard', signedIn: true, path: '/run/not-heard', prepare: radar, ready: notHeard },
    {
      // "We heard" asks on the page itself what was heard, in the silence's own place: the day, which starts at today, a line of what was said, and how it came.
      name: 'not-heard-how',
      signedIn: true,
      path: '/run/not-heard',
      prepare: radar,
      ready: async (page, ar) => {
        const w = heardWords(localeOf(ar), DAY);
        await notHeard(page, ar);
        await about(silences(page).first(), w.heard, ar).click();
        const how = page.getByRole('main').getByRole('group', { name: w.how, exact: true });
        await expect(how.getByRole('button')).toHaveCount(Object.keys(w.hows).length);
        await expect(page.getByRole('textbox', { name: w.cameOn, exact: true })).not.toHaveValue('');
      },
    },
    {
      // One press settles it: the silence keeps its place, with its words, the way back, and a line to say why.
      name: 'not-heard-not-needed',
      signedIn: true,
      path: '/run/not-heard',
      prepare: radar,
      before: (page) => answerAsDone(page, 'notHeard.answer', { answerIds: ['00000000-0000-4000-8000-000000000000'] }),
      ready: async (page, ar) => {
        const locale = localeOf(ar);
        await notHeard(page, ar);
        const line = duty(page, ar);
        await about(line, heardWords(locale, DAY).notNeeded, ar).click();
        await expect(line.getByRole('button', { name: new RegExp(`^${exactly(partsWords(locale).undo)}`) })).toBeVisible();
        await line.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    {
      // As it opens, before anything was suggested.
      name: 'private-review',
      signedIn: true,
      path: designReview,
      before: (page) => suggestionIs(page, null),
      ready: async (page, ar) => {
        await review(page, ar, DESIGN_ACCEPTED);
        await expect(page.getByRole('button', { name: reviewPageWords(localeOf(ar), DAY).next.suggest, exact: true })).toBeVisible();
      },
    },
    {
      // What came late: when the first sign of each thing came, drawn against its date.
      name: 'private-review-signs',
      signedIn: true,
      path: designReview,
      ready: async (page, ar) => {
        const { signs } = reviewPageWords(localeOf(ar), DAY);
        await review(page, ar, DESIGN_ACCEPTED);
        await expect(page.getByRole('main').getByRole('img', { name: new RegExp(`^${exactly(signs.title)}`) })).toBeVisible();
        await toTop(page.getByRole('main').getByRole('heading', { level: 2, name: signs.title, exact: true }));
      },
    },
    {
      name: 'private-review-suggested',
      signedIn: true,
      path: suggested,
      ready: async (page, ar) => {
        const { locale } = wordsOf(ar);
        const { by, rests } = reviewPageWords(locale, DAY).next;
        await review(page, ar, DESIGN_ACCEPTED);
        await expect(page.getByRole('radio', { name: within(by) })).toBeVisible();
        // What it rests on stands open.
        await page.getByRole('main').getByRole('button', { name: rests, exact: true }).click();
        await toSuggestion(page);
      },
    },
    {
      name: 'private-review-suggest-working',
      signedIn: true,
      path: designReview,
      before: (page) => suggestionIs(page, 'waiting'),
      ready: async (page, ar) => {
        await review(page, ar, DESIGN_ACCEPTED);
        const part = await toSuggestion(page);
        await expect(part.getByRole('status').getByText(reviewPageWords(localeOf(ar), DAY).next.working, { exact: true })).toBeVisible();
      },
    },
    {
      name: 'private-review-suggest-failed',
      signedIn: true,
      path: designReview,
      before: (page) => suggestionIs(page, 'failed'),
      ready: async (page, ar) => {
        await review(page, ar, DESIGN_ACCEPTED);
        await saysWhy(page, ar, wordsOf(ar).m.privateReview.suggest.failed);
      },
    },
    {
      name: 'private-review-suggest-dropped',
      signedIn: true,
      path: designReview,
      before: (page) => suggestionIs(page, 'dropped'),
      ready: async (page, ar) => {
        await review(page, ar, DESIGN_ACCEPTED);
        await saysWhy(page, ar, wordsOf(ar).m.privateReview.suggest.dropped);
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
        await review(page, ar, DESIGN_ACCEPTED);
        await page.getByRole('button', { name: reviewPageWords(localeOf(ar), DAY).next.suggest, exact: true }).click();
        await saysWhy(page, ar, wordsOf(ar).m.privateReview.suggest.notAsked);
        await page.mouse.move(0, 0);
      },
    },
    {
      name: 'private-review-error',
      signedIn: true,
      path: designReview,
      before: (page) => failAnswer(page, 'privateReview.get'),
      ready: (page, ar) => notLoaded(page.getByRole('main'), ar),
    },
    { name: 'private-review-empty', signedIn: true, path: reviewPath(KICKOFF), ready: (page, ar) => review(page, ar, KICKOFF) },
    {
      // The reviews open on one of them, and the others stand at its foot.
      name: 'private-reviews',
      signedIn: true,
      path: async (request) => {
        await reviews(request);
        return '/today/review';
      },
      ready: async (page, ar) => {
        const { others } = reviewPageWords(localeOf(ar), DAY);
        await review(page, ar);
        const list = page.getByRole('main').getByRole('list', { name: others.title, exact: true });
        await expect(list.getByRole('link').first()).toBeVisible();
        await toTop(page.getByRole('main').getByRole('heading', { level: 2, name: others.title, exact: true }));
      },
    },
    {
      name: 'private-reviews-error',
      signedIn: true,
      path: async (request) => {
        await reviews(request);
        return '/today/review';
      },
      before: (page) => failAnswer(page, 'privateReview.list'),
      ready: (page, ar) => notLoaded(page.getByRole('main'), ar),
    },
    {
      // Stakeholders on Project health, with the client gone quiet among what needs attention (section 8.5).
      name: 'parties-gone-quiet',
      signedIn: true,
      path: '/report/health?ring=stakeholders',
      prepare: reviewCanStart,
      ready: async (page) => {
        const main = page.getByRole('main');
        await expect(main.getByRole('list').getByRole('link', { name: new RegExp(QAMAR) }).first()).toBeVisible();
        await expect(main.getByTestId('loading')).toHaveCount(0);
      },
    },
    {
      // The message to Qamar, in the contract's language, English here, whatever the reader's. It reaches no one until Layla sends it from their own email.
      name: 'not-heard-message',
      signedIn: true,
      path: '/run/not-heard',
      prepare: reviewCanStart,
      ready: async (page, ar) => {
        const locale = localeOf(ar);
        const w = heardWords(locale, DAY);
        await notHeard(page, ar);
        const party = silences(page).filter({ has: page.getByRole('heading', { level: 2, name: QAMAR }) }).first();
        // The first shot of it writes the message; the ones after it find it written.
        await about(party, w.writeTo(QAMAR), ar).or(about(party, partsWords(locale).send.read, ar)).click();
        const letter = page.getByRole('dialog', { name: w.messageTo(QAMAR) });
        await expect(letter.getByText('We are still waiting for the following from your side')).toBeVisible();
        await expect(letter.getByTestId('loading')).toHaveCount(0);
      },
    },
    {
      // On 24 March 2027 Layla asks Yousef Karim for word on Write the solution design document; it leads Yousef's Today, with who asked and when.
      name: 'today-ask-for-word',
      signedIn: true,
      as: 'yousef',
      path: '/today',
      prepare: askedYousef,
      ready: async (page, ar) => {
        await todayReady(page, ar);
        const lead = darkTile(page);
        await expect(lead.getByText(SDD, { exact: true })).toBeVisible();
        await expect(lead.getByText(mineDayWords(localeOf(ar), ASKED).askedBy(LAYLA, ASKED), { exact: true })).toBeVisible();
      },
    },
    {
      // Not heard yet when its lines cannot be read: what happened, and a retry.
      name: 'not-heard-error',
      signedIn: true,
      path: '/run/not-heard',
      prepare: radar,
      before: (page) => failAnswer(page, 'notHeard.list'),
      ready: (page, ar) => notLoaded(page.getByRole('main'), ar),
    },
  ];
}
