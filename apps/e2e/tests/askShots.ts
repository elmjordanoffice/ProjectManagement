import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { USERS } from './helpers';
import { ensureAskProject } from './ask-project';

/**
 * The screenshot matrix's shots of one search everywhere and Ask (docs/knowledge-and-archive.md
 * sections 11 and 18), on the demo with Qamar lab results app as its fixture plays it: the search
 * sheet with "All my projects" and its results, the Files group among them, and with none; an answer
 * with its quotes and sources (Q1 in English, Q9 in Arabic quoting both English sources, as Hana), in
 * one project too, its quotes opened on a phone, after "Helpful", and a source chip opened with the
 * quoted words marked; Deputy reading, and failing; the refusals (Q6 and Q7, as Layla; Q10, the
 * forecast, as Hana); nothing found over the results Ask's search found (Q4); and a guest's search,
 * which offers no Ask. Deputy answers from the hand-written fixtures (apps/e2e/fixtures/demo-ask.ts),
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
const Q1_SAYS = 'The lesson recorded on that project says the approval came seven weeks after the request.';
const Q9_SAYS = 'ويذكر الدرس المسجَّل في ذلك المشروع أن الاعتماد جاء بعد سبعة أسابيع من الطلب.';
/** Hana's two-source answer, in English or in Arabic. */
const answerIn = (p: Page, ar: boolean, all = true) => (ar ? ask(p, ar, Q9, all, Q9_SAYS) : ask(p, ar, Q1, all, Q1_SAYS));

/** Opens the search sheet over Today, chooses the scope and types the words. */
async function search(page: Page, ar: boolean, words: string, all: boolean) {
  await expect(page.getByRole('heading', { level: 1, name: ar ? /^اليوم/ : /^Today/ })).toBeVisible();
  await page.keyboard.press('Control+k');
  const field = page.getByRole('combobox');
  await expect(field).toBeVisible();
  if (all) await page.getByRole('radio', { name: ar ? 'كل مشاريعي' : 'All my projects' }).click();
  await field.fill(words);
}

/** Deputy's answer in the sheet, or what Ask found where code words the outcome. */
const region = (page: Page, ar: boolean) => page.getByRole('region', { name: ar ? /^(إجابة النائب|نتيجة طرح السؤال)$/ : /^(Deputy’s answer|What Ask found)$/ });

/** Asks the words typed and waits for the answer's checked words. */
async function ask(page: Page, ar: boolean, words: string, all: boolean, shows: string | RegExp) {
  await search(page, ar, words, all);
  await page.getByRole('button', { name: new RegExp(ar ? '^طرح السؤال على النائب' : '^Ask Deputy') }).click();
  await expect(region(page, ar).getByText(shows)).toBeVisible({ timeout: 20_000 });
  // The pointer leaves "Ask", so the shot shows it at rest rather than hovered.
  await page.mouse.move(0, 0);
}

/** On a phone each quote is folded under its sentence: opens the first sentence's. */
async function openFirstQuote(page: Page, ar: boolean) {
  const show = region(page, ar).getByRole('button', { name: ar ? /^عرض الاقتباس/ : /^Show the quote/ }).first();
  if (await show.isVisible()) await show.click();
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
        await expect(p.getByText(ar ? /^لا يوجد سجل يضم كل هذه الكلمات في أيٍّ من مشاريعك\./ : /^No record has all of these words in any of your projects\./)).toBeVisible();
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
        // The answer is held back on its way to the page, so the sheet shows Deputy reading, as it does while the job works.
        await p.route(/\/trpc\/[^?]*ask\.question/, () => undefined);
        await search(p, ar, ar ? Q9 : Q1, true);
        await p.getByRole('button', { name: new RegExp(ar ? '^طرح السؤال على النائب' : '^Ask Deputy') }).click();
        await expect(region(p, ar).getByText(ar ? /^جارٍ/ : /^Reading/)).toBeVisible();
        await p.mouse.move(0, 0);
      },
    },
    {
      name: 'ask-quote-open',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: async (p, ar) => {
        await answerIn(p, ar);
        await openFirstQuote(p, ar);
        await expect(region(p, ar).getByRole('link').first()).toBeVisible();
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
        await region(p, ar).getByRole('button', { name: ar ? 'مفيد' : 'Helpful' }).click();
        await expect(region(p, ar).getByText(ar ? 'حُفظ في سجل ما فعله النائب.' : 'Kept on What Deputy did.')).toBeVisible();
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
        await openFirstQuote(p, ar);
        await region(p, ar).getByRole('link', { name: ar ? /^مقتبس من \u2068?المادة 4\.1/ : /^Quoted from Clause 4\.1/ }).click();
        await expect(p).toHaveURL(/\/plan\/documents\/.+passage=.+quote=approve/);
        const marked = p.locator('[id^="passage-"]').filter({ hasText: 'The Customer shall approve the hosting environment' });
        await expect(marked.locator('text=approve the hosting environment within ten working days').first()).toBeVisible();
        await marked.first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    { name: 'ask-failed', signedIn: true, as: 'hana', path: '/today', project, touch: true, ready: (p, ar) => ask(p, ar, Q11, true, ar ? /^تعذّر على النائب الإجابة/ : /^Deputy couldn’t answer/) },
    { name: 'ask-refused', signedIn: true, as: 'layla', path: '/today', touch: true, ready: (p, ar) => ask(p, ar, Q6, false, ar ? 'لا يقارن تطبيق «المدير» بين الأشخاص ولا يقيّمهم.' : 'Almodeer does not compare or rate people.') },
    {
      name: 'ask-refused-draft',
      signedIn: true,
      as: 'layla',
      path: '/today',
      touch: true,
      ready: (p, ar) => ask(p, ar, Q7, false, ar ? /^طرح السؤال للإجابة من السجلات فقط/ : /^Ask answers questions about the records/),
    },
    {
      name: 'ask-refused-outside',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: (p, ar) => ask(p, ar, Q10, false, ar ? /^الإجابة من السجلات فقط\. موعد الانتهاء المرجّح في/ : /^Ask answers from the records only\. The likely finish is on/),
    },
    {
      name: 'ask-nothing-found',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      touch: true,
      ready: async (p, ar) => {
        await ask(p, ar, Q4, true, ar ? 'لا شيء في السجلات التي يمكنك قراءتها يدعم إجابة.' : 'Nothing in the records you can read supports an answer.');
        // Beneath it, what Ask's own search found.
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
        // A guest is offered no Ask, and Knowledge is not among their places.
        await expect(p.getByRole('heading', { level: 1 }).first()).toBeVisible();
        await p.keyboard.press('Control+k');
        const field = p.getByRole('combobox');
        await expect(field).toBeVisible();
        // Words that find the guest's own places: a search with results, and no Ask beneath it.
        await field.fill(ar ? 'التقارير' : 'Report');
        await expect(p.locator('[id^="palette-"][role="option"]').first()).toBeVisible();
        await expect(p.getByRole('button', { name: new RegExp(ar ? '^طرح السؤال على النائب' : '^Ask Deputy') })).toHaveCount(0);
      },
    },
  ];
}
