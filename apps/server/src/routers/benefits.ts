/**
 * Benefits after go-live (docs/closure-and-portfolio.md section 5; decisions E118 to E124): how each
 * benefit is measured, its values recorded, corrected or imported, its verdict, and the values due.
 * Every route runs as the person asking: a benefit is read under `register_entry`'s own policy, its
 * values and verdicts as the benefit is read, and every write goes through migration 0109's definer
 * functions, which admit the benefit's owner (the sponsor among them, E123) and the project's managers,
 * on an archived project too (E122). The server asks packages/domain first, so a refusal says why in
 * the reader's words; the database refuses the same again.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  MeasureChangeSchema,
  MEASURE_FIELDS,
  VALUE_REFUSALS,
  measureSetOf,
  readImportRows,
  valueRefusal,
  valueToCorrect,
  verdictsOffered,
  VERDICTS,
  type BenefitValueKind,
  type ImportRowReading,
  type MeasureField,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager } from '../access';
import { dueToMe, goLiveOf, mayRecord, readBenefits, userNames, type BenefitReading } from '../benefits/load';
import { readBenefitSheet } from '../benefits/import';
import { myPerson } from '../commitments/load';
import { todayOf } from '../living/load';
import { peopleOf, personRef, registerRole } from '../registers/load';
import { storedBytes, storedFileInput, type StoredFile } from '../storedFile';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
/** A value as typed: a decimal number of at most two decimals, below a million million. */
const valueText = z.string().trim().regex(/^-?\d{1,12}(\.\d{1,2})?$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const words = (max: number) => z.string().trim().max(max).nullable().optional();

/** The refusals the database and the domain name, passed on to the reader in their words. */
const REFUSALS = new Set<string>([
  ...VALUE_REFUSALS,
  'notOwner',
  'invalidMeasure',
  'notAMilestone',
  'notMet',
  'verdictNotOffered',
  'nothingToImport',
  'alreadyUndone',
  'nothingToCorrect',
  'documentNotFound',
  'invalidValue',
  'invalidVerdict',
  'reasonTooLong',
  'projectArchived',
]);

/** Runs a write, passing a named refusal of the database on as the reader's refusal. */
async function refusing<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    const err = e as { message?: string; cause?: { message?: string } };
    const message = [err.cause?.message, err.message].find((m) => m && REFUSALS.has(m));
    if (message) throw new TRPCError({ code: message === 'notOwner' ? 'FORBIDDEN' : 'BAD_REQUEST', message });
    throw e;
  }
}

const refuse = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

async function projectOf(tx: Tx, benefitId: string): Promise<string> {
  const row = (await tx.execute<{ project_id: string }>(sql`select project_id from register_entry where id = ${benefitId} and kind = 'benefit' and state = 'confirmed'`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row.project_id;
}

async function archivedOn(tx: Tx, projectId: string): Promise<string | null> {
  return (await tx.execute<{ on: string | null }>(sql`select archived_on::text as on from project where id = ${projectId}`)).rows[0]?.on ?? null;
}

/** One benefit as the screens show it. */
function view(b: BenefitReading, people: Awaited<ReturnType<typeof peopleOf>>, canRecord: boolean) {
  return {
    id: b.id,
    label: b.label,
    title: b.title,
    owner: personRef(people, b.ownerPersonId),
    sharing: b.sharing,
    version: b.version,
    words: b.words,
    targetDate: b.targetDate,
    measure: b.measure,
    measureReady: b.measureReady,
    start: b.start,
    startedOn: b.startedOn,
    state: b.state,
    reading: b.reading,
    baseline: b.baseline,
    latest: b.latest,
    measured: b.measured,
    due: b.due,
    verdict: b.verdict,
    canRecord,
  };
}

/** A benefit the caller reads, with the project's today and what the caller may do on it. */
async function oneBenefit(tx: Tx, id: string, pinned: string | undefined) {
  const projectId = await projectOf(tx, id);
  const today = await todayOf(tx, projectId, pinned);
  const b = (await readBenefits(tx, projectId, today)).find((x) => x.id === id);
  if (!b) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  const role = await registerRole(tx, projectId);
  const me = await myPerson(tx, projectId);
  return { projectId, today, b, role, canRecord: mayRecord(b, role, me) };
}

type ValueRow = {
  id: string;
  kind: BenefitValueKind;
  for_on: string;
  value: string;
  source: 'typed' | 'import';
  import_id: string | null;
  file_name: string | null;
  from_words: string | null;
  document_title: string | null;
  note: string | null;
  replaces_id: string | null;
  reason: string | null;
  recorded_on: string;
  recorded_by: string;
  recorded_at: Date | string;
  withdrawn_on: string | null;
  withdrawn_by: string | null;
};
type VerdictRow = { id: string; verdict: (typeof VERDICTS)[number]; reason: string | null; facts: { for?: string; value?: string; target?: string }; on_day: string; by_user: string; at: Date | string };

/** The rows a preview reads: the file's rows against the project's benefits, as they stand. */
async function previewOf(tx: Tx, files: Parameters<typeof storedBytes>[0], orgId: string, projectId: string, file: StoredFile, pinned: string | undefined) {
  const sheet = readBenefitSheet(await storedBytes(files, orgId, file));
  if (!sheet.ok) throw refuse(sheet.error);
  const today = await todayOf(tx, projectId, pinned);
  const benefits = await readBenefits(tx, projectId, today);
  const rows = readImportRows(sheet.rows, sheet.columns, benefits.map((b) => ({ id: b.id, label: b.label, title: b.title, facts: b.facts })), today);
  return { rows, read: rows.length, benefits, firstRow: sheet.firstRow };
}

/** A row of the preview, named by the sheet's own number for it, so a refused value can be found in the file. */
const rowView = (r: ImportRowReading, benefits: readonly BenefitReading[], firstRow: number) => {
  const b = benefits.find((x) => x.id === r.benefitId);
  return { ...r, row: firstRow + r.index, label: b?.label ?? null, title: b?.title ?? null, every: b?.measure.every ?? null, decimals: b?.measure.decimals ?? 0 };
};

export const benefitsRouter = router({
  /**
   * The Benefits view (section 5.6): each confirmed benefit the reader reads, with what its values show,
   * its values due and its verdict. Anyone who reads no benefit gets none.
   */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      if (!role) return { today: null, manages: false, archivedOn: null, benefits: [] };
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const people = await peopleOf(tx, input.projectId);
      const me = await myPerson(tx, input.projectId);
      const benefits = await readBenefits(tx, input.projectId, today);
      return {
        today,
        manages: role === 'manager',
        archivedOn: await archivedOn(tx, input.projectId),
        benefits: benefits.map((b) => view(b, people, mayRecord(b, role, me))),
      };
    }),
  ),

  /**
   * A benefit's page: how it is measured with who set each field, its values, its verdict, and its
   * history of values, corrections, imports, withdrawals and verdicts, newest first. For the managers,
   * the project's milestones measuring can start from.
   */
  get: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { projectId, today, b, role, canRecord } = await oneBenefit(tx, input.id, ctx.config.ALMODEER_TODAY);
      const people = await peopleOf(tx, projectId);
      const values = (
        await tx.execute<ValueRow>(
          sql`select v.id, v.kind, v.for_on::text, v.value::text, v.source, v.import_id, i.file_name, v.from_words, d.title as document_title, v.note,
                     v.replaces_id, v.reason, v.recorded_on::text, v.recorded_by, v.recorded_at, v.withdrawn_on::text, v.withdrawn_by
              from benefit_value v left join benefit_import i on i.id = v.import_id left join source_document d on d.id = v.from_document_id
              where v.benefit_id = ${b.id} order by v.recorded_at`,
        )
      ).rows;
      const verdicts = (
        await tx.execute<VerdictRow>(sql`select id, verdict, reason, facts, on_day::text, by_user, at from benefit_verdict where benefit_id = ${b.id} order by at`)
      ).rows;
      const set = measureSetOf(b.fields);
      const names = await userNames(tx, [
        ...values.flatMap((v) => [v.recorded_by, ...(v.withdrawn_by ? [v.withdrawn_by] : [])]),
        ...verdicts.map((v) => v.by_user),
        ...Object.values(set).map((s) => s!.by),
      ]);
      const name = (id: string | null) => (id ? (names.get(id) ?? null) : null);
      const replacedBy = new Map(values.filter((v) => v.replaces_id && v.withdrawn_on === null).map((v) => [v.replaces_id!, v.id]));
      const byId = new Map(values.map((v) => [v.id, v]));
      const history = [
        ...values.map((v) => ({
          type: 'value' as const,
          id: v.id,
          at: new Date(v.recorded_at).toISOString(),
          kind: v.kind,
          for: v.for_on,
          value: v.value,
          source: v.source,
          fileName: v.file_name,
          fromWords: v.from_words,
          document: v.document_title,
          note: v.note,
          replaces: v.replaces_id ? { value: byId.get(v.replaces_id)?.value ?? null } : null,
          reason: v.reason,
          on: v.recorded_on,
          by: name(v.recorded_by),
          withdrawn: v.withdrawn_on ? { on: v.withdrawn_on, by: name(v.withdrawn_by) } : null,
          replaced: replacedBy.has(v.id),
        })),
        ...verdicts.map((v) => ({ type: 'verdict' as const, id: v.id, at: new Date(v.at).toISOString(), verdict: v.verdict, reason: v.reason, facts: v.facts, on: v.on_day, by: name(v.by_user) })),
      ].sort((x, y) => y.at.localeCompare(x.at));
      const manages = role === 'manager';
      const milestones = manages
        ? (await tx.execute<{ id: string; name: string }>(sql`select id, name from plan_task where project_id = ${projectId} and duration = 0 and kind = 'task' order by position`)).rows
        : [];
      const latestVerdict = verdicts.at(-1);
      return {
        today,
        manages,
        archivedOn: await archivedOn(tx, projectId),
        benefit: view(b, people, canRecord),
        verdictBy: latestVerdict ? name(latestVerdict.by_user) : null,
        offered: canRecord ? verdictsOffered(b.facts, today) : [],
        measureSet: MEASURE_FIELDS.flatMap((f) => (set[f] ? [{ field: f, on: set[f]!.on, by: name(set[f]!.by) }] : [])),
        history,
        milestones,
        goLiveId: manages ? await goLiveOf(tx, projectId) : null,
      };
    }),
  ),

  /** "Set how it is measured", by the managers: each field given is set, a null clears it, with who set it and the project's day. */
  setMeasure: orgProcedure.input(z.object({ id: z.uuid(), version: z.number().int(), change: MeasureChangeSchema })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const projectId = await projectOf(tx, input.id);
      await requireManager(tx, projectId);
      const change = Object.fromEntries(Object.entries(input.change).filter(([k, v]) => (MEASURE_FIELDS as readonly string[]).includes(k) && v !== undefined)) as Partial<Record<MeasureField, unknown>>;
      if (Object.keys(change).length === 0) throw refuse('invalidMeasure');
      const version = await refusing(async () => (await tx.execute<{ v: number }>(sql`select app.set_benefit_measure(${input.id}, ${input.version}, ${JSON.stringify(change)}::jsonb) as v`)).rows[0]!.v);
      return { version };
    }),
  ),

  /** "Record a value", by the benefit's owner or a manager: for a period that has ended, from when measuring starts. */
  recordValue: orgProcedure
    .input(
      z.object({
        id: z.uuid(),
        kind: z.enum(['starting', 'value']),
        for: isoDate,
        value: valueText,
        fromWords: words(300),
        fromDocumentId: z.uuid().nullable().optional(),
        note: words(500),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const { b, today, canRecord } = await oneBenefit(tx, input.id, ctx.config.ALMODEER_TODAY);
        if (!canRecord) throw new TRPCError({ code: 'FORBIDDEN', message: 'notOwner' });
        const refusal = valueRefusal(b.facts, { kind: input.kind, for: input.for, value: input.value, correcting: false, reason: null }, today);
        if (refusal) throw refuse(refusal);
        const id = await refusing(
          async () =>
            (
              await tx.execute<{ id: string }>(
                sql`select app.record_benefit_value(${input.id}, ${input.kind}, ${input.for}::date, ${input.value}::numeric, ${input.fromWords ?? null}, ${input.fromDocumentId ?? null}::uuid,
                                                   ${input.note ?? null}, null::uuid, null) as id`,
              )
            ).rows[0]!.id,
        );
        return { id };
      }),
    ),

  /** "Correct the value": a new value for the same period, naming the one it replaces, with a reason. Both stay in the history. */
  correctValue: orgProcedure
    .input(
      z.object({
        id: z.uuid(),
        kind: z.enum(['starting', 'value']),
        for: isoDate,
        value: valueText,
        reason: z.string().trim().min(1).max(500),
        fromWords: words(300),
        fromDocumentId: z.uuid().nullable().optional(),
        note: words(500),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const { b, today, canRecord } = await oneBenefit(tx, input.id, ctx.config.ALMODEER_TODAY);
        if (!canRecord) throw new TRPCError({ code: 'FORBIDDEN', message: 'notOwner' });
        const held = valueToCorrect(b.facts.values, input.kind, input.for);
        if (!held) throw refuse('nothingToCorrect');
        const refusal = valueRefusal(b.facts, { kind: input.kind, for: input.for, value: input.value, correcting: true, reason: input.reason }, today);
        if (refusal) throw refuse(refusal);
        const id = await refusing(
          async () =>
            (
              await tx.execute<{ id: string }>(
                sql`select app.record_benefit_value(${input.id}, ${input.kind}, ${input.for}::date, ${input.value}::numeric, ${input.fromWords ?? null}, ${input.fromDocumentId ?? null}::uuid,
                                                   ${input.note ?? null}, ${held.id}::uuid, ${input.reason}) as id`,
              )
            ).rows[0]!.id,
        );
        return { id };
      }),
    ),

  /**
   * The import's preview (section 5.3): each row of the file against the project's benefits, kept,
   * to be corrected, already recorded, or refused saying why; and when the same file was imported
   * before. Nothing is written. The managers only.
   */
  importPreview: orgProcedure.input(projectInput.extend({ file: storedFileInput })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const p = await previewOf(tx, ctx.files, ctx.orgId, input.projectId, input.file, ctx.config.ALMODEER_TODAY);
      const before = (
        await tx.execute<{ imported_on: string; name: string }>(
          sql`select i.imported_on::text, u.name from benefit_import i join app_user u on u.id = i.imported_by
              where i.project_id = ${input.projectId} and i.sha256 = ${input.file.sha256} and i.undone_at is null order by i.imported_at desc limit 1`,
        )
      ).rows[0];
      return {
        rows: p.rows.map((r) => rowView(r, p.benefits, p.firstRow)),
        read: p.read,
        keep: p.rows.filter((r) => r.outcome === 'keep').length,
        correct: p.rows.filter((r) => r.outcome === 'correct').length,
        alreadyImported: before ? { on: before.imported_on, by: before.name } : null,
      };
    }),
  ),

  /**
   * Applies the import as one change: the rows kept, and with "Correct the values" and its one reason
   * the rows that correct a period's value. The file is read again here, so nothing the app sends
   * becomes a value. The managers only.
   */
  importApply: orgProcedure
    .input(projectInput.extend({ file: storedFileInput, correct: z.boolean(), reason: z.string().trim().max(500).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const p = await previewOf(tx, ctx.files, ctx.orgId, input.projectId, input.file, ctx.config.ALMODEER_TODAY);
        const corrections = input.correct ? p.rows.filter((r) => r.outcome === 'correct') : [];
        if (corrections.length > 0 && !input.reason) throw refuse('reasonRequired');
        const rows = [...p.rows.filter((r) => r.outcome === 'keep'), ...corrections].map((r) => ({
          benefit: r.benefitId,
          for: r.for,
          value: r.value,
          fromWords: r.fromWords,
          note: r.note,
          ...(r.replaces ? { replaces: r.replaces.id } : {}),
        }));
        if (rows.length === 0) throw refuse('nothingToImport');
        const id = await refusing(
          async () =>
            (
              await tx.execute<{ id: string }>(
                sql`select app.apply_benefit_import(${input.projectId}, ${input.file.key}, ${input.file.sha256}, ${input.file.name}, ${p.read}, ${JSON.stringify(rows)}::jsonb,
                                                   ${corrections.length > 0 ? input.reason : null}) as id`,
              )
            ).rows[0]!.id,
        );
        return { id, kept: rows.length };
      }),
    ),

  /** The project's imports, newest first, each with what it kept and whether it was undone. The managers only. */
  imports: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const rows = (
        await tx.execute<{ id: string; file_name: string; rows_read: number; rows_kept: number; imported_on: string; imported_by: string; undone_on: string | null; undone_by: string | null }>(
          sql`select id, file_name, rows_read, rows_kept, imported_on::text, imported_by, undone_on::text, undone_by from benefit_import
              where project_id = ${input.projectId} order by imported_at desc`,
        )
      ).rows;
      const names = await userNames(tx, rows.flatMap((r) => [r.imported_by, ...(r.undone_by ? [r.undone_by] : [])]));
      return rows.map((r) => ({
        id: r.id,
        fileName: r.file_name,
        read: r.rows_read,
        kept: r.rows_kept,
        on: r.imported_on,
        by: names.get(r.imported_by) ?? null,
        undone: r.undone_on ? { on: r.undone_on, by: r.undone_by ? (names.get(r.undone_by) ?? null) : null } : null,
      }));
    }),
  ),

  /** "Undo this import": its values withdrawn, kept in the history marked so. Once. The managers only. */
  undoImport: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const withdrawn = await refusing(async () => (await tx.execute<{ n: number }>(sql`select app.undo_benefit_import(${input.id}) as n`)).rows[0]!.n);
      return { withdrawn };
    }),
  ),

  /** A verdict, by the benefit's owner or a manager (section 5.5): realised once met; not realised and stopping with a reason; measuring again after one. */
  verdict: orgProcedure.input(z.object({ id: z.uuid(), verdict: z.enum(VERDICTS), reason: z.string().trim().max(500).nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { b, today, canRecord } = await oneBenefit(tx, input.id, ctx.config.ALMODEER_TODAY);
      if (!canRecord) throw new TRPCError({ code: 'FORBIDDEN', message: 'notOwner' });
      if (!verdictsOffered(b.facts, today).includes(input.verdict)) throw refuse(input.verdict === 'realised' ? 'notMet' : 'verdictNotOffered');
      if ((input.verdict === 'not_realised' || input.verdict === 'stopped') && !input.reason) throw refuse('reasonRequired');
      const id = await refusing(async () => (await tx.execute<{ id: string }>(sql`select app.record_benefit_verdict(${input.id}, ${input.verdict}, ${input.reason || null}) as id`)).rows[0]!.id);
      return { id };
    }),
  ),

  /** The values due to the caller on the project (section 5.7): those of the benefits they own, oldest period first. */
  due: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return { today, archivedOn: await archivedOn(tx, input.projectId), lines: await dueToMe(tx, input.projectId, today) };
    }),
  ),
});
