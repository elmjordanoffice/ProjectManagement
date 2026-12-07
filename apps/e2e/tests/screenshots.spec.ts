import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANGE_QUOTE, DEMO, USERS, confirmFacts, ensureReading, planTasks, prepareContractWork, prepareKickoff, preparePlanSet, presetLook, settleDocuments, signInAs, trpc } from './helpers';

/**
 * The screenshot matrix for the screen review (docs/design-system.md section 12): every screen at
 * phone, tablet and desktop sizes, in English and Arabic, in light and dark appearance.
 * Run with `pnpm --filter @almodeer/e2e screenshots`; set SHOTS_DIR to write elsewhere, and SHOTS to a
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
 * The contract's dates and money (gate 3a) are taken in English in light appearance and Arabic in
 * dark, with the contract set up as the journeys set it up (prepareContractWork in helpers.ts).
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = process.env.SHOTS_DIR ?? path.join(root, 'docs/design-review/phase-2/after');
const ONLY = process.env.SHOTS ? new Set(process.env.SHOTS.split(',').map((x) => x.trim())) : null;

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
  ready: (page: Page, ar: boolean) => Promise<void>;
  /** The looks it is taken in, when not all four. */
  looks?: readonly (readonly ['en' | 'ar', 'light' | 'dark'])[];
};

const h1 = (page: Page, en: string, ar: string, isAr: boolean) => expect(page.getByRole('heading', { level: 1, name: isAr ? ar : en })).toBeVisible();

const SDD = 'Write the solution design document';
const UX = 'UX design and clickable prototype';
const REVIEW = 'Client review of the design';

/** The plan has drawn its rows (a phone shows the outline, which names the same task). */
async function planReady(page: Page, ar: boolean) {
  await h1(page, 'Project plan', 'خطة المشروع', ar);
  await expect(page.getByText(SDD).first()).toBeVisible();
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
async function todayReady(page: Page, ar: boolean, pm = true) {
  await h1(page, 'Overview', 'نظرة عامة', ar);
  await expect(page.getByRole('list', { name: ar ? 'التزامات في خطر' : 'Commitments at risk' })).toBeVisible();
  if (pm) await expect(page.getByText(ar ? 'لا يراها أحد غيرك.' : 'Only you can see these.')).toBeVisible();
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
  return `/overview/brief/${briefId}`;
}

/** Gate 3a's screens are reviewed in two looks: English in light appearance, Arabic in dark. */
const GATE_3A = [
  ['en', 'light'],
  ['ar', 'dark'],
] as const;

/** The contract's dates and money in a state each of its screens can show, as the journeys leave it. */
const contractWork = async (request: APIRequestContext) => {
  await prepareContractWork(request);
};
const documentPath = (state: 'draft' | 'approved' | 'sent') => async (request: APIRequestContext) => `/documents/outgoing/${(await prepareContractWork(request)).documents[state]}`;

async function datesReady(page: Page, ar: boolean, group?: { en: string; ar: string }) {
  await h1(page, 'Commitments', 'الالتزامات', ar);
  await expect(page.getByRole('region', { name: ar ? 'المواعيد القادمة' : 'Coming up', exact: true })).toBeVisible();
  if (group) await scrollToTop(page, page.getByRole('region', { name: ar ? group.ar : group.en, exact: true }));
}

/** Opens a task's panel from the plan: a phone's outline rows open it, wider screens have an open button in the row. */
async function openTaskPanel(page: Page, ar: boolean, task: string) {
  await planReady(page, ar);
  if (phoneSized(page)) await page.getByRole('button', { name: new RegExp(`^${task}`) }).first().click();
  else await page.getByRole('button', { name: ar ? `افتح: ${task}` : `Open: ${task}` }).click();
  await expect(page.getByRole('dialog', { name: task })).toBeVisible();
}

/** The milestone owed to the client that the thank-you shot delivers; nothing else in the tests delivers it. */
const THANKS_TASK = 'Hand over and close the project';

/**
 * A delivery waiting for the client representative's answer, for the thank-you shot. The shot lists
 * defects, so the next shot (or run) delivers the work again as a new round instead of needing a
 * milestone of its own each time.
 */
async function waitingForThanks(request: APIRequestContext) {
  await prepareContractWork(request);
  const taskId = (await planTasks(request)).get(THANKS_TASK)!;
  type Delivery = { id: string; version: number; status: string; shared: boolean };
  const forTask = await trpc<{ rules: { id: string; clause: string | null }[]; delivery: Delivery | null }>(request, 'acceptance.forTask', { taskId }, 'query');
  let d = forTask.delivery;
  if (!d) {
    const reviewRuleId = forTask.rules.find((r) => r.clause === '7.1')?.id ?? null;
    const made = await trpc<{ id: string; version: number }>(request, 'acceptance.deliver', { taskId, deliveredOn: '2027-03-10', reviewRuleId, payFactId: null }, 'mutation');
    d = { ...made, status: 'delivered', shared: false };
  } else if (d.status === 'defects') {
    // A new round is a new question to the client: it is not shared until the project manager asks again.
    const again = await trpc<{ version: number }>(request, 'acceptance.deliverAgain', { id: d.id, version: d.version, deliveredOn: '2027-03-10' }, 'mutation');
    d = { ...d, version: again.version, status: 'delivered', shared: false };
  }
  if (d.status !== 'delivered') throw new Error(`${THANKS_TASK} was answered with "${d.status}", so it can't wait for an answer again`);
  if (!d.shared) await trpc(request, 'acceptance.share', { id: d.id, version: d.version }, 'mutation');
}

/** The gate 3a screens (docs/living-plans.md 4 to 7, 12.1). */
function contractShots(): Shot[] {
  const dates = (name: string, group?: { en: string; ar: string }): Shot => ({
    name,
    signedIn: true,
    path: '/commitments?view=dates',
    prepare: contractWork,
    looks: GATE_3A,
    ready: (p, ar) => datesReady(p, ar, group),
  });
  return [
    dates('contract-dates'),
    dates('contract-dates-later', { en: 'Later', ar: 'لاحقًا' }),
    dates('contract-dates-earlier', { en: 'Earlier', ar: 'سابقًا' }),
    dates('contract-dates-when', { en: 'When it happens', ar: 'عند وقوعه' }),
    dates('contract-dates-always', { en: 'Always applies', ar: 'سارٍ دائمًا' }),
    dates('contract-dates-needs', { en: 'Needs a date', ar: 'يحتاج إلى موعد' }),
    {
      name: 'rule-sheet',
      signedIn: true,
      path: '/commitments?view=dates',
      prepare: contractWork,
      looks: GATE_3A,
      ready: async (p, ar) => {
        await datesReady(p, ar);
        await p.getByRole('button', { name: ar ? 'حدّد الموعد: Operations handbook' : 'Set the date: Operations handbook' }).click();
        await expect(p.getByRole('dialog', { name: ar ? 'تحديد موعد «Operations handbook»' : 'Set the date for “Operations handbook”' })).toBeVisible();
      },
    },
    {
      name: 'clause-picker',
      signedIn: true,
      path: '/commitments?view=dates',
      prepare: contractWork,
      looks: GATE_3A,
      ready: async (p, ar) => {
        await datesReady(p, ar);
        await p.getByRole('button', { name: ar ? 'أضف موعدًا من بند' : 'Add a date from a clause' }).click();
        const picker = p.getByRole('dialog', { name: ar ? 'أضف موعدًا من بند' : 'Add a date from a clause' });
        await picker.getByRole('textbox', { name: ar ? 'صفِّ برقم البند أو بكلمات منه' : 'Filter by clause number or words' }).fill('10.1');
        await picker.getByRole('button', { name: ar ? /^البند 10\.1(?![.\d])/ : /^Clause 10\.1(?![.\d])/ }).click();
        await expect(picker.getByRole('radio', { name: CHANGE_QUOTE })).toBeVisible();
      },
    },
    {
      name: 'about-contract',
      signedIn: true,
      path: '/commitments?view=dates',
      prepare: contractWork,
      looks: GATE_3A,
      ready: async (p, ar) => {
        await datesReady(p, ar);
        await p.getByRole('button', { name: ar ? 'عن العقد' : 'About the contract', exact: true }).click();
        await expect(p.getByRole('dialog', { name: ar ? 'عن العقد' : 'About the contract' })).toBeVisible();
      },
    },
    {
      name: 'acceptance-block',
      signedIn: true,
      path: '/plan',
      prepare: contractWork,
      looks: GATE_3A,
      ready: async (p, ar) => {
        const task = 'Release for user acceptance testing';
        await openTaskPanel(p, ar, task);
        await scrollToTop(p, p.getByRole('dialog', { name: task }).getByText(ar ? 'التسليم والقبول' : 'Delivery and acceptance'));
      },
    },
    {
      name: 'client-waiting',
      signedIn: true,
      as: 'salma',
      path: '/overview',
      prepare: contractWork,
      looks: GATE_3A,
      ready: async (p, ar) => {
        await h1(p, 'Overview', 'نظرة عامة', ar);
        await scrollToTop(p, p.getByRole('region', { name: ar ? 'بانتظار ردّك' : 'Waiting for your answer' }));
      },
    },
    {
      name: 'outgoing-list',
      signedIn: true,
      path: '/documents?view=outgoing',
      prepare: contractWork,
      looks: GATE_3A,
      ready: async (p, ar) => {
        await h1(p, 'Documents', 'المستندات', ar);
        await expect(p.getByRole('region', { name: ar ? 'المسودات' : 'Drafts' })).toBeVisible();
      },
    },
    {
      name: 'sent-list',
      signedIn: true,
      as: 'salma',
      path: '/documents?view=sent',
      prepare: contractWork,
      looks: GATE_3A,
      ready: async (p, ar) => {
        await h1(p, 'Documents', 'المستندات', ar);
        await expect(p.getByRole('list', { name: ar ? 'المُرسَلة' : 'Sent' }).getByRole('listitem').first()).toBeVisible();
      },
    },
    ...(['draft', 'approved', 'sent'] as const).map(
      (state): Shot => ({
        name: `document-${state}`,
        signedIn: true,
        path: documentPath(state),
        looks: GATE_3A,
        ready: async (p, ar) => {
          await expect(p.getByRole('heading', { level: 2, name: ar ? 'الحالة' : 'Status' })).toBeVisible();
        },
      }),
    ),
    {
      name: 'document-client',
      signedIn: true,
      as: 'salma',
      path: documentPath('sent'),
      looks: GATE_3A,
      ready: async (p) => {
        await expect(p.getByRole('heading', { level: 1 })).toBeVisible();
        // The request reads in its own language, English here, in either interface.
        await expect(p.getByText(/The full text is in the copy|النص الكامل في النسخة/).first()).toBeVisible();
      },
    },
    {
      name: 'mark-sent',
      signedIn: true,
      path: documentPath('approved'),
      looks: GATE_3A,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'سِمه بأنه أُرسل' : 'Mark as sent' }).click();
        await expect(p.getByRole('dialog', { name: ar ? /^وسم .+ بأنه أُرسل$/ : /^Mark .+ as sent$/ })).toBeVisible();
      },
    },
    {
      name: 'deputy-log',
      signedIn: true,
      path: '/overview',
      prepare: contractWork,
      looks: GATE_3A,
      ready: async (p, ar) => {
        await h1(p, 'Overview', 'نظرة عامة', ar);
        await p.keyboard.press('Control+j');
        const log = p.getByRole('region', { name: ar ? 'ما فعله النائب' : 'What Deputy did' });
        await expect(log.getByRole('listitem').first()).toBeVisible();
        await scrollToTop(p, log);
      },
    },
    {
      name: 'overview-coming-up',
      signedIn: true,
      path: '/overview',
      prepare: contractWork,
      looks: GATE_3A,
      ready: async (p, ar) => {
        await h1(p, 'Overview', 'نظرة عامة', ar);
        await expect(p.getByRole('list', { name: ar ? 'المواعيد القادمة' : 'Coming up' }).getByRole('listitem').first()).toBeVisible();
        await scrollToTop(p, p.getByRole('heading', { name: ar ? 'المواعيد القادمة' : 'Coming up', exact: true }));
      },
    },
    // Last: the client representative answers the delivery made for the shot.
    {
      name: 'client-thanks',
      signedIn: true,
      as: 'salma',
      path: '/overview',
      prepare: waitingForThanks,
      looks: GATE_3A,
      ready: async (p, ar) => {
        await h1(p, 'Overview', 'نظرة عامة', ar);
        await p.getByRole('button', { name: ar ? `اذكر الملاحظات: ${THANKS_TASK}` : `List defects: ${THANKS_TASK}` }).click();
        const sheet = p.getByRole('dialog', { name: ar ? `ملاحظات على ${THANKS_TASK}` : `List defects in ${THANKS_TASK}` });
        await sheet.getByRole('textbox', { name: ar ? 'ما يحتاج إلى تعديل' : 'What needs to change' }).fill(ar ? 'ينقص محضر التسليم توقيع مدير المشروع.' : 'The handover record needs the project manager’s signature.');
        await sheet.getByRole('button', { name: ar ? 'أرسل ردّك' : 'Send your answer' }).click();
        const waiting = p.getByRole('region', { name: ar ? 'بانتظار ردّك' : 'Waiting for your answer' });
        await expect(waiting.getByText(ar ? 'شكرًا لك. سُجّل ردّك، ويستطيع فريق المشروع الاطلاع عليه.' : 'Thank you. Your answer is recorded, and the project team can see it.')).toBeVisible();
        await scrollToTop(p, waiting);
      },
    },
  ];
}

const SHOTS: Shot[] = [
  { name: 'sign-in', signedIn: false, path: '/sign-in', ready: (p, ar) => h1(p, 'Sign in to Almodeer', 'تسجيل الدخول إلى المدير', ar) },
  { name: 'plan', signedIn: true, path: '/plan', ready: (p, ar) => planReady(p, ar) },
  {
    name: 'plan-task',
    signedIn: true,
    path: '/plan',
    ready: async (p, ar) => {
      await planReady(p, ar);
      // A phone shows the outline, whose rows open the task; wider screens have an open button in the row.
      const phone = (p.viewportSize()?.width ?? 0) < 600;
      if (phone) await p.getByRole('button', { name: new RegExp(`^${SDD}`) }).click();
      else await p.getByRole('button', { name: ar ? `افتح: ${SDD}` : `Open: ${SDD}` }).click();
      await expect(p.getByRole('dialog', { name: SDD })).toBeVisible();
    },
  },
  { name: 'plan-sponsor', signedIn: true, as: 'omar', path: '/plan', ready: (p, ar) => planReady(p, ar) },
  {
    name: 'commitment-task',
    signedIn: true,
    path: '/commitments?view=list',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      await p.getByRole('button', { name: new RegExp(SDD) }).first().click();
      const panel = p.getByRole('dialog', { name: SDD });
      await expect(panel.getByText(ar ? 'سلسلته' : 'Its chain', { exact: true })).toBeVisible();
      await scrollToTop(p, panel.getByRole('heading', { name: ar ? 'الالتزام' : 'Commitment', exact: true }));
    },
  },
  {
    name: 'tasks-mine',
    signedIn: true,
    path: '/tasks?view=mine',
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
    path: '/tasks',
    ready: async (p, ar) => {
      await tasksReady(p, ar, SDD);
      await expect(p.getByText(ar ? 'صاغ النائب هذا من تعليقاتك' : 'Deputy drafted this from your comments')).toBeVisible({ timeout: 30_000 });
    },
  },
  { name: 'tasks-all', signedIn: true, path: '/tasks?view=list', ready: (p, ar) => tasksReady(p, ar, SDD) },
  { name: 'tasks-board', signedIn: true, path: '/tasks?view=board', ready: (p, ar) => tasksReady(p, ar, SDD) },
  {
    name: 'tasks-workload',
    signedIn: true,
    path: '/tasks?view=workload',
    ready: async (p, ar) => {
      await tasksReady(p, ar, 'Tariq Habib');
      await expect(p.getByRole('region', { name: ar ? 'إنذار مبكر' : 'Early warning' })).toBeVisible();
    },
  },
  {
    name: 'commitments',
    signedIn: true,
    path: '/commitments',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      await expect(p.getByText(ar ? /يعطّل/ : /Holds up/).first()).toBeVisible();
    },
  },
  {
    name: 'commitments-list',
    signedIn: true,
    path: '/commitments?view=list&filter=risk',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      await expect(p.getByText(UX).first()).toBeVisible();
    },
  },
  {
    name: 'commitments-people',
    signedIn: true,
    path: '/commitments?view=people',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      await expect(p.getByText('Dana Yassin').first()).toBeVisible();
    },
  },
  {
    name: 'commitments-party',
    signedIn: true,
    as: 'salma',
    path: '/commitments',
    ready: async (p, ar) => {
      await h1(p, 'Commitments', 'الالتزامات', ar);
      await expect(p.getByRole('list', { name: ar ? 'ما على جانبكم' : 'What your side owes' })).toBeVisible();
    },
  },
  { name: 'team', signedIn: true, path: '/team', ready: (p, ar) => h1(p, 'Team', 'الفريق', ar) },
  { name: 'documents', signedIn: true, path: '/documents', ready: (p, ar) => h1(p, 'Documents', 'المستندات', ar) },
  {
    name: 'document',
    signedIn: true,
    path: `/documents/${CONTRACT}`,
    ready: (p) => expect(p.getByRole('heading', { level: 1, name: /Services agreement/ })).toBeVisible(),
  },
  {
    name: 'invite',
    signedIn: true,
    path: '/team?invite=1',
    ready: (p, ar) => expect(p.getByRole('heading', { name: ar ? 'دعوة شخص' : 'Invite someone', level: 2 })).toBeVisible(),
  },
  {
    name: 'palette',
    signedIn: true,
    path: '/overview',
    ready: async (p, ar) => {
      await h1(p, 'Overview', 'نظرة عامة', ar);
      await p.keyboard.press('Control+k');
      await expect(p.getByRole('combobox')).toBeVisible();
    },
  },
  {
    name: 'deputy',
    signedIn: true,
    path: '/overview',
    ready: async (p, ar) => {
      await h1(p, 'Overview', 'نظرة عامة', ar);
      await p.keyboard.press('Control+j');
      // The overview's tile says the same thing, so look inside the panel (a side panel when wide, a sheet on a phone).
      const panel = p.locator('[role="complementary"], [role="dialog"]');
      await expect(panel.getByText(ar ? /يقرأ النائب المستندات حين/ : /Deputy reads the documents when/)).toBeVisible();
    },
  },
  {
    name: 'upload',
    signedIn: true,
    path: '/documents?add=1',
    ready: (p, ar) => expect(p.getByRole('heading', { name: ar ? 'أضف مستندًا' : 'Add a document', level: 2 })).toBeVisible(),
  },
  {
    name: 'review',
    signedIn: true,
    path: '/documents/review',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await expect(p.getByRole('progressbar')).toBeVisible();
    },
  },
  {
    name: 'review-all',
    signedIn: true,
    path: '/documents/review',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await p.getByRole('radio', { name: ar ? 'الكل' : 'All', exact: true }).click();
      await expect(p.getByRole('progressbar')).toBeVisible();
    },
  },
  {
    name: 'review-correct',
    signedIn: true,
    path: '/documents/review',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await p.getByRole('button', { name: ar ? 'صحِّح' : 'Correct', exact: true }).click();
      await expect(p.getByRole('heading', { name: ar ? 'صحّح هذه المعلومة' : 'Correct this fact', level: 2 })).toBeVisible();
    },
  },
  {
    name: 'review-issues',
    signedIn: true,
    path: '/documents/review?tab=issues',
    ready: (p) => expect(p.getByRole('heading', { level: 2, name: 'Two dates for the testing release' })).toBeVisible(),
  },
  {
    name: 'review-questions',
    signedIn: true,
    path: '/documents/review?tab=questions',
    ready: async (p, ar) => {
      await h1(p, 'Review', 'المراجعة', ar);
      await expect(p.getByText(/Annex A/).first()).toBeVisible();
    },
  },
  {
    name: 'plans-empty',
    signedIn: true,
    path: '/plans',
    prepare: confirmFacts,
    ready: async (p, ar) => {
      await h1(p, 'Charter and plans', 'الميثاق والخطط', ar);
      await expect(p.getByRole('button', { name: ar ? 'صُغ الخطط' : 'Draft the plans' }).first()).toBeVisible();
    },
  },
  {
    name: 'plans',
    signedIn: true,
    path: '/plans',
    prepare: planSet,
    ready: async (p, ar) => {
      await h1(p, 'Charter and plans', 'الميثاق والخطط', ar);
      await expect(p.locator('a[href="/plans/communication"]')).toBeVisible();
    },
  },
  {
    name: 'plan-approved',
    signedIn: true,
    path: '/plans/charter',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Charter', 'ميثاق المشروع');
    },
  },
  {
    name: 'plan-draft',
    signedIn: true,
    path: '/plans/scope',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Scope statement', 'بيان النطاق');
      await expect(p.getByRole('heading', { level: 2, name: ar ? 'الرأي الثاني' : 'Second opinion' })).toBeVisible();
    },
  },
  {
    name: 'plan-second-opinion',
    signedIn: true,
    path: '/plans/scope',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Scope statement', 'بيان النطاق');
      const panel = p.locator('#second-opinion');
      await expect(panel.getByRole('button', { name: ar ? /^قبول: / : /^Accept: / }).first()).toBeVisible();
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
    path: '/plans/schedule',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Schedule', 'الجدول الزمني');
      // Tables are tables on a desktop and a card per row on narrower screens.
      if ((p.viewportSize()?.width ?? 0) >= 1200) await expect(p.getByRole('table').first()).toBeVisible();
    },
  },
  {
    name: 'plan-matrix',
    signedIn: true,
    path: '/plans/responsibilities',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Responsibility matrix', 'مصفوفة المسؤوليات');
      if (!phoneSized(p)) await expect(p.getByRole('table', { name: ar ? 'المصفوفة' : 'Matrix' })).toBeVisible();
    },
  },
  {
    name: 'section-editor',
    signedIn: true,
    path: '/plans/scope',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Scope statement', 'بيان النطاق');
      const section = ar ? 'المُخرَجات ومعايير قبولها' : 'Deliverables and acceptance';
      await p.getByRole('button', { name: `${ar ? 'تحرير' : 'Edit'}: ${section}` }).click();
      await expect(p.getByRole('dialog', { name: `${ar ? 'حرّر' : 'Edit'} ${section}` })).toBeVisible();
    },
  },
  {
    name: 'matrix-editor',
    signedIn: true,
    path: '/plans/responsibilities',
    prepare: planSet,
    ready: async (p, ar) => {
      await planReadyAt(p, ar, 'Responsibility matrix', 'مصفوفة المسؤوليات');
      const section = ar ? 'المصفوفة' : 'Matrix';
      await p.getByRole('button', { name: `${ar ? 'تحرير' : 'Edit'}: ${section}` }).click();
      await expect(p.getByRole('dialog', { name: `${ar ? 'حرّر' : 'Edit'} ${section}` })).toBeVisible();
    },
  },
  {
    name: 'plan-export',
    signedIn: true,
    path: '/plans/charter',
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
    path: '/plans/kickoff',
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
    path: '/plans',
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
    path: '/overview',
    prepare: planSet,
    ready: async (p, ar) => {
      await todayReady(p, ar);
      await expect(p.getByText(ar ? 'أجب عن الرأي الثاني' : 'Answer the second opinion').first()).toBeVisible();
    },
  },
  {
    name: 'overview-prepared',
    signedIn: true,
    path: '/overview',
    prepare: async (request) => {
      await planSet(request);
      await briefPath(request, false);
      await briefPath(request, true);
    },
    ready: async (p, ar) => {
      await todayReady(p, ar);
      await scrollToTop(p, p.getByRole('heading', { name: ar ? 'أُعدّ لك' : 'Prepared for you' }));
    },
  },
  {
    name: 'overview-co-manager',
    signedIn: true,
    as: 'hana',
    path: '/overview',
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
    path: '/overview',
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
    path: '/stages',
    prepare: planSet,
    ready: async (p, ar) => {
      await h1(p, 'Stages', 'المراحل', ar);
      await expect(p.getByText(ar ? /من \S+ جاهزة/ : /of \d+ ready/).first()).toBeVisible();
    },
  },
  ...contractShots(),
];

// Deputy's reading has to exist before the review screens can be shot.
test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, '/');
  await ensureReading(page.request);
  await ctx.close();
});

for (const shot of SHOTS.filter((s) => !ONLY || ONLY.has(s.name))) {
  for (const [size, viewport] of Object.entries(SIZES)) {
    for (const locale of ['en', 'ar'] as const) {
      for (const appearance of ['light', 'dark'] as const) {
        if (shot.looks && !shot.looks.some(([l, a]) => l === locale && a === appearance)) continue;
        test(`${shot.name} ${size} ${locale} ${appearance}`, async ({ browser }) => {
          const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: appearance, hasTouch: size === 'phone', reducedMotion: 'reduce' });
          const page = await ctx.newPage();
          await presetLook(page, locale, appearance);
          if (shot.prepare) {
            await signInAs(page, USERS.layla.email, null);
            await shot.prepare(page.request);
          }
          let target = typeof shot.path === 'string' ? shot.path : null;
          if (typeof shot.path === 'function') {
            await signInAs(page, USERS.layla.email, null);
            target = await shot.path(page.request, locale === 'ar');
          }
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
