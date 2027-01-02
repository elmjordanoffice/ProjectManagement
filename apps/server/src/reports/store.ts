/**
 * Reports as the database keeps them (docs/architecture.md section 3.9): an `outgoing` document of
 * kind `report` with its `report` row and one `report_figure` row per figure. Writing a report writes
 * its figures and its content in the same transaction, so each figure's shown value and edited mark
 * in the content always match its row, as `app.approve_outgoing` checks (`figuresChanged`).
 *
 * Everything here runs as the caller, under row-level security: the managers read and write drafts;
 * a sent report reaches anyone else only through `app.shared_outgoing`.
 */
import { TRPCError } from '@trpc/server';
import type { ReportAudience, ReportKind } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { replacesAt } from '../delivery/corrected';
import { organisationLogo } from '../delivery/letterhead';
import { beginsOn, composeReport, defaultBlocks, earlierOf, type ComposeRequest, type Composition } from './compose';
import { composedDay, computedOnly, contractDates, languagesOf, parseContent, sameFact, type ContentBlockKey, type FigureSource, type FigureSpec, type FigureUnit, type FigureValue, type ReportContent } from './content';
import { freezeContent, milestoneName } from './frozen';
import { reportTitle, type FigureRow } from './layout';
import { loadSources, type ReportSources } from './sources';

export interface ReportRow {
  id: string;
  project_id: string;
  title: string;
  language: 'en' | 'ar' | 'both';
  to_party_id: string | null;
  status: 'draft' | 'approved' | 'sent' | 'cancelled';
  content: ReportContent;
  /** The same as it is stored, with the words it was last frozen in. */
  stored: unknown;
  content_hash: string;
  approved_hash: string | null;
  approved_by_name: string | null;
  /** The day of its latest approval on the real calendar, in the project's time zone. */
  approved_on: string | null;
  /** The day of the version it takes the place of, or will once approved, where somebody may have read that one. */
  replaces_on: string | null;
  time_zone: string;
  sent_on: string | null;
  sent_by_name: string | null;
  recipients: { name: string; party: string }[] | null;
  shared_with_roles: string[];
  rule_id: string | null;
  occurs_on: string | null;
  period_from: string;
  period_to: string;
  kind: ReportKind;
  audience: ReportAudience;
  template_id: string | null;
  version: number;
  created_at: Date;
}

/** A report the caller manages, with its content parsed; undefined when it is not theirs to read. */
export async function readReport(tx: Tx, id: string): Promise<ReportRow | undefined> {
  const row = (
    await tx.execute<Omit<ReportRow, 'content' | 'stored'> & { content: unknown }>(
      sql`select o.id, o.project_id, o.title, o.language::text as language, o.to_party_id, o.status::text as status, o.content, o.content_hash,
                 (select ap.content_hash from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) as approved_hash,
                 ua.name as approved_by_name, (o.approved_at at time zone pr.time_zone)::date::text as approved_on,
                 (${replacesAt} at time zone pr.time_zone)::date::text as replaces_on, o.sent_on::text,
                 us.name as sent_by_name, o.recipients, o.shared_with_roles::text[], o.rule_id, o.occurs_on::text, o.period_from::text, o.period_to::text,
                 r.kind::text as kind, r.audience::text as audience, r.template_id, o.version, o.created_at, pr.time_zone
          from outgoing o join report r on r.outgoing_id = o.id join project pr on pr.id = o.project_id
          left join app_user ua on ua.id = o.approved_by left join app_user us on us.id = o.sent_by
          where o.id = ${id} and o.kind = 'report'`,
    )
  ).rows[0];
  return row ? { ...row, content: parseContent(row.content), stored: row.content } : undefined;
}

export async function mustReadReport(tx: Tx, id: string): Promise<ReportRow> {
  const row = await readReport(tx, id);
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/** The links that open the report now, or will show its next approval: neither stopped nor past their last day, and made for the company and the audience that it is for. */
export async function openLinks(tx: Tx, id: string): Promise<{ id: string; made_on: string }[]> {
  return (
    await tx.execute<{ id: string; made_on: string }>(
      sql`select l.id, (l.created_at at time zone pr.time_zone)::date::text as made_on
          from report_link l join outgoing o on o.id = l.report_id join report r on r.outgoing_id = o.id join project pr on pr.id = o.project_id
          where l.report_id = ${id} and l.revoked_at is null and l.expires_at > now() and l.audience = r.audience and l.to_party_id is not distinct from o.to_party_id
          order by l.created_at, l.id`,
    )
  ).rows;
}

/** A report's figure rows, with who edited each by hand. */
export async function readFigures(tx: Tx, reportId: string): Promise<(FigureRow & { id: string })[]> {
  return (
    await tx.execute<{ id: string; key: string; label: string; unit: FigureUnit; source: FigureSource; computed: FigureValue; edited: FigureValue | null; edited_by: string | null }>(
      sql`select f.id, f.key, f.label, f.unit, f.source, f.computed, f.edited, u.name as edited_by
          from report_figure f left join app_user u on u.id = f.edited_by where f.report_id = ${reportId} order by f.key`,
    )
  ).rows.map((f) => ({ id: f.id, key: f.key, label: f.label, unit: f.unit, source: f.source, computed: f.computed, edited: f.edited, editedBy: f.edited_by }));
}

/**
 * The figures object of the content, from the rows: the value shown and whether it was edited by hand
 * to differ from the value computed, with the figure's unit, label and source, the computed value and
 * who edited it, which the history copy keeps.
 */
export function contentFigures(rows: readonly FigureRow[]): ReportContent['figures'] {
  const same = (a: FigureValue, b: FigureValue) => JSON.stringify(a) === JSON.stringify(b);
  return Object.fromEntries(
    rows.map((r) => {
      const edited = r.edited !== null && !same(r.edited, r.computed);
      return [r.key, { value: r.edited ?? r.computed ?? null, edited, unit: r.unit, from: r.source, computedValue: r.computed, editedBy: edited ? r.editedBy : null }];
    }),
  );
}

/** The figures a composition gives, as the content shows them before any hand edit: for the live view, which holds no edit. */
export function composedFigures(specs: readonly FigureSpec[]): ReportContent['figures'] {
  return contentFigures(specs.map((s) => ({ key: s.key, label: s.label, unit: s.unit, source: s.source, computed: s.computed, edited: null, editedBy: null })));
}

/** The hand edit that a figure keeps when it is composed again: its own, or that of the same fact where the report already gave it elsewhere. */
const editKept = (existing: readonly FigureRow[], spec: FigureSpec): FigureRow | undefined => existing.find((e) => e.key === spec.key) ?? existing.find((e) => e.edited !== null && sameFact(e, spec));

/** The figures of a composition as the content would show them, each hand edit kept. Nothing is written. */
export function keepingEdits(existing: readonly FigureRow[], specs: readonly FigureSpec[]): ReportContent['figures'] {
  return contentFigures(
    specs.map((s) => {
      const kept = editKept(existing, s);
      return { key: s.key, label: s.label, unit: s.unit, source: s.source, computed: s.computed, edited: kept?.edited ?? null, editedBy: kept?.editedBy ?? null };
    }),
  );
}

/**
 * Writes a composition's figures: a new figure is added, with the hand edit of the same fact where the
 * report already gave it elsewhere, a figure still composed takes its new computed value and keeps any
 * hand edit, and a figure no longer composed is removed. Returns the rows as they now stand.
 */
async function writeFigures(tx: Tx, report: { id: string; projectId: string }, specs: readonly FigureSpec[]): Promise<(FigureRow & { id: string })[]> {
  const existing = await readFigures(tx, report.id);
  const keys = new Set(specs.map((s) => s.key));
  for (const old of existing) if (!keys.has(old.key)) await tx.execute(sql`delete from report_figure where id = ${old.id}`);
  for (const spec of specs) {
    const found = existing.find((e) => e.key === spec.key);
    if (found) {
      if (JSON.stringify(found.computed) === JSON.stringify(spec.computed) && JSON.stringify(found.source) === JSON.stringify(spec.source) && found.label === spec.label && found.unit === spec.unit) continue;
      await tx.execute(sql`update report_figure set label = ${spec.label}, unit = ${spec.unit}, source = ${JSON.stringify(spec.source)}::jsonb,
                             computed = ${JSON.stringify(spec.computed)}::jsonb, updated_at = now() where id = ${found.id}`);
    } else {
      const edited = editKept(existing, spec)?.edited ?? null;
      await tx.execute(sql`insert into report_figure (id, org_id, project_id, report_id, key, label, unit, source, computed, edited)
                           values (app.uuidv7(), app.org_id(), ${report.projectId}, ${report.id}, ${spec.key}, ${spec.label}, ${spec.unit},
                                   ${JSON.stringify(spec.source)}::jsonb, ${JSON.stringify(spec.computed)}::jsonb, ${edited === null ? null : JSON.stringify(edited)}::jsonb)`);
    }
  }
  return readFigures(tx, report.id);
}

export interface NewReport {
  projectId: string;
  kind: ReportKind;
  audience: ReportAudience;
  language: 'en' | 'ar' | 'both';
  partyId: string | null;
  milestoneTaskId: string | null;
  /** The rule and the day that it is made for, when the communication plan owes it. */
  rule: { id: string; on: string; communicationItemId: string | null; templateId: string | null } | null;
}

/** Reports that follow one another: those of one kind, for the same readers. */
type Readers = Pick<NewReport, 'projectId' | 'kind' | 'audience' | 'partyId'>;

const sameReaders = (r: Readers) => sql`o.project_id = ${r.projectId} and rp.kind = ${r.kind}::report_kind and rp.audience = ${r.audience}::report_audience and o.to_party_id is not distinct from ${r.partyId}::uuid`;

/** The last day that a report tells of. One given ahead of its day, while a period still ran to that day, tells of nothing after the day its facts are of. */
const tellsUpTo = sql`least(o.period_to, (o.content->>'composedOn')::date)`;

/** Up to which day the same readers were given a report of this kind, or null. One that goes past `to` comes after the one that ends there. */
async function givenUpTo(tx: Tx, r: Readers, to: string): Promise<string | null> {
  const row = (
    await tx.execute<{ on: string | null }>(
      sql`select max(${tellsUpTo})::text as on from outgoing o join report rp on rp.outgoing_id = o.id where ${sameReaders(r)} and o.status = 'sent' and ${tellsUpTo} <= ${to}::date`,
    )
  ).rows[0];
  return row?.on ?? null;
}

/** A report that was given, as the giving knows it: what it holds isn't read again. */
export type GivenOne = Pick<ReportRow, 'id' | 'project_id' | 'kind' | 'audience' | 'to_party_id'>;

/**
 * The drafts that tell the same readers again of days that a report which they were given tells of: those that begin there by
 * themselves, and that nobody outside may have read already, as one that was approved before.
 */
export async function draftsTellingAgain(tx: Tx, given: GivenOne): Promise<string[]> {
  const upTo = sql`(select ${tellsUpTo} from outgoing o where o.id = ${given.id})`;
  return (
    await tx.execute<{ id: string }>(
      sql`select o.id from outgoing o join report rp on rp.outgoing_id = o.id
          where ${sameReaders({ projectId: given.project_id, kind: given.kind, audience: given.audience, partyId: given.to_party_id })} and rp.kind <> 'milestone_closure'
            and o.status = 'draft' and o.period_to >= ${upTo} and coalesce((o.content->>'since')::date, o.period_from) <= ${upTo} and o.content->>'startChosen' is null
            and not exists (select 1 from outgoing_approval a where a.outgoing_id = o.id) order by o.created_at, o.id`,
    )
  ).rows.map((r) => r.id);
}

/** The days that a report tells of, as its content keeps them. */
type Days = Pick<ReportContent, 'period' | 'startChosen' | 'since' | 'date'>;

/** Whether nobody ended a report's period elsewhere: it ends on the day its facts are of, and never past its own. */
const endsByItself = (c: ReportContent) => c.period.to === c.date || c.period.to === earlierOf(c.date, composedDay(c));

/**
 * The day that a report is for, and the last one it tells of, once its facts are of `today`. What a rule asks for keeps the day it
 * is due; one made by hand is for the day on which it was brought up to date last. A period that somebody ended elsewhere stays.
 * `asked`: the last day that somebody asks for, today at the latest.
 */
export function endsOn({ rule_id, content }: Pick<ReportRow, 'rule_id' | 'content'>, today: string, asked?: string): { date: string; to: string } {
  if (asked ? asked < today : !endsByItself(content)) return { date: content.date, to: asked ?? content.period.to };
  const date = rule_id || content.date > today ? content.date : today;
  return { date, to: asked ?? earlierOf(date, today) };
}

/**
 * The days that a report tells of when it ends on a day (section 12.2): from the one that somebody chose, else from the day after the
 * last one given. Until its readers were given one, what a draft told of since it was made stays in it as it goes on.
 */
async function daysOf(tx: Tx, r: Readers, { date, to }: { date: string; to: string }, sources: ReportSources, { chosen = null, held = null }: { chosen?: string | null; held?: string | null } = {}): Promise<Days> {
  const given = await givenUpTo(tx, r, to);
  const first = beginsOn(r.kind, to, given, sources.schedule.startsOn);
  const itself = given === null && held !== null ? earlierOf(held, first) : first;
  // The sponsor's one page is of a day, and says what changed since the last one.
  if (r.kind === 'sponsor_summary') return { date, period: { from: to, to }, since: first };
  if (chosen !== null && chosen !== itself) return { date, period: { from: earlierOf(chosen, to), to }, startChosen: true };
  return { date, period: { from: itself, to } };
}

/**
 * Writes a document's content, keeping its figures as their rows say, with its words in each of its
 * languages as they read on the day it was composed.
 */
async function writeContent(tx: Tx, id: string, version: number, content: ReportContent, rows: readonly FigureRow[]): Promise<number> {
  const doc = (await tx.execute<{ title: string }>(sql`select title from outgoing where id = ${id}`)).rows[0];
  if (!doc) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  const full = freezeContent({ ...content, figures: contentFigures(rows) }, { title: doc.title });
  const updated = (
    await tx.execute<{ version: number }>(
      sql`update outgoing set content = ${JSON.stringify(full)}::jsonb, updated_at = now(), version = version + 1
          where id = ${id} and version = ${version} and status = 'draft' returning version`,
    )
  ).rows[0];
  if (!updated) {
    const status = (await tx.execute<{ status: string }>(sql`select status from outgoing where id = ${id}`)).rows[0]?.status;
    throw new TRPCError(status === undefined ? { code: 'NOT_FOUND', message: 'notFound' } : status !== 'draft' ? { code: 'BAD_REQUEST', message: 'notDraft' } : { code: 'CONFLICT', message: 'changedElsewhere' });
  }
  return updated.version;
}

/**
 * Composes a new report from the project's data and writes it as a draft, with its figures. Returns
 * its id, or null when the caller cannot read the project's plan.
 */
export async function createReport(tx: Tx, userId: string, pinnedToday: string | undefined, r: NewReport): Promise<{ id: string; sources: ReportSources } | null> {
  const sources = await loadSources(tx, r.projectId, userId, pinnedToday);
  if (!sources) return null;
  const date = r.rule?.on ?? sources.today;
  const days = await daysOf(tx, r, { date, to: earlierOf(date, sources.today) }, sources);
  const { period } = days;
  const milestone = r.milestoneTaskId ? (sources.plan.tasks.find((t) => t.id === r.milestoneTaskId)?.name ?? null) : null;
  const request: ComposeRequest = {
    kind: r.kind,
    audience: r.audience,
    period,
    since: days.since ?? period.from,
    partyId: r.partyId,
    milestoneTaskId: r.milestoneTaskId,
    blocks: defaultBlocks(r.kind, r.audience, r.milestoneTaskId !== null, sources.agile !== null),
    addedEntries: [],
    custom: [],
    parts: [],
  };
  const composition = composeReport(sources, request);
  const content: ReportContent = {
    kind: 'report',
    reportKind: r.kind,
    audience: r.audience,
    language: r.language,
    ...days,
    composedOn: sources.today,
    milestoneTaskId: r.milestoneTaskId,
    blocks: composition.blocks,
    figures: {},
    entries: composition.entries,
    includedOnPurpose: [],
    removed: [],
    words: {},
    ...(sources.agile ? { items: composition.items, releases: composition.releases } : {}),
  };
  const titleLocale = r.language === 'ar' ? 'ar' : 'en';
  const title = reportTitle(titleLocale, r.kind, date, milestone);
  const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
  await tx.execute(sql`insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, period_from, period_to, rule_id, occurs_on, content, created_by)
                       values (${id}, app.org_id(), ${r.projectId}, 'report', ${title}, ${r.language}::document_language, ${r.partyId}, ${period.from}::date, ${period.to}::date,
                               ${r.rule?.id ?? null}::uuid, ${r.rule?.on ?? null}::date, ${JSON.stringify(content)}::jsonb, app.user_id())`);
  await tx.execute(sql`insert into report (outgoing_id, org_id, project_id, kind, audience, template_id, communication_item_id)
                       values (${id}, app.org_id(), ${r.projectId}, ${r.kind}::report_kind, ${r.audience}::report_audience, ${r.rule?.templateId ?? null}::uuid,
                               ${r.rule?.communicationItemId ?? null}::uuid)`);
  const rows = await writeFigures(tx, { id, projectId: r.projectId }, composition.figures);
  await writeContent(tx, id, 1, content, rows);
  return { id, sources };
}

/**
 * A draft's content composed again: the blocks, the entries, and the items and releases of the sprints with them, which approval
 * checks (docs/delivery-and-agile.md section 17.5), so they are always those that the blocks show. Work that no longer runs in
 * sprints leaves none.
 */
function composedAgain(was: ReportContent, sources: ReportSources, composition: Composition, parts: NonNullable<ReportContent['parts']>): ReportContent {
  const agile = sources.agile ? { items: composition.items, releases: composition.releases, ...(parts.length > 0 ? { parts } : {}) } : {};
  const { items: _items, releases: _releases, parts: _parts, ...kept } = was;
  return { ...kept, ...agile, composedOn: sources.today, blocks: composition.blocks, entries: composition.entries };
}

/** What somebody sets a draft up with: the company it is for, its languages, and the days it covers. */
export interface SetUp {
  partyId: string;
  language: ReportContent['language'];
  period: ReportContent['period'];
}

/**
 * Writes what a draft is set up with and the days that it tells of by now, with the title that says its day in its own language; a
 * title that somebody gave it stays.
 */
async function setUpNow(tx: Tx, sources: ReportSources, report: ReportRow, version: number, to: Partial<SetUp> = {}): Promise<ReportRow> {
  const { startChosen, since: _since, ...was } = report.content;
  const partyId = to.partyId ?? report.to_party_id;
  const language = to.language ?? was.language;
  const readers: Readers = { projectId: report.project_id, kind: report.kind, audience: report.audience, partyId };
  const days = await daysOf(tx, readers, endsOn(report, sources.today, to.period?.to), sources, { chosen: to.period?.from ?? (startChosen ? was.period.from : null), held: was.period.from });
  const content: ReportContent = { ...was, ...days, language };
  const titleOf = (c: ReportContent) => reportTitle(c.language === 'ar' ? 'ar' : 'en', c.reportKind, c.date, milestoneName(c));
  const title = report.title === titleOf(report.content) ? titleOf(content) : report.title;
  const { period } = content;
  await tx.execute(sql`update outgoing set title = ${title}, language = ${language}::document_language, to_party_id = ${partyId}::uuid, period_from = ${period.from}::date, period_to = ${period.to}::date
                       where id = ${report.id} and version = ${version} and status = 'draft'`);
  return { ...report, title, language, to_party_id: partyId, period_from: period.from, period_to: period.to, content };
}

/**
 * "Compose again" (section 12.3): every computed value is brought up to date, each hand edit kept,
 * the blocks the managers added or removed kept as they left them, and the entries they added kept.
 * Its period goes on with its facts. `to`: set up otherwise in the same step.
 */
export async function composeAgain(tx: Tx, userId: string, pinnedToday: string | undefined, as: ReportRow, version: number, to: Partial<SetUp> = {}): Promise<number> {
  const sources = await loadSources(tx, as.project_id, userId, pinnedToday, null, customIdsOf(as.content));
  if (!sources) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  const report = await setUpNow(tx, sources, as, version, to);
  const { content, specs } = composedOver(sources, report);
  const rows = await writeFigures(tx, { id: report.id, projectId: report.project_id }, specs);
  return writeContent(tx, report.id, version, content, rows);
}

/** A report's content composed over from these sources, with the blocks it has and the entries its managers added, and the figures that go with it. */
export function composedOver(sources: ReportSources, report: Pick<ReportRow, 'to_party_id' | 'content'>): { content: ReportContent; specs: readonly FigureSpec[] } {
  const c = report.content;
  const blocks = c.blocks.map((b) => b.key);
  const composed = new Set(composeReport(sources, requestOf(report, blocks, [])).entries);
  const composition = composeReport(sources, requestOf(report, blocks, c.entries.filter((e) => !composed.has(e))));
  return { content: composedAgain(c, sources, composition, c.parts ?? []), specs: composition.figures };
}

/** The saved custom reports a report holds as its `custom` block, in order. */
export function customIdsOf(content: Pick<ReportContent, 'blocks'>): string[] {
  return content.blocks.flatMap((b) => (b.key === 'custom' ? b.tables.map((t) => t.savedReportId) : []));
}

/** What a report is composed from, as its content says, with the saved custom reports it holds unless others are given. */
export function requestOf(report: Pick<ReportRow, 'to_party_id'> & { content: ReportContent }, blocks: ContentBlockKey[], addedEntries: string[], custom = customIdsOf(report.content)): ComposeRequest {
  const c = report.content;
  return { kind: c.reportKind, audience: c.audience, period: c.period, since: c.since ?? c.period.from, partyId: report.to_party_id, milestoneTaskId: c.milestoneTaskId, blocks, addedEntries, custom, parts: c.parts ?? [] };
}

/** Changes the blocks, the entries or the saved custom reports a draft holds, and composes it again with them. */
export async function recompose(
  tx: Tx,
  userId: string,
  pinnedToday: string | undefined,
  as: ReportRow,
  version: number,
  change: { blocks: ContentBlockKey[]; addedEntries: string[]; removed: ReportContent['removed']; includedOnPurpose: string[]; custom?: string[]; parts?: ('burndown' | 'forecast')[] },
): Promise<number> {
  const custom = change.custom ?? customIdsOf(as.content);
  const sources = await loadSources(tx, as.project_id, userId, pinnedToday, null, custom);
  if (!sources) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  const report = await setUpNow(tx, sources, as, version);
  const parts = change.parts ?? report.content.parts ?? [];
  const composition = composeReport(sources, { ...requestOf(report, change.blocks, change.addedEntries, custom), parts });
  const rows = await writeFigures(tx, { id: report.id, projectId: report.project_id }, composition.figures);
  return writeContent(tx, report.id, version, { ...composedAgain(report.content, sources, composition, parts), removed: change.removed, includedOnPurpose: change.includedOnPurpose }, rows);
}

/**
 * A manager changes one figure by hand, or takes the computed value back (null), wherever the report
 * gives that fact. The status, its "since" day and the forecast's dates are never edited by hand
 * (`computedOnly`), and neither is a date the contract gives (`contractDates`).
 */
export async function editFigure(tx: Tx, report: ReportRow, version: number, key: string, value: FigureValue | null): Promise<number> {
  const figures = await readFigures(tx, report.id);
  const figure = figures.find((f) => f.key === key);
  if (!figure) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  if (value !== null && (computedOnly(figure.source) || contractDates(report.content.blocks).has(key))) throw new TRPCError({ code: 'BAD_REQUEST', message: 'notEditable' });
  if (value !== null && !fitsUnit(figure.unit, value)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'badValue' });
  const edited = value === null || JSON.stringify(value) === JSON.stringify(figure.computed) ? null : value;
  for (const place of figures.filter((f) => sameFact(f, figure)))
    await tx.execute(sql`update report_figure set edited = ${edited === null ? null : JSON.stringify(edited)}::jsonb, updated_at = now() where id = ${place.id}`);
  return writeContent(tx, report.id, version, report.content, await readFigures(tx, report.id));
}

/** Whether a value can stand for a figure of its unit when typed by hand: a calendar date, an amount in whole minor units, a count, or text. A status never is. */
export function fitsUnit(unit: FigureUnit, value: FigureValue): boolean {
  switch (unit) {
    case 'date':
      return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
    case 'minor':
      return typeof value === 'string' && /^\d{1,15}$/.test(value);
    case 'count':
      return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 1_000_000;
    case 'points':
      return typeof value === 'number' && value >= 0 && value < 100_000 && Number.isInteger(value * 10);
    case 'status':
      return false;
    case 'text':
      return typeof value === 'string' && value.trim().length > 0 && value.length <= 300;
  }
}

/** Writes a draft's words, as they stand. */
export async function writeWords(tx: Tx, report: ReportRow, version: number, words: ReportContent['words']): Promise<number> {
  return writeContent(tx, report.id, version, { ...report.content, words }, await readFigures(tx, report.id));
}

/**
 * Writes the content as the project manager approves it, just before approving: what they include
 * on purpose, the organisation's logo file, and the words as they read on the day it was composed, so
 * the fingerprint covers each of them. A draft keeps the words of a language that it was taken out of; what is approved holds its own alone.
 */
export async function readyForApproval(tx: Tx, report: ReportRow, version: number, included: string[]): Promise<number> {
  const logo = await organisationLogo(tx);
  const { content } = report;
  const words = Object.fromEntries(languagesOf(content.language).flatMap((l) => (content.words[l] ? [[l, content.words[l]]] : [])));
  return writeContent(tx, report.id, version, { ...content, words, includedOnPurpose: included, logo }, await readFigures(tx, report.id));
}
