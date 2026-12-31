import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  asHeading,
  commitmentPageWords,
  contractPageWords,
  contractPaperWords,
  dayWords,
  decisionPageWords,
  documentsPageWords,
  factsPageWords,
  frameWords,
  interpolate,
  isolate,
  kickoffPageWords,
  lessonPageWords,
  organisationPageWords,
  outgoingPageWords,
  paperWords,
  partsWords,
  planPageWords,
  plansPageWords,
  questionWords,
  reportPaperWords,
  reportsPageWords,
  riskPageWords,
  runWords,
  scheduleWords,
  scopePageWords,
  sponsorDayWords,
  sprintPageWords,
  stakeholderPageWords,
  taskPanelWords,
  tasksWords,
  teamPageWords,
  waitWords,
  type Messages,
} from '@almodeer/i18n';
import {
  CHANGE_QUOTE,
  DEMO,
  DESIGN_ACCEPTED,
  DESIGN_DOCUMENT,
  USERS,
  confirmDates,
  confirmFacts,
  confirmRegisters,
  darkTile,
  decidedIssue,
  drawn,
  ensureReading,
  fromMenu,
  listedEntry,
  openIssueEntry,
  openSlip,
  planTasks,
  plansPages,
  prepareContractWork,
  prepareKickoff,
  preparePlanSet,
  prepareWaitingDesign,
  presetLook,
  settleDocuments,
  signInAs,
  signatureRequest,
  startRegisters,
  tieDesign,
  tile,
  trpc,
  whole,
  type PlanKind,
} from './helpers';
import { customReportShots } from './customReportShots';
import { opens } from './agile-pages';
import { asked, more } from './decision-pages';
import { exactly, show, shownBy } from './plan-pages';
import { failAnswer } from './shot-states';
import { DAY, SDD, fromFoot, like, localeOf, notLoaded, openTaskPanel, phoneSized, planReady, quietToday, tableOf, taskPanel, toTop, todayReady, within, wordsOf } from './shot-page';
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
import { scheduleShots } from './scheduleShots';
import { asSeeded, foresightBShots } from './foresightBShots';
import { portfolioArchivedShots, portfolioShots } from './portfolioShots';
import { benefitEndShots, benefitReportShots, benefitShots } from './benefitShots';
import { closureShots } from './closureShots';
import { conversationShots } from './conversationShots';
import { todayAllShots } from './todayAllShots';
import { forgetLastLook, lastLookedAgo, linkMadeDaysAgo } from './database-clock';
import { ANNEX, PENALTY_ROW, TEMPLATE, createReport, organisationUploads, worded } from './report-delivery';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix for the screen review (docs/design-system.md section 12): every screen at
 * phone, tablet and desktop sizes, in English and Arabic, in light and dark appearance.
 * Run with `pnpm --filter @almodeer/e2e screenshots`; set SHOTS_DIR to write elsewhere, SHOTS_PART to take one
 * part of the list in its order (2/8 is the second eighth, on a database of its own), and SHOTS to a
 * comma-separated list of shot names to take only those.
 *
 * Each shot waits for what its name promises, in the picture's language and in the app's own words (shot-page.ts), once
 * nothing on the page is on its way any more: a picture never shows a page still loading, unless that is what it is of.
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
const OUT = process.env.SHOTS_DIR ?? path.join(root, 'docs/design-review/new-look/after');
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
  /** A paper that goes on far under the fold is shot on a screen this tall, so that all of it can be read. */
  tall?: number;
};

/** The page of that name, whole: its name as the app says it in the picture's language. */
const at = (page: Page, ar: boolean, name: (m: Messages) => string) => whole(page, name(wordsOf(ar).m));

/** Commitments has said whom the reader waits for, and what others wait for from them. */
async function twoListsReady(page: Page, ar: boolean) {
  const w = waitWords(localeOf(ar), DAY);
  await at(page, ar, (m) => m.nav.commitments);
  await expect(darkTile(page).getByRole('heading', { name: w.waitsFor.me, exact: true })).toBeVisible();
  await expect(page.getByRole('main').getByRole('list', { name: w.waitedOn.me }).getByRole('button', { name: DESIGN_ACCEPTED, exact: true })).toBeVisible();
}

const UX = 'UX design and clickable prototype';
const REVIEW = 'Client review of the design';
/** The client's one request to change something, and the story of Wadi Ghaim's sprint that its shots open. */
const CHANGE = 'Please train 60 of our staff as trainers before go-live.';
const BRANCH = 'Choose a branch for pick-up';

/** Plan's own page has said where go-live lands, and what the plan rests on. */
async function planHomeReady(page: Page, ar: boolean) {
  await at(page, ar, (m) => m.nav.spaces.plan);
  await expect(darkTile(page).getByRole('heading', { level: 2 }).first()).toBeVisible();
  await expect(plansPages(page, localeOf(ar)).first()).toBeVisible();
}

async function tasksReady(page: Page, ar: boolean, text: string) {
  await at(page, ar, (m) => m.nav.tasks);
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

/** The plan set with the first email to the client in the language asked, written again where it stands in the other. */
const emailIn = (language: 'en' | 'ar') => async (request: APIRequestContext) => {
  await planSet(request);
  type State = { drafts: { kind: string; run: { status: string } | null; draft: { email: { language: string } | null } | null }[] };
  const email = async () => (await trpc<State>(request, 'kickoff.state', { projectId: DEMO.project }, 'query')).drafts.find((d) => d.kind === 'client_email')!;
  if ((await email()).draft?.email?.language !== language) await trpc(request, 'kickoff.draft', { projectId: DEMO.project, kind: 'client_email', language }, 'mutation');
  await expect.poll(async () => (await email()).draft?.email?.language, { timeout: 60_000, intervals: [500] }).toBe(language);
};

/** One of the two papers of the kick-off is open on its sheet. */
async function kickoffReady(page: Page, ar: boolean, which: 'outline' | 'email') {
  const w = kickoffPageWords(localeOf(ar));
  await whole(page, w.name);
  await page.getByRole('group', { name: w.which.label }).getByRole('button', { name: w.which[which], exact: true }).click();
}

/** A plan stands on its sheet: its name, and the first of its sections. */
async function planReadyAt(page: Page, ar: boolean, kind: PlanKind) {
  const { m } = wordsOf(ar);
  await whole(page, m.planKinds[kind]);
  await expect(page.getByRole('article').getByRole('heading').first()).toBeVisible();
}

/** The brief for the client's call has composed what each side owes. */
async function callReady(page: Page, ar: boolean) {
  await whole(page, dayWords(localeOf(ar), DAY).questions.call);
  await expect(page.getByRole('main').getByRole('region').first()).toBeVisible();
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

/** Deputy's panel: beside the page when there is room for both, over it on a phone. */
const deputyPanel = (page: Page, ar: boolean) => page.locator('[role="complementary"], [role="dialog"]').and(page.getByLabel(frameWords(localeOf(ar)).deputyName, { exact: true }));

/** What Deputy read and nobody has checked yet: each such fact with the way to confirm it. */
const confirmFact = (page: Page, ar: boolean) =>
  page
    .getByRole('main')
    .getByRole('listitem')
    .getByRole('button', { name: new RegExp(`^${interpolate(factsPageWords(localeOf(ar)).confirm, { fact: '' }).trim()}`) });

/** The path of a page with a task open beside it, as a link to the task leads there. */
const withTask = (path: string, task: string) => async (request: APIRequestContext) => {
  await preparedContract(request);
  return `${path}?task=${(await planTasks(request)).get(task)!.id}`;
};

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

/** Contract has drawn its dates, and the fee they release. */
async function datesReady(page: Page, ar: boolean) {
  await at(page, ar, (m) => m.nav.contract);
  await expect(page.getByRole('main').getByRole('heading', { level: 2, name: contractPageWords(localeOf(ar)).dates.title })).toBeVisible();
}

/** The contract's dates as a list, beside its page. */
async function datesList(page: Page, ar: boolean): Promise<Locator> {
  await datesReady(page, ar);
  await page.getByRole('main').getByRole('button', { name: partsWords(localeOf(ar)).asList }).first().click();
  const list = page.getByRole('dialog', { name: contractPageWords(localeOf(ar)).list.title });
  await expect(list.getByRole('listitem').first()).toBeVisible();
  return list;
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
      await trpc(request, 'changes.record', { projectId: DEMO.project, request: CHANGE, receivedOn: '2027-03-10', fromPersonId: null, origin: 'client', language: 'en' }, 'mutation');
    }
  })());

/** A path opened once the registers are set up, worked out from what they hold. */
const inRegisters = (path: (request: APIRequestContext) => Promise<string>) => async (request: APIRequestContext) => {
  await registers(request);
  return path(request);
};
const firstEntry = async (request: APIRequestContext, view: 'risks' | 'issues') =>
  (await trpc<{ entries: { id: string }[] }>(request, 'registers.entries', { projectId: DEMO.project, view }, 'query')).entries[0]!.id;

/** One of the register pages, whole, with what its own shot asks of it. */
async function pageReady(page: Page, ar: boolean, title: (m: Messages) => string, shows: (page: Page, ar: boolean) => Locator) {
  await at(page, ar, title);
  await expect(shows(page, ar).first()).toBeVisible();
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
    const done = page.laid[0]!.blocks.find((b) => b.key === 'milestones')!.figures.find((f) => f.label === 'Project kick-off: done')!;
    await trpc(request, 'reports.editFigure', { id: created.id, version: added.version, key: done.key, value: '2027-01-24' }, 'mutation');
    return created.id;
  })());

type ReportKind = keyof Messages['reporting']['reportKinds'];
const kindWork = new Map<ReportKind, Promise<string>>();
/** A draft of a kind in both languages, with the hand-written answers' words where the kind has words, made once for the run. */
const ofKind = (request: APIRequestContext, kind: ReportKind) => {
  const made =
    kindWork.get(kind) ??
    (async () => {
      await registers(request);
      const { id } = await createReport(request, kind, { language: 'both' });
      await worded(request, id);
      return id;
    })();
  kindWork.set(kind, made);
  return made;
};

/** Its own notes stand beside the sheet: the report has been read and laid out, and waits for its manager. */
async function draftReady(page: Page, ar: boolean) {
  const w = reportPaperWords(localeOf(ar));
  await expect(page.getByRole('article').getByRole('heading').first()).toBeVisible();
  await expect(page.getByRole('main').getByTestId('loading')).toHaveCount(0);
  await expect(page.getByRole('button', { name: new RegExp(`^(${Object.values(w.go.settle).map((words) => like(words).source.slice(1, -1)).join('|')})$`) })).toBeVisible();
}

/** Reports, preparing one, a draft (its top, the figure changed by hand and the part that is ours alone) and what may be added to it. */
function reportShots(): Shot[] {
  const draft = (name: string, ready: Shot['ready']): Shot => ({ name, signedIn: true, path: async (r) => `/report/reports/${await reportDraft(r)}`, ready });
  return [
    {
      name: 'reports',
      signedIn: true,
      path: '/report/reports',
      prepare: async (r) => void (await reportDraft(r)),
      ready: async (p, ar) => {
        await at(p, ar, (m) => m.reports.page.title);
        await expect(darkTile(p).getByRole('heading', { level: 2 })).toBeVisible();
        // What is owed: the reports and their days, or, while the contract gives two rhythms, which of them holds.
        await expect(tile(p, reportsPageWords(localeOf(ar)).owed.name).or(tile(p, questionWords(localeOf(ar)).name.rhythm))).toBeVisible();
      },
    },
    {
      name: 'report-new',
      signedIn: true,
      path: '/report/reports?new=1',
      prepare: async (r) => void (await reportDraft(r)),
      ready: async (p, ar) => {
        await at(p, ar, (m) => m.reports.page.title);
        await expect(p.getByRole('dialog').getByRole('radio').first()).toBeVisible();
      },
    },
    draft('report-page', draftReady),
    // Beside the sheet the note stands behind the name of its part, and on a phone alone.
    draft('report-edited', async (p, ar) => {
      await draftReady(p, ar);
      await toTop(p.getByText(within(reportPaperWords(localeOf(ar)).note.typed)).first());
    }),
    draft('report-flagged', async (p, ar) => {
      const { note } = reportPaperWords(localeOf(ar));
      await draftReady(p, ar);
      // The register entry is named as the project holds it, in English, in either language's report. A row's name has no full stop.
      await expect(p.getByRole('article').getByText(drawn(PENALTY_ROW)).first()).toBeVisible();
      await toTop(p.getByText(note.asideBody.internal).first());
      await expect(p.getByRole('button', { name: note.include, exact: true })).toBeVisible();
    }),
    draft('report-add-part', async (p, ar) => {
      const { menu, add } = reportPaperWords(localeOf(ar));
      await draftReady(p, ar);
      await p.getByRole('button', { name: menu.add, exact: true }).click();
      await expect(p.getByRole('dialog', { name: add.title }).getByRole('button').nth(1)).toBeVisible();
    }),
    // The kinds that go to the team, the sponsor and the steering committee, each whole on its sheet, in the picture's language.
    ...(['weekly_status', 'monthly', 'steering_pack', 'sponsor_summary'] as const).map((kind): Shot => ({
      name: `report-${kind.replace('_', '-')}`,
      signedIn: true,
      path: async (r) => `/report/reports/${await ofKind(r, kind)}`,
      tall: 2600,
      ready: async (p) => {
        await expect(p.getByRole('article').getByRole('heading').first()).toBeVisible();
        await expect(p.getByRole('main').getByTestId('loading')).toHaveCount(0);
      },
    })),
  ];
}

/** The step 3b screens (docs/spaces-and-registers.md sections 3 and 6 to 10), as the project manager. */
function registerShots(): Shot[] {
  const page = (name: string, path: Shot['path'], title: (m: Messages) => string, shows: (page: Page, ar: boolean) => Locator): Shot => ({
    name,
    signedIn: true,
    path,
    ...(typeof path === 'string' ? { prepare: registers } : {}),
    ready: (p, ar) => pageReady(p, ar, title, shows),
  });
  const main = (p: Page) => p.getByRole('main');
  const scope = (m: Messages) => m.registerPages.pages.scope;
  const risks = (m: Messages) => m.registerPages.pages.risks;
  const stakeholders = (m: Messages) => m.registerPages.pages.stakeholders;
  const decisions = (m: Messages) => m.money.nav.decisions;
  const riskWords = (ar: boolean) => riskPageWords(localeOf(ar), DAY);
  const entry = (name: string, path: Shot['path'], shows: (page: Page, ar: boolean) => Locator): Shot => ({
    name,
    signedIn: true,
    path,
    // Its own page on a phone, beside the list where there is room for both: what is done about it, and where it stands.
    ready: async (p, ar) => {
      await expect(p.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(main(p).getByTestId('loading')).toHaveCount(0);
      await expect(shows(p, ar).first()).toBeVisible();
    },
  });
  const decisionWords = (ar: boolean) => decisionPageWords(localeOf(ar), DAY);
  return [
    {
      // By today's reading: where each task lands by the check-ins, beside the plan.
      name: 'schedule',
      signedIn: true,
      path: '/plan/schedule',
      prepare: registers,
      ready: async (p, ar) => {
        const { reading } = scheduleWords(localeOf(ar), DAY);
        await planReady(p, ar);
        if (phoneSized(p)) return show(p, reading.today);
        const today = p.getByRole('group', { name: reading.label }).getByRole('button', { name: reading.today, exact: true });
        await today.click();
        await expect(today).toHaveAttribute('aria-pressed', 'true');
      },
    },
    page('scope', '/plan/scope', scope, (p, ar) => main(p).getByRole('list', { name: scopePageWords(localeOf(ar)).board.label }).getByRole('listitem')),
    page('scope-changes', '/plan/scope?view=changes', scope, (p) => main(p).getByText(drawn(CHANGE))),
    // Before go-live it gives the day that is planned for.
    page('scope-benefits', '/plan/scope?view=benefits', scope, (p) => main(p).getByRole('heading', { level: 1, name: /^(Benefits are measured after go-\u2060?live, due|تُقاس المنافع بعد التشغيل، وموعده في العقد) / })),
    page('risks', '/plan/risks?show=risks', risks, (p) => listedEntry(p, ANNEX)),
    entry('risk-sheet', inRegisters(async (r) => `/plan/risks?entry=${await firstEntry(r, 'risks')}`), (p, ar) => main(p).getByRole('group', { name: riskWords(ar).stands }).getByRole('button')),
    page('risks-map', '/plan/risks/table?as=map', risks, (p) => main(p).getByRole('group', { name: /on the map|على الخريطة/ }).getByRole('button')),
    page('raid', '/plan/risks', risks, (p) => listedEntry(p, ANNEX)),
    page(
      'raid-issues',
      inRegisters(async (r) => (await openIssueEntry(r), '/plan/risks?view=raid&filter=issues')),
      risks,
      (p) => p.getByRole('region').getByRole('list').getByRole('button'),
    ),
    entry('issue-sheet', inRegisters(async (r) => `/plan/risks?view=raid&filter=issues&entry=${(await openIssueEntry(r)).id}`), (p, ar) => main(p).getByRole('button', { name: riskWords(ar).decide, exact: true })),
    // What the project relies on, assumed or awaited, is one list.
    page('raid-dependencies', '/plan/risks?view=raid&filter=dependencies', risks, (p) => listedEntry(p, 'Test environments of the hospital information system')),
    page('raid-table', '/plan/risks/table', risks, (p, ar) => tableOf(p, riskWords(ar).log.title).or(tableOf(p, wordsOf(ar).m.registerPages.kindsPlural.risk))),
    // The panels that add an entry, and the one that takes the log out as a file.
    ...(['risk', 'issue'] as const).map(
      (kind): Shot => ({
        name: `${kind}-add`,
        signedIn: true,
        path: `/plan/risks?add=${kind}`,
        prepare: registers,
        ready: (p) => expect(p.getByRole('dialog').getByRole('textbox').first()).toBeVisible(),
      }),
    ),
    {
      name: 'risks-export',
      signedIn: true,
      path: '/plan/risks',
      prepare: registers,
      ready: async (p, ar) => {
        await at(p, ar, risks);
        await main(p).getByRole('button', { name: riskWords(ar).export, exact: true }).click();
        await expect(p.getByRole('dialog').getByRole('button', { name: wordsOf(ar).m.registerPages.exports.excel, exact: true })).toBeVisible();
      },
    },
    page('responsibilities', '/plan/team?view=responsibilities', (m) => m.nav.team, (p, ar) => main(p).getByRole('list', { name: teamPageWords(localeOf(ar), DAY).views.duties }).getByRole('listitem')),
    page('responsibilities-table', '/plan/team/table', (m) => m.registerPages.views.responsibilities, (p, ar) => tableOf(p, teamPageWords(localeOf(ar), DAY).views.duties)),
    page('stakeholders', '/plan/stakeholders', stakeholders, (p, ar) => main(p).getByRole('list', { name: stakeholderPageWords(localeOf(ar), DAY).deal }).getByRole('listitem')),
    page('communication', '/plan/stakeholders/table?view=messages', (m) => m.registerPages.names.communication, (p, ar) => tableOf(p, stakeholderPageWords(localeOf(ar), DAY).views.messages)),
    page('budget', '/plan/budget', (m) => m.money.budget.title, (p) => darkTile(p).getByRole('heading', { level: 2 })),
    page('budget-forecast', '/plan/budget?view=forecast', (m) => m.budgetPage.tiles.final, (p) => p.getByTestId('budget-forecast')),
    page('budget-costs', '/plan/budget?view=costs', (m) => m.budgetPage.costs.title, (p) => main(p).getByRole('listitem')),
    page('budget-table', '/plan/budget?view=table', (m) => (m === wordsOf(true).m ? 'سبعة بنود' : 'Seven lines'), (p, ar) => tableOf(p, ar ? 'سبعة بنود' : 'Seven lines')),
    page('decision-log', '/run/decisions', decisions, (p) => main(p).getByText('How do we run the client’s design review?')),
    page('lessons', '/run/lessons', (m) => m.money.nav.lessons, (p, ar) => main(p).getByRole('button', { name: lessonPageWords(localeOf(ar), DAY).add, exact: true })),
    entry(
      'decision',
      inRegisters(async (r) => {
        const log = await trpc<{ decisions: { id: string; question: string }[] }>(r, 'decisions.list', { projectId: DEMO.project }, 'query');
        return `/run/decisions/${log.decisions.find((d) => d.question === 'How do we run the client’s design review?')!.id}`;
      }),
      (p) => asked(p, 'How do we run the client’s design review?'),
    ),
    entry('decision-issue', inRegisters(async (r) => `/run/decisions/${await decidedIssue(r)}`), (p, ar) => main(p).getByRole('button', { name: decisionWords(ar).settle.act, exact: true })),
    entry('decision-slip', inRegisters(async (r) => `/run/decisions/${await openSlip(r)}`), (p, ar) => p.getByRole('heading', { name: decisionWords(ar).slip.title, exact: true })),
    entry(
      'change-request',
      inRegisters(async (r) => `/plan/scope/changes/${(await trpc<{ log: { id: string }[] }>(r, 'changes.list', { projectId: DEMO.project }, 'query')).log[0]!.id}`),
      (p) => p.getByRole('heading', { level: 1, name: new RegExp(`^${exactly(asHeading(CHANGE))}$`) }),
    ),
  ];
}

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
  const words = (ar: boolean) => sprintPageWords(localeOf(ar), DAY);
  const sprint = (ar: boolean, number: number) => words(ar).sprint({ number, name: null });
  const main = (p: Page) => p.getByRole('main');
  const backlog = async (p: Page, ar: boolean) => {
    await whole(p, words(ar).backlog.title);
    await expect(p.getByTestId('backlog-list').getByRole('listitem').first()).toBeVisible();
  };
  return [
    { name: 'backlog', signedIn: true, project: wg, prepare: day('2027-03-10'), path: '/plan/backlog', ready: async (p, ar) => {
      await backlog(p, ar);
      for (const group of [sprint(ar, 4), words(ar).backlog.groups.notInSprint]) await expect(main(p).getByRole('group', { name: group, exact: true }).getByRole('listitem').first()).toBeAttached();
    } },
    { name: 'backlog-item', signedIn: true, as: 'yousef', project: wg, path: '/plan/backlog', ready: async (p, ar) => {
      await backlog(p, ar);
      await opens(p, BRANCH).click();
      await expect(p.getByRole('dialog', { name: BRANCH }).getByRole('heading', { name: words(ar).item.criteria, exact: true })).toBeVisible();
    } },
    { name: 'backlog-epics', signedIn: true, project: wg, path: '/plan/backlog?view=epics', ready: async (p, ar) => {
      await whole(p, words(ar).backlog.title);
      await expect(main(p).getByRole('group', { name: 'Refill ordering', exact: true })).toBeVisible();
    } },
    { name: 'backlog-releases', signedIn: true, project: wg, path: '/plan/backlog?view=releases', ready: async (p, ar) => {
      await whole(p, words(ar).backlog.title);
      await expect(p.getByTestId('velocity').getByRole('img').first()).toBeVisible();
      await expect(p.getByTestId('releases')).toBeVisible();
    } },
    // What adds an item with its conditions, an epic and a release.
    { name: 'backlog-add-item', signedIn: true, project: wg, path: '/plan/backlog', ready: async (p, ar) => {
      await backlog(p, ar);
      await main(p).getByRole('button', { name: words(ar).more, exact: true }).click();
      await fromMenu(p.getByRole('menuitem', { name: words(ar).backlog.menu.whole }));
      await expect(p.getByRole('dialog').getByRole('textbox').first()).toBeVisible();
    } },
    ...(['epics', 'releases'] as const).map((view): Shot => ({ name: view === 'epics' ? 'backlog-add-epic' : 'backlog-add-release', signedIn: true, project: wg, path: `/plan/backlog?view=${view}`, ready: async (p, ar) => {
      const { addEpic, addRelease, title } = words(ar).backlog;
      await whole(p, title);
      await main(p).getByRole('button', { name: view === 'epics' ? addEpic : addRelease, exact: true }).click();
      await expect(p.getByRole('dialog').getByRole('textbox').first()).toBeVisible();
    } })),
    { name: 'release', signedIn: true, project: wg, path: '/plan/backlog/releases/1', ready: async (p, ar) => {
      await whole(p, ar ? 'الإصدار 1' : 'Release 1');
      await expect(p.getByTestId('release-days')).toBeVisible();
    } },
    { name: 'sprint', signedIn: true, as: 'yousef', project: wg, path: '/run/sprint?view=sprint', ready: async (p, ar) => {
      const { left, fill, n } = words(ar);
      await whole(p, sprint(ar, 4));
      await expect(main(p).getByRole('img').first()).toBeVisible();
      await expect(main(p).getByText(like(fill(left.left, { n: n(9) }))).first()).toBeVisible();
    } },
    { name: 'sprint-past', signedIn: true, as: 'yousef', project: wg, path: '/run/sprint/3', ready: async (p, ar) => {
      await whole(p, sprint(ar, 3));
      await expect(main(p).getByRole('link', { name: words(ar).records.openReview, exact: true })).toBeVisible();
      await expect(main(p).getByRole('listitem').first()).toBeVisible();
    } },
    { name: 'board', signedIn: true, as: 'yousef', project: wg, path: '/run/sprint?view=board', ready: async (p, ar) => {
      await whole(p, sprint(ar, 4));
      // A phone opens on the first column in progress holding anything, which holds this story.
      await expect(main(p).getByText(drawn(BRANCH), { exact: true }).first()).toBeVisible();
    } },
    { name: 'sprint-planning', signedIn: true, as: 'yousef', project: wg, path: '/run/sprint/next', ready: async (p, ar) => {
      await whole(p, words(ar).of(words(ar).plan, { number: 5, name: null }));
      await expect(p.getByTestId('planning-summary')).toBeVisible();
    } },
    { name: 'sprint-close', signedIn: true, as: 'yousef', project: wg, prepare: day('2027-03-11'), path: '/run/sprint', ready: async (p, ar) => {
      const close = words(ar).of(words(ar).close, { number: 4, name: null });
      await whole(p, sprint(ar, 4));
      await p.getByRole('button', { name: close, exact: true }).first().click();
      await expect(p.getByRole('dialog', { name: close }).getByRole('list', { name: words(ar).left.open }).getByRole('listitem').first()).toBeVisible();
    } },
    { name: 'client-backlog', signedIn: true, as: 'reem', project: wg, prepare: day('2027-03-10'), path: '/plan/backlog', ready: async (p, ar) => {
      await backlog(p, ar);
      await expect(p.getByText(drawn(BRANCH), { exact: true })).toBeVisible();
    } },
    // What the client asks for that isn't in the list yet.
    { name: 'client-ask', signedIn: true, as: 'reem', project: wg, path: '/plan/backlog', ready: async (p, ar) => {
      await backlog(p, ar);
      await main(p).getByRole('button', { name: words(ar).backlog.shared.ask, exact: true }).click();
      await expect(p.getByRole('dialog').getByRole('textbox').first()).toBeVisible();
    } },
  ];
}

/**
 * The status and the sponsor's screens (docs/reports-and-sponsor.md sections 4 to 11): Report's home, Health and one of its
 * areas, and What the sponsor sees as the project manager; the sponsor's Today, phone first, with an answer begun and the
 * rule's words, as Omar Saleh. They show the status as seeded, so take them on a freshly seeded database, before shots that
 * change the Schedule or the contract's dates.
 */
function statusShots(): Shot[] {
  const day = (ar: boolean) => sponsorDayWords(localeOf(ar), DAY);
  /** The sponsor's page, down to the last of it to arrive: the contract's other dates. */
  const sponsorReady = async (p: Page, ar: boolean, name: (m: Messages) => string) => {
    await at(p, ar, name);
    await expect(tile(p, day(ar).dates.title).getByRole('listitem').first()).toBeVisible();
  };
  const today = (m: Messages) => m.nav.spaces.today;
  return [
    {
      name: 'report',
      signedIn: true,
      path: '/report',
      ready: async (p, ar) => {
        // What the sponsor sees stands first, with how it is known.
        await at(p, ar, (m) => m.nav.spaces.report);
        await expect(p.getByRole('main').getByRole('button', { name: sponsorDayWords(localeOf(ar), DAY).status.how, exact: true })).toBeVisible();
      },
    },
    {
      name: 'report-health',
      signedIn: true,
      path: '/report/health',
      ready: async (p, ar) => {
        await at(p, ar, (m) => m.sponsor.report.pages.health);
        await expect(darkTile(p).getByRole('heading', { level: 2 }).first()).toBeVisible();
      },
    },
    {
      // One area's own page: the Schedule, with the finish by what there is to go on.
      name: 'report-health-area',
      signedIn: true,
      path: '/report/health?ring=schedule',
      ready: async (p) => {
        await expect(p.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(p.getByRole('main').getByTestId('loading')).toHaveCount(0);
        await expect(p.getByTestId('health-finish')).toBeVisible();
      },
    },
    {
      name: 'report-sponsor',
      signedIn: true,
      path: '/report/sponsor',
      ready: (p, ar) => sponsorReady(p, ar, (m) => m.sponsor.report.pages.sponsorView),
    },
    { name: 'sponsor-home', signedIn: true, as: 'omar', path: '/sponsor', ready: (p, ar) => sponsorReady(p, ar, today) },
    {
      // Further down: where the project is heading, and the contract's other dates.
      name: 'sponsor-home-dates',
      signedIn: true,
      as: 'omar',
      path: '/sponsor',
      ready: async (p, ar) => {
        await sponsorReady(p, ar, today);
        await toTop(p.getByRole('main').getByRole('heading', { name: day(ar).dates.title, exact: true }));
      },
    },
    {
      // An answer that needs a reason, chosen, and the line that says why still to be written: in its place on a page, in a panel on a phone.
      name: 'sponsor-answer',
      signedIn: true,
      as: 'omar',
      path: '/sponsor',
      ready: async (p, ar) => {
        const w = day(ar);
        await sponsorReady(p, ar, today);
        if (phoneSized(p)) await darkTile(p).getByRole('button', { name: new RegExp(`^${w.decide}`) }).click();
        const where = phoneSized(p) ? p.getByRole('dialog') : p.getByRole('main');
        await where.getByRole('group', { name: w.answer }).first().getByRole('button', { name: w.options.decline, exact: true }).click();
        await expect(where.getByRole('textbox', { name: w.reason })).toBeVisible();
      },
    },
    {
      // How the status is set: the rule in its own words, with what stands behind the figures and the place to comment.
      name: 'status-rule',
      signedIn: true,
      as: 'omar',
      path: '/sponsor',
      ready: async (p, ar) => {
        const { m } = wordsOf(ar);
        const { how } = day(ar).status;
        await sponsorReady(p, ar, today);
        await p.getByRole('main').getByRole('button', { name: how, exact: true }).click();
        const panel = p.getByRole('dialog', { name: how });
        const rule = panel.getByRole('button', { name: m.reporting.rule.title });
        await rule.click();
        await expect(rule).toHaveAttribute('aria-expanded', 'true');
        await expect(panel.getByRole('listitem').first()).toBeVisible();
        await expect(panel.getByTestId('loading')).toHaveCount(0);
      },
    },
    // Report's home for a client's representative: what their party has been sent, never the live status.
    {
      name: 'report-guest',
      signedIn: true,
      as: 'salma',
      path: '/report',
      ready: async (p, ar) => {
        await at(p, ar, (m) => m.nav.spaces.report);
        await expect(p.getByTestId('tile').first()).toBeVisible();
      },
    },
    // A decision's question for the sponsor (section 11.2): the panel that prepares or asks it, on an open decision of its own.
    {
      name: 'decision-ask',
      signedIn: true,
      path: async (request) => `/run/decisions/${await openDecisionForAsk(request)}`,
      ready: async (p, ar) => {
        const d = decisionPageWords(localeOf(ar), DAY);
        await more(p, d.menu.sponsor, d.more);
        await expect(p.getByRole('dialog', { name: d.askPanel.title }).getByRole('group', { name: d.panel.asks.label })).toBeVisible();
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
    // The check dropped the opening's first paragraph, and the design with it: its manager writes that before approving it.
    const { words } = await trpc<{ words: Record<'en' | 'ar', { points: { text: string }[] }> }>(request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
    for (const [language, summary] of [
      ['en', 'The solution design was due on 7 March 2027. It is being written, and comes to you for review next.'],
      ['ar', 'كان موعد تصميم الحل 7 مارس 2027، وهو قيد الكتابة، ويصلكم للمراجعة بعدها.'],
    ] as const) {
      const { version } = await trpc<{ version: number }>(request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
      await trpc(request, 'reports.editWords', { id, version, language, summary, points: words[language].points.map((p) => p.text) }, 'mutation');
    }
    const { version } = await trpc<{ version: number }>(request, 'reports.get', { projectId: DEMO.project, id, locale: 'en' }, 'query');
    await trpc(request, 'reports.approve', { id, version, includeOnPurpose: false }, 'mutation');
    const link = async (days: number) => (await trpc<{ url: string }>(request, 'reportDelivery.makeLink', { id, days }, 'mutation')).url.split('/r/')[1]!;
    const live = await link(30);
    const expired = await link(7);
    await linkMadeDaysAgo(expired, 8);
    return { id, live, expired };
  })());

/**
 * Step 3c's delivery of reports: the report templates as Maha Qasim, an owner of the organisation, sees them under
 * Organisation → Templates, listed and with a refused file; the approved client progress report's page, which gives it to the
 * client, with the panels that download it, link to it and say how it was sent; and the live link page for a link that serves
 * it and one that has expired.
 */
function reportFileShots(): Shot[] {
  // The project manager's request context signs in again as Maha, who uploads as C4 has it.
  const uploads = async (request: APIRequestContext) => {
    expect((await request.post('/api/auth/dev/sign-in', { data: { email: USERS.maha.email } })).ok()).toBe(true);
    await organisationUploads(request);
  };
  const files = async (p: Page, ar: boolean) => {
    const w = organisationPageWords(localeOf(ar));
    await at(p, ar, (m) => m.projects.organisation.pages.templates);
    await expect(p.getByRole('list', { name: w.reports.name }).getByRole('listitem').filter({ hasText: within('sarab-steering') })).toBeVisible();
    return w.reports;
  };
  const approved = async (p: Page, ar: boolean) => {
    const w = reportPaperWords(localeOf(ar));
    await expect(p.getByRole('article').getByRole('heading').first()).toBeVisible();
    await expect(p.getByRole('heading', { name: like(w.give.title.party) })).toBeVisible();
    return w;
  };
  const report = (name: string, open?: (p: Page, w: ReturnType<typeof reportPaperWords>, paper: ReturnType<typeof paperWords>) => Promise<string>): Shot => ({
    name,
    signedIn: true,
    path: async (r) => `/report/reports/${(await approvedReport(r)).id}`,
    ready: async (p, ar) => {
      const w = await approved(p, ar);
      if (!open) return;
      const panel = p.getByRole('dialog', { name: await open(p, w, paperWords(localeOf(ar))) });
      await expect(panel).toBeVisible();
      await expect(panel.getByRole('progressbar')).toHaveCount(0);
      await expect(panel.getByTestId('loading')).toHaveCount(0);
    },
  });
  const press = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' }).click();
  const live = (name: string, token: 'live' | 'expired', ready: Shot['ready']): Shot => ({ name, signedIn: false, path: async (r) => `/r/${(await approvedReport(r))[token]}`, ready });
  return [
    { name: 'organisation-report-templates', signedIn: true, as: 'maha', path: '/organisation/templates?view=reports', prepare: uploads, ready: async (p, ar) => void (await files(p, ar)) },
    {
      name: 'organisation-report-templates-refused',
      signedIn: true,
      as: 'maha',
      path: '/organisation/templates?view=reports',
      prepare: uploads,
      ready: async (p, ar) => {
        const w = await files(p, ar);
        await p.getByRole('main').getByRole('button', { name: w.upload, exact: true }).click();
        const adding = p.getByRole('dialog', { name: w.upload });
        const chooser = p.waitForEvent('filechooser');
        await adding.getByRole('button', { name: w.choose, exact: true }).click();
        await (await chooser).setFiles(TEMPLATE('sarab-report.pdf'));
        await expect(adding.getByRole('alert')).toBeVisible();
      },
    },
    report('report-approved'),
    report('report-export', async (p, w) => {
      await press(p, w.give.ways.other);
      return w.download.title;
    }),
    report('report-live-link', async (p, w, { more }) => {
      await press(p, more);
      await p.getByRole('menuitem', { name: w.menu.links, exact: true }).click();
      return w.links.title;
    }),
    report('report-how-sent', async (p, w) => {
      await press(p, new RegExp(`^(${w.give.how}|${w.give.whom})$`));
      return w.how.title;
    }),
    live('live-link-page', 'live', async (p) => {
      await expect(p.getByRole('heading', { level: 1 })).toBeVisible();
      // The report itself: its main points, and who approved it, which it ends with.
      await expect(p.getByRole('article').getByRole('listitem').first()).toBeVisible();
      await expect(p.getByRole('article').getByText(/Layla\sHaddad/).last()).toBeVisible();
    }),
    live('live-link-expired', 'expired', (p, ar) => expect(p.getByRole('heading', { level: 1 })).toHaveText(reportPaperWords(localeOf(ar)).open.gone)),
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
  /** A payment request on its sheet, with how far it has come beside it. */
  const requestReady = async (p: Page, ar: boolean) => {
    const { m, locale } = wordsOf(ar);
    await expect(p.getByRole('heading', { level: 1, name: new RegExp(`^${interpolate(m.outgoingDoc.paymentRequest, { number: '\\S+' }).replaceAll(' ', '\\s+')}$`) })).toBeVisible();
    // Its four steps stand over it where a desktop has the room; a phone and a tablet say in words how far it has come.
    if ((p.viewportSize()?.width ?? 0) >= 1200) await expect(p.getByRole('list', { name: outgoingPageWords(locale).steps.label }).getByRole('listitem').first()).toBeVisible();
    await expect(p.getByRole('article').getByText(/SAR|ر\.س|ريال/).first()).toBeVisible();
  };
  return [
    shot(
      'client-waiting-answer',
      '/today',
      async (p, ar) => {
        await at(p, ar, (m) => m.nav.spaces.today);
        // What waits for the client's own answer leads their page, by the deliverable it is, and their review of it waits for nothing.
        await expect(darkTile(p).getByRole('heading', { name: DESIGN_DOCUMENT, exact: true })).toBeVisible();
        await expect(p.getByRole('main')).toContainText(drawn(wordsOf(ar).m.partyDay.owed.freed));
      },
      'salma',
      async (request) => {
        await prepareWaitingDesign(request);
        await tieDesign(request);
      },
    ),
    // Its top, once every fact is checked and nothing that the contract leaves open waits.
    {
      ...shot('contract-settled', '/plan/contract', async (p, ar) => {
        await at(p, ar, (m) => m.nav.contract);
        await expect(p.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible();
        await expect(p.getByRole('main').getByTestId('loading')).toHaveCount(0);
      }),
      tall: 1800,
    },
    shot('dates', '/plan/contract?view=dates', datesReady),
    shot('dates-list', '/plan/contract?view=dates', async (p, ar) => {
      const list = await datesList(p, ar);
      await expect(list.getByRole('listitem').filter({ hasText: REPORT }).first()).toBeVisible();
    }),
    shot('dates-rule-sheet', '/plan/contract?view=dates', async (p, ar) => {
      const { m } = wordsOf(ar);
      await (await datesList(p, ar)).getByRole('listitem').filter({ hasText: REPORT }).getByRole('button').first().click();
      await p.getByRole('dialog', { name: REPORT, exact: true }).getByRole('button', { name: m.dates.changeRule }).click();
      const sheet = p.getByRole('dialog', { name: interpolate(m.dates.rule.editTitle, { label: ar ? isolate(REPORT) : REPORT }) });
      await expect(sheet.getByRole('textbox', { name: m.dates.rule.firstOn })).toHaveValue(/\S/);
    }),
    shot('dates-clause-rule', '/plan/contract?view=dates', async (p, ar) => {
      const { m, locale } = wordsOf(ar);
      await datesReady(p, ar);
      await p.getByRole('main').getByRole('button', { name: contractPageWords(locale).undated.fromClause }).click();
      const picker = p.getByRole('dialog', { name: m.dates.clause.title });
      await picker.getByRole('searchbox', { name: m.dates.clause.filter }).fill('10.1');
      await picker.getByRole('button', { name: interpolate(m.dates.source.clause, { clause: '10.1' }), exact: true }).click();
      await picker.getByRole('radio', { name: CHANGE_QUOTE }).click();
      await picker.getByRole('button', { name: m.dates.clause.useSentence }).click();
      await expect(picker.getByRole('textbox', { name: m.dates.rule.label })).toBeVisible();
      await expect(picker.getByText(CHANGE_QUOTE)).toBeVisible();
    }),
    // What payment requests rest on: the client, the fee, its tax and the days to pay, each to choose from what was read.
    shot('contract-setup', '/plan/contract?view=dates', async (p, ar) => {
      const { before } = contractPageWords(localeOf(ar));
      await datesReady(p, ar);
      await p.getByRole('main').getByRole('button', { name: before.changeOne, exact: true }).click();
      await expect(p.getByRole('dialog', { name: before.titleOnce }).getByRole('radio').first()).toBeVisible();
    }),
    // The solution design, accepted by the client in Almodeer, with the payment request it released.
    shot('task-acceptance', withTask('/plan/schedule', DESIGN_ACCEPTED), async (p, ar) => {
      const { path } = taskPanelWords(localeOf(ar), DAY);
      const panel = await taskPanel(p, DESIGN_ACCEPTED);
      await expect(panel.getByRole('list', { name: path.label }).getByRole('listitem').filter({ hasText: path.accepted })).toContainText(/\d/);
    }),
    shot('outgoing-list', withSignatureRequest('draft', () => '/plan/documents?view=outgoing'), async (p, ar) => {
      const w = documentsPageWords(localeOf(ar));
      await at(p, ar, (m) => m.nav.documents);
      await expect(p.getByRole('main').getByRole('link', { name: new RegExp(`^${w.what.payment_request}`) }).first()).toBeVisible();
    }),
    shot(
      'sent-list',
      '/plan/documents?view=sent',
      async (p, ar) => {
        await at(p, ar, (m) => m.nav.documents);
        await expect(p.getByRole('main').getByRole('link', { name: new RegExp(`^${documentsPageWords(localeOf(ar)).what.payment_request}`) }).first()).toBeVisible();
      },
      'salma',
    ),
    shot('payment-request-draft', withSignatureRequest('draft', (id) => `/plan/documents/outgoing/${id}`), async (p, ar) => {
      await requestReady(p, ar);
      await expect(p.getByRole('button', { name: outgoingPageWords(localeOf(ar)).go.approve, exact: true })).toBeVisible();
    }),
    // The same request as its Arabic reader gets it, whichever language the app is in.
    shot('payment-request-arabic', sentRequestPath, async (p, ar) => {
      await requestReady(p, ar);
      await p.getByRole('button', { name: reportPaperWords(localeOf(ar)).languages.ar, exact: true }).click();
      await expect(p.locator('[lang="ar"][dir="rtl"]').filter({ hasText: /طلب\sدفعة/ }).last()).toBeVisible();
    }),
    shot('payment-request-sent', sentRequestPath, async (p, ar) => {
      const { due } = outgoingPageWords(localeOf(ar));
      await requestReady(p, ar);
      await expect(p.getByRole('heading', { name: new RegExp(`^${interpolate(due.title, { date: '' }).trim()}`) })).toBeVisible();
    }),
    // Approved, with how it was sent open: the day, and who else reads it.
    shot('mark-sent', withSignatureRequest('approved', (id) => `/plan/documents/outgoing/${id}`), async (p, ar) => {
      const { give, how } = outgoingPageWords(localeOf(ar));
      await requestReady(p, ar);
      await expect(p.getByRole('button', { name: give.today, exact: true })).toBeVisible();
      await p.getByRole('button', { name: new RegExp(`^(${give.more}|${give.how})$`) }).click();
      await expect(p.getByRole('dialog', { name: how.title }).getByRole('checkbox').first()).toBeVisible();
    }),
    shot('deputy-log', '/today', async (p, ar) => {
      const w = frameWords(localeOf(ar));
      await todayReady(p, ar);
      await p.keyboard.press('Control+j');
      const did = deputyPanel(p, ar).getByRole('button', { name: w.deputy.did });
      await did.click();
      await expect(deputyPanel(p, ar).getByRole('list', { name: w.today }).getByRole('listitem').first()).toBeVisible();
      await toTop(did);
    }),
    shot('overview-coming-up', '/today', async (p, ar) => {
      await todayReady(p, ar);
      const coming = p.getByRole('main').getByRole('heading', { name: dayWords(localeOf(ar), DAY).parts.coming, exact: true });
      await expect(p.getByRole('main').getByRole('listitem').filter({ hasText: REPORT })).toBeVisible();
      await toTop(coming);
    }),
  ];
}

/** Phase 4a's forecast shots: those on the seed as it is, and the last, which plays the fixture progress forward. */
const FORECAST = forecastShots();

const SHOTS: Shot[] = [
  {
    name: 'sign-in',
    signedIn: false,
    path: '/sign-in',
    ready: async (p, ar) => {
      const { m } = wordsOf(ar);
      await expect(p).toHaveTitle(m.signIn.title);
      await expect(p.getByRole('heading', { level: 1 })).toBeVisible();
      // The example drawn beside the ways in.
      await expect(p.getByRole('img').last()).toBeVisible();
      await expect(p.getByRole('button', { name: new RegExp(drawn(USERS.layla.name)) })).toBeVisible();
    },
  },
  { name: 'plan', signedIn: true, path: '/plan/schedule', ready: planReady },
  { name: 'plan-task', signedIn: true, path: '/plan/schedule', ready: async (p, ar) => void (await openTaskPanel(p, ar, SDD)) },
  { name: 'plan-sponsor', signedIn: true, as: 'omar', path: '/plan/schedule', ready: planReady },
  {
    // The Schedule's table, which holds every figure of the plan. A phone has the same rows by phase.
    name: 'plan-table',
    signedIn: true,
    path: '/plan/schedule',
    ready: async (p, ar) => {
      const w = scheduleWords(localeOf(ar), DAY);
      await planReady(p, ar);
      if (phoneSized(p)) return show(p, w.byPhase);
      await p.getByRole('main').getByRole('button', { name: w.table, exact: true }).click();
      await expect(p.getByRole('table', { name: w.tableName }).getByRole('row').nth(1)).toBeVisible();
    },
  },
  {
    // The same panel over Commitments, from the list: when it lands, what was said, and all that waits on it.
    name: 'commitment-task',
    signedIn: true,
    path: '/run/commitments?view=list',
    ready: async (p, ar) => {
      await whole(p, waitWords(localeOf(ar), DAY).all);
      await p.getByRole('main').getByRole('button', { name: new RegExp(exactly(SDD)) }).first().click();
      const panel = await taskPanel(p, SDD);
      await expect(panel.getByRole('listitem').getByRole('button', { name: REVIEW })).toBeVisible();
    },
  },
  {
    name: 'tasks-mine',
    signedIn: true,
    path: '/run/tasks?view=mine',
    ready: async (p, ar) => {
      // The project manager's own tasks: the one in hand with its day, and the handover last of what comes later.
      await tasksReady(p, ar, 'Hand over and close the project');
      await expect(p.getByRole('main').getByRole('group', { name: tasksWords(localeOf(ar), DAY).mine.day })).toBeVisible();
    },
  },
  {
    name: 'tasks-team-member',
    signedIn: true,
    as: 'yousef',
    path: '/run/tasks',
    ready: async (p, ar) => {
      await tasksReady(p, ar, SDD);
      // What Deputy drafted from his comments, to use or leave out.
      await expect(p.getByRole('main').getByRole('button', { name: taskPanelWords(localeOf(ar), DAY).give.use, exact: true })).toBeVisible({ timeout: 30_000 });
    },
  },
  { name: 'tasks-all', signedIn: true, path: '/run/tasks?view=list', ready: (p, ar) => tasksReady(p, ar, SDD) },
  { name: 'tasks-board', signedIn: true, path: '/run/tasks?view=board', ready: (p, ar) => tasksReady(p, ar, SDD) },
  {
    name: 'tasks-workload',
    signedIn: true,
    path: '/run/tasks?view=workload',
    ready: async (p, ar) => {
      const { load } = tasksWords(localeOf(ar), DAY);
      await tasksReady(p, ar, 'Tariq Habib');
      // Each person's weeks against the line of what a week holds.
      await expect(p.getByRole('group', { name: load.label }).getByText(load.line)).toBeVisible();
    },
  },
  {
    // Whom the reader waits for, and who waits for them.
    name: 'commitments',
    signedIn: true,
    path: '/run/commitments',
    ready: (p, ar) => twoListsReady(p, ar),
  },
  {
    // What waits for the piece the page leads with, under it.
    name: 'commitments-waiting',
    signedIn: true,
    path: '/run/commitments',
    ready: async (p, ar) => {
      await twoListsReady(p, ar);
      await darkTile(p).locator('[aria-expanded="false"]').click();
      await expect(darkTile(p).getByRole('button', { name: new RegExp(`^${REVIEW}`) })).toBeVisible();
    },
  },
  {
    // A day for whoever waits, and who will read it.
    name: 'commitments-day',
    signedIn: true,
    path: '/run/commitments',
    ready: async (p, ar) => {
      const w = waitWords(localeOf(ar), DAY);
      await twoListsReady(p, ar);
      await p.getByRole('main').getByRole('button', { name: new RegExp(`: ${DESIGN_ACCEPTED}$`) }).click();
      await expect(p.getByRole('dialog').getByText(within(w.reads))).toBeVisible();
    },
  },
  {
    name: 'commitments-member',
    signedIn: true,
    as: 'yousef',
    path: '/run/commitments',
    ready: async (p, ar) => {
      const w = waitWords(localeOf(ar), DAY);
      await at(p, ar, (m) => m.nav.commitments);
      await expect(darkTile(p).getByRole('heading', { name: w.waitedOn.me, exact: true })).toBeVisible();
      await expect(darkTile(p).getByRole('button', { name: SDD, exact: true })).toBeVisible();
    },
  },
  {
    name: 'commitments-list',
    signedIn: true,
    path: '/run/commitments?view=list&filter=risk',
    ready: async (p, ar) => {
      await whole(p, waitWords(localeOf(ar), DAY).all);
      await expect(p.getByText(UX).first()).toBeVisible();
      await expect(p.getByRole('heading', { name: commitmentPageWords(localeOf(ar), DAY).groups.own })).toBeVisible();
    },
  },
  {
    name: 'commitments-filter',
    signedIn: true,
    path: '/run/commitments?view=list',
    ready: async (p, ar) => {
      const { m } = wordsOf(ar);
      await whole(p, waitWords(localeOf(ar), DAY).all);
      if (phoneSized(p)) await shownBy(p).click();
      await p.getByRole('button', { name: phoneSized(p) ? m.feel.narrowBy : commitmentPageWords(localeOf(ar), DAY).filter.button, exact: true }).click();
      await expect(p.getByRole('dialog', { name: m.find.filters.label }).getByRole('checkbox').first()).toBeVisible();
    },
  },
  {
    name: 'commitments-party',
    signedIn: true,
    as: 'salma',
    path: '/run/commitments',
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.commitments);
      await expect(p.getByRole('list', { name: waitWords(localeOf(ar), DAY).side.owes }).getByRole('listitem').first()).toBeVisible();
    },
  },
  { name: 'space-plan', signedIn: true, path: '/plan', ready: planHomeReady },
  {
    name: 'space-run',
    signedIn: true,
    path: '/run',
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.spaces.run);
      await expect(p.getByRole('main').getByRole('heading', { name: runWords(localeOf(ar), DAY).itStands, exact: true })).toBeVisible();
    },
  },
  {
    name: 'team',
    signedIn: true,
    path: '/plan/team',
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.team);
      await expect(p.getByText('Dana Yassin').first()).toBeVisible();
    },
  },
  {
    name: 'documents',
    signedIn: true,
    path: '/plan/documents',
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.documents);
      await expect(p.getByRole('main').getByText(/Services agreement/).first()).toBeVisible();
    },
  },
  {
    // Every file as a list, which a link to all of them opens.
    name: 'documents-all',
    signedIn: true,
    path: '/plan/documents/all',
    tall: 1500,
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.documents);
      const { as } = documentsPageWords(localeOf(ar));
      await expect(p.getByRole('table', { name: as.list }).getByRole('row').or(p.getByRole('list', { name: as.list }).getByRole('listitem')).first()).toBeVisible();
    },
  },
  {
    name: 'document',
    signedIn: true,
    path: `/plan/documents/${CONTRACT}`,
    ready: async (p, ar) => {
      await expect(p.getByRole('heading', { level: 1, name: /Services agreement/ })).toBeVisible();
      await expect(p.getByRole('main').getByTestId('loading')).toHaveCount(0);
      // The words of the contract itself, with the way to look for one in them.
      await expect(p.getByRole('searchbox', { name: contractPaperWords(localeOf(ar)).find.contract }).or(p.getByRole('button', { name: contractPaperWords(localeOf(ar)).find.contract }))).toBeVisible();
    },
  },
  {
    name: 'invite',
    signedIn: true,
    path: '/plan/team?invite=1',
    ready: async (p, ar) => {
      const { m } = wordsOf(ar);
      await whole(p, m.nav.team);
      await expect(p.getByRole('dialog', { name: teamPageWords(localeOf(ar), DAY).adding.title }).getByRole('textbox').first()).toBeVisible();
    },
  },
  {
    name: 'palette',
    signedIn: true,
    path: '/today',
    ready: async (p, ar) => {
      await todayReady(p, ar);
      await p.keyboard.press('Control+k');
      await expect(p.getByRole('combobox', { name: frameWords(localeOf(ar)).search.placeholder })).toBeVisible();
    },
  },
  {
    name: 'upload',
    signedIn: true,
    path: '/plan/documents?add=1',
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.documents);
      await expect(p.getByRole('dialog', { name: documentsPageWords(localeOf(ar)).go.file })).toBeVisible();
    },
  },
  {
    // What Deputy read, waiting to be checked: how much of each kind, and the first kind's facts beside the contract's words.
    name: 'review',
    signedIn: true,
    path: '/plan/documents/review',
    ready: async (p, ar) => {
      const { m } = wordsOf(ar);
      await whole(p, factsPageWords(localeOf(ar)).name);
      await expect(confirmFact(p, ar).first()).toBeVisible();
      await expect(p.getByRole('heading', { level: 1 })).not.toHaveText(m.nav.contract);
    },
  },
  {
    name: 'review-correct',
    signedIn: true,
    path: '/plan/documents/review',
    ready: async (p, ar) => {
      const paper = contractPaperWords(localeOf(ar));
      await whole(p, factsPageWords(localeOf(ar)).name);
      await p.getByRole('main').getByRole('listitem').getByRole('button', { name: new RegExp(`^${interpolate(factsPageWords(localeOf(ar)).more, { fact: '' }).trim()}`) }).first().click();
      await p.getByRole('menuitem', { name: paper.fact.change, exact: true }).click();
      await expect(p.getByRole('dialog', { name: paper.change.title }).getByRole('textbox').first()).toBeVisible();
    },
  },
  {
    // The points the contract leaves open stand on Contract, where each is settled: a date it gives twice, and how often it asks for a report.
    name: 'review-issues',
    signedIn: true,
    path: '/plan/documents/review?tab=issues',
    ready: async (p, ar) => {
      const { name } = questionWords(localeOf(ar));
      await at(p, ar, (m) => m.nav.contract);
      await expect(p.getByRole('group', { name: name.date }).first()).toBeVisible();
      await expect(p.getByRole('group', { name: name.rhythm }).first()).toBeVisible();
    },
  },
  {
    name: 'plans-empty',
    signedIn: true,
    path: '/plan/plans',
    prepare: confirmFacts,
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.plans);
      await expect(p.getByRole('button', { name: plansPageWords(localeOf(ar)).go.write, exact: true })).toBeVisible();
    },
  },
  {
    // Every fact checked: there is nothing left to keep out of the way of, so what is confirmed stands open under its kind.
    name: 'review-all',
    signedIn: true,
    path: '/plan/documents/review',
    prepare: confirmFacts,
    ready: async (p, ar) => {
      const w = factsPageWords(localeOf(ar));
      await whole(p, w.name);
      await expect(confirmFact(p, ar)).toHaveCount(0);
      await expect(p.getByRole('main').getByRole('region').first().getByRole('listitem').first()).toBeVisible();
    },
  },
  {
    name: 'plans',
    signedIn: true,
    path: '/plan/plans',
    prepare: planSet,
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.plans);
      await expect(p.locator('a[href="/plan/plans/communication"]')).toBeVisible();
    },
  },
  { name: 'plan-approved', signedIn: true, path: '/plan/plans/charter', prepare: planSet, ready: (p, ar) => planReadyAt(p, ar, 'charter') },
  {
    // A draft with its second opinion: each point stands beside the words it is about, and is answered there.
    name: 'plan-draft',
    signedIn: true,
    path: '/plan/plans/scope',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'scope');
      await expect(p.getByRole('main').getByRole('note').first()).toBeAttached();
    },
  },
  {
    name: 'plan-second-opinion',
    signedIn: true,
    path: '/plan/plans/scope',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'scope');
      const point = p.getByRole('main').getByRole('note').first();
      await expect(point.getByRole('button', { name: planPageWords(localeOf(ar)).point.no, exact: true })).toBeVisible();
      await toTop(point);
    },
  },
  {
    name: 'plan-schedule',
    signedIn: true,
    path: '/plan/plans/schedule',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'schedule');
      await expect(p.getByRole('article').getByText(DESIGN_ACCEPTED).first()).toBeVisible();
    },
  },
  {
    name: 'plan-matrix',
    signedIn: true,
    path: '/plan/plans/responsibilities',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'responsibilities');
      await expect(p.getByRole('article').getByText('Solution design document').first()).toBeVisible();
    },
  },
  {
    name: 'section-editor',
    signedIn: true,
    path: '/plan/plans/scope',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'scope');
      const section = wordsOf(ar).m.planSections.scope.deliverables.title;
      await p.getByRole('article').getByRole('button', { name: interpolate(planPageWords(localeOf(ar)).edit.open, { section }), exact: true }).click();
      await expect(p.getByRole('dialog', { name: section }).getByRole('textbox').first()).toBeVisible();
    },
  },
  {
    name: 'plan-export',
    signedIn: true,
    path: '/plan/plans/charter',
    prepare: planSet,
    ready: async (p, ar) => {
      const w = planPageWords(localeOf(ar));
      await planReadyAt(p, ar, 'charter');
      // It stands at the end of the bar on a phone, and in More where the page has one.
      const download = p.getByRole('main').getByRole('button', { name: w.menu.download, exact: true }).or(p.getByRole('banner').getByRole('button', { name: w.menu.download, exact: true }));
      if (await download.isVisible()) await download.click();
      else {
        await p.getByRole('button', { name: paperWords(localeOf(ar)).more, exact: true }).click();
        await p.getByRole('menuitem', { name: w.menu.download, exact: true }).click();
      }
      await expect(p.getByRole('dialog', { name: interpolate(w.download, { plan: wordsOf(ar).m.planKindsInSentence.charter }) })).toBeVisible();
    },
  },
  {
    name: 'kickoff',
    signedIn: true,
    path: '/plan/plans/kickoff',
    prepare: emailIn('en'),
    ready: async (p, ar) => {
      await kickoffReady(p, ar, 'email');
      await expect(p.getByRole('article').getByText('Dear Salma,').first()).toBeVisible();
    },
  },
  {
    // The first email in the client's language, whichever the project's papers are in.
    name: 'kickoff-email-arabic',
    signedIn: true,
    path: '/plan/plans/kickoff',
    prepare: emailIn('ar'),
    ready: async (p, ar) => {
      await kickoffReady(p, ar, 'email');
      await expect(p.getByRole('article').getByText('الأستاذة سلمى المحترمة،').first()).toBeVisible();
    },
  },
  {
    name: 'kickoff-slides',
    signedIn: true,
    path: '/plan/plans/kickoff',
    prepare: planSet,
    tall: 2400,
    ready: async (p, ar) => {
      await kickoffReady(p, ar, 'outline');
      await expect(p.getByRole('article').first()).toBeVisible();
    },
  },
  {
    name: 'plans-team-member',
    signedIn: true,
    as: 'yousef',
    path: '/plan/plans',
    prepare: planSet,
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.plans);
      // The approved ones, and the two registers he has a part in: nothing of a draft.
      await expect(p.locator('a[href="/plan/plans/charter"]')).toBeVisible();
      await expect(p.getByRole('region', { name: plansPageWords(localeOf(ar)).registers.title })).toBeVisible();
    },
  },
  // Today and Stages show the plan set, so they come after the shots that need the plans undrafted.
  { name: 'overview', signedIn: true, path: '/today', prepare: planSet, ready: todayReady },
  {
    // What Deputy drafted and waits for its reader: beside the page when it is wide, over it on a phone.
    name: 'deputy',
    signedIn: true,
    path: '/today',
    prepare: planSet,
    ready: async (p, ar) => {
      const { deputy } = frameWords(localeOf(ar));
      await todayReady(p, ar);
      await p.keyboard.press('Control+j');
      await expect(deputyPanel(p, ar).getByRole('list', { name: deputy.forYou }).getByRole('listitem').first()).toBeVisible();
    },
  },
  {
    // The rest of the page: how the project stands, in its tiles.
    name: 'overview-stands',
    signedIn: true,
    path: '/today',
    prepare: planSet,
    ready: async (p, ar) => {
      await todayReady(p, ar);
      const stands = p.getByRole('main').getByRole('heading', { name: dayWords(localeOf(ar), DAY).tiles.stands, exact: true });
      await expect(stands).toBeVisible();
      await toTop(stands);
    },
  },
  { name: 'overview-co-manager', signedIn: true, as: 'hana', path: '/today', prepare: planSet, ready: todayReady },
  // The day of someone on the team, of the client while nothing is asked of them, of a vendor, and of an administrator with no part in the project.
  { name: 'today-team', signedIn: true, as: 'yousef', path: '/today', prepare: planSet, ready: todayReady },
  { name: 'today-client', signedIn: true, as: 'salma', path: '/today', prepare: planSet, ready: todayReady },
  { name: 'today-vendor', signedIn: true, as: 'rami', path: '/today', prepare: planSet, ready: quietToday },
  { name: 'today-administrator', signedIn: true, as: 'maha', path: '/today', project: async () => DEMO.project, prepare: planSet, ready: quietToday },
  {
    // What only the project manager may see, in the panel that the button at the foot of Today opens.
    name: 'today-private',
    signedIn: true,
    path: '/today',
    prepare: planSet,
    ready: async (p, ar) => void (await fromFoot(p, ar, partsWords(localeOf(ar)).private)),
  },
  {
    // Today when the project doesn't load: said once, with the way to try again, and nothing drawn as if there were none.
    name: 'today-failed',
    signedIn: true,
    path: '/today',
    before: (p) => failAnswer(p, 'matters.list'),
    ready: (p, ar) => notLoaded(p.getByRole('main'), ar),
  },
  {
    // What may lie on the table: what each side owes, and none of the rest.
    name: 'brief',
    signedIn: true,
    path: async (request, ar) => `${await briefPath(request, ar)}?half=table`,
    ready: async (p, ar) => {
      await whole(p, ar ? 'اجتماع مع Qamar Health Cluster' : 'Meeting with Qamar Health Cluster');
      await expect(p.getByRole('heading', { level: 2, name: ar ? /علينا .+ لنا$/ : /we owe, .+ owed to us$/ })).toBeVisible();
      await expect(p.getByRole('main').getByText(wordsOf(ar).m.brief.topicTitle, { exact: true })).toHaveCount(0);
    },
  },
  { name: 'brief-call', signedIn: true, path: '/today/brief/call', ready: callReady },
  {
    // The brief for the client's call today, with what is for the manager alone open.
    name: 'brief-call-private',
    signedIn: true,
    path: '/today/brief/call',
    ready: async (p, ar) => {
      const main = p.getByRole('main');
      await callReady(p, ar);
      const closed = main.getByRole('button', { name: partsWords(localeOf(ar)).private, exact: true });
      await closed.click();
      await expect(closed).toHaveAttribute('aria-expanded', 'true');
      await expect(main.getByTestId('loading')).toHaveCount(0);
      await toTop(closed);
    },
  },
  {
    // The manager's own half, which it opens on: the hard topic by its name, once Deputy has chosen it, then where each thing stands.
    name: 'brief-private',
    signedIn: true,
    path: briefPath,
    ready: async (p, ar) => {
      const main = p.getByRole('main');
      await expect(main.getByRole('heading', { level: 2, name: REVIEW })).toBeVisible();
      await expect(main.getByRole('region', { name: wordsOf(ar).m.callDay.meeting.stands.ours })).toBeVisible();
    },
  },
  {
    // Preparing another meeting, with the briefs prepared before listed under it.
    name: 'brief-prepare',
    signedIn: true,
    path: '/today',
    prepare: async (request) => {
      await planSet(request);
      await briefPath(request, false);
      await briefPath(request, true);
    },
    ready: async (p, ar) => {
      const { foot, meeting } = dayWords(localeOf(ar), DAY);
      const panel = await fromFoot(p, ar, foot.meeting, meeting.title);
      await expect(panel.getByRole('heading', { name: meeting.prepared })).toBeVisible();
    },
  },
  {
    name: 'stages',
    signedIn: true,
    path: '/report/stages',
    prepare: planSet,
    ready: async (p, ar) => {
      await at(p, ar, (m) => m.nav.stages);
      await expect(p.getByText(ar ? /من \S+ جاهزة/ : /of \d+ ready/).first()).toBeVisible();
    },
  },
  // What changed since they last looked, in the panel that the foot of Today opens (docs/reports-and-sponsor.md section 13):
  // a team member's first visit, which holds nothing yet, and the project manager's as it reads when they last cleared it
  // five days ago.
  {
    name: 'today-since-empty',
    signedIn: true,
    as: 'yousef',
    path: '/today',
    prepare: () => forgetLastLook(USERS.yousef.email),
    ready: async (p, ar) => {
      const panel = await fromFoot(p, ar, dayWords(localeOf(ar), DAY).foot.since);
      await expect(panel.getByText(wordsOf(ar).m.since.firstVisit, { exact: true })).toBeVisible();
    },
  },
  {
    name: 'today-since-filled',
    signedIn: true,
    path: '/today',
    prepare: () => lastLookedAgo(USERS.layla.email, '5 days'),
    ready: async (p, ar) => {
      const panel = await fromFoot(p, ar, dayWords(localeOf(ar), DAY).foot.since);
      await expect(panel.getByRole('listitem').first()).toBeVisible();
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
  // One Today across a person's projects, on the three projects as `pnpm db:seed` leaves them, before the archive's shots archive Qamar lab results app.
  ...todayAllShots(),
  // Phase 5b's benefits on Qamar lab results app, before the archive's shots archive it (docs/closure-and-portfolio.md section 5). Some are of April:
  // `dayIs` brings the day back and forgets what April recorded, so the shots after them still read the projects as they stand on 10 March.
  ...benefitShots(),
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
  // The Schedule at work, and a task's panel, while the plan is still as seeded: a task is added and deleted again by the last of them.
  ...scheduleShots(),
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
  // The team's conversation after everything: the commitment it leads to would stand in the project's lists.
  ...conversationShots(),
];

// Deputy's reading has to exist before the review screens can be shot.
test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, '/');
  await ensureReading(page.request);
  await ctx.close();
});

// A shot that fails puts back what it had changed of the demo's work, or every shot after it would show that and fail too.
test.afterEach(async ({ browser }, info) => {
  if (info.status === info.expectedStatus) return;
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await asSeeded(page.request);
  await ctx.close();
});

/** Each part keeps the list's order, since a shot may show what the ones before it left. */
const inPart = (at: number) => Math.floor((at * PARTS) / SHOTS.length) === PART - 1;

for (const shot of SHOTS.filter((s, at) => inPart(at) && (!ONLY || ONLY.has(s.name)))) {
  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const locale of ['en', 'ar'] as const) {
      for (const appearance of ['light', 'dark'] as const) {
        test(`${shot.name} ${size} ${locale} ${appearance}`, async ({ browser }) => {
          // The first shot of a project makes it, its contract read and its sprints run, which takes longer than any page.
          if (shot.prepare || shot.project || typeof shot.path === 'function') test.setTimeout(180_000);
          const ctx = await browser.newContext({ viewport: { ...viewport, height: shot.tall ?? viewport.height }, deviceScaleFactor: 1, colorScheme: appearance, hasTouch: size === 'phone' || (size === 'tablet' && !!shot.touch), reducedMotion: 'reduce' });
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
          // An answer that a shot made its own may still be on its way. It has nowhere to go once the page closes, and that is no fault of the picture's.
          await page.unrouteAll({ behavior: 'ignoreErrors' });
          await ctx.close();
        });
      }
    }
  }
}
