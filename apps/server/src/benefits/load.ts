/**
 * Benefits after go-live as the reader may read them (docs/closure-and-portfolio.md section 5;
 * migration 0109): each confirmed benefit the caller reads, under `register_entry`'s own policy, with the
 * day measuring started, its values and newest verdict from `app.benefit_states`, and what
 * packages/domain/src/benefits.ts says they show on the project's today. The same reading serves the
 * Benefits page, a benefit's page, Today, the sponsor's home, the archived project's Today and the
 * reports, so every place says the same of a benefit.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  benefitState,
  duePeriods,
  dueSince,
  measuredValues,
  measureOf,
  measureReady,
  readValues,
  startingValue,
  type BenefitFacts,
  type BenefitMeasure,
  type BenefitStateKey,
  type BenefitValue,
  type BenefitVerdict,
  type Sharing,
  type ValuesReading,
} from '@almodeer/domain';
import { myPerson } from '../commitments/load';
import { readEntries, registerRole, type RegisterRole } from '../registers/load';

/**
 * How measuring starts, as the words say it (packages/i18n `StartForWords`); `undated` when its milestone is done but
 * no day it was done is recorded (a go-live before the progress history), which a manager settles with a date. `on`: the
 * day it went live, as every page says it, the day it was delivered; measuring starts on the day that was accepted (E164).
 */
export type BenefitStart = { kind: 'go_live'; on?: string; undated?: boolean } | { kind: 'milestone'; name: string; undated?: boolean } | { kind: 'date'; date: string };

type StateRow = {
  benefit_id: string;
  started_on: string | null;
  start_milestone_id: string | null;
  start_done: boolean | null;
  start_done_on: string | null;
  benefit_values: (Omit<BenefitValue, 'value'> & { value: string })[];
  verdict: BenefitVerdict | null;
};

export interface BenefitReading {
  id: string;
  label: string | null;
  number: number | null;
  title: string;
  ownerPersonId: string | null;
  namedPersonIds: string[];
  sharing: Sharing;
  version: number;
  /** Step 3b's words, as written. */
  words: { measure: string | null; startingValue: string | null; target: string | null };
  targetDate: string | null;
  fields: Record<string, unknown>;
  measure: BenefitMeasure;
  /** Whether how often it is measured is set, which recording a value needs. */
  measureReady: boolean;
  start: BenefitStart | null;
  /** The day measuring started by the milestone or date alone, set or not. */
  startedOn: string | null;
  facts: BenefitFacts;
  state: BenefitStateKey;
  reading: ValuesReading;
  baseline: { for: string; value: string } | null;
  latest: { for: string; value: string } | null;
  /** The values since measuring started, one per period, oldest first. */
  measured: { id: string; for: string; value: string }[];
  /** The periods due a value, oldest first. */
  due: string[];
  verdict: BenefitVerdict | null;
}

const vf = (v: { for: string; value: string } | null) => (v ? { for: v.for, value: v.value } : null);

/** The milestone that is the project's go-live, as the caller reads the Schedule. */
export async function goLiveOf(tx: Tx, projectId: string): Promise<string | null> {
  return (await tx.execute<{ id: string | null }>(sql`select app.benefit_start_milestone(${projectId}) as id`)).rows[0]?.id ?? null;
}

/** The project's milestones by id, with go-live's, as the caller reads the Schedule. */
async function milestones(tx: Tx, projectId: string): Promise<{ names: Map<string, string>; key: string | null }> {
  const rows = (await tx.execute<{ id: string; name: string }>(sql`select id, name from plan_task where project_id = ${projectId} and duration = 0 and kind = 'task'`)).rows;
  return { names: new Map(rows.map((r) => [r.id, r.name])), key: await goLiveOf(tx, projectId) };
}

/** Each confirmed benefit of the project the caller reads, worked out on the project's today. */
export async function readBenefits(tx: Tx, projectId: string, today: string): Promise<BenefitReading[]> {
  const entries = await readEntries(tx, projectId, { kinds: ['benefit'], state: 'confirmed' });
  if (entries.length === 0) return [];
  const states = new Map(
    (
      await tx.execute<StateRow>(
        sql`select benefit_id, started_on::text, start_milestone_id, start_done, app.milestone_done_on(start_milestone_id)::text as start_done_on, benefit_values, verdict from app.benefit_states(${projectId})`,
      )
    ).rows.map((r) => [r.benefit_id, r]),
  );
  const ms = await milestones(tx, projectId);
  return entries.map((e) => {
    const s = states.get(e.id);
    const measure = measureOf(e.fields);
    const ready = measureReady(measure);
    const from = measure.measureFrom;
    const milestoneId = from && 'milestone' in from ? from.milestone : (s?.start_milestone_id ?? null);
    const startedOn = s?.started_on ?? null;
    // Done, but with no day recorded to start from: said so, and a manager sets a date; no day is made up.
    const undated = startedOn === null && s?.start_done === true ? { undated: true } : {};
    const start: BenefitStart | null =
      from && 'date' in from
        ? { kind: 'date', date: from.date }
        : milestoneId === null
          ? null
          : milestoneId === ms.key
            ? { kind: 'go_live', ...(s?.start_done_on ? { on: s.start_done_on } : {}), ...undated }
            : ms.names.has(milestoneId)
              ? { kind: 'milestone', name: ms.names.get(milestoneId)!, ...undated }
              : null;
    const values: BenefitValue[] = (s?.benefit_values ?? []).map((v) => ({ ...v, value: v.value }));
    const verdict = s?.verdict ?? null;
    const facts: BenefitFacts = {
      measure,
      targetDate: typeof e.fields.targetDate === 'string' ? e.fields.targetDate : null,
      // A benefit is measured once how often is set and its milestone is done, or its date has come.
      startedOn: ready ? startedOn : null,
      values,
      verdict,
    };
    const state = benefitState(facts, today);
    const measured = measuredValues(facts);
    const str = (k: string) => (typeof e.fields[k] === 'string' ? (e.fields[k] as string) : null);
    return {
      id: e.id,
      label: e.number === null ? null : `B${e.number}`,
      number: e.number,
      title: e.title,
      ownerPersonId: e.owner_person_id,
      namedPersonIds: e.named_person_ids,
      sharing: e.sharing,
      version: e.version,
      words: { measure: str('measure'), startingValue: str('startingValue'), target: str('target') },
      targetDate: facts.targetDate,
      fields: e.fields,
      measure,
      measureReady: ready,
      start,
      startedOn,
      facts,
      state: state.key,
      reading: readValues(facts, today),
      baseline: vf(startingValue(values)),
      latest: vf(measured[measured.length - 1] ?? null),
      measured: measured.map((v) => ({ id: v.id, for: v.for, value: v.value })),
      due: duePeriods(facts, today),
      verdict,
    };
  });
}

/** Whether the caller may record a benefit's values and verdicts: its owner, through the person linked to their account, or a manager. */
export function mayRecord(b: Pick<BenefitReading, 'ownerPersonId'>, role: RegisterRole, me: string | null): boolean {
  return role === 'manager' || (role !== null && me !== null && b.ownerPersonId === me);
}

/** A value due, as Today and the sponsor's home list it: the oldest period due of a benefit the caller owns. */
export interface DueLine {
  benefitId: string;
  label: string | null;
  title: string;
  every: BenefitMeasure['every'];
  period: string;
  since: string;
  /** How many periods are due in all. */
  periods: number;
}

/** The values due to the caller on the project: those of the benefits they own, whatever their role (section 5.7). */
export async function dueToMe(tx: Tx, projectId: string, today: string): Promise<DueLine[]> {
  const role = await registerRole(tx, projectId);
  if (!role) return [];
  const me = await myPerson(tx, projectId);
  if (!me) return [];
  return (await readBenefits(tx, projectId, today))
    .filter((b) => b.ownerPersonId === me && b.due.length > 0)
    .map((b) => ({ benefitId: b.id, label: b.label, title: b.title, every: b.measure.every, period: b.due[0]!, since: dueSince(b.due[0]!), periods: b.due.length }));
}

/** A person's name by their account, for "Recorded on {date} · {name}". */
export async function userNames(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = (await tx.execute<{ id: string; name: string }>(sql`select id, name from app_user where id = any(${sql.param([...new Set(ids)])}::uuid[])`)).rows;
  return new Map(rows.map((r) => [r.id, r.name]));
}

