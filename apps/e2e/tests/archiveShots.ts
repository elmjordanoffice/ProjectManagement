import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, trpc, USERS } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';
import { moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of step 3h-a's archive (docs/knowledge-and-archive.md sections 3 to 12),
 * on Qamar lab results app as its fixture and its knowledge play it, on Wednesday 10 March 2027: Files in each
 * grouping and with its filters open, a scan's page with its "⋯" menu and its lifecycle, tags and sharing
 * sheets, the user guide's pages, the add sheet, the full table, the archive check, the archiving sheet
 * empty and with a reason typed; then the states later shots build on, in order: the gap answered with a
 * reason, a workbook kept from its task (no preview), the guide's second version and, with CR-2's signed
 * copy attached, every check in place. Once a shot has archived QLR: an archived project's Today, Files and
 * a register, the restore sheet with a guest switched on, the sponsor's home with its Archived row, an
 * export made, Organisation → Projects → Archived and Organisation → Settings with the keeping period; last,
 * with a year's keeping period passed, the project past it, the delete confirmation and the deletion asked
 * for. The project is made the first time a shot needs it; each shot leaves what the next ones expect.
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

/**
 * QLR with Layla Haddad as its co-manager, once: Hana invites her and she accepts, as the People page's
 * invitation does. QLR's own fixture has no co-manager; this adds one so her view of the check is pictured.
 */
async function coManaged(request: APIRequestContext): Promise<string> {
  const qlr = await project(request);
  const people = await trpc<{ parties: { people: { name: string }[] }[] }>(request, 'projects.people', { projectId: qlr }, 'query');
  if (!people.parties.some((pa) => pa.people.some((pe) => pe.name === USERS.layla.name))) {
    const { id } = await trpc<{ id: string }>(request, 'invitations.create', { email: USERS.layla.email, orgRole: 'member', projectId: qlr, projectRole: 'co_manager' }, 'mutation');
    await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
    await trpc(request, 'invitations.accept', { id }, 'mutation');
  }
  return qlr;
}

/** The gap CR-2's signed copy leaves, answered with a reason, once. */
async function answered(request: APIRequestContext): Promise<string> {
  const qlr = await project(request);
  const check = await trpc<{ lines: { check: string; state: string }[] }>(request, 'archive.check', { projectId: qlr }, 'query');
  if (check.lines.some((l) => l.check === 'signed_copy_missing' && l.state === 'gap')) {
    await trpc(request, 'archive.dismissCheck', { projectId: qlr, check: 'signed_copy_missing', reason: 'Qamar is posting the signed copy; it is filed on arrival.' }, 'mutation');
  }
  return qlr;
}

/** "Test report.xlsx", kept in the archive from its task once, which has no preview. */
async function keptWorkbook(request: APIRequestContext): Promise<string> {
  const qlr = await project(request);
  const items = (await trpc<{ items: (Item & { fileName: string | null })[] }>(request, 'archive.items', { projectId: qlr }, 'query')).items;
  const kept = items.find((i) => i.type === 'file' && i.title === 'Test report');
  if (kept) return kept.id;
  const attachment = items.find((i) => i.type === 'task_file' && i.fileName === 'Test report.xlsx')!;
  await trpc(
    request,
    'archive.keepTaskFile',
    { attachmentId: attachment.id, kind: 'deliverable', title: 'Test report', lifecycle: 'received', description: 'Clinic staff test results.', tags: [], roles: ['team'] },
    'mutation',
  );
  const again = (await trpc<{ items: Item[] }>(request, 'archive.items', { projectId: qlr }, 'query')).items;
  return again.find((i) => i.type === 'file' && i.title === 'Test report')!.id;
}

/** QLR archived, with a keeping period of one year that the day, moved to June 2028, has passed. Faris, an owner, sets it. */
async function pastKeeping(request: APIRequestContext): Promise<string> {
  const qlr = await archived(request);
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.faris.email } });
  await trpc(request, 'retention.setYears', { years: 1 }, 'mutation');
  await moveDay(request, '2028-06-01');
  return qlr;
}

const FIXTURES = new URL('../fixtures/archive/', import.meta.url).pathname;

/** Adds a file to QLR's archive through the same route the add sheet posts to. */
async function upload(request: APIRequestContext, qlr: string, file: string, fields: Record<string, string>) {
  const res = await request.post(`/api/projects/${qlr}/archive`, {
    headers: { 'x-almodeer-org': DEMO.org },
    multipart: {
      file: { name: file.replace(/^qlr-/, ''), mimeType: 'application/pdf', buffer: readFileSync(`${FIXTURES}${file}`) },
      tags: '[]',
      roles: JSON.stringify(['team', 'sponsor']),
      parties: '[]',
      ...fields,
    },
  });
  expect(res.ok(), `upload ${file}: ${res.status()}`).toBe(true);
  return ((await res.json()) as { id: string }).id;
}

/** The user guide's second version, added once: its page shows the track of versions. */
async function guideVersion2(request: APIRequestContext): Promise<string> {
  const qlr = await project(request);
  const items = (await trpc<{ items: (Item & { versions: number | null; version: number | null })[] }>(request, 'archive.items', { projectId: qlr }, 'query')).items;
  const guides = items.filter((i) => i.type === 'file' && i.title === 'User guide');
  const second = guides.find((g) => g.version === 2);
  const id = second?.id ?? (await upload(request, qlr, 'qlr-user-guide-v2.pdf', { kind: 'deliverable', title: 'User guide', lifecycle: 'approved', supersedes: guides[0]!.id }));
  // The worker draws its pages a moment after it is added.
  type File = { links: { pages: string[] } | null };
  await expect.poll(async () => (await trpc<File>(request, 'archive.file', { id }, 'query')).links?.pages.length ?? 0, { timeout: 60_000 }).toBeGreaterThan(0);
  return id;
}

/** CR-2's signed copy, attached once, which closes the last gap: every check is in place. */
async function allMet(request: APIRequestContext): Promise<string> {
  const qlr = await project(request);
  const check = await trpc<{ summary: { gaps: number }; lines: { check: string; items: { id: string }[] }[] }>(request, 'archive.check', { projectId: qlr }, 'query');
  const line = check.lines.find((l) => l.check === 'signed_copy_missing');
  if (line && line.items.length > 0) {
    await upload(request, qlr, 'qlr-cr2-signed-scan.pdf', {
      kind: 'signed_copy',
      title: 'CR-2 signed',
      lifecycle: 'signed',
      description: 'CR-2, Add a results history screen, signed by both parties.',
      signedCopyOf: line.items[0]!.id,
    });
  }
  return qlr;
}

/** An export of QLR's archive in English, made once and ready. */
async function exported(request: APIRequestContext): Promise<string> {
  const qlr = await archived(request);
  type Exports = { exports: { state: string }[] };
  const list = await trpc<Exports>(request, 'archive.exports', { projectId: qlr }, 'query');
  if (list.exports.length === 0) await trpc(request, 'archive.requestExport', { projectId: qlr, language: 'en' }, 'mutation');
  await expect.poll(async () => (await trpc<Exports>(request, 'archive.exports', { projectId: qlr }, 'query')).exports[0]?.state, { timeout: 60_000 }).toBe('ready');
  return qlr;
}

const sentence = (p: Page) => expect(p.getByRole('status').first()).toBeVisible();
/** A file's "⋯" menu, opened from the page's header, or on a phone from the bar at its foot. */
const fileMenu = async (p: Page, ar: boolean) => {
  await firstPage(p, ar);
  await p.getByRole('button', { name: ar ? 'المزيد' : 'More', exact: true }).click();
  // A menu beside the button, or on a phone a sheet from the foot.
  await expect(p.getByRole('menuitem').first()).toBeVisible();
};
const fileSheet = (en: string, arabic: string) => async (p: Page, ar: boolean) => {
  await fileMenu(p, ar);
  await p.getByRole('menuitem', { name: ar ? arabic : en }).click();
  await expect(p.getByRole('dialog')).toBeVisible();
};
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
    { name: 'archive-files-by-kind', signedIn: true, as: 'hana', path: '/plan/documents', project, ready: async (p, ar) => {
      await p.getByRole('radio', { name: ar ? 'حسب النوع' : 'By kind' }).click();
      await sentence(p);
    } },
    { name: 'archive-files-by-month', signedIn: true, as: 'hana', path: '/plan/documents', project, ready: async (p, ar) => {
      await p.getByRole('radio', { name: ar ? 'حسب الشهر' : 'By month' }).click();
      await sentence(p);
    } },
    // The filters open: on a phone under their button, elsewhere always in view, with a word typed.
    { name: 'archive-files-filter', signedIn: true, as: 'hana', path: '/plan/documents', project, ready: async (p, ar) => {
      if ((p.viewportSize()?.width ?? 0) < 600) await p.getByRole('button', { name: ar ? 'تصفية الملفات' : 'Filter the files' }).tap();
      await p.getByRole('searchbox', { name: ar ? 'كلمات' : 'Words' }).fill('certificate');
      await sentence(p);
    } },
    { name: 'archive-file-scan', signedIn: true, as: 'hana', path: async (r) => `/plan/documents/${await itemWith(r, 'Acceptance certificate')}`, project, ready: firstPage },
    { name: 'archive-file-menu', signedIn: true, as: 'hana', path: async (r) => `/plan/documents/${await itemWith(r, 'Acceptance certificate')}`, project, ready: fileMenu },
    { name: 'archive-file-lifecycle-sheet', signedIn: true, as: 'hana', path: async (r) => `/plan/documents/${await itemWith(r, 'Acceptance certificate')}`, project, ready: fileSheet('Set the lifecycle', 'تحديد الحالة') },
    { name: 'archive-file-tags-sheet', signedIn: true, as: 'hana', path: async (r) => `/plan/documents/${await itemWith(r, 'Acceptance certificate')}`, project, ready: fileSheet('Tags', 'الوسوم') },
    { name: 'archive-file-sharing-sheet', signedIn: true, as: 'hana', path: async (r) => `/plan/documents/${await itemWith(r, 'Acceptance certificate')}`, project, ready: fileSheet('Sharing', 'المشاركة') },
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
    // A table on a tablet and a computer; a phone stacks each item in a list.
    { name: 'archive-table', signedIn: true, as: 'hana', path: '/plan/documents/all', project, ready: (p, ar) => expect(p.getByRole('table').or(p.getByRole('list', { name: ar ? 'كل ما في الأرشيف' : 'Every item in the archive' })).first()).toBeVisible() },
    { name: 'archive-check', signedIn: true, as: 'hana', path: '/report/stages/archive', project, ready: sentence },
    // The co-manager's view: the same check, with no Archive button and the reason why.
    {
      name: 'archive-check-co-manager',
      signedIn: true,
      as: 'layla',
      path: '/report/stages/archive',
      project: coManaged,
      ready: async (p, ar) => {
        await expect(p.getByText(ar ? 'مدير المشروع وحده يؤرشف المشروع.' : 'Only the project manager archives the project.')).toBeVisible();
        await expect(p.getByRole('button', { name: ar ? 'أرشفة المشروع' : 'Archive the project' })).toHaveCount(0);
      },
    },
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
    // The reason typed, so "Archive" is enabled.
    {
      name: 'archive-sheet-reason',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/archive',
      project,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'أرشفة المشروع' : 'Archive the project' }).first().click();
        const sheet = p.getByRole('dialog');
        await sheet.getByRole('textbox').first().fill(ar ? 'النسخة الموقَّعة من CR-2 في الطريق من قمر.' : 'CR-2’s signed copy is on its way from Qamar.');
        await expect(sheet.getByRole('button', { name: ar ? 'أرشفة' : 'Archive', exact: true })).toBeEnabled();
      },
    },
    // From here the gap is answered with a reason.
    { name: 'archive-check-answered', signedIn: true, as: 'hana', path: '/report/stages/archive', project: answered, ready: sentence },
    // A workbook kept from its task: there is no preview, and the page says to download it.
    { name: 'archive-file-no-preview', signedIn: true, as: 'hana', path: async (r) => `/plan/documents/${await keptWorkbook(r)}`, project, ready: sentence },
    // The user guide's second version, with the track of its versions.
    {
      name: 'archive-file-versions',
      signedIn: true,
      as: 'hana',
      path: async (r) => `/plan/documents/${await guideVersion2(r)}`,
      project,
      // The track of versions sits under the pages: scrolled into view.
      ready: async (p, ar) => {
        await firstPage(p, ar);
        const track = p.getByRole('heading', { name: ar ? 'النسخ' : 'Versions', exact: true });
        await expect(track).toBeVisible();
        await track.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    // From here CR-2's signed copy is in the archive, and every check is in place.
    { name: 'archive-check-met', signedIn: true, as: 'hana', path: '/report/stages/archive', project: allMet, ready: (p, ar) => expect(p.getByRole('status').filter({ hasText: ar ? /اكتملت الفحوص كلها/ : /All 10 checks are in place/ })).toBeVisible() },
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
    {
      name: 'archived-restore-sheet-switch',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/archive',
      project: archived,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'استعادة المشروع' : 'Restore the project' }).click();
        const sheet = p.getByRole('dialog');
        await sheet.getByRole('switch').first().click();
        await expect(sheet.getByRole('switch').first()).toBeChecked();
      },
    },
    // A register of an archived project: read, with nothing that writes.
    { name: 'archived-register', signedIn: true, as: 'hana', path: '/plan/risks', project: archived, ready: (p, ar) => expect(p.getByText(ar ? 'للقراءة فقط.' : 'Read-only.').first()).toBeVisible() },
    // The sponsor's home, with QLR under its own "Archived" row, opened.
    {
      name: 'archived-sponsor-home',
      signedIn: true,
      as: 'omar',
      path: '/sponsor',
      project: archived,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? /^المؤرشفة \(/ : /^Archived \(/ }).click();
        await expect(p.getByText('Qamar lab results app').first()).toBeVisible();
      },
    },
    // The export panel with an export made and ready to download.
    {
      name: 'archived-export-ready',
      signedIn: true,
      as: 'hana',
      path: '/plan/documents',
      project: exported,
      ready: async (p, ar) => {
        const made = p.getByText(ar ? /أُعدّ في/ : /made on/).first();
        await expect(made).toBeVisible();
        await made.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    { name: 'organisation-archived', signedIn: true, as: 'faris', path: '/organisation/projects?view=archived', project: archived, ready: (p) => expect(p.getByText(/QLR/).first()).toBeVisible() },
    {
      name: 'organisation-keeping-period',
      signedIn: true,
      as: 'faris',
      path: '/organisation/settings',
      project: archived,
      // The card is below the fold: scrolled into view.
      ready: async (p, ar) => {
        const title = p.getByText(ar ? 'مدة حفظ المشاريع المؤرشفة' : 'Keeping archived projects');
        await expect(title).toBeVisible();
        await title.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      },
    },
    // From here the keeping period is a year, and the day is 1 June 2028, past it.
    { name: 'organisation-archived-past', signedIn: true, as: 'faris', path: '/organisation/projects?view=archived', project: pastKeeping, ready: (p, ar) => expect(p.getByText(ar ? 'تجاوز مدة الحفظ' : 'Past the keeping period').first()).toBeVisible() },
    {
      name: 'organisation-delete-sheet',
      signedIn: true,
      as: 'faris',
      path: '/organisation/projects?view=archived',
      project: pastKeeping,
      ready: async (p, ar) => {
        await p.getByRole('button', { name: ar ? 'حذف هذا المشروع نهائيًا' : 'Delete this project for good' }).click();
        await expect(p.getByRole('dialog')).toBeVisible();
      },
    },
    {
      name: 'organisation-deletion-requested',
      signedIn: true,
      as: 'faris',
      path: '/organisation/projects?view=archived',
      project: async (r) => {
        const qlr = await pastKeeping(r);
        const list = await trpc<{ projects: { id: string; code: string; deletion: unknown }[] }>(r, 'retention.archived', undefined, 'query');
        const row = list.projects.find((x) => x.id === qlr)!;
        if (!row.deletion) await trpc(r, 'retention.requestDeletion', { projectId: qlr, code: row.code, note: 'The contract’s keeping period has ended.' }, 'mutation');
        return qlr;
      },
      ready: (p, ar) => expect(p.getByRole('button', { name: ar ? 'إلغاء الحذف' : 'Cancel the deletion' })).toBeVisible(),
    },
  ];
}
