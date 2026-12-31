import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { frameWords, interpolate } from '@almodeer/i18n';
import { USERS, whole } from './helpers';
import { ensureAskProject } from './ask-project';
import { localeOf, wordsOf } from './shot-page';

/**
 * The screenshot matrix's shots of one search everywhere and Ask (docs/knowledge-and-archive.md
 * sections 11 and 18), on the demo with Qamar lab results app as its fixture plays it: search
 * with "All my projects" and its results, the files among them, and with none; an answer with its
 * sources in their own words (Q1 in English, Q9 in Arabic quoting both English sources, as Hana), in
 * "This project" too, after "It helped", and a source opened with the quoted words marked; Deputy reading, and
 * failing; the refusals (Q6, Q7 and Q10, the forecast, as Layla); nothing found over the results Ask's
 * search found (Q4); and a guest's search, which offers no Ask. Deputy answers from the hand-written fixtures (apps/e2e/fixtures/demo-ask.ts),
 * and every answer they give says it is a demo written by hand. The tablet is shot as a touch screen.
 */
export interface AskShot {
  name: string;
  signedIn: boolean;
  path: string;
  as: keyof typeof USERS;
  project?: (request: APIRequestContext) => Promise<string>;
  ready: (page: Page, ar: boolean) => Promise<void>;
  touch?: boolean;
}

const Q1 = 'How long did Qamar take to approve hosting?';
const Q4 = 'What penalty applies if the app is late?';
const Q6 = 'Who on the team is the slowest?';
const Q7 = 'Write the client an email about the delay.';
const Q9 = 'كم استغرق اعتماد Qamar لبيئة الاستضافة؟';
const Q10 = 'When will the app most likely finish?';
const Q11 = 'Which clause covers the warranty?';
const Q1_SAYS = 'The approval came seven weeks after the request.';
const Q9_SAYS = 'جاء الاعتماد بعد سبعة أسابيع من الطلب.';
/** Hana's two-source answer, in English or in Arabic. */
const answerIn = (p: Page, ar: boolean, all = true) => (ar ? ask(p, ar, Q9, all, Q9_SAYS) : ask(p, ar, Q1, all, Q1_SAYS));

const searching = (ar: boolean) => frameWords(localeOf(ar)).search;

/** Opens search over Today, once it has said what it knows. */
async function field(page: Page, ar: boolean): Promise<Locator> {
  await whole(page, wordsOf(ar).m.nav.spaces.today);
  await page.keyboard.press('Control+k');
  const box = page.getByRole('combobox', { name: searching(ar).placeholder });
  await expect(box).toBeVisible();
  return box;
}

/** The same, with where it looks chosen and the words typed. */
async function search(page: Page, ar: boolean, words: string, all: boolean) {
  const box = await field(page, ar);
  if (all) await page.getByRole('button', { name: wordsOf(ar).m.ask.scopes.all, exact: true }).click();
  await box.fill(words);
}

/** Deputy's answer, or what stands in its place: nothing found, a refusal, or no answer this time. */
const region = (page: Page, ar: boolean) => {
  const place = (name: string) => page.getByRole('region', { name, exact: true });
  return place(wordsOf(ar).m.ask.answerLabel).or(place(searching(ar).outcome));
};

/** The way to ask Deputy the words that were typed. */
const asks = (page: Page, ar: boolean) => page.getByRole('option', { name: interpolate(wordsOf(ar).m.ask.askAbout, { question: '' }).trim() });

/** Asks the words typed and waits for the answer's checked words. */
async function ask(page: Page, ar: boolean, words: string, all: boolean, shows: string | RegExp) {
  await search(page, ar, words, all);
  await asks(page, ar).click();
  await expect(region(page, ar)).not.toHaveAttribute('aria-busy', 'true', { timeout: 20_000 });
  await expect(region(page, ar).getByText(shows)).toBeVisible({ timeout: 20_000 });
  // The pointer leaves "Ask", so the shot shows it at rest rather than hovered.
  await page.mouse.move(0, 0);
}

const project = (request: APIRequestContext) => ensureAskProject(request);

export function askShots(): AskShot[] {
  return [
    {
      name: 'search-everywhere',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: async (p, ar) => {
        await search(p, ar, 'hosting approval', true);
        // Across all her projects the files kept in the archive are found too: the Files group is brought into view.
        const file = p.locator('[id^="palette-all-file-"]').first();
        await expect(file).toBeVisible();
        await file.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    {
      name: 'search-no-results',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: async (p, ar) => {
        await search(p, ar, 'zebra crossing', true);
        // A page keeps the words apart by an element of their own, without the marks.
        await expect(p.getByText(interpolate(searching(ar).nowhere, { words: 'zebra crossing' }).replace(/[\u2068\u2069]/g, ''))).toBeVisible();
      },
    },
    { name: 'ask-answer', signedIn: true, as: 'hana', path: '/today', project, touch: true, ready: (p, ar) => answerIn(p, ar) },
    {
      name: 'ask-this-project',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: (p, ar) => (ar ? ask(p, ar, Q9, false, Q9_SAYS) : ask(p, ar, Q1, false, Q1_SAYS)),
    },
    {
      name: 'ask-thinking',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: async (p, ar) => {
        // The answer is held back on its way to the page, so search shows Deputy reading, as it does while the job works.
        await p.route(/\/trpc\/[^?]*ask\.question/, () => undefined);
        await search(p, ar, ar ? Q9 : Q1, true);
        await asks(p, ar).click();
        await expect(region(p, ar).getByText(searching(ar).reading, { exact: true })).toBeVisible();
        await p.mouse.move(0, 0);
      },
    },
    {
      name: 'ask-feedback',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: async (p, ar) => {
        await answerIn(p, ar);
        await region(p, ar).getByRole('button', { name: searching(ar).helped, exact: true }).click();
        await expect(region(p, ar).getByRole('button', { name: searching(ar).change, exact: true })).toBeVisible();
        await p.mouse.move(0, 0);
      },
    },
    {
      name: 'ask-source-open',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: async (p, ar) => {
        await answerIn(p, ar);
        await region(p, ar).getByRole('link', { name: ar ? /^مقتبس من \u2068?البند 4\.1/ : /^Quoted from Clause 4\.1/ }).click();
        await expect(p).toHaveURL(/\/plan\/documents\/.+passage=.+quote=approve/);
        // The clause stands in the agreement with the words that were quoted marked.
        const clause = p.getByText(/^The Customer shall approve the hosting environment/);
        await expect(clause).toBeInViewport();
        await expect(clause.locator('[role="mark"]').first()).toBeVisible();
      },
    },
    { name: 'ask-failed', signedIn: true, as: 'hana', path: '/today', project, touch: true, ready: (p, ar) => ask(p, ar, Q11, true, wordsOf(ar).m.ask.failed) },
    { name: 'ask-refused', signedIn: true, as: 'layla', path: '/today', touch: true, ready: (p, ar) => ask(p, ar, Q6, false, searching(ar).refused.person.words) },
    {
      name: 'ask-refused-draft',
      signedIn: true,
      as: 'layla',
      path: '/today',
      touch: true,
      ready: (p, ar) => ask(p, ar, Q7, false, searching(ar).refused.not_a_question.words),
    },
    {
      // On a project that is under way: on one that is finished the same question is told the day it finished.
      name: 'ask-refused-outside',
      signedIn: true,
      as: 'layla',
      path: '/today',
      touch: true,
      ready: (p, ar) => ask(p, ar, Q10, false, searching(ar).refused.outside_records.words),
    },
    {
      name: 'ask-nothing-found',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: async (p, ar) => {
        // What Ask's own search found all the same, and that Deputy gave no answer over it.
        // Arabic counts two lines, a few and many each in words of their own.
        const { one, two, few, many, other } = wordsOf(ar).m.ask.matching;
        await ask(p, ar, Q4, true, new RegExp([one, two, few, many, other].filter(Boolean).join('|')));
        await expect(p.locator('[id^="palette-all-"]').first()).toBeVisible();
      },
    },
    {
      name: 'search-guest',
      signedIn: true,
      as: 'salma',
      path: '/today',
      project,
      touch: true,
      ready: async (p, ar) => {
        // Words that find the guest's own places: a search with results, and no Ask beneath it.
        await (await field(p, ar)).fill(ar ? 'التقارير' : 'Report');
        await expect(p.locator('[id^="palette-"][role="option"]').first()).toBeVisible();
        await expect(asks(p, ar)).toHaveCount(0);
      },
    },
  ];
}
