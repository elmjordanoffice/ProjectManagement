import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ar as arMessages, decisionPageWords, en as enMessages, isolate, type Messages } from '@almodeer/i18n';
import {
  CHANGE_QUOTE,
  DEMO,
  DESIGN_ACCEPTED,
  USERS,
  confirmDates,
  confirmFacts,
  confirmRegisters,
  decidedIssue,
  ensureReading,
  expectPage,
  openIssueEntry,
  openSlip,
  prepareContractWork,
  prepareKickoff,
  preparePlanSet,
  prepareWaitingDesign,
  presetLook,
  settleDocuments,
  showMore,
  signInAs,
  signatureRequest,
  startRegisters,
  trpc,
} from './helpers';
import { customReportShots } from './customReportShots';
import { more } from './decision-pages';
import { onProject } from './new-projects';
import { projectShots } from './projectShots';
import { ritualShots } from './ritualShots';
import { agilePlanShots } from './agilePlanShots';
import { agileStateShots } from './agileStateShots';
import { jiraShots } from './jiraShots';
import { flowShots } from './flowShots';
import { answeredOfferShots, knowledgeShots } from './knowledgeShots';
import { askShots } from './askShots';
import { archiveShots } from './archiveShots';
import { forecastShots, releaseChancesShots } from './forecastShots';
import { undoApplied, whatIfChancesShot, whatIfShots } from './whatIfShots';
import { rehearsalShots } from './rehearsalShots';
import { foresightBShots } from './foresightBShots';
import { portfolioArchivedShots, portfolioShots } from './portfolioShots';
import { benefitEndShots, benefitReportShots, benefitShots } from './benefitShots';
import { closureShots } from './closureShots';
import { todayAllShots } from './todayAllShots';
import { forgetLastLook, lastLookedAgo, linkMadeDaysAgo } from './database-clock';
import { TEMPLATE, createReport, organisationUploads, worded } from './report-delivery';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix for the screen review (docs/design-system.md section 12): every screen at
 * phone, tablet and desktop sizes, in English and Arabic, in light and dark appearance.
 * Run with `pnpm --filter @almodeer/e2e screenshots`; set SHOTS_DIR to write elsewhere, SHOTS_PART to take one
 * part of the list in its order (2/8 is the second eighth, on a database of its own), and SHOTS to a
 * comma-separated list of shot names to take only those.
 *
 * The review screens show the HAND-WRITTEN test answers in fixtures/demo-reading.ts, served through
 * the real reading pipeline. The plans, the second opinion and the kickoff drafts are the hand-written
 * answers in fixtures/demo-plans.ts, and the meeting brief's difficult topic and the progress draft are
 * those in fixtures/demo-daily.ts. None of it is model output.
 *
 * The plan shots need the plan set in one state (SET below); `plans-empty` comes first and needs the
 * plans not yet drafted, so take it on a freshly seeded database, as a full run does.
 *
 * The contract's dates and money (gate 3a) show the contract set up as the journeys set it up
 * (prepareContractWork in helpers.ts), once for the run. Its payment requests are the two the demo's
 * story allows by 10 March 2027: the solution design's, sent as in journey J2, and the signature's,
 * which each shot that shows it puts in the state it needs, a draft or approved, before the app opens.
 * The client's wait for an answer comes first among them: the solution design delivered and the client
 * asked, as J2 has it before the client accepts (prepareWaitingDesign). Like `plans-empty`, it needs a
 * freshly seeded database.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = process.env.SHOTS_DIR ?? path.join(root, 'docs/design-review/phase-3f-a/after');
const ONLY = process.env.SHOTS ? new Set(process.env.SHOTS.split(',').map((x) => x.trim())) : null;
const [PART, PARTS] = (process.env.SHOTS_PART ?? '1/1').split('/').map(Number) as [number, number];

const SIZES = {
  phone: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
  desktop: { width: 1440, height: 900 },
} as const;

const CONTRACT = '01a2309e-7608-7f97-b5f3-182256018489';

/**
 * Shots are taken as the project manager unless `as` names someone else. `prepare` sets the data up,
 * as the project manager, before the app opens: the app keeps an offline copy of what it last read, so
 * data changed after it opens could show the copy.
 */
type Shot = {
  name: string;
  signedIn: boolean;
  /** A path, or one worked out as the project manager before the app opens (a brief's own page). */
  path: string | ((request: APIRequestContext, ar: boolean) => Promise<string>);
  as?: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  /** The project the app opens on, found or made as the project manager before it opens; the demo's own by default. */
  project?: (request: APIRequestContext) => Promise<string>;
  /** On the page, before the app opens: such as holding back a route's answer, so its loading state shows. */
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
  /** The tablet is shot as a touch screen too, as a tablet held in the hand is: for screens whose keyboard hints a touch screen hides. */
  touch?: boolean;
};

const h1 = (page: Page, en: string, ar: string, isAr: boolean) => expect(page.getByRole('heading', { level: 1, name: isAr ? ar : en })).toBeVisible();
/** Today's title: "Today" on the phone, "Today · {date}" over the greeting on wider screens. */
const todayTitle = (page: Page, isAr: boolean) =>
  expect(page.getByRole('heading', { level: 1, name: isAr ? /^اليوم/ : /^Today/ })).toBeVisible();

const SDD = 'Write the solution design document';
const UX = 'UX design and clickable prototype';
const REVIEW = 'Client review of the design';

/** The plan has drawn its rows (a phone shows the outline, which names the same task). */
async function planReady(page: Page, ar: boolean) {
  await h1(page, 'Schedule', 'الجدول الزمني', ar);
  await expect(page.getByText(SDD).first()).toBeVisible();
}

/** Plan's opening page has drawn its line and what the plan rests on. */
async function planHomeReady(page: Page, ar: boolean) {
  await expect(page.getByRole('heading', { level: 1, name: ar ? /^بالوتيرة الحالية/ : /^At the pace so far/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { level: 2, name: ar ? 'ما تقوم عليه الخطة' : 'What the plan rests on' })).toBeVisible();
}

async function tasksReady(page: Page, ar: boolean, text: string) {
  await h1(page, 'Tasks', 'المهام', ar);
  await expect(page.getByText(text).first()).toBeVisible();
}

/** The plan set the plan shots show: three plans approved, two with the second opinion waiting for answers, two drafts. */
const SET = { approve: ['charter', 'stakeholders', 'communication'], challenge: ['scope', 'responsibilities'] } as const;

/** Prepares the plan set, with the documents' issues settled; each step is skipped once done. */
async function planSet(request: APIRequestContext) {
  await settleDocuments(request);
  await preparePlanSet(request, SET);
  await prepareKickoff(request);
}

async function planReadyAt(page: Page, ar: boolean, en: string, arTitle: string) {
  await h1(page, en, arTitle, ar);
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
}

const phoneSized = (page: Page) => (page.viewportSize()?.width ?? 0) < 600;

/** Brings an element to the top of the page, below the bar along the top. */
async function scrollToTop(page: Page, locator: ReturnType<Page['locator']>) {
  await locator.first().evaluate((el) => {
    (el as HTMLElement).style.scrollMarginTop = '96px';
    el.scrollIntoView({ block: 'start' });
  });
}

/** Today has read the project, recorded the people prompts and listed them. */
/** Today as it first opens (the redesign): the next step and the cards waiting for a decision. */
async function todayReady(page: Page, ar: boolean, pm = true) {
  await todayTitle(page, ar);
  await expect(page.getByTestId('next-step')).toBeVisible();
  if (pm) await expect(page.getByRole('heading', { name: ar ? 'بانتظار قرارك' : 'Waiting for your decision' })).toBeVisible();
}

/** Today with "Show more" open, where the rest of the Overview waits under the cards. */
async function todayMore(page: Page, ar: boolean) {
  await todayReady(page, ar);
  await showMore(page, ar ? { more: 'عرض المزيد', less: 'عرض أقل' } : undefined);
}

/**
 * A brief for a meeting with the client, one per language so the hand-written topic is in the
 * screen's language (15 March in English, 16 March in Arabic). Made once, then found again.
 */
async function briefPath(request: APIRequestContext, ar: boolean): Promise<string> {
  const meetsOn = ar ? '2027-03-16' : '2027-03-15';
  const list = await trpc<{ id: string; meetsOn: string }[]>(request, 'briefs.list', { projectId: DEMO.project }, 'query');
  let id = list.find((b) => b.meetsOn === meetsOn)?.id;
  if (!id) {
    const { parties } = await trpc<{ parties: { id: string; kind: string }[] }>(request, 'commitments.list', { projectId: DEMO.project }, 'query');
    const client = parties.find((p) => p.kind === 'client')!;
    id = (await trpc<{ id: string }>(request, 'briefs.create', { projectId: DEMO.project, with: 'client', partyId: client.id, meetsOn, language: ar ? 'ar' : 'en' }, 'mutation')).id;
  }
  const briefId = id;
  await expect
    .poll(async () => (await trpc<{ topic: { state?: string } | null }>(request, 'briefs.get', { briefId }, 'query')).topic?.state, { timeout: 60_000, intervals: [500] })
    .not.toBe('working');
  return `/today/brief/${briefId}`;
}

/** The contract's dates and money as the journeys leave them, set up once for every shot that shows them. */
let contractWork: ReturnType<typeof prepareContractWork> | null = null;
const preparedContract = (request: APIRequestContext) => (contractWork ??= prepareContractWork(request));
const contract = async (request: APIRequestContext) => {
  await preparedContract(request);
};
/** A path opened once the signature's payment request is in the state the shot shows. */
const withSignatureRequest = (state: 'draft' | 'approved', path: (id: string) => string) => async (request: APIRequestContext) => {
  await preparedContract(request);
  return path(await signatureRequest(request, state));
};
const sentRequestPath = async (request: APIRequestContext) => `/plan/documents/outgoing/${(await preparedContract(request)).sent}`;

async function datesReady(page: Page, ar: boolean) {
  await h1(page, 'Contract', 'العقد', ar);
  await expect(page.getByRole('region', { name: ar ? 'المواعيد القادمة' : 'Coming up', exact: true })).toBeVisible();
}

/** Opens a task's panel from the plan: the outline's rows open it on a touch screen (UX-09), the grid has an open button in the row. */
async function openTaskPanel(page: Page, ar: boolean, task: string) {
  await planReady(page, ar);
  const open = page.getByRole('button', { name: ar ? `فتح: ${task}` : `Open: ${task}` });
  if ((await open.count()) > 0) await open.click();
  else await page.getByRole('button', { name: new RegExp(`^${task}`) }).first().click();
  await expect(page.getByRole('dialog', { name: task })).toBeVisible();
}

const REPORT = 'Send the Client a written progress report';

/**
 * The registers as the drafting journeys leave them, set up once for every step 3b shot: the facts and
 * the contract's dates confirmed, the registers started, and every draft Deputy's hand-written answer
 * made confirmed (fixtures/demo-registers.ts). The change log holds the one client request the change
 * shots open.
 */
let registerWork: Promise<void> | null = null;
const registers = (request: APIRequestContext) =>
  (registerWork ??= (async () => {
    await confirmFacts(request);
    await confirmDates(request);
    await startRegisters(request);
    await confirmRegisters(request, ['risks', 'assumptions', 'issues', 'dependencies', 'benefits', 'stakeholders', 'matrix', 'communication']);
    const log = await trpc<{ log: unknown[] }>(request, 'changes.list', { projectId: DEMO.project }, 'query');
    if (log.log.length === 0) {
      await trpc(request, 'changes.record', { projectId: DEMO.project, request: 'Please train 60 of our staff as trainers before go-live.', receivedOn: '2027-03-10', fromPersonId: null, origin: 'client', language: 'en' }, 'mutation');
    }
  })());

/** A path opened once the registers are set up, worked out from what they hold. */
const inRegisters = (path: (request: APIRequestContext) => Promise<string>) => async (request: APIRequestContext) => {
  await registers(request);
  return path(request);
};
const firstEntry = async (request: APIRequestContext, view: 'risks' | 'issues') =>
  (await trpc<{ entries: { id: string }[] }>(request, 'registers.entries', { projectId: DEMO.project, view }, 'query')).entries[0]!.id;

/** A step 3b page has drawn its title and the sentence its visual answers. */
async function pageReady(page: Page, ar: boolean, title: (m: Messages) => string) {
  await expectPage(page, title(ar ? arMessages : enMessages));
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
}

let reportWork: Promise<string> | null = null;

/**
 * Step 3c's report screens (docs/reports-and-sponsor.md section 12) need one draft that shows each
 * thing at once, set up once for the run: a client progress report in English and Arabic, which each
 * picture shows in its own language, worded with the HAND-WRITTEN answers of fixtures/demo-reports.ts,
 * holding the internal risk "A late go-live triggers the delay penalty." added by a manager (so
 * flagged), and a figure edited by hand.
 */
const reportDraft = (request: APIRequestContext) =>
  (reportWork ??= (async () => {
    await registers(request);
    const created = await trpc<{ id: string }>(request, 'reports.create', { projectId: DEMO.project, kind: 'client_progress', language: 'both' }, 'mutation');
    await expect.poll(async () => (await trpc<{ drafting: boolean }>(request, 'reports.get', { projectId: DEMO.project, id: created.id, locale: 'en' }, 'query')).drafting, { timeout: 30_000 }).toBe(false);
    type Draft = { version: number; entryChoices: { id: string; title: string }[]; laid: { blocks: { key: string; figures: { key: string; label: string }[] }[] }[] };
    const page = await trpc<Draft>(request, 'reports.get', { projectId: DEMO.project, id: created.id, locale: 'en' }, 'query');
    const penalty = page.entryChoices.find((e) => e.title === 'A late go-live triggers the delay penalty.')!;
    const added = await trpc<{ version: number }>(request, 'reports.setEntries', { id: created.id, version: page.version, add: [penalty.id], remove: [] }, 'mutation');
    const due = page.laid[0]!.blocks.find((b) => b.key === 'milestones')!.figures.find((f) => f.label === 'Integration complete: due')!;
    await trpc(request, 'reports.editFigure', { id: created.id, version: added.version, key: due.key, value: '2027-05-20' }, 'mutation');
    return created.id;
  })());

/** Reports, a draft (its top, its figure edited by hand and its flagged risk), and its approval dialog. */
function reportShots(): Shot[] {
  const title = { en: 'Reports', ar: 'تقارير المشروع' };
  return [
    {
      name: 'reports',
      signedIn: true,
      path: '/report/reports',
      prepare: async (r) => void (await reportDraft(r)),
      ready: async (p, ar) => {
        await h1(p, title.en, title.ar, ar);
        await expect(p.getByTestId('reports-sentence')).toBeVisible();
      },
    },
    {
      name: 'report-page',
      signedIn: true,
      path: async (r) => `/report/reports/${await reportDraft(r)}`,
      ready: async (p, ar) => {
        await expect(p.getByText(ar ? 'معلَّم' : 'Flagged', { exact: true }).first()).toBeVisible();
        await expect(p.getByText(ar ? 'عُدِّل يدويًا' : 'Edited by hand').first()).toBeVisible();
      },
    },
    {
      name: 'report-edited',
      signedIn: true,
      path: async (r) => `/report/reports/${await reportDraft(r)}`,
      ready: async (p, ar) => {
        const edited = p.getByText(ar ? 'عُدِّل يدويًا' : 'Edited by hand', { exact: true }).first();
        await expect(edited).toBeVisible();
        await edited.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    {
      name: 'report-flagged',
      signedIn: true,
      path: async (r) => `/report/reports/${await reportDraft(r)}`,
      ready: async (p, ar) => {
        // The register entry is named as the project holds it, in English, in either language's report.
        const flagged = p.getByRole('listitem').filter({ hasText: 'A late go-live triggers the delay penalty.' }).first();
        await expect(flagged.getByText(ar ? 'معلَّم' : 'Flagged', { exact: true })).toBeVisible();
        await flagged.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    {
      name: 'report-approval',
      signedIn: true,
      path: async (r) => `/report/reports/${await reportDraft(r)}`,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'اعتماد' : 'Approve', exact: true }).first().click();
        await expect(p.getByRole('dialog', { name: ar ? 'اعتماد هذا التقرير' : 'Approve this report' })).toBeVisible();
      },
    },
  ];
}

/** The step 3b screens (docs/spaces-and-registers.md sections 3 and 6 to 10), as the project manager. */
function registerShots(): Shot[] {
  const page = (name: string, path: string, title: (m: Messages) => string): Shot => ({ name, signedIn: true, path, prepare: registers, ready: (p, ar) => pageReady(p, ar, title) });
  const sheet = (name: string, path: Shot['path'], title: (m: Messages) => string): Shot => ({
    name,
    signedIn: true,
    path,
    ready: async (p, ar) => {
      await pageReady(p, ar, title);
      await expect(p.getByRole('dialog')).toBeVisible();
    },
  });
  const decision = (name: string, path: Shot['path']): Shot => ({ name, signedIn: true, path, ready: (p) => expect(p.getByRole('heading', { level: 1 })).toBeVisible() });
  const scope = (m: Messages) => m.registerPages.pages.scope;
  const risks = (m: Messages) => m.registerPages.pages.risks;
  const stakeholders = (m: Messages) => m.registerPages.pages.stakeholders;
  const decisions = (m: Messages) => m.registerPages.pages.decisions;
  return [
    // The Schedule opens on its sentence, as the title of its timeline, with the note under it, above the grid (section 6.9).
    {
      name: 'schedule',
      signedIn: true,
      path: '/plan/schedule',
      prepare: registers,
      ready: async (p, ar) => {
        await planReady(p, ar);
        await expect(p.getByTestId('track-card')).toBeVisible();
      },
    },
    page('scope', '/plan/scope', scope),
    page('scope-changes', '/plan/scope?view=changes', scope),
    page('scope-benefits', '/plan/scope?view=benefits', scope),
    page('risks', '/plan/risks', risks),
    sheet('risk-sheet', inRegisters(async (r) => `/plan/risks?entry=${await firstEntry(r, 'risks')}`), risks),
    page('raid', '/plan/risks?view=raid', risks),
    page('raid-issues', '/plan/risks?view=raid&filter=issues', risks),
    sheet('issue-sheet', inRegisters(async (r) => `/plan/risks?view=raid&filter=issues&entry=${(await openIssueEntry(r)).id}`), risks),
    page('raid-assumptions', '/plan/risks?view=raid&filter=assumptions', risks),
    page('raid-dependencies', '/plan/risks?view=raid&filter=dependencies', risks),
    page('responsibilities', '/plan/team?view=responsibilities', (m) => m.nav.team),
    page('stakeholders', '/plan/stakeholders', stakeholders),
    page('communication', '/plan/stakeholders?view=communication', stakeholders),
    page('budget', '/plan/budget', (m) => m.money.budget.title),
    page('budget-costs', '/plan/budget?view=costs', (m) => m.money.budget.title),
    page('decision-log', '/plan/decisions', decisions),
    page('lessons', '/plan/decisions?view=lessons', decisions),
    page('run-decisions', '/run/decisions', (m) => m.money.decisions.runTitle),
    decision(
      'decision',
      inRegisters(async (r) => {
        const log = await trpc<{ decisions: { id: string; question: string }[] }>(r, 'decisions.list', { projectId: DEMO.project }, 'query');
        return `/plan/decisions/${log.decisions.find((d) => d.question === 'How do we run the client’s design review?')!.id}`;
      }),
    ),
    decision('decision-issue', inRegisters(async (r) => `/plan/decisions/${await decidedIssue(r)}`)),
    decision('decision-slip', inRegisters(async (r) => `/run/decisions/${await openSlip(r)}`)),
    decision(
      'change-request',
      inRegisters(async (r) => `/plan/scope/changes/${(await trpc<{ log: { id: string }[] }>(r, 'changes.list', { projectId: DEMO.project }, 'query')).log[0]!.id}`),
    ),
  ];
}

/**
 * The status and the sponsor's screens (docs/reports-and-sponsor.md sections 4 to 11): Report's home,
 * Health and What the sponsor sees as the project manager; the sponsor's home, phone first, with its
 * answer sheet and the rule's words, as Omar Saleh. They show the status as seeded, so take them on a
 * freshly seeded database, before shots that change the Schedule or the contract's dates.
 */
/**
 * Work in sprints (docs/delivery-and-agile.md sections 6 to 9 and 13), on Wadi Ghaim refill app as its
 * fixture plays it to Wednesday 10 March 2027: Plan → Backlog and its views and an item's sheet, Run →
 * Sprint and its board, planning Sprint 5, the close sheet on Thursday 11 March, a release, and the
 * client's product owner's backlog. The close sheet's shot moves the server's day to 11 March; the
 * shot after it moves it back.
 */
function sprintShots(): Shot[] {
  const wg = (request: APIRequestContext) => ensureWadiGhaim(request);
  const day = (on: string) => (request: APIRequestContext) => moveDay(request, on);
  const sentence = (p: Page) => expect(p.getByTestId('backlog-sentence')).toBeVisible();
  return [
    { name: 'backlog', signedIn: true, project: wg, prepare: day('2027-03-10'), path: '/plan/backlog', ready: async (p, ar) => {
      await h1(p, 'Backlog', 'قائمة العمل', ar);
      await sentence(p);
      await expect(p.getByText(ar ? 'خارج الدورات' : 'Not in a sprint', { exact: true })).toBeVisible();
    } },
    { name: 'backlog-item', signedIn: true, as: 'yousef', project: wg, path: '/plan/backlog', ready: async (p, ar) => {
      await sentence(p);
      // The current sprint's first row: Choose a branch for pick-up.
      await p.getByRole('list', { name: ar ? 'الدورة 4' : 'Sprint 4', exact: true }).getByRole('listitem').first().getByRole('button').first().click();
      await expect(p.getByRole('dialog', { name: 'Choose a branch for pick-up' }).getByText(ar ? 'معايير القبول' : 'Acceptance criteria', { exact: true })).toBeVisible();
    } },
    { name: 'backlog-epics', signedIn: true, project: wg, path: '/plan/backlog?view=epics', ready: async (p, ar) => {
      await h1(p, 'Backlog', 'قائمة العمل', ar);
      await expect(p.getByText('Refill ordering', { exact: true })).toBeVisible();
    } },
    { name: 'backlog-releases', signedIn: true, project: wg, path: '/plan/backlog?view=releases', ready: async (p, ar) => {
      await h1(p, 'Backlog', 'قائمة العمل', ar);
      await expect(p.getByTestId('velocity-sentence')).toBeVisible();
    } },
    { name: 'release', signedIn: true, project: wg, path: '/plan/backlog/releases/1', ready: async (p, ar) => {
      await h1(p, 'Release 1', 'الإصدار 1', ar);
      await expect(p.getByTestId('release-1-title')).toBeVisible();
    } },
    { name: 'sprint', signedIn: true, as: 'yousef', project: wg, path: '/run/sprint', ready: async (p, ar) => {
      await h1(p, 'Sprint', 'الدورة', ar);
      await expect(p.getByTestId('burndown-title')).toBeVisible();
      await expect(p.getByRole('img', { name: ar ? /^المتبقي/ : /^9 points left/ })).toBeVisible();
    } },
    { name: 'sprint-past', signedIn: true, as: 'yousef', project: wg, path: '/run/sprint/3', ready: async (p, ar) => {
      await h1(p, 'Sprint 3', 'الدورة 3', ar);
      await expect(p.getByTestId('burndown-title')).toBeVisible();
    } },
    { name: 'board', signedIn: true, as: 'yousef', project: wg, path: '/run/sprint?view=board', ready: async (p, ar) => {
      await h1(p, 'Sprint', 'الدورة', ar);
      // A phone opens on the first column in progress holding anything, which holds this story.
      await expect(p.getByText('Choose a branch for pick-up', { exact: true }).first()).toBeVisible();
    } },
    { name: 'sprint-planning', signedIn: true, as: 'yousef', project: wg, path: '/run/sprint/next', ready: async (p, ar) => {
      await h1(p, 'Plan Sprint 5', 'تخطيط الدورة 5', ar);
      await expect(p.getByTestId('planning-guide')).toBeVisible();
    } },
    { name: 'sprint-close', signedIn: true, as: 'yousef', project: wg, prepare: day('2027-03-11'), path: '/run/sprint', ready: async (p, ar) => {
      await h1(p, 'Sprint', 'الدورة', ar);
      await p.getByRole('button', { name: ar ? 'إغلاق الدورة 4' : 'Close Sprint 4', exact: true }).first().click();
      await expect(p.getByRole('dialog', { name: ar ? 'إغلاق الدورة 4' : 'Close Sprint 4' }).getByText(ar ? 'لم يكتمل' : 'Not finished', { exact: true })).toBeVisible();
    } },
    { name: 'client-backlog', signedIn: true, as: 'reem', project: wg, prepare: day('2027-03-10'), path: '/plan/backlog', ready: async (p, ar) => {
      await h1(p, 'Backlog', 'قائمة العمل', ar);
      await sentence(p);
      await expect(p.getByText('Choose a branch for pick-up', { exact: true })).toBeVisible();
    } },
  ];
}

function statusShots(): Shot[] {
  const at = (page: Page, testID: string) => expect(page.getByTestId(testID).first()).toBeVisible();
  const title = (p: Page, ar: boolean, pick: (m: Messages) => string) => h1(p, pick(enMessages), pick(arMessages), ar);
  return [
    {
      name: 'report',
      signedIn: true,
      path: '/report',
      ready: async (p, ar) => {
        await title(p, ar, (m) => m.nav.spaces.report);
        await at(p, 'tile-lead');
      },
    },
    {
      name: 'report-health',
      signedIn: true,
      path: '/report/health',
      ready: async (p, ar) => {
        await title(p, ar, (m) => m.sponsor.report.pages.health);
        await at(p, 'tile-lead');
      },
    },
    {
      name: 'report-sponsor',
      signedIn: true,
      path: '/report/sponsor',
      ready: async (p, ar) => {
        await title(p, ar, (m) => m.sponsor.report.pages.sponsorView);
        await at(p, 'sponsor-milestones-title');
      },
    },
    {
      name: 'sponsor-home',
      signedIn: true,
      as: 'omar',
      path: '/sponsor',
      ready: async (p, ar) => {
        await title(p, ar, (m) => m.nav.spaces.today);
        await at(p, 'sponsor-milestones-title');
      },
    },
    {
      name: 'sponsor-home-asks',
      signedIn: true,
      as: 'omar',
      path: '/sponsor',
      ready: async (p, ar) => {
        await title(p, ar, (m) => m.nav.spaces.today);
        await scrollToTop(p, p.getByTestId('sponsor-risks'));
      },
    },
    {
      name: 'sponsor-answer',
      signedIn: true,
      as: 'omar',
      path: '/sponsor',
      ready: async (p, ar) => {
        const m = ar ? arMessages : enMessages;
        await at(p, 'sponsor-ask');
        await p.getByTestId('sponsor-ask').first().getByRole('button', { name: m.sponsor.home.asks.buttons.approve, exact: true }).click();
        await expect(p.getByRole('dialog', { name: m.sponsor.home.asks.sheetTitle.approve })).toBeVisible();
      },
    },
    {
      name: 'status-rule',
      signedIn: true,
      as: 'omar',
      path: '/sponsor',
      ready: async (p, ar) => {
        const m = ar ? arMessages : enMessages;
        await p.getByRole('button', { name: m.reporting.status.howSet }).first().click();
        await at(p, 'status-rule');
      },
    },
    // Report's home for a client's representative: what their party has been sent, never the live status.
    {
      name: 'report-guest',
      signedIn: true,
      as: 'salma',
      path: '/report',
      ready: async (p, ar) => {
        await title(p, ar, (m) => m.nav.spaces.report);
        await at(p, 'tile');
      },
    },
    // A decision's question for the sponsor (section 11.2): the sheet that prepares or asks it, on an open decision of its own.
    {
      name: 'decision-ask',
      signedIn: true,
      path: async (request) => `/run/decisions/${await openDecisionForAsk(request)}`,
      ready: async (p, ar) => {
        const d = decisionPageWords(ar ? 'ar' : 'en', '2027-03-10');
        await more(p, d.menu.sponsor, d.more);
        await expect(p.getByRole('dialog', { name: d.askPanel.title })).toBeVisible();
      },
    },
  ];
}

/** One open decision with options of its own, recorded once for the shots of the question to the sponsor. */
let askDecision: string | null = null;
async function openDecisionForAsk(request: APIRequestContext): Promise<string> {
  askDecision ??= (
    await trpc<{ id: string }>(
      request,
      'decisions.create',
      {
        projectId: DEMO.project,
        question: 'Do we load the clinic list before the specification arrives?',
        context: null,
        decideBy: '2027-03-22',
        taskId: null,
        involved: [],
        options: [
          { label: 'Load it now and check it again later', consequence: null },
          { label: 'Wait for the specification', consequence: null },
        ],
        ask: null,
      },
      'mutation',
    )
  ).id;
  return askDecision;
}

let approvedWork: Promise<{ id: string; live: string; expired: string }> | null = null;

/**
 * The approved report the delivery shots open, set up once for the run: Maha Qasim's logo and two
 * templates uploaded first, so it carries the logo; then the client progress report prepared in English
 * and Arabic from the project, worded with the HAND-WRITTEN answers of fixtures/demo-reports.ts and
 * approved by Layla, with a live link and a 7-day one made eight days ago, so expired.
 */
const approvedReport = (request: APIRequestContext) =>
  (approvedWork ??= (async () => {
    expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.maha.email } })).ok()).toBe(true);
    await organisationUploads(request);
    expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } })).ok()).toBe(true);
    await registers(request);
    const { id } = await createReport(request, 'client_progress', { language: 'both' });
    await worded(request, id);
    const { version } = await trpc<{ version: number }>(request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
    await trpc(request, 'reports.approve', { id, version, includeOnPurpose: false }, 'mutation');
    const link = async (days: number) => (await trpc<{ url: string }>(request, 'reportDelivery.makeLink', { id, days }, 'mutation')).url.split('/r/')[1]!;
    const live = await link(30);
    const expired = await link(7);
    await linkMadeDaysAgo(expired, 8);
    return { id, live, expired };
  })());

/**
 * Step 3c's delivery of reports: the report templates as Maha Qasim, the admin, sees them under
 * Organisation → Templates → Reports, where step 3f moved them, listed and with a refused upload; the
 * export and live link sheets of the approved client progress report, opened from its page; and the
 * live link page for a link that serves it and one that has expired.
 */
function reportFileShots(): Shot[] {
  // The project manager's request context signs in again as Maha, who uploads as C4 has it.
  const uploads = async (request: APIRequestContext) => {
    expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.maha.email } })).ok()).toBe(true);
    await organisationUploads(request);
  };
  const settings = async (p: Page) => {
    const templates = p.getByTestId('report-templates');
    await expect(templates.getByRole('heading', { name: 'sarab-steering' })).toBeVisible();
    return templates;
  };
  const report = (name: string, button: [string, string]): Shot => ({
    name,
    signedIn: true,
    path: async (r) => `/report/reports/${(await approvedReport(r)).id}`,
    ready: async (p, ar) => {
      await p.getByRole('button', { name: ar ? button[1] : button[0], exact: true }).click();
      await expect(p.getByRole('dialog')).toBeVisible();
      await expect(p.getByRole('dialog').getByRole('progressbar')).toHaveCount(0);
    },
  });
  const live = (name: string, token: 'live' | 'expired'): Shot => ({
    name,
    signedIn: false,
    path: async (r) => `/r/${(await approvedReport(r))[token]}`,
    ready: (p) => expect(p.getByRole('heading', { level: 1 })).toBeVisible(),
  });
  return [
    { name: 'organisation-report-templates', signedIn: true, as: 'maha', path: '/organisation/templates?view=reports', prepare: uploads, ready: async (p) => void (await settings(p)) },
    {
      name: 'organisation-report-templates-refused',
      signedIn: true,
      as: 'maha',
      path: '/organisation/templates?view=reports',
      prepare: uploads,
      ready: async (p, ar) => {
        const sheet = await settings(p);
        const chooser = p.waitForEvent('filechooser');
        await sheet.getByRole('button', { name: ar ? 'رفع قالب' : 'Upload a template' }).click();
        await (await chooser).setFiles(TEMPLATE('sarab-report.pdf'));
        await scrollToTop(p, sheet.getByRole('alert'));
      },
    },
    report('report-export', ['Download', 'تنزيل']),
    report('report-live-link', ['Live link', 'الرابط الحي']),
    live('live-link-page', 'live'),
    live('live-link-expired', 'expired'),
  ];
}

/** The gate 3a screens (docs/living-plans.md 4 to 7, 12.1), as the project manager unless `as` says otherwise. */
function contractShots(): Shot[] {
  const shot = (name: string, path: Shot['path'], ready: Shot['ready'], as?: Shot['as'], prepare: Shot['prepare'] = contract): Shot => ({
    name,
    signedIn: true,
    path,
    as,
    ...(typeof path === 'string' ? { prepare } : {}),
    ready,
  });
  return [
    shot(
      'client-waiting-answer',
      '/today',
      async (p, ar) => {
        await todayTitle(p, ar);
        const waiting = p.getByRole('region', { name: ar ? 'بانتظار ردّك' : 'Waiting for your answer' });
        await expect(waiting.getByRole('listitem').filter({ hasText: DESIGN_ACCEPTED })).toBeVisible();
        await scrollToTop(p, waiting);
      },
      'salma',
      prepareWaitingDesign,
    ),
    shot('dates', '/plan/contract?view=dates', (p, ar) => datesReady(p, ar)),
    shot('dates-rule-sheet', '/plan/contract?view=dates', async (p, ar) => {
      await datesReady(p, ar);
      await p.getByRole('button', { name: ar ? `إجراءات ${REPORT}` : `Actions for ${REPORT}` }).first().click();
      await p.getByRole('menuitem', { name: ar ? 'تعديل القاعدة' : 'Change the rule' }).click();
      await expect(p.getByRole('dialog', { name: ar ? `تعديل قاعدة «${isolate(REPORT)}»` : `Change the rule for “${REPORT}”` })).toBeVisible();
    }),
    shot('dates-clause-rule', '/plan/contract?view=dates', async (p, ar) => {
      await datesReady(p, ar);
      await p.getByRole('button', { name: ar ? 'إضافة موعد من بند' : 'Add a date from a clause' }).click();
      const picker = p.getByRole('dialog', { name: ar ? 'إضافة موعد من بند' : 'Add a date from a clause' });
      await picker.getByRole('textbox', { name: ar ? 'صفِّ برقم البند أو بكلمات منه' : 'Filter by clause number or words' }).fill('10.1');
      await picker.getByRole('button', { name: ar ? /^البند 10\.1(?![.\d])/ : /^Clause 10\.1(?![.\d])/ }).click();
      await picker.getByRole('radio', { name: CHANGE_QUOTE }).click();
      await picker.getByRole('button', { name: ar ? 'استخدام هذه الجملة' : 'Use this sentence' }).click();
      await expect(p.getByRole('dialog', { name: ar ? 'موعد من البند 10.1' : 'A date from clause 10.1' }).getByText(CHANGE_QUOTE)).toBeVisible();
    }),
    shot('contract-setup', '/plan/contract?view=dates', async (p, ar) => {
      await datesReady(p, ar);
      await p.getByRole('button', { name: ar ? 'عن العقد' : 'About the contract', exact: true }).click();
      await expect(p.getByRole('dialog', { name: ar ? 'عن العقد' : 'About the contract' }).getByRole('button', { name: ar ? 'تعديل' : 'Change', exact: true })).toBeVisible();
    }),
    // The solution design, accepted by the client in Almodeer, with the payment request it released.
    shot('task-acceptance', '/plan/schedule', async (p, ar) => {
      await openTaskPanel(p, ar, DESIGN_ACCEPTED);
      await scrollToTop(p, p.getByRole('dialog', { name: DESIGN_ACCEPTED }).getByText(ar ? 'التسليم والقبول' : 'Delivery and acceptance'));
    }),
    shot('outgoing-list', withSignatureRequest('draft', () => '/plan/documents?view=outgoing'), async (p, ar) => {
      await h1(p, 'Documents', 'المستندات', ar);
      await expect(p.getByRole('region', { name: ar ? 'المسودات' : 'Drafts' })).toBeVisible();
    }),
    shot(
      'sent-list',
      '/plan/documents?view=sent',
      async (p, ar) => {
        await h1(p, 'Documents', 'المستندات', ar);
        await expect(p.getByRole('list', { name: ar ? 'المُرسَلة' : 'Sent' }).getByRole('listitem').first()).toBeVisible();
      },
      'salma',
    ),
    shot('payment-request-draft', withSignatureRequest('draft', (id) => `/plan/documents/outgoing/${id}`), async (p, ar) => {
      await expect(p.getByRole('heading', { level: 2, name: ar ? 'الحالة' : 'Status' })).toBeVisible();
    }),
    shot('payment-request-sent', sentRequestPath, async (p, ar) => {
      await expect(p.getByRole('heading', { level: 2, name: ar ? 'الحالة' : 'Status' })).toBeVisible();
    }),
    shot('mark-sent', withSignatureRequest('approved', (id) => `/plan/documents/outgoing/${id}`), async (p, ar) => {
      await p.getByRole('button', { name: ar ? 'تعليمه مُرسَلًا' : 'Mark as sent' }).click();
      await expect(p.getByRole('dialog', { name: ar ? /^تعليم .+ مُرسَلًا$/ : /^Mark .+ as sent$/ })).toBeVisible();
    }),
    shot('deputy-log', '/today', async (p, ar) => {
      await todayTitle(p, ar);
      await p.keyboard.press('Control+j');
      const fold = p.getByRole('button', { name: ar ? 'ما أنجزه النائب' : 'What Deputy did' });
      await fold.click();
      await expect(p.locator('[role="complementary"], [role="dialog"]').getByRole('list', { name: ar ? 'اليوم' : 'Today' }).getByRole('listitem').first()).toBeVisible();
      await scrollToTop(p, fold);
    }),
    shot('overview-coming-up', '/today', async (p, ar) => {
      await todayMore(p, ar);
      await expect(p.getByRole('list', { name: ar ? 'المواعيد القادمة' : 'Coming up' }).getByRole('listitem').first()).toBeVisible();
      await scrollToTop(p, p.getByRole('heading', { name: ar ? 'المواعيد القادمة' : 'Coming up', exact: true }));
    }),
  ];
}

/** Phase 4a's forecast shots: those on the seed as it is, and the last, which plays the fixture progress forward. */
const FORECAST = forecastShots();

const SHOTS: Shot[] = [
  { name: 'sign-in', signedIn: false, path: '/sign-in', ready: (p, ar) => h1(p, 'Sign in to Almodeer', 'تسجيل الدخول إلى «المدير»', ar) },
  { name: 'plan', signedIn: true, path: '/plan/schedule', ready: (p, ar) => planReady(p, ar) },
  {
    name: 'plan-task',
    signedIn: true,
    path: '/plan/schedule',
    // The grid's open button where the grid shows, the outline's row on a phone or an upright tablet.
    ready: (p, ar) => openTaskPanel(p, ar, SDD),
  },
  { name: 'plan-sponsor', signedIn: true, as: 'omar', path: '/plan/schedule', ready: (p, ar) => planReady(p, ar) },
  {
    name: 'commitment-task',
    signedIn: true,
    path: '/run/commitments?view=list',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      await p.getByRole('button', { name: new RegExp(SDD) }).first().click();
      const panel = p.getByRole('dialog', { name: SDD });
      await expect(panel.getByText(ar ? 'ما ينتظره' : 'What waits on it', { exact: true })).toBeVisible();
      await scrollToTop(p, panel.getByRole('heading', { name: ar ? 'الالتزام' : 'Commitment', exact: true }));
    },
  },
  {
    name: 'tasks-mine',
    signedIn: true,
    path: '/run/tasks?view=mine',
    ready: async (p, ar) => {
      // The project manager's own tasks: the handover is the last of them.
      await tasksReady(p, ar, 'Hand over and close the project');
      await expect(p.getByRole('region', { name: ar ? 'ما يهم الآن' : 'What matters now' })).toBeVisible();
    },
  },
  {
    name: 'tasks-team-member',
    signedIn: true,
    as: 'yousef',
    path: '/run/tasks',
    ready: async (p, ar) => {
      await tasksReady(p, ar, SDD);
      await expect(p.getByText(ar ? 'صاغ النائب هذا من تعليقاتك' : 'Deputy drafted this from your comments')).toBeVisible({ timeout: 30_000 });
    },
  },
  { name: 'tasks-all', signedIn: true, path: '/run/tasks?view=list', ready: (p, ar) => tasksReady(p, ar, SDD) },
  { name: 'tasks-board', signedIn: true, path: '/run/tasks?view=board', ready: (p, ar) => tasksReady(p, ar, SDD) },
  {
    name: 'tasks-workload',
    signedIn: true,
    path: '/run/tasks?view=workload',
    ready: async (p, ar) => {
      await tasksReady(p, ar, 'Tariq Habib');
      await expect(p.getByRole('region', { name: ar ? 'إنذار مبكر' : 'Early warning' })).toBeVisible();
    },
  },
  {
    name: 'commitments',
    signedIn: true,
    path: '/run/commitments',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      // The chain holding the most up, with its sentence.
      await expect(p.getByText(ar ? /يعطّل/ : /holds? up \d+ commitments?\./).first()).toBeVisible();
    },
  },
  {
    name: 'commitments-list',
    signedIn: true,
    path: '/run/commitments?view=list&filter=risk',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      await expect(p.getByText(UX).first()).toBeVisible();
    },
  },
  {
    name: 'commitments-people',
    signedIn: true,
    path: '/run/commitments?view=people',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      await expect(p.getByText('Dana Yassin').first()).toBeVisible();
    },
  },
  {
    name: 'commitments-party',
    signedIn: true,
    as: 'salma',
    path: '/run/commitments',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      await expect(p.getByRole('list', { name: ar ? 'ما على جانبكم' : 'What your side owes' })).toBeVisible();
    },
  },
  // Plan's opening page is titled by where go-live lands; Run's by what is past its date.
  { name: 'space-plan', signedIn: true, path: '/plan', ready: planHomeReady },
  { name: 'space-run', signedIn: true, path: '/run', ready: (p, ar) => expect(p.getByRole('heading', { level: 1, name: ar ? /تجاوزت مواعيدها$/ : /past their dates$/ })).toBeVisible() },
  { name: 'team', signedIn: true, path: '/plan/team', ready: (p, ar) => h1(p, 'Team and roles', 'الفريق والأدوار', ar) },
  { name: 'documents', signedIn: true, path: '/plan/documents', ready: (p, ar) => h1(p, 'Documents', 'المستندات', ar) },
  {
    name: 'document',
    signedIn: true,
    path: `/plan/documents/${CONTRACT}`,
    ready: (p) => expect(p.getByRole('heading', { level: 1, name: /Services agreement/ })).toBeVisible(),
  },
  {
    name: 'invite',
    signedIn: true,
    path: '/plan/team?invite=1',
    ready: (p, ar) => expect(p.getByRole('heading', { name: ar ? 'دعوة شخص' : 'Invite someone', level: 2 })).toBeVisible(),
  },
  {
    name: 'palette',
    signedIn: true,
    path: '/today',
    ready: async (p, ar) => {
      await todayTitle(p, ar);
      await p.keyboard.press('Control+k');
      await expect(p.getByRole('combobox')).toBeVisible();
    },
  },
  {
    name: 'deputy',
    signedIn: true,
    path: '/today',
    ready: async (p, ar) => {
      await todayTitle(p, ar);
      await p.keyboard.press('Control+j');
      // The panel opens on Deputy's work for the person (a side panel when wide, a sheet on a phone).
      const panel = p.locator('[role="complementary"], [role="dialog"]');
      await expect(panel.getByRole('list', { name: ar ? 'ما أعدّه النائب لك' : 'Drafted for you' })).toBeVisible();
    },
  },
  {
    name: 'upload',
    signedIn: true,
    path: '/plan/documents?add=1',
    ready: (p, ar) => expect(p.getByRole('heading', { name: ar ? 'إضافة مستند' : 'Add a document', level: 2 })).toBeVisible(),
  },
  {
    name: 'review',
    signedIn: true,
    path: '/plan/documents/review',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await expect(p.getByRole('progressbar')).toBeVisible();
    },
  },
  {
    name: 'review-all',
    signedIn: true,
    path: '/plan/documents/review',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await p.getByRole('radio', { name: ar ? 'الكل' : 'All', exact: true }).click();
      await expect(p.getByRole('progressbar')).toBeVisible();
    },
  },
  {
    name: 'review-correct',
    signedIn: true,
    path: '/plan/documents/review',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await p.getByRole('button', { name: ar ? 'تصحيح' : 'Correct', exact: true }).click();
      await expect(p.getByRole('heading', { name: ar ? 'تصحيح هذه المعلومة' : 'Correct this fact', level: 2 })).toBeVisible();
    },
  },
  {
    name: 'review-issues',
    signedIn: true,
    path: '/plan/documents/review?tab=issues',
    ready: (p) => expect(p.getByRole('heading', { level: 2, name: 'Two dates for the testing release' })).toBeVisible(),
  },
  {
    name: 'review-questions',
    signedIn: true,
    path: '/plan/documents/review?tab=questions',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await expect(p.getByText(/Annex A/).first()).toBeVisible();
    },
  },
  {
    name: 'plans-empty',
    signedIn: true,
    path: '/plan/plans',
    prepare: confirmFacts,
    ready: async (p, ar) => {
      await h1(p, 'Charter and plans', 'الميثاق والخطط', ar);
      await expect(p.getByRole('button', { name: ar ? 'صياغة الخطط' : 'Draft the plans' }).first()).toBeVisible();
    },
  },
  {
    name: 'plans',
    signedIn: true,
    path: '/plan/plans',
    prepare: planSet,
    ready: async (p, ar) => {
      await h1(p, 'Charter and plans', 'الميثاق والخطط', ar);
      await expect(p.locator('a[href="/plan/plans/communication"]')).toBeVisible();
    },
  },
  {
    name: 'plan-approved',
    signedIn: true,
    path: '/plan/plans/charter',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Charter', 'ميثاق المشروع');
    },
  },
  {
    name: 'plan-draft',
    signedIn: true,
    path: '/plan/plans/scope',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Scope statement', 'بيان النطاق');
      await expect(p.getByRole('heading', { level: 2, name: ar ? 'الرأي الثاني' : 'Second opinion' })).toBeVisible();
    },
  },
  {
    name: 'plan-second-opinion',
    signedIn: true,
    path: '/plan/plans/scope',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Scope statement', 'بيان النطاق');
      const panel = p.locator('#second-opinion');
      await expect(panel.getByRole('button', { name: ar ? /^سأعالجها: / : /^I will fix it: / }).first()).toBeVisible();
      // Leave room for the bar along the top, so the panel's title shows below it.
      await panel.evaluate((el) => {
        el.style.scrollMarginTop = '96px';
        el.scrollIntoView({ block: 'start' });
      });
    },
  },
  {
    name: 'plan-schedule',
    signedIn: true,
    path: '/plan/plans/schedule',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Schedule baseline', 'خط الأساس للجدول الزمني');
      // Tables are tables on a desktop and a card per row on narrower screens.
      if ((p.viewportSize()?.width ?? 0) >= 1200) await expect(p.getByRole('table').first()).toBeVisible();
    },
  },
  {
    name: 'plan-matrix',
    signedIn: true,
    path: '/plan/plans/responsibilities',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Responsibility matrix', 'مصفوفة المسؤوليات');
      if (!phoneSized(p)) await expect(p.getByRole('table', { name: ar ? 'المصفوفة' : 'Matrix' })).toBeVisible();
    },
  },
  {
    name: 'section-editor',
    signedIn: true,
    path: '/plan/plans/scope',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Scope statement', 'بيان النطاق');
      const section = ar ? 'المُخرَجات ومعايير قبولها' : 'Deliverables and acceptance';
      await p.getByRole('button', { name: `${ar ? 'تحرير' : 'Edit'}: ${section}` }).click();
      await expect(p.getByRole('dialog', { name: `${ar ? 'تحرير' : 'Edit'} ${section}` })).toBeVisible();
    },
  },
  {
    name: 'matrix-editor',
    signedIn: true,
    path: '/plan/plans/responsibilities',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Responsibility matrix', 'مصفوفة المسؤوليات');
      const section = ar ? 'المصفوفة' : 'Matrix';
      await p.getByRole('button', { name: `${ar ? 'تحرير' : 'Edit'}: ${section}` }).click();
      await expect(p.getByRole('dialog', { name: `${ar ? 'تحرير' : 'Edit'} ${section}` })).toBeVisible();
    },
  },
  {
    name: 'plan-export',
    signedIn: true,
    path: '/plan/plans/charter',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Charter', 'ميثاق المشروع');
      await p.getByRole('button', { name: ar ? 'تصدير' : 'Export', exact: true }).click();
      await expect(p.getByRole('dialog', { name: ar ? 'تصدير ميثاق المشروع' : 'Export the charter' })).toBeVisible();
    },
  },
  {
    name: 'kickoff',
    signedIn: true,
    path: '/plan/plans/kickoff',
    prepare: planSet,
    ready: async (p, ar) => {
      await h1(p, 'Kickoff drafts', 'مسودات الانطلاق', ar);
      await expect(p.getByText('Dear Salma,').first()).toBeVisible();
    },
  },
  {
    name: 'plans-team-member',
    signedIn: true,
    as: 'yousef',
    path: '/plan/plans',
    prepare: planSet,
    ready: async (p, ar) => {
      await h1(p, 'Charter and plans', 'الميثاق والخطط', ar);
      await expect(p.getByText(ar ? 'تقرأ النسخة المعتمدة. يحرّر الخططَ مديرُ المشروع والمديرُ المشارك.' : 'You are reading the approved version. The project manager and co-manager edit the plans.')).toBeVisible();
    },
  },
  // The overview and stages show the plan set, so they come after the shots that need the plans undrafted.
  {
    name: 'overview',
    signedIn: true,
    path: '/today',
    prepare: planSet,
    ready: async (p, ar) => {
      await todayReady(p, ar);
      await expect(p.getByRole('list', { name: ar ? 'حالة المشروع' : 'Project status' })).toBeVisible();
    },
  },
  {
    name: 'overview-prepared',
    signedIn: true,
    path: '/today',
    prepare: async (request) => {
      await planSet(request);
      await briefPath(request, false);
      await briefPath(request, true);
    },
    ready: async (p, ar) => {
      await todayMore(p, ar);
      await scrollToTop(p, p.getByRole('heading', { name: ar ? 'أُعدّ لك' : 'Prepared for you' }));
    },
  },
  {
    name: 'overview-co-manager',
    signedIn: true,
    as: 'hana',
    path: '/today',
    prepare: planSet,
    ready: async (p, ar) => {
      await todayReady(p, ar, false);
      await scrollToTop(p, p.getByRole('heading', { name: ar ? 'بانتظار قرارك' : 'Waiting for your decision' }));
    },
  },
  {
    name: 'brief',
    signedIn: true,
    path: briefPath,
    ready: async (p, ar) => {
      await expect(p.getByRole('heading', { level: 1, name: ar ? 'اجتماع مع Qamar Health Cluster' : 'Meeting with Qamar Health Cluster' })).toBeVisible();
      await expect(p.getByRole('region', { name: ar ? 'الموضوع الصعب' : 'The one difficult topic' }).getByText(REVIEW)).toBeVisible();
    },
  },
  {
    name: 'brief-prepare',
    signedIn: true,
    path: '/today',
    prepare: planSet,
    ready: async (p, ar) => {
      await todayReady(p, ar);
      await p.getByRole('button', { name: ar ? 'التحضير لاجتماع' : 'Prepare for a meeting' }).click();
      await expect(p.getByRole('dialog', { name: ar ? 'التحضير لاجتماع' : 'Prepare for a meeting' })).toBeVisible();
    },
  },
  {
    name: 'stages',
    signedIn: true,
    path: '/report/stages',
    prepare: planSet,
    ready: async (p, ar) => {
      await h1(p, 'Stages', 'المراحل', ar);
      await expect(p.getByText(ar ? /من \S+ جاهزة/ : /of \d+ ready/).first()).toBeVisible();
    },
  },
  // "Since you last looked" on Today, beside "Coming up" (docs/reports-and-sponsor.md section 13): a
  // team member's first visit, which holds nothing yet, and the project manager's list as it reads when
  // they last cleared it five days ago.
  {
    name: 'today-since-empty',
    signedIn: true,
    as: 'yousef',
    path: '/today',
    prepare: () => forgetLastLook(USERS.yousef.email),
    ready: async (p, ar) => {
      await todayReady(p, ar, false);
      await showMore(p, ar ? { more: 'عرض المزيد', less: 'عرض أقل' } : undefined);
      await expect(p.getByTestId('since-empty')).toBeVisible();
      await scrollToTop(p, p.getByTestId('since-today'));
    },
  },
  {
    name: 'today-since-filled',
    signedIn: true,
    path: '/today',
    prepare: () => lastLookedAgo(USERS.layla.email, '5 days'),
    ready: async (p, ar) => {
      await todayMore(p, ar);
      await expect(p.getByTestId('since-today').getByRole('list')).toBeVisible();
      await scrollToTop(p, p.getByTestId('since-today'));
    },
  },
  ...statusShots(),
  ...contractShots(),
  ...registerShots(),
  ...customReportShots(),
  ...projectShots(),
  ...reportFileShots(),
  ...reportShots(),
  // Work in sprints comes last: its fixture adds Wadi Ghaim refill app to the demo, which the shots before it do not show.
  ...sprintShots(),
  ...ritualShots(),
  ...agilePlanShots(),
  // The states of work in sprints that the project does not show on its day; the last of them change Wadi Ghaim, so they come after
  // every shot of Wadi Ghaim's own day.
  ...agileStateShots(),
  // Continuous flow and converting come after: their fixture adds Jabal Sahr clinics booking, which no shot before them shows.
  ...flowShots(),
  // The Jira import (step 3f-b): once its issues are imported, the preview's shots would find them already here.
  ...jiraShots(),
  // Knowledge (step 3h-b) after the shots before it: its fixture adds Qamar lab results app and its lessons, which no shot before it shows.
  ...knowledgeShots(),
  // One search everywhere and Ask (step 3h-b) last, on Qamar lab results app as Knowledge's shots leave it.
  ...askShots(),
  // Then the lessons offered to the Qamar patient portal answered, one of them made a risk that Ask's search would find.
  ...answeredOfferShots(),
  // Phase 5c's portfolio, with Qamar lab results app still active, before the archive's last shots archive it.
  ...portfolioShots(),
  // Phase 5b's benefits on Qamar lab results app, before the archive's shots archive it (docs/closure-and-portfolio.md section 5).
  ...benefitShots(),
  // One Today across a person's projects, on the three projects as `pnpm db:seed` leaves them, before the archive's shots archive Qamar lab results app.
  ...todayAllShots(),
  // The archive (step 3h-a) last of all: its fixture adds Qamar lab results app, which no shot before shows, and its last shots archive it.
  ...archiveShots(),
  // Phase 5's join: the Archived view with Qamar lab results app's benefits, once the archive's shots have archived it.
  ...portfolioArchivedShots(),
  // Phase 4a's forecast chances on the Qamar patient portal as seeded on 10 March 2027.
  ...FORECAST.filter((s) => !s.prepare),
  // The rehearsal room (Phase 4b) after the archive: QPP with Qamar lab results app's lessons, its own fixture played once. Its
  // signs read the Schedule as seeded, so it comes before What if applies a scenario.
  ...rehearsalShots(),
  // Phase 4b's Not heard yet and the private review, on the Qamar patient portal on 10 March 2027 (docs/foresight.md sections 8 and 9).
  ...foresightBShots(),
  // Phase 4a's What if after every shot of the Qamar patient portal's Schedule as seeded: its last shot applies a scenario.
  ...whatIfShots(),
  // Then the forecast's chances drawn: the scenario applied above undone, so the Schedule is as seeded, and the Qamar patient
  // portal's fixture progress played to 28 March 2027, which moves the day, so it comes last.
  ...FORECAST.filter((s) => s.prepare).map((s) => ({ ...s, prepare: async (r: APIRequestContext) => (await undoApplied(r), s.prepare!(r)) })),
  // A scenario's chances, on 28 March 2027 as the forecast's chances leave it.
  whatIfChancesShot(),
  // The release chances of Wadi Ghaim refill app after Sprint 5 and of Jabal Sahr clinics booking in continuous flow: they change both projects and move the day.
  ...releaseChancesShots(),
  // Phase 5b last: the archived Qamar lab results app's Today with a value due, and the Qamar patient portal's benefits confirmed before go-live.
  ...benefitEndShots(),
  // Phase 5a's closure pack last: it restores Qamar lab results app where the archive's shots left it archived, and prepares packs on it.
  ...closureShots(),
  // Phase 5b's closure report with its benefits block after everything: the report is an outgoing document every archive and pack shot would list.
  ...benefitReportShots(),
];

// Deputy's reading has to exist before the review screens can be shot.
test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, '/');
  await ensureReading(page.request);
  await ctx.close();
});

/** Each part keeps the list's order, since a shot may show what the ones before it left. */
const inPart = (at: number) => Math.floor((at * PARTS) / SHOTS.length) === PART - 1;

for (const shot of SHOTS.filter((s, at) => inPart(at) && (!ONLY || ONLY.has(s.name)))) {
  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const locale of ['en', 'ar'] as const) {
      for (const appearance of ['light', 'dark'] as const) {
        test(`${shot.name} ${size} ${locale} ${appearance}`, async ({ browser }) => {
          const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: appearance, hasTouch: size === 'phone' || (size === 'tablet' && !!shot.touch), reducedMotion: 'reduce' });
          const page = await ctx.newPage();
          await presetLook(page, locale, appearance);
          if (shot.prepare) {
            await signInAs(page, USERS.layla.email, null);
            await shot.prepare(page.request);
          }
          if (shot.project) {
            await signInAs(page, USERS.layla.email, null);
            await onProject(page, await shot.project(page.request));
          }
          let target = typeof shot.path === 'string' ? shot.path : null;
          if (typeof shot.path === 'function') {
            await signInAs(page, USERS.layla.email, null);
            target = await shot.path(page.request, locale === 'ar');
          }
          if (shot.before) await shot.before(page);
          if (shot.signedIn) await signInAs(page, USERS[shot.as ?? 'layla'].email, target);
          else await page.goto(target!);
          await shot.ready(page, locale === 'ar');
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(400);
          await page.screenshot({ path: path.join(OUT, shot.name, `${size}-${locale}-${appearance}.png`) });
          await ctx.close();
        });
      }
    }
  }
}
