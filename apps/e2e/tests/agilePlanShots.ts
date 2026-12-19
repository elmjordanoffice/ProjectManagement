import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, trpc, USERS } from './helpers';
import { confirmMilestones, WADI_CONTRACT_PATH } from './new-projects';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * Work in sprints in the plan (docs/delivery-and-agile.md sections 4.2, 5.3, 7.1, 17.1, 17.5 and 17.8),
 * for the screenshot matrix and the `agile-plan` journeys: Plan → Schedule with the lane of sprints and
 * Build as the block of its sprints, a phase's "Runs in sprints", "Add sprints until {date}" on a
 * project in Sprints, the New project sheet's details filled from the contract, a client report's
 * flagged parts and the plan set's "Releases and sprints", on Wadi Ghaim refill app as its fixture leaves
 * it on 10 March 2027. Deputy answers from the HAND-WRITTEN fixtures of fixtures/wadi-ghaim-reading.ts.
 */

/** A project in Sprints, Pharmacy kiosk app, made as the person signed in on the request context unless it is there already. */
export async function makeSprintsProject(request: APIRequestContext): Promise<string> {
  const known = (await trpc<{ id: string; code: string }[]>(request, 'projects.list', undefined, 'query')).find((p) => p.code === 'PKA');
  if (known) return known.id;
  const made = await trpc<{ projectId: string }>(
    request,
    'newProject.create',
    {
      name: 'Pharmacy kiosk app',
      code: 'PKA',
      client: 'Wadi Ghaim Pharmacies',
      ourParty: null,
      startsOn: '2027-03-14',
      finishesOn: '2027-06-30',
      template: 'sprints',
      approach: 'sprints',
      managerId: null,
      clientPart: 'our_side',
      people: [],
      language: 'en',
    },
    'mutation',
  );
  return made.projectId;
}

/** Adds the Wadi Ghaim contract to a project and waits until Deputy's reading of it has its facts, unless it has them already. */
export async function readContractInto(request: APIRequestContext, projectId: string): Promise<void> {
  type Item = { kind: string };
  if ((await trpc<Item[]>(request, 'reading.items', { projectId }, 'query')).length > 0) return;
  const res = await request.post(`/api/projects/${projectId}/documents`, {
    headers: { 'x-almodeer-org': DEMO.org },
    multipart: {
      file: { name: 'wadi-ghaim-contract.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: readFileSync(WADI_CONTRACT_PATH) },
      kind: 'contract',
      read: '1',
    },
  });
  expect(res.status()).toBe(201);
  await expect.poll(async () => (await trpc<Item[]>(request, 'reading.items', { projectId }, 'query')).length, { timeout: 60_000, intervals: [500] }).toBeGreaterThan(0);
}

/** Wadi Ghaim's Schedule drafted in the plan set from its contract's confirmed milestones and its releases. */
async function releasePlan(request: APIRequestContext): Promise<string> {
  const project = await ensureWadiGhaim(request);
  const page = await trpc<{ version: unknown }>(request, 'plans.get', { projectId: project, kind: 'schedule' }, 'query');
  if (page.version) return project;
  await readContractInto(request, project);
  await confirmMilestones(request, project);
  await trpc(request, 'plans.draft', { projectId: project, kinds: ['schedule'], language: 'en' }, 'mutation');
  return project;
}

/** A client progress report for Wadi Ghaim Pharmacies, made once. */
let clientReport: Promise<string> | null = null;
async function reportPath(request: APIRequestContext): Promise<string> {
  const project = await ensureWadiGhaim(request);
  clientReport ??= (async () => {
    const backlog = await trpc<{ parties: { id: string; kind: string }[] }>(request, 'backlog.page', { projectId: project }, 'query');
    const party = backlog.parties.find((p) => p.kind === 'client')!.id;
    const id = (await trpc<{ id: string }>(request, 'reports.create', { projectId: project, kind: 'client_progress', audience: 'client', partyId: party, language: 'both' }, 'mutation')).id;
    await expect.poll(async () => (await trpc<{ drafting: boolean }>(request, 'reports.get', { projectId: project, id, locale: 'en' }, 'query')).drafting, { timeout: 30_000 }).toBe(false);
    return id;
  })();
  return `/report/reports/${await clientReport}`;
}

const phoneSized = (page: Page) => (page.viewportSize()?.width ?? 0) < 600;

/** Brings a part of the page to the middle of the screen, clear of a phone's navigation bar. */
async function toMiddle(page: Page, locator: ReturnType<Page['locator']>) {
  await expect(locator).toBeVisible();
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center' }));
}

export interface AgilePlanShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext, ar: boolean) => Promise<string>);
  as?: keyof typeof USERS;
  project: (request: APIRequestContext) => Promise<string>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

export function agilePlanShots(): AgilePlanShot[] {
  const wadi = (request: APIRequestContext) => ensureWadiGhaim(request);
  return [
    {
      // The lane of sprints above the phases, Build as the block of its sprints; on a phone, sprint rows between the phases.
      name: 'schedule-sprints',
      signedIn: true,
      path: '/plan/schedule',
      project: wadi,
      ready: async (p, ar) => {
        await expect(p.getByRole('heading', { level: 1, name: ar ? 'الجدول الزمني' : 'Schedule' })).toBeVisible();
        if (phoneSized(p)) return toMiddle(p, p.getByRole('link', { name: ar ? /^الدورة 4 / : /^Sprint 4 / }).first());
        // A tablet held upright opens on the outline; its switch shows the timeline with the lane.
        const timeline = p.getByRole('radio', { name: ar ? 'المخطط الزمني' : 'Timeline', exact: true });
        if ((await timeline.count()) > 0) await timeline.click();
        await expect(p.getByRole('list', { name: ar ? 'الدورات' : 'Sprints', exact: true })).toBeVisible();
      },
    },
    {
      // Build's task sheet: it runs in sprints, with its ten planned sprints.
      name: 'phase-in-sprints',
      signedIn: true,
      path: '/plan/schedule',
      project: wadi,
      ready: async (p, ar) => {
        await expect(p.getByRole('heading', { level: 1, name: ar ? 'الجدول الزمني' : 'Schedule' })).toBeVisible();
        const open = p.getByRole('button', { name: ar ? 'فتح: Build' : 'Open: Build' });
        if ((await open.count()) > 0) await open.click();
        else await p.getByRole('button', { name: /^Build/ }).first().click();
        const part = p.getByRole('dialog', { name: 'Build' }).getByTestId('runs-in-sprints');
        await toMiddle(p, part);
      },
    },
    {
      // "Add sprints until {date}" on a project in Sprints, from planning the next sprint, with the day chosen
      // and the line above the button saying how many sprints it adds and where the first and last fall.
      name: 'add-sprints',
      signedIn: true,
      path: '/run/sprint/next',
      project: makeSprintsProject,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'إضافة دورات' : 'Add sprints' }).click();
        const sheet = p.getByRole('dialog', { name: ar ? 'إضافة دورات' : 'Add sprints' });
        if (phoneSized(p)) {
          // On a phone the day is a button that opens the calendar: three months on, to 30 June 2027.
          await sheet.getByRole('button', { name: ar ? /^حتى/ : /^Until/ }).click();
          const calendar = p.getByRole('dialog', { name: ar ? 'حتى' : 'Until' });
          for (let i = 0; i < 3; i++) await calendar.getByRole('button', { name: ar ? 'الشهر التالي' : 'Next month' }).click();
          await calendar.getByRole('button', { name: ar ? /30 يونيو 2027/ : /30 June 2027/ }).click();
          await calendar.getByRole('button', { name: ar ? 'اختيار' : 'Choose', exact: true }).click();
          await expect(calendar).toHaveCount(0);
        } else {
          const until = sheet.getByRole('textbox', { name: ar ? 'حتى' : 'Until' });
          await until.fill('2027-06-30');
          await until.blur();
        }
        await expect(sheet.getByTestId('add-sprints-preview')).toBeVisible();
        await expect(sheet.getByRole('button', { name: ar ? /^إضافة دورات حتى / : /^Add sprints until / })).toBeEnabled();
      },
    },
    {
      // The New project sheet's second step, its details filled from the contract and marked with their clauses.
      name: 'new-project-details',
      signedIn: true,
      path: '/today',
      project: wadi,
      ready: async (p, ar) => {
        if (phoneSized(p)) {
          await p.getByRole('button', { name: ar ? /, (المؤسسات والمشاريع|المشاريع)$/ : /, (Organisations and projects|Projects)$/ }).first().click();
          await p.getByRole('menuitem', { name: ar ? 'مشروع جديد' : 'New project' }).click();
        } else await p.getByRole('button', { name: ar ? 'مشروع جديد' : 'New project', exact: true }).click();
        const sheet = p.getByRole('dialog', { name: ar ? 'مشروع جديد' : 'New project' });
        await sheet.getByRole('radio', { name: ar ? /^مختلط/ : /^Mixed\./ }).click();
        const chooser = p.waitForEvent('filechooser');
        await sheet.getByRole('button', { name: ar ? 'إضافة العقد وملاحقه' : 'Add the contract and its annexes' }).click();
        await (await chooser).setFiles(WADI_CONTRACT_PATH);
        await sheet.getByRole('button', { name: ar ? 'التالي' : 'Next' }).click();
        await expect(sheet.getByText(ar ? /^من العقد، البند 2\.1/ : /^From the contract, clause 2\.1/)).toBeVisible({ timeout: 30_000 });
      },
    },
    {
      // A client's report: the parts left out until the project manager adds them, each flagged.
      name: 'report-parts',
      signedIn: true,
      path: reportPath,
      project: wadi,
      ready: async (p) => toMiddle(p, p.getByTestId('client-parts')),
    },
    {
      // The plan set's Schedule on a Mixed project, with "Releases and sprints" composed from the records.
      name: 'plan-releases',
      signedIn: true,
      path: '/plan/plans/schedule',
      project: releasePlan,
      ready: async (p, ar) => toMiddle(p, p.getByRole('heading', { name: ar ? 'الإصدارات والدورات' : 'Releases and sprints' })),
    },
  ];
}
