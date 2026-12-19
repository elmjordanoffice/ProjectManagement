import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { USERS } from './helpers';
import { ensureAskProject } from './ask-project';

/**
 * The screenshot matrix's shots of one search everywhere and Ask (docs/knowledge-and-archive.md
 * sections 11 and 18), on the demo with Qamar lab results app as its fixture plays it: the search
 * sheet with "All my projects" and its results; an answer with its quotes and sources (Q1 in English,
 * Q3 in Arabic, as Hana); a refusal (Q6, as Layla); and nothing found (Q4, as Hana). Deputy answers
 * from the hand-written fixtures (apps/e2e/fixtures/demo-ask.ts).
 */
export interface AskShot {
  name: string;
  signedIn: boolean;
  path: string;
  as: keyof typeof USERS;
  project?: (request: APIRequestContext) => Promise<string>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

const Q1 = 'How long did Qamar take to approve hosting?';
const Q3 = 'كم يوم عمل لدى قمر لإعادة شهادة القبول الموقَّعة؟';
const Q4 = 'What penalty applies if the app is late?';
const Q6 = 'Who on the team is the slowest?';

/** Opens the search sheet over Today, chooses the scope and types the words. */
async function search(page: Page, ar: boolean, words: string, all: boolean) {
  await expect(page.getByRole('heading', { level: 1, name: ar ? /^اليوم/ : /^Today/ })).toBeVisible();
  await page.keyboard.press('Control+k');
  const field = page.getByRole('combobox');
  await expect(field).toBeVisible();
  if (all) await page.getByRole('radio', { name: ar ? 'كل مشاريعي' : 'All my projects' }).click();
  await field.fill(words);
}

/** Asks the words typed and waits for the answer's checked words. */
async function ask(page: Page, ar: boolean, words: string, all: boolean, shows: string | RegExp) {
  await search(page, ar, words, all);
  await page.getByRole('button', { name: new RegExp(ar ? '^طرح السؤال على النائب' : '^Ask Deputy') }).click();
  const answer = page.getByRole('region', { name: ar ? 'إجابة النائب' : 'Deputy’s answer' });
  await expect(answer.getByText(shows)).toBeVisible({ timeout: 20_000 });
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
      ready: async (p, ar) => {
        await search(p, ar, 'hosting', true);
        await expect(p.locator('[id^="palette-all-"]').first()).toBeVisible();
      },
    },
    {
      name: 'ask-answer',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      ready: (p, ar) =>
        ar ? ask(p, ar, Q3, true, 'تمنح المادة 6.2 قمر عشرة أيام عمل من كل تسليم لإعادة شهادة القبول الموقَّعة.') : ask(p, ar, Q1, true, 'The lesson recorded on that project says the approval came seven weeks after the request.'),
    },
    { name: 'ask-refused', signedIn: true, as: 'layla', path: '/today', ready: (p, ar) => ask(p, ar, Q6, false, ar ? 'لا يقارن المدير بين الناس ولا يقيّمهم.' : 'Almodeer does not compare or rate people.') },
    {
      name: 'ask-nothing-found',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project,
      ready: (p, ar) => ask(p, ar, Q4, true, ar ? 'لا شيء في السجلات التي يمكنك قراءتها يدعم إجابة.' : 'Nothing in the records you can read supports an answer.'),
    },
  ];
}
