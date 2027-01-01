import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type APIRequestContext, type Download, type Locator, type Page } from '@playwright/test';
import { SERVER_ENV } from '../server-env';
import { DEMO, confirmFacts, confirmRegisters, drawn, ensureReading, startRegisters, trpc } from './helpers';

/**
 * What the report journeys share (docs/reports-and-sponsor.md section 18.3): the project set up as
 * the reports read it, a report prepared and worded with the HAND-WRITTEN answers of
 * fixtures/demo-reports.ts, the organisation's template and logo fixtures uploaded as Maha Qasim
 * uploads them, and the server's read-back check run on the files a journey downloads.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');

/** The organisation template and logo fixtures of docs/reports-and-sponsor.md section 18.2. */
export const TEMPLATE = (name: string) => path.resolve(here, '../fixtures/templates', name);

export const ANNEX = 'Scope disputes because Annex A is missing.';
export const PENALTY = 'A late go-live triggers the delay penalty.';
/** A row of a paper is a name, not a sentence: it ends without the register's full stop. */
export const [ANNEX_ROW, PENALTY_ROW] = [ANNEX.slice(0, -1), PENALTY.slice(0, -1)];

type Entry = { id: string; title: string; description: string | null; owner: { id: string } | null; named: { id: string }[]; status: string; reviewOn: string | null; closedOn: string | null; sharing: string; fields: Record<string, unknown>; version: number };

/**
 * The project as the reports read it, each step skipped once done: the reading confirmed, the risks,
 * issues and communication Deputy drafted confirmed by the project manager, and the Annex A risk marked
 * safe to share outside, as journey R10 marks it. The request context must be the project manager's.
 */
export async function reportsSetUp(request: APIRequestContext): Promise<void> {
  await ensureReading(request);
  await confirmFacts(request);
  await startRegisters(request);
  await confirmRegisters(request, ['risks', 'issues', 'communication']);
  const risks = (await trpc<{ entries: Entry[] }>(request, 'registers.entries', { projectId: DEMO.project, view: 'risks' }, 'query')).entries;
  const annex = risks.find((e) => e.title === ANNEX)!;
  if (annex.sharing !== 'external_safe') {
    await trpc(
      request,
      'registers.correct',
      {
        entryId: annex.id,
        version: annex.version,
        entry: { title: annex.title, description: annex.description, ownerPersonId: annex.owner?.id ?? null, namedPersonIds: annex.named.map((p) => p.id), reviewOn: annex.reviewOn, sharing: 'external_safe' },
        fields: annex.fields,
        status: annex.status,
        closedOn: annex.closedOn,
      },
      'mutation',
    );
  }
}

export type ReportKind = 'weekly_status' | 'monthly' | 'steering_pack' | 'sponsor_summary' | 'client_progress' | 'milestone_closure';

/** Prepares a report through the route the "New report" sheet calls, in English unless asked otherwise. */
export const createReport = (request: APIRequestContext, kind: ReportKind, extra: Record<string, unknown> = {}) =>
  trpc<{ id: string; drafting: boolean }>(request, 'reports.create', { projectId: DEMO.project, kind, language: 'en', ...extra }, 'mutation');

/** Waits until Deputy's words are on the report. */
export async function worded(request: APIRequestContext, id: string): Promise<void> {
  await expect
    .poll(async () => (await trpc<{ drafting: boolean }>(request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query')).drafting, { timeout: 30_000, intervals: [500] })
    .toBe(false);
}

const KIND_NAMES: Record<ReportKind, string> = {
  weekly_status: 'Weekly status',
  monthly: 'Monthly report',
  steering_pack: 'Steering committee pack',
  sponsor_summary: 'Sponsor one-page summary',
  client_progress: 'Client progress report',
  milestone_closure: 'Milestone and closure report',
};

/**
 * The project manager prepares a report on Reports, as a person starts one, for the audience and in the
 * languages asked where they are not the kind's own, and waits for Deputy's words. Returns its id and
 * title. The page must be signed in as a manager, reading English.
 */
export async function prepareOnPage(page: Page, kind: ReportKind, choice: { audience?: 'Client' | 'Sponsor' | 'Team'; languages?: 'English' | 'Arabic' | 'Both' } = {}): Promise<{ id: string; title: string }> {
  await page.goto('/report/reports');
  await page.getByRole('button', { name: /^(Prepare a report|Another report)$/ }).first().click();
  const panel = page.getByRole('dialog', { name: 'A new report' });
  await panel.getByRole('radio', { name: new RegExp(`^${drawn(KIND_NAMES[kind])}`) }).click();
  if (choice.audience) await panel.getByRole('radiogroup', { name: 'For whom' }).getByRole('radio', { name: choice.audience, exact: true }).click();
  if (choice.languages) await panel.getByRole('radiogroup', { name: 'Language' }).getByRole('radio', { name: choice.languages }).click();
  await panel.getByRole('button', { name: 'Prepare the report' }).click();
  await expect(page).toHaveURL(/\/report\/reports\/[0-9a-f-]{36}$/);
  const id = page.url().split('/').at(-1)!;
  await worded(page.request, id);
  const { title } = await trpc<{ title: string }>(page.request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
  return { id, title };
}

/** The project manager approves a report on its page, once what stands beside it is settled; what to do with it then takes the place of the notes. */
export async function approveOnPage(page: Page, id: string): Promise<void> {
  const read = page.waitForResponse((r) => /\/trpc\/[^?]*\breports\.get\b/.test(r.url()) && r.ok());
  await page.goto(`/report/reports/${id}`);
  await read;
  await approveHere(page);
}

/** Answers whatever must be settled before the report that is open is approved, and gives the button that approves it. */
export async function settledHere(page: Page): Promise<Locator> {
  const approve = page.getByRole('button', { name: 'Approve the report', exact: true });
  await expect(approve.or(page.getByRole('button', { name: /^Settle \d+ parts?$/ }))).toBeVisible();
  // The head says how many wait before their notes are drawn: a note takes its place once its part has one.
  const answer = page.getByRole('button', { name: /^(Keep the words|Leave it as it is|Give it anyway)$/ });
  await expect(async () => {
    while ((await answer.count()) > 0) await answer.first().click({ timeout: 5_000 });
    await expect(approve).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
  return approve;
}

/** The same on the report that is open already. */
export async function approveHere(page: Page): Promise<void> {
  // A page that was just loaded shows the copy this device kept until the report as it is comes, which may hold more to settle. The
  // button gives way to that then, and what waits is answered first.
  await expect(async () => (await settledHere(page)).click({ timeout: 5_000 })).toPass({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Download as PDF', exact: true })).toBeVisible();
}

/** Opens what the ⋯ at the head of a report offers. */
export async function fromMore(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
}

/** Copies a paper's link from beside it, by the button's words then, and returns the address that was copied. The page must be able to read the clipboard. */
export async function copyLink(page: Page, words: string): Promise<string> {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await page.getByRole('button', { name: words, exact: true }).click();
  const copied = () => page.evaluate(() => navigator.clipboard.readText());
  await expect.poll(copied).toMatch(/^https?:\/\/.+\/[rp]\/[A-Za-z0-9_-]{43}$/);
  return copied();
}

/**
 * The project manager marks an approved report given from its page, today: to the people ticked, and read
 * in the app by the roles ticked ("The sponsor"). The page must be on the report.
 */
export async function markSentOnPage(page: Page, recipients: { name: string; party: string }[], readers: string[] = []): Promise<void> {
  await page.getByRole('button', { name: /^(Another day, or other people|Say who it goes to)$/ }).click();
  const panel = page.getByRole('dialog', { name: 'How it was given' });
  const people = panel.getByRole('group', { name: 'Who it went to' });
  await expect(people).toBeVisible();
  // Whoever it is written for stands first, and the others wait behind a press.
  const others = panel.getByRole('button', { name: /^Show \d+ more$/ });
  if (await others.isVisible()) await others.click();
  for (const r of recipients) {
    const tick = people.getByRole('checkbox', { name: new RegExp(`^${r.name}`) }).filter({ hasText: r.party });
    if ((await tick.getAttribute('aria-checked')) !== 'true') await tick.click();
  }
  // One of the client's own is ticked beforehand, and it may be somebody who joined in a journey before this one.
  const ticked = people.getByRole('checkbox', { checked: true });
  for (let i = (await ticked.count()) - 1; i >= 0; i--) {
    const words = (await ticked.nth(i).innerText()).trim();
    if (!recipients.some((r) => words.startsWith(r.name) && words.includes(r.party))) await ticked.nth(i).click();
  }
  await expect(ticked).toHaveCount(recipients.length);
  const roles = panel.getByRole('group', { name: 'Who else reads it in Almodeer' });
  // Found by how its name begins: a choice that is off says why in its name, and another reader can stand in that reason.
  for (const role of readers) await roles.getByRole('checkbox', { name: new RegExp(`^${role}`) }).click();
  await panel.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(panel).toBeHidden();
  await page.getByRole('button', { name: 'Mark as given today', exact: true }).click();
  await expect(page.getByRole('heading', { name: / has it$/ })).toBeVisible();
}

/** Uploads a fixture to Organisation settings as the person signed in on this request context, as the sheet does. */
export async function uploadToOrganisation(request: APIRequestContext, kind: 'templates' | 'logo', name: string, fields: Record<string, string> = {}): Promise<number> {
  const res = await request.post(`/api/organisation/${kind}`, {
    headers: { 'x-almodeer-org': DEMO.org },
    multipart: { file: { name, mimeType: 'application/octet-stream', buffer: readFileSync(TEMPLATE(name)) }, ...fields },
  });
  return res.status();
}

/** Maha Qasim's logo and two templates, uploaded once, as C4 has them: the request context must be signed in as an owner or admin. */
export async function organisationUploads(request: APIRequestContext): Promise<void> {
  const settings = await trpc<{ templates: { name: string }[]; logo: unknown }>(request, 'organisation.settings', undefined, 'query');
  if (!settings.logo) expect(await uploadToOrganisation(request, 'logo', 'sarab-logo.png')).toBe(201);
  for (const name of ['sarab-report.docx', 'sarab-steering.pptx']) {
    if (!settings.templates.some((t) => `${t.name}.${name.split('.')[1]}` === name)) expect(await uploadToOrganisation(request, 'templates', name, { language: 'en' })).toBe(201);
  }
}

export type ReportFormat = 'pdf' | 'docx' | 'pptx';
export type ReportLanguage = 'en' | 'ar' | 'both';

/** A downloaded report file, with what it was exported from. */
export interface Downloaded {
  download: Download;
  report: string;
  format: ReportFormat;
  language: ReportLanguage;
  /** The organisation template chosen, or null for Almodeer's own layout. */
  template: string | null;
}

/** What the server's read-back check found in a file (apps/server/scripts/read-back-report.ts). */
export interface ReadBack {
  path: string;
  problems: { kind: string; language: string | null; text: string }[];
  omitted?: string[];
  slides?: (string | null)[];
  headers?: string[];
  header?: { text: string | null; everyPage: boolean; logo: boolean };
}

/**
 * Reads downloaded files back with the server's read-back check, against the reports as the person
 * signed in on the request context exports them, through the server's own code and the database and
 * file store the end-to-end server uses. Call it inside a test.
 */
export async function readBack(request: APIRequestContext, files: readonly Downloaded[]): Promise<ReadBack[]> {
  const me = await trpc<{ user: { id: string } }>(request, 'me.get', undefined, 'query');
  // Kept with the test's results, so a failure can be read again.
  const dir = test.info().outputPath('read-back');
  mkdirSync(dir, { recursive: true });
  const listed = [];
  for (const [i, f] of files.entries()) {
    const saved = path.join(dir, `${i}-${f.download.suggestedFilename()}`);
    await f.download.saveAs(saved);
    listed.push({ path: saved, report: f.report, format: f.format, language: f.language, template: f.template });
  }
  const manifest = path.join(dir, 'manifest.json');
  writeFileSync(manifest, JSON.stringify({ userId: me.user.id, orgId: DEMO.org, files: listed }));
  const out = execFileSync('pnpm', ['--filter', '@almodeer/server', 'exec', 'tsx', 'scripts/read-back-report.ts', manifest], {
    cwd: root,
    env: { ...process.env, ...SERVER_ENV },
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  return JSON.parse(out.trim().split('\n').at(-1)!) as ReadBack[];
}
