import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { talkWords } from '@almodeer/i18n';
import { E2E_DB, SERVER_ENV } from '../server-env';
import { DEMO, USERS, trpc, whole } from './helpers';
import { DAY, like, localeOf, notLoaded, wordsOf } from './shot-page';
import { failAnswer, rewriteAnswer } from './shot-states';
import { dayIs } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of the team's conversation on the Qamar patient portal (docs/conversation.md section 14), on
 * Wednesday 10 March 2027, its channel's ten messages played once by the server's fixture script. Deputy reads them from its
 * HAND-WRITTEN answers: Layla Haddad's page with what was said last, with what Deputy found under a message, and with a reply
 * begun to Hana Aziz's answer; the panel that turns a promise into a record; Yousef Karim asked whether they promised it; a
 * message that didn't go; the page before anything is said, and when it can't be read. Then the promise is put into the plan,
 * once: the message that became a commitment, and the list of what was recorded.
 *
 * They come last of all: the commitment they make would stand in every list of the project's.
 */
export interface ConversationShot {
  name: string;
  signedIn: boolean;
  path: string;
  as?: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
  touch?: boolean;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const PROMISE = 'I will send the interface list by Thursday.';
/** What Deputy calls it. */
const FOUND = 'Send the interface list';
const LAST = 'Does anyone have the list of clinics?';
const UNSENT = 'The list is in the shared folder.';

type Waiting = { cards: { id: string; title: string; mark: string; draft: unknown }[] };
const project = { projectId: DEMO.project };
const waiting = async (request: APIRequestContext) => (await trpc<Waiting>(request, 'conversationRecords.waiting', project, 'query')).cards;
const recorded = async (request: APIRequestContext) => (await trpc<{ records: unknown[] }>(request, 'conversationRecords.recorded', project, 'query')).records.length;

/** The channel as it was played, on 10 March 2027, with what Deputy found in it. */
async function said(request: APIRequestContext): Promise<void> {
  await dayIs(request, DAY);
  const { messages } = await trpc<{ messages: unknown[] }>(request, 'conversation.page', project, 'query');
  if (!messages.length) {
    test.setTimeout(300_000);
    execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/fixture-conversation.ts', 'qpp'], { cwd: root, env: { ...process.env, ...SERVER_ENV, PG_DATABASE: E2E_DB }, stdio: 'inherit' });
    await trpc(request, 'conversationRecords.prepare', { ...project, language: 'en' }, 'mutation');
  }
  if ((await recorded(request)) === 0) await expect.poll(async () => (await waiting(request)).length, { timeout: 60_000 }).toBe(2);
}

/** The promise put into the plan, as Layla's one press on its card does it. */
async function kept(request: APIRequestContext): Promise<void> {
  await said(request);
  if ((await recorded(request)) > 0) return;
  const card = (await waiting(request)).find((one) => one.title === FOUND)!;
  await trpc(request, 'conversationRecords.record', { ...project, proposalId: card.id, pressId: randomUUID(), mark: card.mark, draft: card.draft, language: 'en' }, 'mutation');
}

const words = (ar: boolean) => talkWords(localeOf(ar), DAY, 'Asia/Riyadh');
const message = (page: Page, text: string): Locator => page.getByRole('article').filter({ hasText: text });
/** The first of them is the message itself; an answer under it repeats its words. */
const promise = (page: Page): Locator => message(page, PROMISE).first();
const card = (page: Page): Locator => page.getByRole('group', { name: FOUND, exact: true }).first();

/** The messages have come, opened at the newest. */
async function talkReady(page: Page, ar: boolean): Promise<void> {
  await whole(page, wordsOf(ar).m.conversation.title);
  await expect(message(page, LAST).first()).toBeInViewport();
}

/** Presses one of a message's ways: on the message where it is pointed at, and in its menu where a screen is touched. */
async function press(page: Page, of: Locator, ar: boolean, way: string): Promise<void> {
  const menu = of.getByRole('button', { name: like(words(ar).ways) });
  await of.scrollIntoViewIfNeeded();
  if (await menu.count()) {
    await menu.click();
    return page.getByRole('menuitem', { name: way, exact: true }).click();
  }
  await of.hover();
  await of.getByRole('button', { name: way, exact: true }).click();
}

export function conversationShots(): ConversationShot[] {
  const at = '/run/conversation';
  const page = { signedIn: true, path: at, prepare: said, touch: true } as const;
  return [
    { ...page, name: 'conversation', ready: talkReady },
    {
      // What Deputy noticed: beside the messages on a wide screen, under the message everywhere else.
      ...page,
      name: 'conversation-noticed',
      ready: async (p, ar) => {
        await talkReady(p, ar);
        await card(p).scrollIntoViewIfNeeded();
        await expect(card(p).getByRole('button').first()).toBeInViewport();
      },
    },
    {
      // Hana's answer says what it answers, and a reply to it is begun.
      ...page,
      name: 'conversation-answer',
      ready: async (p, ar) => {
        await talkReady(p, ar);
        const answer = message(p, 'the clinicians can see the booking flow on Thursday too').first();
        await press(p, answer, ar, wordsOf(ar).m.conversation.actions.reply);
        await p.getByRole('combobox', { name: wordsOf(ar).m.conversation.box.replyPlaceholder }).fill(ar ? 'ممتاز، سأخبرهم.' : 'Good, I will tell them.');
        await answer.scrollIntoViewIfNeeded();
      },
    },
    {
      ...page,
      name: 'conversation-turn',
      ready: async (p, ar) => {
        await talkReady(p, ar);
        await press(p, promise(p), ar, wordsOf(ar).m.conversationRecords.turnInto);
        const panel = p.getByRole('dialog', { name: words(ar).turn.title });
        await expect(panel.getByRole('textbox', { name: words(ar).turn.what.commitment })).toHaveValue(FOUND);
      },
    },
    {
      // Their own words, with Deputy's question to them alone.
      ...page,
      name: 'conversation-asked',
      as: 'yousef',
      ready: async (p, ar) => {
        await talkReady(p, ar);
        await card(p).scrollIntoViewIfNeeded();
        await expect(card(p)).toContainText(words(ar).promised);
      },
    },
    {
      // It didn't go: its words stay, with the way to send it again.
      ...page,
      name: 'conversation-unsent',
      as: 'yousef',
      ready: async (p, ar) => {
        await talkReady(p, ar);
        await failAnswer(p, 'conversation.post');
        await p.getByRole('combobox', { name: words(ar).conversation.box.placeholder }).fill(UNSENT);
        await p.getByRole('button', { name: words(ar).conversation.box.send, exact: true }).click();
        await expect(message(p, UNSENT)).toContainText(words(ar).notSent);
      },
    },
    {
      ...page,
      name: 'conversation-empty',
      before: async (p) => {
        await rewriteAnswer(p, 'conversation.page', (data) => ({ ...(data as object), messages: [], onTop: [], hasOlder: false }));
        await rewriteAnswer(p, 'conversationRecords.waiting', (data) => ({ ...(data as object), cards: [] }));
      },
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.conversation.title);
        await expect(p.getByRole('heading', { level: 2, name: words(ar).empty.title })).toBeVisible();
      },
    },
    { ...page, name: 'conversation-failed', before: (p) => failAnswer(p, 'conversation.page'), ready: (p, ar) => notLoaded(p.getByRole('main'), ar) },
    {
      // The message that became a commitment says so, with its day.
      ...page,
      name: 'conversation-recorded',
      prepare: kept,
      ready: async (p, ar) => {
        await talkReady(p, ar);
        await promise(p).scrollIntoViewIfNeeded();
        await expect(promise(p)).toContainText(words(ar).becameWords('commitment', { due: '2027-03-11', open: false }));
      },
    },
    {
      ...page,
      name: 'conversation-recorded-list',
      path: `${at}?view=recorded`,
      prepare: kept,
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.conversation.title);
        await expect(p.getByRole('list', { name: words(ar).views.recorded, exact: true }).getByRole('listitem')).toHaveCount(1);
      },
    },
  ];
}
