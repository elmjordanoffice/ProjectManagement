import { readFileSync } from 'node:fs';
import { newProjectPageWords, reportPaperWords, scheduleWords, sprintPageWords, taskPanelWords } from '@almodeer/i18n';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, projectButton, trpc, USERS, whole } from './helpers';
import { confirmMilestones, WADI_CONTRACT_PATH } from './new-projects';
import { exactly, show } from './plan-pages';
import { DAY, localeOf, wordsOf } from './shot-page';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * Work in sprints in the plan (docs/delivery-and-agile.md sections 4.2, 5.3, 7.1, 17.1, 17.5 and 17.8),
 * for the screenshot matrix and the `agile-plan` journeys: Plan → Schedule with the lane of sprints and
 * Build as the block of its sprints, a phase's "Runs in sprints", "Add sprints until {date}" on a
 * project in Sprints, a new project's details filled from the contract, what a client's
 * report leaves out from the work in sprints and the plan set's "Releases and sprints", on Wadi Ghaim refill app as its fixture leaves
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

/** The row of the plan that Wadi Ghaim's sprints are the block of. */
const buildId = async (request: APIRequestContext) =>
  (await trpc<{ tasks: { id: string; name: string }[] }>(request, 'plan.get', { projectId: await ensureWadiGhaim(request) }, 'query')).tasks.find((task) => task.name === 'Build')!.id;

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
        const w = scheduleWords(localeOf(ar), DAY);
        await whole(p, wordsOf(ar).m.nav.plan);
        if (phoneSized(p)) {
          await show(p, w.byPhase);
          return toMiddle(p, p.getByRole('main').getByRole('link', { name: ar ? /^الدورة\s4 / : /^Sprint\s4 / }).first());
        }
        await expect(p.getByRole('list', { name: w.sprints.lane, exact: true }).getByRole('link')).toHaveCount(10);
      },
    },
    {
      // Build's own panel: it runs in sprints, with its ten planned sprints.
      name: 'phase-in-sprints',
      signedIn: true,
      path: async (request) => `/plan/schedule?task=${await buildId(request)}`,
      project: wadi,
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.nav.plan);
        const panel = p.getByRole('dialog', { name: 'Build', exact: true });
        const head = panel.getByRole('heading', { level: 3 }).getByRole('button', { name: new RegExp(`^${exactly(taskPanelWords(localeOf(ar), DAY).sprints.title)}`) });
        await expect(head).toBeVisible();
        if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
        await toMiddle(p, panel.getByTestId('runs-in-sprints'));
      },
    },
    {
      // "Add sprints until {date}" on a project in sprints, from planning the next sprint, with the day chosen
      // and the line above the button saying how many sprints it adds and where the first and last fall.
      name: 'add-sprints',
      signedIn: true,
      path: '/run/sprint/next',
      project: makeSprintsProject,
      ready: async (p, ar) => {
        const add = sprintPageWords(localeOf(ar), DAY).planning.none.add;
        await p.getByRole('main').getByRole('button', { name: add, exact: true }).click();
        const sheet = p.getByRole('dialog', { name: add });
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
      // A new project's second step, its details filled from the contract and marked with their clauses.
      name: 'new-project-details',
      signedIn: true,
      path: '/today',
      project: wadi,
      ready: async (p, ar) => {
        await projectButton(p, 'Wadi Ghaim refill app').click();
        await p.getByRole('menuitem', { name: ar ? 'مشروع جديد' : 'New project' }).click();
        const w = newProjectPageWords(localeOf(ar));
        const chooser = p.waitForEvent('filechooser');
        await p.getByRole('button', { name: w.contract.choose }).click();
        await (await chooser).setFiles(WADI_CONTRACT_PATH);
        await expect(p.getByRole('textbox', { name: w.details.name })).toHaveValue('Wadi Ghaim refill app', { timeout: 30_000 });
      },
    },
    {
      // What a client's report can hold from the work in sprints, each part that is ours alone said to be.
      name: 'report-parts',
      signedIn: true,
      path: reportPath,
      project: wadi,
      ready: async (p, ar) => {
        const { menu, add } = reportPaperWords(localeOf(ar));
        await expect(p.getByRole('article').getByRole('heading').first()).toBeVisible();
        await expect(p.getByRole('main').getByTestId('loading')).toHaveCount(0);
        await p.getByRole('button', { name: menu.add, exact: true }).click();
        const offered = p.getByRole('dialog', { name: add.title }).getByRole('list', { name: add.sprints, exact: true });
        await expect(offered.getByText(add.aside).first()).toBeVisible();
        await toMiddle(p, offered);
      },
    },
    {
      // The plan set's Schedule on a Mixed project, with "Releases and sprints" composed from the records.
      name: 'plan-releases',
      signedIn: true,
      path: '/plan/plans/schedule',
      project: releasePlan,
      // The plan keeps the language it is written in, and this one is written in English.
      ready: (p) => toMiddle(p, p.getByRole('article').getByRole('heading', { name: 'Releases and sprints' })),
    },
  ];
}
