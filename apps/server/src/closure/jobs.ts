/**
 * The closure pack's jobs (docs/closure-and-portfolio.md sections 4.5 and 11), each run by the worker as the
 * manager who asked:
 * - `draft_handover_letter`: Deputy words the covering letter from the pack's lines H1…, one run per language,
 *   checked by code (packages/ai/src/handoverLetter.ts); what passed is written into the draft, and the job
 *   writes its row to What Deputy did with usage and outcome only, never the words.
 * - `export_closure_pack`: the package, a ZIP of the pack's PDF, each item as it was approved (files as they
 *   are, plan versions and sent documents as the PDF of their frozen copy, fetched in process through the
 *   exports' own signed links), and an index in Excel and PDF headed for the party, built as `export_archive`.
 */
import { createHash } from 'node:crypto';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { AiError, addUsage, draftHandoverLetter, FIXTURE_MODEL, HANDOVER_PROMPT_VERSIONS, NO_USAGE, type AiSetup, type HandoverLetter, type Usage } from '@almodeer/ai';
import { writeXlsx } from '@almodeer/documents';
import { formatDate, formatNumber, interpolate, messages, packItemShownKind, packItemShownName, packItemState, packLetterLines, type Locale } from '@almodeer/i18n';
import { packGroups, type ClosurePackContent, type PackItem } from '@almodeer/domain';
import { frozenLogo } from '../delivery/load';
import { REMOVAL_GRACE_MS, type FileStore } from '../files';
import { deputyAtWork, recordAction, type Sent } from '../living/actions';
import { logUnwritten, runEnds, type Came, type RunEnd, type Standing } from '../living/wording';
import { log } from '../logger';
import { keptPaper, paperFile, storeTaken, type Paper } from '../keptFile';
import { takeOut } from '../takeOut';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';
import type { ArchiveTools } from '../worker';
import { renderHtml, renderHtmlPair, type PdfRenderer } from '../exports/render';
import { signLink as signExportScope, signReportLink } from '../exports/links';
import { signExportLink } from '../plans/export';
import { ExportTooLarge, inPackageTurn, MAX_EXPORT_BYTES, zipOf, zipPath, type ExportFetch } from '../archive/export';
import { packExportDoc, type PackFileWith } from './layout';
import { withoutOurName } from './ourName';
import { languagesOf, linesInput, linesKey, readPack, writeContent, type PackRow } from './store';

const DONE: JobOutcome = { outcome: 'done' };
const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

// ---------------------------------------------------------------------------------------------
// draft_handover_letter

/** The fingerprint of one language's letter as it stands, so the job can tell whether a manager changed it since it was asked for. */
export function letterKey(letter: ClosurePackContent['letter'][Locale]): string {
  return createHash('sha256').update(JSON.stringify(letter ?? null)).digest('hex');
}

/**
 * Queues Deputy's letter for a draft pack as the manager asking, unless one is queued or running already, whichever
 * manager asked. The job keeps each language's letter as it stood when asked for, so a letter a manager edits meanwhile
 * is never replaced.
 */
export async function queueHandoverLetter(tx: Tx, packId: string): Promise<boolean> {
  if (await draftingLetter(tx, packId)) return false;
  const pack = await readPack(tx, packId);
  if (!pack) return false;
  const queued = await tx.execute(
    sql`insert into job (id, org_id, kind, subject_id, requested_by, payload) values (app.uuidv7(), app.org_id(), 'draft_handover_letter', ${packId}, app.user_id(), ${JSON.stringify({ letters: standing(pack) })}::jsonb)
        on conflict (subject_id) where kind = 'draft_handover_letter' and status in ('queued', 'running') do nothing returning id`,
  );
  return queued.rows.length > 0;
}

/** Whether Deputy is drafting a pack's letter now, whichever manager asked. */
export const draftingLetter = (tx: Tx, packId: string): Promise<boolean> => deputyAtWork(tx, 'draft_handover_letter', packId);

type LetterOf = Pick<PackRow, 'language' | 'content'>;
/** How each language's letter stands, as fingerprints. */
const standing = (pack: LetterOf): Standing => Object.fromEntries(languagesOf(pack.language).map((l) => [l, letterKey(pack.content.letter[l])]));

/** How Deputy's last run for a draft pack's letter ended, in each of its languages. */
export const letterEnded = (tx: Tx, pack: LetterOf & { id: string }): Promise<Partial<Record<Locale, RunEnd>>> => runEnds(tx, 'draft_handover_letter', pack.id, standing(pack));

async function logLetter(tx: Tx, job: ClaimedJob, r: { projectId: string; model: string | null; input: unknown; ok: boolean; error: string | null; kept: number; dropped: number; usage: Usage; proposal?: unknown }) {
  await recordAction(tx, {
    jobId: job.id,
    projectId: r.projectId,
    task: 'draft_handover_letter',
    subjectType: 'outgoing',
    subjectId: job.subject_id,
    model: r.model,
    promptVersion: HANDOVER_PROMPT_VERSIONS.draft_handover_letter,
    input: r.input,
    status: r.ok ? 'succeeded' : 'failed',
    error: r.error,
    kept: r.kept,
    dropped: r.dropped,
    usage: r.usage,
    proposal: r.proposal,
  });
}

/** Whoever asked for it may manage the project no more, so the server records it. */
export const failHandoverLetter = (db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> => logUnwritten(db, job, HANDOVER_PROMPT_VERSIONS.draft_handover_letter, code, sent);

/** The pack's lines in one language, as Deputy reads them: flagged items and lines left out unless included on purpose. */
export function letterInput(content: ClosurePackContent, locale: Locale) {
  const included = new Set(content.includedOnPurpose);
  const shown = linesInput(content);
  const visible = { ...shown, items: shown.items.filter((i) => !i.flagged || included.has(i.id)), open: shown.open.filter((l) => !l.flagged || included.has(l.id)) };
  return { party: content.party.name, number: content.number, lines: packLetterLines(locale, visible) };
}

export async function runHandoverLetter(db: Db, ai: AiSetup, job: ClaimedJob): Promise<JobOutcome> {
  const sent: Sent = {};
  try {
    if (!ai.available) {
      await failHandoverLetter(db, job, 'not_configured');
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    const pack = await withContext(db, asJob(job), (tx) => readPack(tx, job.subject_id));
    if (pack?.status !== 'draft') {
      const why = pack ? 'not_draft' : 'not_manager';
      await failHandoverLetter(db, job, why);
      return { outcome: 'failed', error: `run.${why}` };
    }
    const runs = languagesOf(pack.language).map((language) => ({ language, input: letterInput(pack.content, language), key: linesKey(pack.content, language) }));
    Object.assign(sent, { input: runs.map((r) => r.input), model: ai.provider.model });
    // Each language is a separate run, checked on its own.
    const drafted: Partial<Record<Locale, { letter: HandoverLetter; key: string }>> = {};
    let usage = NO_USAGE;
    let model = ai.provider.model;
    for (const run of runs) {
      const out = await draftHandoverLetter(ai.provider, run.input, run.language, { effort: 'medium' });
      usage = addUsage(usage, out.usage);
      model = out.model;
      drafted[run.language] = { letter: out.letter, key: run.key };
    }
    Object.assign(sent, { usage, model });
    const kept = Object.values(drafted).reduce((a, d) => a + d.letter.kept, 0);
    const dropped = Object.values(drafted).reduce((a, d) => a + d.letter.dropped, 0);
    const late = await withContext(db, asJob(job), async (tx) => {
      // Read again under the document's lock, so a manager's edit either came before this and is seen, or waits for it.
      await tx.execute(sql`select 1 from outgoing where id = ${job.subject_id} for update`);
      const now = await readPack(tx, job.subject_id);
      if (!now) return 'not_manager';
      if (now.status !== 'draft') return 'not_draft';
      const asked = (await tx.execute<{ payload: { letters?: Standing } | null }>(sql`select payload from job where id = ${job.id}`)).rows[0]?.payload?.letters ?? {};
      const letter: ClosurePackContent['letter'] = { ...now.content.letter };
      const came: Partial<Record<Locale, Came>> = {};
      for (const [language, d] of Object.entries(drafted) as [Locale, { letter: HandoverLetter; key: string }][]) {
        // A letter a manager changed after Deputy was asked is theirs: it is never replaced. One whose every sentence was
        // dropped keeps the letter the pack had.
        came[language] = asked[language] !== letterKey(now.content.letter[language]) ? 'theirs' : d.letter.kept === 0 ? 'dropped' : 'written';
        if (came[language] !== 'written') continue;
        letter[language] = {
          sentences: d.letter.sentences.map((s) => ({ text: withoutOurName(language, s.text, now.content), refs: s.refs, origin: 'deputy' as const, by: null })),
          kept: d.letter.kept,
          dropped: d.letter.dropped,
          handWritten: model === FIXTURE_MODEL,
          linesKey: d.key,
        };
      }
      const ends = Object.values(came);
      const written = ends.includes('written');
      if (written) await writeContent(tx, now.id, now.version, { ...now.content, letter });
      // The letter is Deputy's only when no language of it is a manager's.
      if (written && !ends.includes('theirs')) await tx.execute(sql`update closure_pack set letter_from = 'deputy', updated_at = now() where outgoing_id = ${now.id}`);
      // Where nothing was written because nothing could be kept, Deputy didn't write it, and the managers are told so.
      const ok = written || !ends.includes('dropped');
      await logLetter(tx, job, {
        projectId: now.project_id,
        model,
        input: sent.input,
        ok,
        error: ok ? null : 'nothing_kept',
        kept,
        dropped,
        usage,
        // The checked letter as shown: each sentence's lines, never its words, and what became of it.
        proposal: Object.fromEntries(
          Object.entries(drafted).map(([language, d]) => [language, { refs: d.letter.sentences.map((s) => s.refs), drops: d.letter.drops, came: came[language as Locale], asked: asked[language as Locale] }]),
        ),
      });
      return null;
    });
    if (!late) return DONE;
    await failHandoverLetter(db, job, late, sent);
    return { outcome: 'failed', error: `run.${late}` };
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failHandoverLetter(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------
// export_closure_pack

type Language = 'en' | 'ar' | 'both';

/** The pack's own file in one language or both side by side. */
export async function packPdf(pdf: PdfRenderer, content: ClosurePackContent, language: Language, made: PackFileWith = {}): Promise<Uint8Array> {
  const doc = (l: Locale) => packExportDoc(content, l, made);
  const html = language === 'both' ? renderHtmlPair(doc('en'), doc('ar')) : renderHtml(doc(language));
  return new Uint8Array(await pdf.render(html));
}

/** The name of the pack's own file in the package: "Handover and acceptance" in the package's language, or both. */
export function packFileName(language: Language): string {
  const en = messages('en').closure.package.fileName;
  const ar = messages('ar').closure.package.fileName;
  return `${language === 'ar' ? ar : language === 'both' ? `${en} - ${ar}` : en}.pdf`;
}

/** The PDF of a plan version's or a sent document's frozen copy, through the exports' own route, as `as` reads it. */
export async function itemPdf(fetchExport: ExportFetch, secret: string, item: Pick<PackItem, 'type' | 'id' | 'kind'>, locale: Locale, as: { userId: string; orgId: string }): Promise<Uint8Array | null> {
  let path: string;
  if (item.type === 'plan') path = signExportLink(secret, { versionId: item.id, format: 'pdf', language: locale, ...as });
  else if (item.kind === 'report') path = signReportLink(secret, { id: item.id, format: 'pdf', language: locale, template: null, ...as });
  else path = signExportScope(secret, 'outgoing', { id: item.id, format: 'pdf', language: locale, ...as });
  const res = await fetchExport(path);
  if (!res.ok) return null;
  return new Uint8Array(await res.arrayBuffer());
}

/** The folder of an item's kind in the package, in the package's language. */
function folderOf(type: PackItem['type'], language: Language): string {
  const key = ({ source: 'sources', file: 'files', plan: 'plans', outgoing: 'outgoing', task_file: 'task_files' } as const)[type];
  const en = messages('en').closure.items.groups[key];
  const ar = messages('ar').closure.items.groups[key];
  return language === 'ar' ? ar : language === 'both' ? `${en} - ${ar}` : en;
}

/** An item gone or changed since approval: building again builds the same. */
export class PackItemMissing extends Error {
  constructor() {
    super('itemMissing');
    this.name = 'PackItemMissing';
  }
}

/** The approval the package was asked for no longer stands: reopened, cancelled or approved again since. */
export class PackApprovalStale extends Error {
  constructor() {
    super('approvalStale');
    this.name = 'PackApprovalStale';
  }
}

/** A plan version or a sent document whose frozen copy could not be printed: not a change to the item. */
export class PackItemUnprintable extends Error {
  constructor() {
    super('itemUnprintable');
    this.name = 'PackItemUnprintable';
  }
}

/** What the package is made of, or null for one that is no longer waited for. */
function loadPackage(db: Db, job: ClaimedJob) {
  return withContext(db, asJob(job), async (tx) => {
    const ex = (await tx.execute<{ pack_id: string; language: Language; state: string }>(sql`select pack_id, language::text as language, state::text as state from closure_pack_export where id = ${job.subject_id}`)).rows[0];
    if (!ex || ex.state !== 'queued') return null;
    const problem = (await tx.execute<{ problem: string | null }>(sql`select app.pack_export_problem(${job.subject_id}) as problem`)).rows[0]?.problem ?? null;
    if (problem === 'approvalStale') throw new PackApprovalStale();
    if (problem === 'itemChanged') throw new PackItemMissing();
    if (problem !== null) return null;
    const paper: Paper = { id: ex.pack_id, format: 'pdf', language: ex.language };
    const kept = await keptPaper(tx, paper);
    const pack = await readPack(tx, ex.pack_id);
    if (!pack) return null;
    if (!kept) throw new PackApprovalStale();
    const stored = new Map(
      (
        await tx.execute<{ id: string; file_key: string; file_size: string | number | null }>(
          sql`select d.id, d.file_key, d.file_size from source_document d where d.project_id = ${pack.project_id} and d.file_key is not null
              and d.id = any(${sql.param(pack.content.items.filter((i) => i.type !== 'plan' && i.type !== 'outgoing').map((i) => i.id))}::uuid[])`,
        )
      ).rows.map((r) => [r.id, r] as const),
    );
    return { ex, pack, stored, paper, kept };
  });
}

/**
 * Builds the package of an approved pack, as the manager who asked (section 4.5), from the content of the approval
 * it was asked for: in the transaction that reads the content, it refuses unless the pack is approved or sent, its
 * latest approval is both the package's and the content's, and every item holds (`app.pack_export_problem`).
 */
export async function buildPackPackage(
  db: Db,
  files: FileStore,
  pdf: PdfRenderer,
  fetchExport: ExportFetch,
  secret: string,
  job: ClaimedJob,
  maxBytes = MAX_EXPORT_BYTES,
): Promise<{ zip: Uint8Array; items: number } | null> {
  const grant = asJob(job);
  const loaded = await loadPackage(db, job);
  if (!loaded) return null;
  return inPackageTurn(job.requested_by, loaded.stored.values(), () => packageOf(loaded, db, files, pdf, fetchExport, secret, grant, maxBytes));
}

async function packageOf(
  loaded: NonNullable<Awaited<ReturnType<typeof loadPackage>>>,
  db: Db,
  files: FileStore,
  pdf: PdfRenderer,
  fetchExport: ExportFetch,
  secret: string,
  grant: { userId: string; orgId: string },
  maxBytes: number,
): Promise<{ zip: Uint8Array; items: number }> {
  const { ex, pack, stored, paper, kept } = loaded;
  const language = ex.language;
  const locale: Locale = language === 'ar' ? 'ar' : 'en';
  const content = pack.content;
  const zip: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  let total = 0;
  const count = (bytes: Uint8Array) => {
    total += bytes.byteLength;
    if (total > maxBytes) throw new ExportTooLarge();
  };

  // The pack as it was given: the same file as its own download.
  const { bytes: own, stands } = await paperFile(db, files, grant.orgId, (fn) => withContext(db, grant, fn), paper, kept, async () =>
    packPdf(pdf, content, language, { logo: await frozenLogo(files, content.logo, content.organisation) }),
  );
  if (!stands) throw new PackApprovalStale();
  count(own);
  const ownName = packFileName(language);
  zip[ownName] = own;
  used.add(ownName);

  const index: { n: number; title: string; kind: string; version: string; lifecycle: string; date: string; identity: string; sha: string; path: string }[] = [];
  // In the order the pack itself lists them, so a file has one number in both.
  for (const item of packGroups(content.items).flatMap((g) => g.items)) {
    let bytes: Uint8Array | null = null;
    if (item.type === 'plan' || item.type === 'outgoing') {
      bytes = await itemPdf(fetchExport, secret, item, locale, grant);
      if (!bytes) throw new PackItemUnprintable();
    } else {
      const s = stored.get(item.id);
      if (s) {
        if (total + Number(s.file_size ?? 0) > maxBytes) throw new ExportTooLarge();
        bytes = await files.get(s.file_key);
        // The file is handed over exactly as approved: its bytes are its identity.
        if (createHash('sha256').update(bytes).digest('hex') !== item.identity) bytes = null;
      }
    }
    if (!bytes) throw new PackItemMissing();
    count(bytes);
    const path = zipPath(folderOf(item.type, language), item.file, used);
    zip[path] = bytes;
    index.push({
      n: index.length + 1,
      title: packItemShownName(locale, item).replace(/[\u2068\u2069]/g, ''),
      kind: packItemShownKind(locale, item),
      version: item.version && item.versions ? interpolate(messages(locale).closure.items.version, { k: formatNumber(locale, item.version), n: formatNumber(locale, item.versions) }) : '',
      lifecycle: packItemState(locale, item),
      date: item.datedOn,
      identity: item.identity,
      sha: createHash('sha256').update(bytes).digest('hex'),
      path,
    });
  }

  // The index, headed for the party, in Excel and in PDF: no "Internal" page, nothing the pack does not list.
  const w = messages(locale).closure.package;
  const c = w.columns;
  const header = [c.number, c.title, c.kind, c.version, c.lifecycle, c.date, c.identity, c.sha256, c.path];
  const forParty = interpolate(w.forParty, { party: content.party.name });
  const meta = `${content.organisation} · ${content.project.name} (${content.project.code}) · ${formatDate(locale, content.preparedOn, 'long')}`;
  const title = `${messages(locale).closure.document.heading} · ${interpolate(messages(locale).closure.packShort, { k: formatNumber(locale, content.number) })}`;
  const indexXlsx = writeXlsx(
    [{ name: w.index, rows: [[forParty], [meta], [], header, ...index.map((i) => [i.n, i.title, i.kind, i.version, i.lifecycle, i.date, i.identity, i.sha, i.path])], rtl: locale === 'ar' }],
    { title, creator: 'Almodeer' },
  );
  count(indexXlsx);
  zip['Index.xlsx'] = indexXlsx;
  const indexPdf = new Uint8Array(
    await pdf.render(
      renderHtml({
        language: locale,
        title,
        meta: [forParty, meta],
        sections: [{ heading: '', blocks: [{ type: 'table', header, rows: index.map((i) => [String(i.n), i.title, i.kind, i.version, i.lifecycle, i.date, i.identity, i.sha, i.path]) }] }],
        footer: forParty,
        landscape: true,
      }),
    ),
  );
  count(indexPdf);
  zip['Index.pdf'] = indexPdf;
  return { zip: zipOf(zip), items: index.length };
}

/** Marks a package as failed, for whoever asked for it to read. */
export async function failPackExport(db: Db, job: ClaimedJob, error: string): Promise<void> {
  await withContext(db, asJob(job), (tx) => tx.execute(sql`select app.finish_pack_export(${job.subject_id}, null, null, null, null, ${error})`));
}

export async function runPackExport(db: Db, files: FileStore, tools: ArchiveTools, job: ClaimedJob): Promise<JobOutcome> {
  const fail = (error: string) => failPackExport(db, job, error);
  try {
    const built = await buildPackPackage(db, files, tools.pdf, tools.fetch, tools.secret, job, tools.maxExportBytes);
    if (!built) return DONE;
    await storeTaken(db, files, job.org_id, built.zip, ({ key, sha256 }) =>
      withContext(db, asJob(job), async (tx) => {
        await tx.execute(sql`select app.finish_pack_export(${job.subject_id}, ${key}, ${sha256}, ${built.zip.byteLength}, ${built.items}, null)`);
        // None where its approval ended, or it was no longer waited for, while it was built.
        return (await tx.execute<{ file_key: string | null }>(sql`select file_key from closure_pack_export where id = ${job.subject_id}`)).rows[0]?.file_key ?? null;
      }),
    );
    return DONE;
  } catch (error) {
    if (error instanceof ExportTooLarge) {
      await fail('tooLarge');
      return { outcome: 'failed', error: 'export.too_large' };
    }
    // An item gone or changed since approval, or the approval ended: building again builds the same.
    if (error instanceof PackItemMissing) {
      await fail('itemChanged');
      return { outcome: 'failed', error: 'export.item_changed' };
    }
    if (error instanceof PackApprovalStale) {
      await fail('approvalStale');
      return { outcome: 'failed', error: 'export.approval_stale' };
    }
    if (error instanceof PackItemUnprintable) {
      await fail('itemUnprintable');
      return { outcome: 'failed', error: 'export.item_unprintable' };
    }
    log('warn', 'closure.package_failed', { job: job.id, attempts: job.attempts, error: error instanceof Error ? error.name : 'unknown' });
    if (job.attempts < 3) return { outcome: 'retry', error: 'export.failed', delaySeconds: 30 };
    await fail(error instanceof Error ? error.name.slice(0, 120) : 'internal');
    return { outcome: 'failed', error: 'export.failed' };
  }
}

/** Packages past their seven days: marked expired, and their files removed unless another row uses them. The worker's sweep does this every 15 minutes. */
export async function expirePackages(db: Db, files: FileStore): Promise<number> {
  const since = new Date(Date.now() - REMOVAL_GRACE_MS);
  const gone = await db.transaction(async (tx) => (await tx.execute<{ export_id: string; file_key: string | null }>(sql`select export_id, file_key from app.expire_pack_exports(now())`)).rows);
  await takeOut(db, files, gone.flatMap((g) => g.file_key ?? []), since);
  if (gone.length) log('info', 'closure.packages_expired', { packages: gone.length });
  return gone.length;
}
