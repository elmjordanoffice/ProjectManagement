import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, confirmFacts, confirmRegisters, ensureReading, startRegisters, trpc, whole } from './helpers';
import { wordsOf } from './shot-page';

/**
 * The screenshot matrix's shots of custom reports (docs/reports-and-sponsor.md section 12.11): the
 * page of one's own reports asking in words, a result with its table and labelled bars, a refusal, what a
 * report may count, and a kept report. Deputy's answers are the HAND-WRITTEN fixtures in fixtures/demo-reports.ts. The risks are
 * those Deputy's hand-written answer drafted, confirmed as the drafting journeys leave them.
 */
export interface CustomReportShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext, ar: boolean) => Promise<string>);
  prepare?: (request: APIRequestContext) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** The page of one's own reports, which the address of the view they were before still leads to. */
const CUSTOM = '/report/reports/custom';
const SAVED = 'Open risks by attention';

/** The confirmed risks the saved report counts; each step is skipped once done. */
async function risksConfirmed(request: APIRequestContext) {
  await ensureReading(request);
  await confirmFacts(request);
  await startRegisters(request);
  await confirmRegisters(request, ['risks']);
}

/** "Open risks by attention", saved by the project manager once, as journey C7 saves it. */
async function savedReport(request: APIRequestContext): Promise<string> {
  await risksConfirmed(request);
  const list = await trpc<{ reports: { id: string; name: string }[] }>(request, 'customReports.saved', { projectId: DEMO.project }, 'query');
  const found = list.reports.find((r) => r.name === SAVED);
  if (found) return found.id;
  const query = { measures: ['risks_open'], dimensions: ['attention'], filters: [], period: { kind: 'relative', which: 'this', unit: 'year' }, sort: null };
  return (await trpc<{ id: string }>(request, 'customReports.save', { projectId: DEMO.project, name: SAVED, request: SAVED, query, actionId: null }, 'mutation')).id;
}

/** The page has said what it asks for, with the reports kept before beside it. */
async function ready(page: Page, ar: boolean) {
  const { customReports: c } = wordsOf(ar).m;
  await whole(page, c.title);
  await expect(page.getByRole('textbox', { name: c.ask.label })).toBeVisible();
  await expect(page.getByRole('heading', { name: c.saved.title, exact: true })).toBeVisible();
}

/** Asks in words, as the project manager does, and waits for what comes back. */
async function asked(page: Page, ar: boolean, words: string) {
  const { customReports: c } = wordsOf(ar).m;
  await ready(page, ar);
  await page.getByRole('textbox', { name: c.ask.label }).fill(words);
  await page.getByRole('button', { name: c.ask.button, exact: true }).click();
  await expect(page.getByText(c.ask.working)).toBeHidden({ timeout: 30_000 });
}

export function customReportShots(): CustomReportShot[] {
  return [
    { name: 'custom-reports', signedIn: true, path: CUSTOM, prepare: async (r) => void (await savedReport(r)), ready },
    {
      name: 'custom-report-result',
      signedIn: true,
      path: CUSTOM,
      prepare: risksConfirmed,
      ready: async (p, ar) => {
        // A question with an answer wherever the pictures before this one left the project. What a vendor is late with depends on
        // whether the client has accepted the design yet.
        await asked(p, ar, SAVED);
        await expect(p.getByTestId('custom-answer')).toBeVisible();
        // A group's name opens what stands behind its figures. In an Arabic table a mark that keeps its direction comes first.
        const { yes, no } = wordsOf(ar).m.customReports.attention;
        await expect(p.getByRole('main').getByRole('button', { name: new RegExp(`${yes}|${no}`) })).toHaveCount(2);
      },
    },
    {
      name: 'custom-report-refusal',
      signedIn: true,
      path: CUSTOM,
      prepare: risksConfirmed,
      ready: async (p, ar) => {
        await asked(p, ar, 'Show each person’s overtime');
        await expect(p.getByTestId('custom-refusal')).toBeVisible();
      },
    },
    {
      // What a report may count, chosen one by one instead of asked for in words.
      name: 'custom-report-choose',
      signedIn: true,
      path: CUSTOM,
      prepare: risksConfirmed,
      ready: async (p, ar) => {
        const { customReports: c } = wordsOf(ar).m;
        await ready(p, ar);
        await p.getByRole('button', { name: c.ask.choose, exact: true }).click();
        await expect(p.getByRole('dialog', { name: c.form.title }).getByRole('checkbox').first()).toBeVisible();
      },
    },
    {
      name: 'custom-report-saved',
      signedIn: true,
      path: async (request) => `/report/reports/custom/${await savedReport(request)}`,
      ready: async (p) => {
        await expect(p.getByRole('heading', { level: 1, name: SAVED })).toBeVisible();
        await expect(p.getByTestId('custom-answer')).toBeVisible();
      },
    },
  ];
}
