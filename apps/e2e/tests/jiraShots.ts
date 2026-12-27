import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { sprintPageWords } from '@almodeer/i18n';
import { opens } from './agile-pages';
import { DEMO, fromMenu, trpc, USERS, whole } from './helpers';
import { DAY, localeOf, toTop, wordsOf } from './shot-page';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * The Jira import's sheet (docs/delivery-and-agile.md section 16.3) for the screenshot matrix, on Wadi
 * Ghaim refill app as its fixture leaves it on 10 March 2027, with the HAND-WRITTEN Jira fixture of
 * fixtures/jira: the preview, a status's choice open (an action sheet on a phone), the people the file
 * assigns, every choice made with "Import 24 issues" at the foot, the backlog once imported, its banner
 * with Undo, the same file chosen again, and an imported item's history. The preview's shots come first:
 * once the issues are imported, a preview of the same file says they are already here.
 */
const CSV_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/jira/wadi-ghaim-jira.csv');

export interface JiraShot {
  name: string;
  signedIn: boolean;
  path: string;
  as?: keyof typeof USERS;
  project: (request: APIRequestContext) => Promise<string>;
  prepare?: (request: APIRequestContext) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

const phoneSized = (page: Page) => (page.viewportSize()?.width ?? 0) < 600;
const words = (isAr: boolean) => wordsOf(isAr).m;

/** The backlog, with its items on it. */
async function backlog(page: Page, isAr: boolean) {
  await whole(page, sprintPageWords(localeOf(isAr), DAY).backlog.title);
  await expect(page.getByTestId('backlog-list')).toBeVisible();
}

/** Opens the backlog's "⋯", then the import from Jira, and chooses the CSV fixture. */
async function openPreview(page: Page, isAr: boolean) {
  const m = words(isAr);
  const w = sprintPageWords(localeOf(isAr), DAY);
  await backlog(page, isAr);
  await page.getByRole('main').getByRole('button', { name: w.more, exact: true }).click();
  await fromMenu(page.getByRole('menuitem', { name: w.backlog.menu.jira }));
  const sheet = page.getByRole('dialog', { name: m.jira.title });
  const chooser = page.waitForEvent('filechooser');
  await sheet.getByRole('button', { name: m.jira.choose }).click();
  await (await chooser).setFiles(CSV_PATH);
  await expect(sheet.getByTestId('jira-preview')).toBeVisible();
  return sheet;
}

/** Brings Wadi Ghaim's CSV issues in through the routes, as the sheet does, unless they are here already. */
async function imported(request: APIRequestContext): Promise<void> {
  const projectId = await ensureWadiGhaim(request);
  const sent = await request.post(`/api/projects/${projectId}/backlog/jira`, {
    headers: { 'x-almodeer-org': DEMO.org },
    multipart: { file: { name: 'wadi-ghaim-jira.csv', mimeType: 'text/csv', buffer: readFileSync(CSV_PATH) } },
  });
  expect(sent.status()).toBe(200);
  const file = ((await sent.json()) as { file: { key: string; sha256: string; name: string } }).file;
  const preview = await trpc<{ issues: number }>(request, 'jira.preview', { projectId, file, choices: { statuses: {}, versions: {}, types: {}, dueDates: false } }, 'query');
  if (preview.issues === 0) return;
  const board = await trpc<{ columns: { id: string; preset: string | null }[] }>(request, 'sprints.board', { projectId }, 'query');
  const inProgress = board.columns.find((c) => c.preset === 'in_progress')!.id;
  await trpc(request, 'jira.importIssues', { projectId, file, choices: { statuses: { 'Waiting for client': inProgress }, versions: { '2.1': 'none' }, types: {}, dueDates: false } }, 'mutation');
}

export function jiraShots(): JiraShot[] {
  const wadi = (request: APIRequestContext) => ensureWadiGhaim(request);
  return [
    {
      // What the file holds, with Waiting for client still to be matched, before anything is written.
      name: 'jira-preview',
      signedIn: true,
      path: '/plan/backlog',
      project: wadi,
      ready: async (p, isAr) => {
        const sheet = await openPreview(p, isAr);
        await expect(sheet.getByTestId('jira-choose-first')).toBeVisible();
      },
    },
    {
      // A status's choice open: a menu beside the row on a tablet or desktop, an action sheet on a phone.
      name: 'jira-matching',
      signedIn: true,
      path: '/plan/backlog',
      project: wadi,
      ready: async (p, isAr) => {
        const m = words(isAr);
        const sheet = await openPreview(p, isAr);
        const row = sheet.getByRole('button', { name: `${m.jira.chooseColumn}: Waiting for client` });
        await row.scrollIntoViewIfNeeded();
        await row.click();
        await expect(p.getByRole('menuitemradio', { name: m.agile.board.columns.in_progress })).toBeVisible();
      },
    },
    {
      // The people the file assigns: those on the team, and Nadia Haroun, who is not, whose items come in unassigned.
      name: 'jira-people',
      signedIn: true,
      path: '/plan/backlog',
      project: wadi,
      ready: async (p, isAr) => {
        const sheet = await openPreview(p, isAr);
        const people = sheet.getByTestId('jira-not-in-team');
        await expect(people).toBeVisible();
        await people.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    {
      // Every choice made: "Import 24 issues" at the foot, with what is left out above it.
      name: 'jira-ready',
      signedIn: true,
      path: '/plan/backlog',
      project: wadi,
      ready: async (p, isAr) => {
        const m = words(isAr);
        const sheet = await openPreview(p, isAr);
        await sheet.getByRole('button', { name: `${m.jira.chooseColumn}: Waiting for client` }).click();
        await fromMenu(p.getByRole('menuitemradio', { name: m.agile.board.columns.in_progress }));
        await sheet.getByRole('button', { name: `${m.jira.chooseRelease}: 2.1` }).click();
        await fromMenu(p.getByRole('menuitemradio', { name: m.jira.leaveWithout }));
        const left = sheet.getByTestId('jira-left-out');
        await left.scrollIntoViewIfNeeded();
        await expect(sheet.getByRole('button', { name: isAr ? 'استيراد 24 بندًا' : 'Import 24 issues' })).toBeVisible();
      },
    },
    {
      // The backlog once imported: Jira's items at the foot of "Not in a sprint", outside any sprint.
      name: 'jira-imported',
      signedIn: true,
      path: '/plan/backlog',
      project: wadi,
      prepare: imported,
      ready: async (p, isAr) => {
        await backlog(p, isAr);
        const last = p.getByText('The points balance shows Latin digits in Arabic', { exact: true });
        await expect(last).toBeVisible();
        const block: ScrollLogicalPosition = phoneSized(p) ? 'center' : 'end';
        await last.evaluate((el, at) => el.scrollIntoView({ block: at }), block);
      },
    },
    {
      // After the import, the banner that offers its undo until it is dismissed, over the backlog.
      name: 'jira-banner',
      signedIn: true,
      path: '/plan/backlog',
      project: wadi,
      prepare: imported,
      ready: async (p, isAr) => {
        await backlog(p, isAr);
        await expect(p.getByTestId('jira-banner')).toBeVisible();
        await toTop(p.getByTestId('jira-banner'));
      },
    },
    {
      // The same file chosen again: every issue is already here, and nothing is offered to import.
      name: 'jira-already-here',
      signedIn: true,
      path: '/plan/backlog',
      project: wadi,
      prepare: imported,
      ready: async (p, isAr) => {
        const sheet = await openPreview(p, isAr);
        await expect(sheet.getByTestId('jira-already-here')).toBeVisible();
      },
    },
    {
      // An imported item's history: its key, its sprints in Jira.
      name: 'jira-history',
      signedIn: true,
      path: '/plan/backlog',
      project: wadi,
      prepare: imported,
      ready: async (p, isAr) => {
        await backlog(p, isAr);
        await opens(p, 'Spend points at the counter').click();
        const history = p.getByRole('dialog', { name: 'Spend points at the counter' }).getByTestId('jira-history');
        await expect(history).toContainText(isAr ? 'في Jira' : 'In Jira');
        await history.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
  ];
}
