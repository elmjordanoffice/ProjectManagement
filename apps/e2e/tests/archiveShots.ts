import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { archivePageWords, documentsPageWords, filePageWords, frameWords, interpolate, organisationPageWords, paperWords, portfolioPageWords } from '@almodeer/i18n';
import { DEMO, drawn, projectButton, tile, trpc, USERS, whole } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';
import { show, shownBy } from './plan-pages';
import { forms, like, localeOf, tableOf, toTop, wordsOf } from './shot-page';
import { dayIs } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of step 3h-a's archive (docs/knowledge-and-archive.md sections 3 to 12),
 * on Qamar lab results app as its fixture and its knowledge play it, on Wednesday 10 March 2027: Documents in
 * each order, narrowed, searched and as a list; a scan's page with what stands behind its three dots and its
 * state, tags and readers being changed; the user guide's pages, a photo, and a file being added; the archive
 * check, and the project being archived with something open, then with the reason typed; then the states later
 * shots build on, in order: the gap answered with a reason, a workbook kept from its task (which can't be shown
 * here), the guide's second version and, with CR-2's signed copy attached, every check in place, as its project
 * manager and as a co-manager. Once a shot has archived QLR: an archived project's Today, Documents and a
 * register, restoring it, then with a guest ticked, the sponsor's home and the project under Finished in the
 * projects' menu, an export made, Projects → Archived and the organisation's settings with the keeping period;
 * last, with a year's keeping period passed, the project past it, its deletion being asked for, and asked for.
 * The project is made the first time a shot needs it; each shot leaves what the next ones expect.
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
  await dayIs(request, '2027-03-10');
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
  await dayIs(request, '2028-06-01');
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

const main = (p: Page) => p.getByRole('main');

/** Documents, whole, with the first of its files, or with what the shot asks of the page. */
const documents = (shows?: (p: Page, ar: boolean) => Promise<void>) => async (p: Page, ar: boolean) => {
  await whole(p, wordsOf(ar).m.nav.documents);
  await expect(main(p).getByRole('listitem').getByRole('link').first()).toBeVisible();
  await shows?.(p, ar);
};
/** Its files in another order: a button of its own, or on a phone in the sheet that says what is shown. */
const inOrder = (order: 'kind' | 'stage' | 'new', shows: (w: ReturnType<typeof documentsPageWords>) => string | null) =>
  documents(async (p, ar) => {
    const w = documentsPageWords(localeOf(ar));
    if (await shownBy(p).count()) await show(p, w.order[order]);
    else {
      const button = main(p).getByRole('group', { name: w.order.label }).getByRole('button', { name: w.order[order], exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
    }
    const shelf = shows(w);
    const files = shelf === null ? main(p) : main(p).getByRole('region', { name: shelf });
    await expect(files.getByRole('listitem').first()).toBeVisible();
    await toTop(shelf === null ? main(p).getByRole('searchbox', { name: w.find.label }) : files);
  });

/** A file's own page once its first page's picture has loaded. */
const firstPage = async (p: Page, ar: boolean) => {
  const w = filePageWords(localeOf(ar));
  const page = main(p).getByRole('img', { name: like(w.page) }).or(main(p).getByRole('img', { name: like(w.scanned) })).first();
  await expect(page).toBeVisible();
  await page.evaluate(async (el) => {
    const img = el.querySelector('img');
    if (img && !img.complete) await new Promise((r) => img.addEventListener('load', r, { once: true }));
  });
};
/** What stands behind the three dots of a page. */
async function dots(p: Page, ar: boolean): Promise<void> {
  await main(p).getByRole('button', { name: paperWords(localeOf(ar)).more, exact: true }).click();
  await expect(p.getByRole('menuitem').first()).toBeVisible();
}
const fileMenu = async (p: Page, ar: boolean) => {
  await firstPage(p, ar);
  await dots(p, ar);
};
async function opened(p: Page, title: string | RegExp): Promise<Locator> {
  const panel = p.getByRole('dialog', { name: title });
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId('loading')).toHaveCount(0);
  return panel;
}

/** The archive check, whole, with how many of its checks are in place. */
const check = async (p: Page, ar: boolean) => {
  const w = archivePageWords(localeOf(ar));
  await whole(p, w.name);
  await expect(main(p).getByText(like(w.counted))).toBeVisible();
};
/** Archiving it with something still open, which asks why. */
async function archiving(p: Page, ar: boolean): Promise<Locator> {
  const w = archivePageWords(localeOf(ar));
  await check(p, ar);
  await main(p).getByRole('button', { name: forms(w.archiveOpen) }).click();
  const panel = await opened(p, w.close.title);
  await expect(panel.getByRole('textbox', { name: forms(w.close.label) })).toBeVisible();
  return panel;
}
/** Restoring it, with whoever lost their access when it was archived. */
async function restoring(p: Page, ar: boolean): Promise<Locator> {
  const { name, restore } = archivePageWords(localeOf(ar));
  await whole(p, name);
  await main(p).getByRole('button', { name: restore.go, exact: true }).click();
  const panel = await opened(p, restore.title);
  await expect(panel.getByRole('checkbox').first()).toBeVisible();
  return panel;
}

/** That the page says its project is archived, over whatever it shows. */
const readOnly = (p: Page, ar: boolean) => expect(p.getByText(drawn(wordsOf(ar).m.archive.archiving.bannerReadOnly)).first()).toBeVisible();
/** The archived projects of the organisation. */
const kept = async (p: Page, ar: boolean) => {
  await whole(p, portfolioPageWords(localeOf(ar)).title);
  await expect(main(p).getByRole('button', { name: /Qamar lab results app/ }).first()).toBeVisible();
};
/** What can be done with one of them. */
async function keptOne(p: Page, ar: boolean): Promise<Locator> {
  await kept(p, ar);
  await main(p).getByRole('button', { name: /Qamar lab results app/ }).first().click();
  return opened(p, /Qamar lab results app/);
}

const CERTIFICATE = async (r: APIRequestContext) => `/plan/documents/${await itemWith(r, 'Acceptance certificate')}`;

export function archiveShots(): ArchiveShot[] {
  return [
    { name: 'archive-files', signedIn: true, as: 'hana', path: '/plan/documents', project, ready: documents() },
    { name: 'archive-files-by-stage', signedIn: true, as: 'hana', path: '/plan/documents', project, ready: inOrder('stage', (w) => w.stages.planning) },
    { name: 'archive-files-by-kind', signedIn: true, as: 'hana', path: '/plan/documents', project, ready: inOrder('kind', (w) => w.kinds.plans) },
    { name: 'archive-files-newest', signedIn: true, as: 'hana', path: '/plan/documents', project, ready: inOrder('new', () => null) },
    {
      // What the files can be narrowed by: from its own button, or on a phone from the sheet that says what is shown.
      name: 'archive-files-filter',
      signedIn: true,
      as: 'hana',
      path: '/plan/documents',
      project,
      ready: documents(async (p, ar) => {
        const { filter } = documentsPageWords(localeOf(ar));
        const phone = (await shownBy(p).count()) > 0;
        if (phone) await shownBy(p).click();
        await (phone ? p.getByRole('dialog') : main(p)).getByRole('button', { name: filter.open, exact: true }).click();
        const panel = await opened(p, filter.open);
        await expect(panel.getByRole('radiogroup', { name: filter.state })).toBeVisible();
      }),
    },
    {
      // A word typed: the files that have it in their names, and the places in the contract that say it.
      name: 'archive-files-found',
      signedIn: true,
      as: 'hana',
      path: '/plan/documents',
      project,
      ready: documents(async (p, ar) => {
        const { find, found } = documentsPageWords(localeOf(ar));
        const field = main(p).getByRole('searchbox', { name: find.label });
        await field.fill('certificate');
        const named = main(p).getByRole('heading', { name: forms(found.named) });
        await expect(named).toBeVisible();
        await toTop(field);
      }),
    },
    { name: 'archive-file-scan', signedIn: true, as: 'hana', path: CERTIFICATE, project, ready: firstPage },
    { name: 'archive-file-menu', signedIn: true, as: 'hana', path: CERTIFICATE, project, ready: fileMenu },
    {
      name: 'archive-file-lifecycle-sheet',
      signedIn: true,
      as: 'hana',
      path: CERTIFICATE,
      project,
      ready: async (p, ar) => {
        const { menu, state } = filePageWords(localeOf(ar));
        await fileMenu(p, ar);
        await p.getByRole('menuitem', { name: menu.state, exact: true }).click();
        await expect((await opened(p, state.title)).getByRole('radio', { checked: true })).toBeVisible();
      },
    },
    {
      name: 'archive-file-tags-sheet',
      signedIn: true,
      as: 'hana',
      path: CERTIFICATE,
      project,
      ready: async (p, ar) => {
        const { what } = filePageWords(localeOf(ar));
        await firstPage(p, ar);
        // The panel is called what the button that opens it is called: for a file with no tags, or with some.
        const name = new RegExp(`${like(what.addTag).source}|${like(what.changeTags).source}`);
        await main(p).getByRole('button', { name }).click();
        await expect((await opened(p, name)).getByRole('textbox', { name: what.tags })).toBeVisible();
      },
    },
    {
      name: 'archive-file-sharing-sheet',
      signedIn: true,
      as: 'hana',
      path: CERTIFICATE,
      project,
      ready: async (p, ar) => {
        const { who } = filePageWords(localeOf(ar));
        await firstPage(p, ar);
        await main(p).getByRole('button', { name: who.change, exact: true }).click();
        await expect((await opened(p, who.title)).getByRole('checkbox').first()).toBeVisible();
      },
    },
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
      ready: documents(async (p, ar) => {
        const w = documentsPageWords(localeOf(ar));
        await p.getByRole('button', { name: w.go.file, exact: true }).first().click();
        const panel = await opened(p, w.go.file);
        await expect(panel.getByRole('button', { name: new RegExp(`^(${w.add.drop}|${w.add.tap})`) })).toBeVisible();
      }),
    },
    // Every file as a list, at its own address: a table on a tablet and a computer, and rows on a phone.
    {
      name: 'archive-table',
      signedIn: true,
      as: 'hana',
      path: '/plan/documents/all',
      project,
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.nav.documents);
        const table = tableOf(p, documentsPageWords(localeOf(ar)).as.list);
        await expect(table).toBeVisible();
        await toTop(table);
      },
    },
    { name: 'archive-check', signedIn: true, as: 'hana', path: '/report/stages/archive', project, ready: check },
    { name: 'archive-sheet', signedIn: true, as: 'hana', path: '/report/stages/archive', project, ready: async (p, ar) => void (await archiving(p, ar)) },
    // The reason typed, so "Archive it" can be pressed.
    {
      name: 'archive-sheet-reason',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/archive',
      project,
      ready: async (p, ar) => {
        const panel = await archiving(p, ar);
        await panel.getByRole('textbox').first().fill(ar ? 'النسخة الموقَّعة من CR-2 في الطريق من قمر.' : 'CR-2’s signed copy is on its way from Qamar.');
        await expect(panel.getByRole('button', { name: archivePageWords(localeOf(ar)).close.go, exact: true })).toBeEnabled();
      },
    },
    // From here the gap is answered with a reason.
    {
      name: 'archive-check-answered',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/archive',
      project: answered,
      ready: async (p, ar) => {
        await check(p, ar);
        await expect(main(p).getByText(like(archivePageWords(localeOf(ar)).answered)).first()).toBeVisible();
      },
    },
    // A workbook kept from its task: it can't be shown here, and the page says to download it.
    {
      name: 'archive-file-no-preview',
      signedIn: true,
      as: 'hana',
      path: async (r) => `/plan/documents/${await keptWorkbook(r)}`,
      project,
      ready: async (p, ar) => {
        await whole(p, 'Test report');
        await expect(main(p).getByText(filePageWords(localeOf(ar)).noPreview)).toBeVisible();
      },
    },
    // The user guide's second version, with its other version at the top of the picture.
    {
      name: 'archive-file-versions',
      signedIn: true,
      as: 'hana',
      path: async (r) => `/plan/documents/${await guideVersion2(r)}`,
      project,
      ready: async (p, ar) => {
        const { came } = filePageWords(localeOf(ar));
        await firstPage(p, ar);
        const others = main(p).getByRole('list', { name: came.others, exact: true });
        await expect(others.getByRole('link').first()).toBeVisible();
        await toTop(main(p).getByRole('heading', { name: came.title }));
      },
    },
    // From here CR-2's signed copy is in the archive, and every check is in place.
    {
      name: 'archive-check-met',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/archive',
      project: allMet,
      ready: async (p, ar) => {
        const w = archivePageWords(localeOf(ar));
        await check(p, ar);
        await expect(main(p).getByRole('heading', { level: 1, name: like(w.kept.join(' ')) })).toBeVisible();
        await expect(main(p).getByRole('button', { name: w.archive, exact: true })).toBeVisible();
      },
    },
    // The same for a co-manager: nothing archives the project, and the page says who does.
    {
      name: 'archive-check-co-manager',
      signedIn: true,
      as: 'layla',
      path: '/report/stages/archive',
      project: async (r) => {
        await allMet(r);
        return coManaged(r);
      },
      ready: async (p, ar) => {
        await check(p, ar);
        await expect(main(p).getByRole('button', { name: interpolate(archivePageWords(localeOf(ar)).tell.go, { name: 'Hana' }) })).toBeVisible();
        await expect(main(p).getByRole('button', { name: archivePageWords(localeOf(ar)).archive, exact: true })).toHaveCount(0);
      },
    },
    // From here QLR is archived.
    {
      name: 'archived-today',
      signedIn: true,
      as: 'yousef',
      path: '/today',
      project: archived,
      ready: async (p, ar) => {
        const { archive, nav } = wordsOf(ar).m;
        await whole(p, nav.spaces.today);
        await readOnly(p, ar);
        await expect(tile(p, archive.archiving.readOnly)).toBeVisible();
      },
    },
    {
      name: 'archived-files',
      signedIn: true,
      as: 'omar',
      path: '/plan/documents',
      project: archived,
      ready: documents(readOnly),
    },
    { name: 'archived-restore-sheet', signedIn: true, as: 'hana', path: '/report/stages/archive', project: archived, ready: async (p, ar) => void (await restoring(p, ar)) },
    {
      name: 'archived-restore-sheet-switch',
      signedIn: true,
      as: 'hana',
      path: '/report/stages/archive',
      project: archived,
      ready: async (p, ar) => {
        const guest = (await restoring(p, ar)).getByRole('checkbox').first();
        await guest.click();
        await expect(guest).toBeChecked();
      },
    },
    // A register of an archived project: read, with nothing that writes.
    {
      name: 'archived-register',
      signedIn: true,
      as: 'hana',
      path: '/plan/risks',
      project: archived,
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.registerPages.pages.risks);
        await readOnly(p, ar);
      },
    },
    // How the archived project ended, as its sponsor reads it.
    {
      name: 'archived-sponsor-home',
      signedIn: true,
      as: 'omar',
      path: async (r) => `/sponsor?project=${await archived(r)}`,
      project: archived,
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.nav.spaces.today);
        await readOnly(p, ar);
        await expect(main(p).getByTestId(/^tile/).first()).toBeVisible();
      },
    },
    // The projects' menu, with the archived one under Finished.
    {
      name: 'archived-in-menu',
      signedIn: true,
      as: 'hana',
      path: '/today',
      project: archived,
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.nav.spaces.today);
        await projectButton(p, '\\u2068?Qamar lab results app').click();
        await p.getByRole('menuitem', { name: new RegExp(`^${frameWords(localeOf(ar)).menu.finished}`) }).click();
        await expect(p.getByRole('menuitemradio', { name: /Qamar lab results app/ })).toBeVisible();
      },
    },
    // Every file in one, with a copy made and ready to download.
    {
      name: 'archived-export-ready',
      signedIn: true,
      as: 'hana',
      path: '/plan/documents',
      project: exported,
      ready: documents(async (p, ar) => {
        const w = documentsPageWords(localeOf(ar));
        const way = main(p).getByRole('button', { name: w.go.export, exact: true });
        if (await way.count()) await way.click();
        else {
          await dots(p, ar);
          await p.getByRole('menuitem', { name: w.go.export, exact: true }).click();
        }
        const panel = await opened(p, w.go.export);
        await expect(panel.getByRole('heading', { name: w.export.newest })).toBeVisible();
      }),
    },
    { name: 'organisation-archived', signedIn: true, as: 'faris', path: '/organisation/projects?view=archived', project: archived, ready: kept },
    {
      name: 'organisation-keeping-period',
      signedIn: true,
      as: 'faris',
      path: '/organisation/settings',
      project: archived,
      // How long archived projects are kept is below the fold.
      ready: async (p, ar) => {
        const { settings } = organisationPageWords(localeOf(ar));
        await whole(p, wordsOf(ar).m.projects.organisation.pages.settings);
        await expect(main(p).getByRole('button', { name: new RegExp(`^${settings.keep}: `) })).toBeVisible();
        await toTop(main(p).getByRole('heading', { name: settings.keeping }));
      },
    },
    // From here the keeping period is a year, and the day is 1 June 2028, past it.
    {
      name: 'organisation-archived-past',
      signedIn: true,
      as: 'faris',
      path: '/organisation/projects?view=archived',
      project: pastKeeping,
      ready: async (p, ar) => {
        await kept(p, ar);
        await expect(main(p).getByText(wordsOf(ar).m.archive.retention.past).first()).toBeVisible();
      },
    },
    {
      name: 'organisation-delete-sheet',
      signedIn: true,
      as: 'faris',
      path: '/organisation/projects?view=archived',
      project: pastKeeping,
      ready: async (p, ar) => {
        const { retention } = wordsOf(ar).m.archive;
        await (await keptOne(p, ar)).getByRole('button', { name: retention.delete, exact: true }).click();
        const panel = await opened(p, like(retention.deleteTitle));
        await expect(panel.getByRole('textbox', { name: like(retention.typeCode) })).toBeVisible();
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
      ready: async (p, ar) => {
        const { retention } = wordsOf(ar).m.archive;
        const panel = await keptOne(p, ar);
        await expect(panel.getByText(like(retention.requested))).toBeVisible();
        await expect(panel.getByRole('button', { name: retention.cancel, exact: true })).toBeVisible();
      },
    },
  ];
}
