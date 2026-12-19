import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { trpc, USERS } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of step 3h-a's archive (docs/knowledge-and-archive.md sections 3 to 12),
 * on Qamar lab results app as its fixture and its knowledge play it, on Wednesday 10 March 2027: Files, a scan's page,
 * the user guide's pages, the add sheet, the full table, the archive check, the archiving sheet; then,
 * once a shot has archived QLR, an archived project's Today and Files, the restore sheet, Organisation →
 * Projects → Archived and Organisation → Settings with the keeping period. The project is made the first
 * time a shot needs it; the shots that archive it come last.
 */
export interface ArchiveShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as: keyof typeof USERS;
  project: (request: APIRequestContext) => Promise<string>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** QLR, played once, as Hana, its project manager, reads the project list. */
async function project(request: APIRequestContext): Promise<string> {
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  await moveDay(request, '2027-03-10');
  return ensureKnowledge(request);
}

type Item = { id: string; title: string; type: string; description: string | null };
const itemWith = async (request: APIRequestContext, title: string) => {
  const qlr = await project(request);
  const items = (await trpc<{ items: Item[] }>(request, 'archive.items', { projectId: qlr }, 'query')).items;
  return items.find((i) => i.title === title)!.id;
};

/** Archives QLR, as Hana, if it is not archived yet. */
async function archived(request: APIRequestContext): Promise<string> {
  const qlr = await project(request);
  const p = await trpc<{ archived: unknown }>(request, 'projects.get', { projectId: qlr }, 'query');
  if (!p.archived) await trpc(request, 'archive.archive', { projectId: qlr, note: 'CR-2’s signed copy is on its way from Qamar.' }, 'mutation');
  return qlr;
}

const sentence = (p: Page) => expect(p.getByRole('status').first()).toBeVisible();
/** A file's page once its first page's picture has loaded. */
const firstPage = async (p: Page, ar: boolean) => {
  const page = p.getByRole('img', { name: ar ? 'الصفحة 1' : 'Page 1' });
  await expect(page).toBeVisible();
  await page.evaluate(async (el) => {
    const img = el.querySelector('img');
    if (img && !img.complete) await new Promise((r) => img.addEventListener('load', r, { once: true }));
  });
};

export function archiveShots(): ArchiveShot[] {
  return [
    { name: 'archive-files', signedIn: true, as: 'hana', path: '/plan/documents', project, ready: sentence },
    { name: 'archive-files-by-stage', signedIn: true, as: 'hana', path: '/plan/documents', project, ready: async (p, ar) => {
      await p.getByRole('radio', { name: ar ? 'حسب المرحلة' : 'By stage' }).click();
      await sentence(p);
    } },
    { name: 'archive-file-scan', signedIn: true, as: 'hana', path: async (r) => `/plan/documents/${await itemWith(r, 'Acceptance certificate')}`, project, ready: firstPage },
    { name: 'archive-file-guide', signedIn: true, as: 'hana', path: async (r) => `/plan/documents/${await itemWith(r, 'User guide')}`, project, ready: firstPage },
    {
      name: 'archive-file-photo',
      signedIn: true,
      as: 'yousef',
      path: async (r) => `/plan/documents/${await itemWith(r, 'Go-live day')}`,
      project,
      ready: (p) => expect(p.getByRole('img', { name: 'The results screen at the first clinic on go-live day.' })).toBeVisible(),
    },
    {
      name: 'archive-add-sheet',
      signedIn: true,
      as: 'hana',
      path: '/plan/documents',
      project,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'إضافة ملف' : 'Add a file' }).first().click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
    { name: 'archive-table', signedIn: true, as: 'hana', path: '/plan/documents/all', project, ready: (p) => expect(p.getByRole('table').or(p.getByRole('grid')).first()).toBeVisible() },
    { name: 'archive-check', signedIn: true, as: 'hana', path: '/report/stages/archive', project, ready: sentence },
    {
      name: 'archive-sheet',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/archive',
      project,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'أرشفة المشروع' : 'Archive the project' }).first().click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
    // From here QLR is archived.
    { name: 'archived-today', signedIn: true, as: 'yousef', path: '/today', project: archived, ready: sentence },
    { name: 'archived-files', signedIn: true, as: 'omar', path: '/plan/documents', project: archived, ready: sentence },
    {
      name: 'archived-restore-sheet',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/archive',
      project: archived,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'استعادة المشروع' : 'Restore the project' }).click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
    { name: 'organisation-archived', signedIn: true, as: 'faris', path: '/organisation/projects?view=archived', project: archived, ready: (p) => expect(p.getByText(/QLR/).first()).toBeVisible() },
    { name: 'organisation-keeping-period', signedIn: true, as: 'faris', path: '/organisation/settings', project: archived, ready: (p, ar) => expect(p.getByText(ar ? 'مدة حفظ المشاريع المؤرشفة' : 'Keeping archived projects')).toBeVisible() },
  ];
}
