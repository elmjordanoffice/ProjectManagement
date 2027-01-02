/**
 * The archive export (docs/knowledge-and-archive.md section 12): one ZIP of everything the manager who
 * asked may read, built as that manager, in the standard folders of a stage and a kind:
 * - files as they are: sources, archive files, task files and, for a manager who reads the project's
 *   conversation, the files sent in it. Its messages are in no export, and the index says so in one line
 *   where there are any (docs/conversation.md section 7.3; decision E158);
 * - approved documents as approved: each plan version and each sent outgoing document as the PDF of its
 *   frozen copy, made by the existing exports (fetched in process through their own signed links);
 * - every register as its Excel export on the export's date, the managers' version;
 * - Index.xlsx and Index.pdf, listing every item with its stage, kind, lifecycle, date, version, who
 *   added or approved it, its SHA-256 and its path, headed "Internal".
 */
import { createHash } from 'node:crypto';
import { zipSync } from 'fflate';
import { sql, withContext, type Db } from '@almodeer/db';
import { ARCHIVE_EXTENSIONS, writeXlsx, type ArchiveFormat } from '@almodeer/documents';
import { exportLanguages, groupKindOf, type ReportLanguage, type Stage } from '@almodeer/domain';
import { formatDate, interpolate, messages, type Locale } from '@almodeer/i18n';
import { hasMessages, sentFiles } from '../conversation/archive';
import type { FileStore } from '../files';
import { PAPER_MB, renderHtml, type ExportDoc, type PdfRenderer } from '../exports/render';
import { signLink as signExportScope, signReportLink } from '../exports/links';
import { between, HEAVY_MB, IN_ITS_TIME_MS, inTheRoom, MB } from '../memory';
import { signExportLink } from '../plans/export';
import { REGISTER_EXPORTS, registerExportPath } from '../registers/exportNames';
import { signLink } from '../transfer/links';
import type { ClaimedJob } from '../pipeline';
import { clockIn } from '../plan/clock';
import { archiveItems, type ArchiveItemRow } from './items';

/** Fetches one of the server's own routes in process, as a person's signed link does. */
export type ExportFetch = (path: string) => Promise<Response>;

type Language = 'en' | 'ar' | 'both';
const STAGE_ORDER: Stage[] = ['initiating', 'planning', 'executing', 'closing'];
/** The registers in the export: every register, each once (the RAID log repeats four of them). */
const REGISTERS = REGISTER_EXPORTS.filter((r) => r !== 'raid');

const MEDIA_FORMAT: Record<string, ArchiveFormat> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/heic': 'heic',
};

/** A name safe in every ZIP reader: no folder separators or characters Windows refuses. */
const UNSAFE = /[\\/:*?"<>|\u0000-\u001f]+/g;
const safe = (name: string) => name.replace(UNSAFE, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file';

/**
 * The largest export built, counting the files it packs: it is built in memory, where every file is at hand twice, so a
 * larger one than the server has room for is refused with `tooLarge`, and the manager is told to export less or ask for help.
 */
export const MAX_EXPORT_BYTES = between(80, HEAVY_MB * 0.4, 1024) * MB;

/** Builds a package in its turn, by the room its files take. */
export function inPackageTurn<T>(who: string, files: Iterable<{ file_size: string | number | null }>, build: () => Promise<T>): Promise<T> {
  let bytes = 0;
  for (const f of files) bytes += Number(f.file_size ?? 0);
  return inTheRoom('package', who, PAPER_MB + (2 * bytes) / MB, IN_ITS_TIME_MS, build);
}

/** One ZIP of all of them, as they are: every kind of file that is kept is packed small already, and packing it again keeps everybody waiting. */
export const zipOf = (files: Record<string, Uint8Array>): Uint8Array => zipSync(files, { level: 0 });

export class ExportTooLarge extends Error {
  constructor() {
    super('tooLarge');
    this.name = 'ExportTooLarge';
  }
}

/** One of its papers or registers couldn't be made. A copy that somebody may keep in place of the project is whole or isn't there. */
export class ExportIncomplete extends Error {
  constructor() {
    super('incomplete');
    this.name = 'ExportIncomplete';
  }
}

/**
 * A file's path in the ZIP, in its folder, its name and its extension each cleaned, numbered when the
 * name is taken. `used` holds the paths already given.
 */
export function zipPath(folder: string, file: string, used: Set<string>): string {
  const dot = file.lastIndexOf('.');
  const base = dot > 0 ? file.slice(0, dot) : file;
  // Cleaned of the same characters as the name, and of spaces and dots: an extension is one short word.
  const cleaned = dot > 0 ? file.slice(dot + 1).replace(UNSAFE, '').replace(/[\s.]+/g, '').slice(0, 16) : '';
  const ext = cleaned ? `.${cleaned}` : '';
  let path = `${folder}/${safe(base)}${ext}`;
  for (let n = 2; used.has(path); n++) path = `${folder}/${safe(base)} (${n})${ext}`;
  used.add(path);
  return path;
}

/** What the export is made of, or null for one that is no longer waited for. */
function load(db: Db, job: ClaimedJob, pinned: string | undefined) {
  return withContext(db, { userId: job.requested_by, orgId: job.org_id }, async (tx) => {
    const ex = (
      await tx.execute<{ project_id: string; language: Language; state: string }>(sql`select project_id, language, state from archive_export where id = ${job.subject_id}`)
    ).rows[0];
    if (!ex || ex.state !== 'queued') return null;
    const project = (
      await tx.execute<{ name: string; code: string; org: string; time_zone: string }>(
        sql`select p.name, p.code, o.name as org, p.time_zone from project p join organisation o on o.id = p.org_id where p.id = ${ex.project_id}`,
      )
    ).rows[0]!;
    const rows = await archiveItems(tx, ex.project_id, pinned);
    const stored = new Map(
      (
        await tx.execute<{ id: string; file_key: string; content_type: string | null; file_name: string | null; file_size: string | number | null }>(
          sql`select id, file_key, content_type, file_name, file_size from source_document where project_id = ${ex.project_id} and file_key is not null
              union all select id, file_key, null, file_name, file_size from task_attachment where project_id = ${ex.project_id}`,
        )
      ).rows.map((r) => [r.id, r] as const),
    );
    for (const f of await sentFiles(tx, ex.project_id)) stored.set(f.id, f);
    const reportsIn = new Map(
      (await tx.execute<{ id: string; language: ReportLanguage }>(sql`select id, language from outgoing where project_id = ${ex.project_id} and kind = 'report'`)).rows.map((x) => [x.id, x.language] as const),
    );
    return { ex, project, rows, stored, reportsIn, talked: await hasMessages(tx, ex.project_id) };
  });
}

export async function buildArchiveExport(
  db: Db,
  files: FileStore,
  pdf: PdfRenderer,
  fetchExport: ExportFetch,
  secret: string,
  job: ClaimedJob,
  pinned: string | undefined,
  maxBytes = MAX_EXPORT_BYTES,
): Promise<{ zip: Uint8Array; items: number } | null> {
  const grant = { userId: job.requested_by, orgId: job.org_id };
  const loaded = await load(db, job, pinned);
  if (!loaded) return null;
  return inPackageTurn(job.requested_by, loaded.stored.values(), () => build(loaded, files, pdf, fetchExport, secret, grant, pinned, maxBytes));
}

async function build(
  loaded: NonNullable<Awaited<ReturnType<typeof load>>>,
  files: FileStore,
  pdf: PdfRenderer,
  fetchExport: ExportFetch,
  secret: string,
  grant: { userId: string; orgId: string },
  pinned: string | undefined,
  maxBytes: number,
): Promise<{ zip: Uint8Array; items: number }> {
  const { ex, project, rows, stored, reportsIn, talked } = loaded;
  // The export's date, in the project's own day.
  const { today } = clockIn(project.time_zone, pinned);
  const lang: Locale = ex.language === 'ar' ? 'ar' : 'en';
  const both = ex.language === 'both';
  const m = messages(lang).archive;
  const mAr = messages('ar').archive;
  const pair = (en: string, ar: string) => (both ? `${en} - ${ar}` : lang === 'ar' ? ar : en);
  const stageName = (s: Stage) => pair(messages('en').archive.stages[s], mAr.stages[s]);
  const kindName = (r: ArchiveItemRow) => pair(messages('en').archive.kinds[groupKindOf[r.item_type]], mAr.kinds[groupKindOf[r.item_type]]);
  const stageFolder = (s: Stage) => `${STAGE_ORDER.indexOf(s) + 1} ${stageName(s)}`;

  const zip: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  let total = 0;
  const count = (bytes: Uint8Array) => {
    total += bytes.byteLength;
    if (total > maxBytes) throw new ExportTooLarge();
  };
  const place = (folder: string, file: string, bytes: Uint8Array): string => {
    count(bytes);
    const path = zipPath(folder, file, used);
    zip[path] = bytes;
    return path;
  };
  const fetched = async (path: string): Promise<Uint8Array> => {
    const res = await fetchExport(path);
    if (!res.ok) throw new ExportIncomplete();
    return new Uint8Array(await res.arrayBuffer());
  };

  const index: { n: number; title: string; kind: string; stage: string; lifecycle: string; date: string; version: string; by: string; sha: string; path: string }[] = [];
  const planName = (k: string) => (messages(lang).planKinds as Record<string, string>)[k] ?? k;
  // A report approved in one language alone goes in as it was written, whichever language the copy's list is in.
  const reportLanguage = (id: string): ReportLanguage => {
    const written = reportsIn.get(id) ?? lang;
    return exportLanguages(written).includes(lang) ? lang : written;
  };
  const outgoingName = (r: ArchiveItemRow) => {
    // A payment request by the name its own paper has.
    const named: Record<string, string> = { ...m.outgoingLabels, payment_request: messages(lang).outgoingDoc.paymentRequest };
    const label = interpolate(named[r.sub_kind ?? ''] ?? '{n}', { n: r.label ?? '', number: r.label ?? '' });
    return r.title ? `${label}: ${r.title}` : label;
  };
  for (const r of rows) {
    if (r.access !== 'content') continue;
    const folder = `${stageFolder(r.stage)}/${kindName(r)}`;
    let bytes: Uint8Array | null = null;
    let file = '';
    let title = r.title ?? '';
    if (r.item_type === 'source' || r.item_type === 'file' || r.item_type === 'task_file' || r.item_type === 'conversation_file') {
      const s = stored.get(r.id);
      if (!s) continue;
      // Refused before reading a file that would take it past the limit.
      if (total + Number(s.file_size ?? 0) > maxBytes) throw new ExportTooLarge();
      bytes = await files.get(s.file_key);
      const format = s.content_type ? MEDIA_FORMAT[s.content_type] : undefined;
      file = s.file_name ?? `${r.title ?? 'file'}${format ? `.${ARCHIVE_EXTENSIONS[format]}` : ''}`;
    } else if (r.item_type === 'plan') {
      if (r.lifecycle === 'draft') continue;
      title = `${planName(r.sub_kind ?? '')}${lang === 'ar' ? '،' : ','} ${interpolate(m.file.versionRow, { k: String(r.version_number ?? 1) })}`;
      bytes = await fetched(signExportLink(secret, { versionId: r.id, format: 'pdf', language: lang, ...grant }));
      file = `${title}.pdf`;
    } else if (r.item_type === 'outgoing') {
      if (r.lifecycle !== 'sent' && r.lifecycle !== 'signed') continue;
      title = outgoingName(r);
      bytes = await fetched(
        r.sub_kind === 'report'
          ? signReportLink(secret, { id: r.id, format: 'pdf', language: reportLanguage(r.id), template: null, ...grant })
          : signExportScope(secret, 'outgoing', { id: r.id, format: 'pdf', language: lang, ...grant }),
      );
      file = `${title}.pdf`;
    }
    if (!bytes) throw new ExportIncomplete();
    const path = place(folder, file, bytes);
    index.push({
      n: index.length + 1,
      title: title || file,
      kind:
        r.item_type === 'file'
          ? pair(messages('en').archive.fileKinds[r.sub_kind as keyof typeof m.fileKinds] ?? '', mAr.fileKinds[r.sub_kind as keyof typeof m.fileKinds] ?? '')
          : kindName(r),
      stage: stageName(r.stage),
      lifecycle: pair(messages('en').archive.lifecycle[r.lifecycle as keyof typeof m.lifecycle] ?? r.lifecycle, mAr.lifecycle[r.lifecycle as keyof typeof m.lifecycle] ?? r.lifecycle),
      date: r.dated_on,
      version: r.version_number ? String(r.version_number) : '',
      by: r.added_by_name ?? '',
      sha: createHash('sha256').update(bytes).digest('hex'),
      path,
    });
  }

  // Every register as its Excel export, the managers' version, labelled internal by the export itself.
  const registersFolder = pair(messages('en').archive.export.registers, mAr.export.registers);
  for (const register of REGISTERS) {
    const bytes = await fetched(signLink(secret, registerExportPath(ex.project_id, register), { f: 'xlsx', l: lang, x: '0' }, grant));
    place(registersFolder, `${register}.xlsx`, bytes);
  }

  // The index, in Excel and in PDF.
  const c = m.columns;
  const header = [c.number, c.title, c.kind, c.stage, c.lifecycle, c.date, c.version, c.addedBy, c.sha256, c.path];
  const table = index.map((i) => [String(i.n), i.title, i.kind, i.stage, i.lifecycle, i.date, i.version, i.by, i.sha, i.path]);
  const title = interpolate(m.export.indexTitle, { project: project.name });
  const meta = interpolate(m.export.indexMeta, { organisation: project.org, project: `${project.name} (${project.code})`, date: formatDate(lang, today, 'long') });
  // What is left out, said once.
  const without = talked ? (both ? (['en', 'ar'] as const) : [lang]).map((l) => messages(l).conversation.notInExport) : [];
  const indexXlsx = writeXlsx(
    [{ name: m.export.index, rows: [[m.export.internal], [meta], ...without.map((line) => [line]), [], header, ...index.map((i) => [i.n, i.title, i.kind, i.stage, i.lifecycle, i.date, i.version, i.by, i.sha, i.path])], rtl: lang === 'ar' }],
    { title, creator: 'Almodeer' },
  );
  count(indexXlsx);
  zip['Index.xlsx'] = indexXlsx;
  const doc: ExportDoc = {
    language: lang,
    title,
    meta: [m.export.internal, meta, ...without],
    sections: [{ heading: '', blocks: [{ type: 'table', header, rows: table }] }],
    footer: m.export.internal,
    landscape: true,
  };
  const indexPdf = new Uint8Array(await pdf.render(renderHtml(doc)));
  count(indexPdf);
  zip['Index.pdf'] = indexPdf;
  return { zip: zipOf(zip), items: index.length };
}
