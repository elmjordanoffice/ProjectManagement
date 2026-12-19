import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, USERS, confirmDates, confirmFacts, confirmRegisters, ensureReading, startRegisters, trpc } from './helpers';
import { dependencyRaisedOn } from './database-clock';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 4b's Not heard yet and private review (docs/foresight.md
 * sections 8 and 9), on QPP on Wednesday 10 March 2027 with the contract read, its dates confirmed and
 * the dependencies confirmed, as journey F7 sets them up, the dependency raised on 24 February 2027:
 * Run → Not heard yet, its "We heard" and "Not needed" sheets; Today with the review's locked cards and
 * the three soonest lines; the review of Solution design accepted and of Project kick-off (whose
 * sections are empty); "Your private reviews"; Report → Health's "Parties gone quiet"; the message to
 * Qamar Health Cluster that "Prepare a message" drafts; on 24 March, Yousef Karim's Today with Layla's
 * ask for word; and Not heard yet's error state. Each shot leaves what the next ones expect, in this order.
 */
export interface ForesightShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as?: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  /** On the page, before the app opens: such as failing a route's answer, so its error state shows. */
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
  // Journey F7 drafts the registers on 24 February 2027; the matrix drafted them on 10 March for the registers' own shots.
  await dependencyRaisedOn('The client’s written approval of the hosting company.', '2027-02-24');
}

type Line = { key: string; kind: string; name: string; asked: unknown };

/** Fails one route's answer within its batch, as a server error, so the page shows its error state; the rest of the batch is answered as usual. */
export const failing = (procedure: string) => async (page: Page) => {
  await page.route(
    (url) => url.pathname.includes(procedure),
    async (route) => {
      const response = await route.fetch();
      const procedures = decodeURIComponent(new URL(route.request().url()).pathname).split('/trpc/')[1]!.split(',');
      const failed = (path: string) => ({ error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path } } } });
      const body = (await response.json()) as unknown;
      const json = Array.isArray(body) ? body.map((item, i) => (procedures[i] === procedure ? failed(procedures[i]!) : item)) : failed(procedures[0]!);
      await route.fulfill({ response, json });
    },
  );
};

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
        // The duty under clause 5.1, whose plan task is done: the manager says it is not needed.
        await page.getByRole('button', { name: ar ? /^لا حاجة: / : /^Not needed: / }).nth(1).click();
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
    {
      // Report → Health's stakeholders ring with its reasons open: Qamar Health Cluster among the parties gone quiet (section 8.5).
      name: 'parties-gone-quiet',
      signedIn: true,
      path: '/report/health?ring=stakeholders',
      prepare: radar,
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
      prepare: radar,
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
        const note = page.getByText(ar ? /^يطلب .+ إفادة عن «.?Write the solution design document.?»\.$/ : 'Layla Haddad asks for word on Write the solution design document.');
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
      before: failing('notHeard.list'),
      ready: async (page, ar) => {
        await expect(page.getByRole('alert').filter({ hasText: ar ? 'تعذّر تحميل «لم يصلنا بعد».' : 'Not heard yet couldn’t load.' })).toBeVisible({ timeout: 30_000 });
      },
    },
  ];
}
