import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { confirmRegisters, DEMO, startRegisters, trpc, USERS } from './helpers';
import { ensureKnowledge, GUIDE, L1, orgLessonIds } from './knowledge-fixture';

/**
 * The screenshot matrix's shots of step 3h-b's lessons across the organisation and the Library
 * (docs/knowledge-and-archive.md sections 3 and 13 to 15), on Qamar lab results app as its fixture and
 * its knowledge leave it on Wednesday 10 March 2027, with the Qamar patient portal's registers confirmed
 * so lessons are offered to it: Knowledge's Lessons as Lina Farouk reads them, a lesson's page, the
 * Library, an item and the add form as Hana Aziz has them, Plan → Decisions and lessons → Lessons on
 * QLR with "Who may learn from it?", and on the Qamar patient portal From other projects and Today's
 * card. QLR and its knowledge are played the first time a shot needs them.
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

async function l1Entry(request: APIRequestContext): Promise<string> {
  const project = await ensureKnowledge(request);
  const lessons = await trpc<{ entries: { id: string; title: string }[] }>(request, 'registers.entries', { projectId: project, view: 'lessons' }, 'query');
  return `/plan/decisions?view=lessons&entry=${lessons.entries.find((e) => e.title === L1)!.id}`;
}

export function knowledgeShots(): KnowledgeShot[] {
  return [
    { name: 'knowledge-lessons', signedIn: true, as: 'lina', path: '/knowledge', prepare: async (r) => void (await ensureKnowledge(r)), ready: (p) => expect(p.getByTestId('knowledge-sentence')).toBeVisible() },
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
  ];
}
