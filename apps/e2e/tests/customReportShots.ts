import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, confirmFacts, confirmRegisters, ensureReading, startRegisters, trpc } from './helpers';

/**
 * The screenshot matrix's shots of custom reports (docs/reports-and-sponsor.md section 12.11): the
 * Custom view asking in words, a result with its table and labelled bars, a refusal, and a saved
 * report. Deputy's answers are the HAND-WRITTEN fixtures in fixtures/demo-reports.ts. The risks are
 * those Deputy's hand-written answer drafted, confirmed as the drafting journeys leave them.
 */
export interface CustomReportShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext, ar: boolean) => Promise<string>);
  prepare?: (request: APIRequestContext) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** Report → Reports' Custom view. */
const CUSTOM = '/report/reports?view=custom';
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

/** The view has drawn what it asks and what is saved, past its loading state. */
async function ready(page: Page, ar: boolean) {
  await expect(page.getByRole('heading', { level: 1, name: ar ? 'تقارير المشروع' : 'Reports' })).toBeVisible();
  // The chosen view: its segment on wider screens, the views menu's button in a phone's navigation bar.
  const custom = ar ? 'المخصّصة' : 'Custom';
  await expect(page.getByRole('radio', { name: custom, checked: true }).or(page.getByRole('button', { name: custom, exact: true }))).toBeVisible();
  await expect(page.getByRole('textbox', { name: ar ? 'طلب تقرير بالكلمات' : 'Ask in words' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: ar ? 'التقارير المحفوظة' : 'Saved reports' })).toBeVisible();
}

/** Asks in words, as the project manager does, and waits for what comes back. */
async function asked(page: Page, ar: boolean, words: string) {
  await ready(page, ar);
  await page.getByRole('textbox', { name: ar ? 'طلب تقرير بالكلمات' : 'Ask in words' }).fill(words);
  await page.getByRole('button', { name: ar ? 'سؤال النائب' : 'Ask Deputy', exact: true }).click();
  await expect(page.getByText(ar ? 'يقرأ النائب سؤالك…' : 'Deputy is reading your question…')).toBeHidden({ timeout: 30_000 });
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
        await asked(p, ar, 'show delays by vendor this year');
        await expect(p.getByTestId('custom-answer')).toBeVisible();
        await expect(p.getByTestId('custom-totals')).toBeVisible();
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
