import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { confirmRegisters, DEMO, startRegisters, trpc, USERS } from './helpers';
import { ensureKnowledge, GUIDE, L1, L2, orgLessonIds } from './knowledge-fixture';

/**
 * The screenshot matrix's shots of step 3h-b's lessons across the organisation and the Library
 * (docs/knowledge-and-archive.md sections 3 and 13 to 15), on Qamar lab results app as its fixture and
 * its knowledge leave it on Wednesday 10 March 2027, with the Qamar patient portal's registers confirmed
 * so lessons are offered to it: Knowledge's Lessons as Lina Farouk reads them, a lesson's page, the
 * Library, an item and the add form as Hana Aziz has them, Plan → Decisions and lessons → Lessons on
 * QLR with "Who may learn from it?", and on the Qamar patient portal From other projects and Today's
 * card. QLR and its knowledge are played the first time a shot needs them, after Knowledge with no
 * lesson shared yet. Then the states the review asked for: no lesson matching the filters, each Library
 * kind's list, the guide marked still right, From other projects with none (QLR) and with answers, the
 * new risk's sheet naming earlier lessons, the draft risk "Make it a risk" made, and a team member's
 * Today without the card.
 */
export interface KnowledgeShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as: keyof typeof USERS;
  prepare?: (request: APIRequestContext) => Promise<void>;
  project?: (request: APIRequestContext) => Promise<string>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** Brings a part of the page to the middle of the screen, so the shot shows it whole where it fits. */
async function toCentre(page: Page, id: string) {
  const target = page.getByTestId(id).first();
  await expect(target).toBeVisible();
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
}

const qlr = (request: APIRequestContext) => ensureKnowledge(request);

/** QLR with its knowledge, and the Qamar patient portal's registers confirmed, as its project manager does. */
async function offered(request: APIRequestContext): Promise<void> {
  await ensureKnowledge(request);
  const back = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  expect(back.ok()).toBe(true);
  await startRegisters(request);
  await confirmRegisters(request, ['risks', 'assumptions', 'dependencies']);
}

async function lessonPath(request: APIRequestContext): Promise<string> {
  await ensureKnowledge(request);
  return `/knowledge/lessons/${(await orgLessonIds(request)).get(L1)!}`;
}

async function guidePath(request: APIRequestContext): Promise<string> {
  await ensureKnowledge(request);
  const library = await trpc<{ items: { id: string; title: string }[] }>(request, 'knowledge.library', undefined, 'query');
  return `/knowledge/library/${library.items.find((i) => i.title === GUIDE)!.id}`;
}

type Offers = { offers: { lessonId: string; title: string; answer: string | null; riskId: string | null }[] };

/** The Qamar patient portal's offers answered as journey H14 answers them: L1 made a risk, L2 not for this project. Once. */
async function answered(request: APIRequestContext): Promise<void> {
  await offered(request);
  const now = await trpc<Offers>(request, 'lessons.offers', { projectId: DEMO.project }, 'query');
  const l1 = now.offers.find((o) => o.title === L1);
  const l2 = now.offers.find((o) => o.title === L2);
  if (l1 && !l1.answer) await trpc(request, 'lessons.makeRisk', { projectId: DEMO.project, lessonId: l1.lessonId }, 'mutation');
  if (l2 && !l2.answer) await trpc(request, 'lessons.answer', { projectId: DEMO.project, lessonId: l2.lessonId, answer: 'not_relevant' }, 'mutation');
}

/** The draft risk "Make it a risk" made from L1 on the Qamar patient portal, opened in its sheet. */
async function madeRiskPath(request: APIRequestContext): Promise<string> {
  await answered(request);
  const now = await trpc<Offers>(request, 'lessons.offers', { projectId: DEMO.project }, 'query');
  return `/plan/risks?entry=${now.offers.find((o) => o.title === L1)!.riskId!}`;
}

/** The guide due for a check, marked still right by Hana, its keeper, once. */
async function checkedGuidePath(request: APIRequestContext): Promise<string> {
  const path = await guidePath(request);
  const id = path.split('/').pop()!;
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  expect(signedIn.ok()).toBe(true);
  const { item } = await trpc<{ item: { version: number; due: boolean } }>(request, 'knowledge.item', { id }, 'query');
  if (item.due) await trpc(request, 'knowledge.stillRight', { id, version: item.version }, 'mutation');
  return path;
}

/** Knowledge → Library with one kind chosen, its list brought into view. */
function libraryKind(kind: 'guide' | 'term' | 'contact' | 'client_question' | 'template_file', en: string, ar: string): KnowledgeShot {
  return {
    name: `knowledge-library-${kind.replace('_', '-')}`,
    signedIn: true,
    as: 'hana',
    path: `/knowledge?view=library&kind=${kind}`,
    prepare: async (r) => void (await ensureKnowledge(r)),
    ready: async (p, isAr) => {
      const heading = p.getByRole('heading', { level: 2, name: isAr ? ar : en });
      await expect(heading).toBeVisible();
      await heading.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    },
  };
}

async function l1Entry(request: APIRequestContext): Promise<string> {
  const project = await ensureKnowledge(request);
  const lessons = await trpc<{ entries: { id: string; title: string }[] }>(request, 'registers.entries', { projectId: project, view: 'lessons' }, 'query');
  return `/plan/decisions?view=lessons&entry=${lessons.entries.find((e) => e.title === L1)!.id}`;
}

export function knowledgeShots(): KnowledgeShot[] {
  return [
    // Before any project shares a lesson: Knowledge says none is shared yet and how one comes to be. First, before QLR's knowledge is played.
    { name: 'knowledge-empty', signedIn: true, as: 'lina', path: '/knowledge', ready: (p, ar) => expect(p.getByText(ar ? 'لم يُشارَك أي درس مع المؤسسة بعد.' : 'No lesson shared with the organisation yet.')).toBeVisible() },
    { name: 'knowledge-lessons', signedIn: true, as: 'lina', path: '/knowledge', prepare: async (r) => void (await ensureKnowledge(r)), ready: (p) => expect(p.getByTestId('knowledge-sentence')).toBeVisible() },
    {
      name: 'knowledge-filter-none',
      signedIn: true,
      as: 'lina',
      path: '/knowledge',
      prepare: async (r) => void (await ensureKnowledge(r)),
      ready: async (p, ar) => {
        const field = p.getByRole('textbox', { name: ar ? 'بحث' : 'Search' }).last();
        await field.fill('zebra crossing');
        await field.press('Enter');
        await expect(p.getByTestId('knowledge-filtered')).toHaveText(ar ? 'لا يطابق أي درس.' : 'No lesson matches.');
        await p.getByTestId('knowledge-filtered').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    { name: 'knowledge-lesson', signedIn: true, as: 'lina', path: lessonPath, ready: (p) => expect(p.getByTestId('lesson-source-closed')).toBeVisible() },
    { name: 'knowledge-library', signedIn: true, as: 'hana', path: '/knowledge?view=library', prepare: async (r) => void (await ensureKnowledge(r)), ready: (p) => expect(p.getByTestId('library-sentence')).toBeVisible() },
    { name: 'knowledge-library-item', signedIn: true, as: 'hana', path: guidePath, ready: (p) => expect(p.getByTestId('item-answer')).toBeVisible() },
    {
      name: 'knowledge-library-new',
      signedIn: true,
      as: 'hana',
      path: '/knowledge/library/new?kind=contact',
      prepare: async (r) => void (await ensureKnowledge(r)),
      ready: (p, ar) => expect(p.getByRole('heading', { level: 1, name: ar ? 'إضافة جهة اتصال' : 'Add a contact' })).toBeVisible(),
    },
    libraryKind('guide', 'Guides', 'الأدلة'),
    libraryKind('term', 'Terms', 'المصطلحات'),
    libraryKind('contact', 'Contacts', 'جهات الاتصال'),
    libraryKind('client_question', 'Client questions', 'أسئلة العملاء'),
    libraryKind('template_file', 'Template files', 'ملفات القوالب'),
    // After the shots of the guide due for a check: Hana marks it still right.
    {
      name: 'knowledge-library-checked',
      signedIn: true,
      as: 'hana',
      path: checkedGuidePath,
      ready: (p, ar) => expect(p.getByText(ar ? /^تُحقّق منه في / : /^Checked on /)).toBeVisible(),
    },
    {
      name: 'lessons-from-others-none',
      signedIn: true,
      as: 'hana',
      project: qlr,
      path: '/plan/decisions?view=from-others',
      ready: (p, ar) => expect(p.getByTestId('offers-sentence')).toHaveText(ar ? 'لا يناسب هذا المشروع أي درس من مشاريع أخرى بعد.' : 'No lesson from other projects fits this one yet.'),
    },
    {
      name: 'lessons-register-scope',
      signedIn: true,
      as: 'hana',
      project: qlr,
      path: '/plan/decisions?view=lessons',
      ready: (p, ar) => expect(p.getByText(ar ? 'مشارَك مع المؤسسة' : 'Shared with the organisation').first()).toBeVisible(),
    },
    {
      name: 'lesson-scope-sheet',
      signedIn: true,
      as: 'hana',
      project: qlr,
      path: l1Entry,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'تغيير مَن يستفيد منه' : 'Change who may learn from it' }).click();
        await expect(p.getByTestId('scope-preview')).toBeVisible();
      },
    },
    {
      name: 'lessons-from-others',
      signedIn: true,
      as: 'layla',
      prepare: offered,
      path: '/plan/decisions?view=from-others',
      project: async () => DEMO.project,
      ready: (p) => expect(p.getByTestId('offers-sentence')).toBeVisible(),
    },
    { name: 'today-lesson-offer', signedIn: true, as: 'layla', prepare: offered, path: '/today', project: async () => DEMO.project, ready: (p) => toCentre(p, 'lesson-offer') },
    {
      name: 'risk-earlier-lessons',
      signedIn: true,
      as: 'layla',
      prepare: offered,
      path: '/plan/risks',
      project: async () => DEMO.project,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'إضافة خطر' : 'Add a risk' }).first().click();
        const form = p.getByRole('dialog');
        await form.getByRole('textbox').first().fill('Hosting approval may come late');
        await expect(form.getByTestId('earlier-lessons')).toBeVisible({ timeout: 15_000 });
      },
    },
    // A team member's Today: lessons are offered to the managers only, so Yousef has no card.
    {
      name: 'today-no-offer',
      signedIn: true,
      as: 'yousef',
      prepare: offered,
      path: '/today',
      project: async () => DEMO.project,
      ready: async (p) => {
        await expect(p.getByRole('heading', { level: 1 }).first()).toBeVisible();
        await expect(p.getByTestId('lesson-offer')).toHaveCount(0);
      },
    },
  ];
}

/**
 * The offers answered, as journey H14 answers them: L1 made a risk, L2 not for this project. Taken
 * after Ask's shots too (screenshots.spec.ts), since Ask's search would find the risk made from L1.
 */
export function answeredOfferShots(): KnowledgeShot[] {
  return [
    {
      name: 'lessons-from-others-answered',
      signedIn: true,
      as: 'layla',
      prepare: answered,
      path: '/plan/decisions?view=from-others',
      project: async () => DEMO.project,
      ready: (p) => expect(p.getByTestId('lesson-offer').first()).toBeVisible(),
    },
    {
      name: 'lesson-made-risk',
      signedIn: true,
      as: 'layla',
      path: madeRiskPath,
      project: async () => DEMO.project,
      ready: (p) => expect(p.getByRole('dialog').getByTestId('risk-origin')).toBeVisible(),
    },
  ];
}
