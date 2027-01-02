/**
 * The day that a person gives a fact of the contract themselves is its day: it stands among the contract's dates at once, as a rule they
 * have confirmed, and nobody is asked afterwards when it is due. The rule is one like any other, changed and stopped from its own panel.
 */
import { sql, type Tx } from '@almodeer/db';
import { DEFAULT_REMIND_DAYS, type FactLink, type Side } from '@almodeer/domain';

/** `on`: the day, where the fact holds it in the contract's words alone; without it, the rule follows the day that the fact holds. */
export async function keepItsDay(tx: Tx, projectId: string, { fact, owedBy, on = null, today }: { fact: FactLink; owedBy: Side; on?: string | null; today: string }): Promise<void> {
  const anchor = on ? null : fact;
  await tx.execute(sql`
    insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, fact_fact_id, fact_fact_key, fact_fact_hash, fact_fact_label,
      anchor, anchor_on, anchor_fact_id, anchor_fact_key, anchor_fact_hash, anchor_fact_label, offset_n, offset_unit, offset_direction,
      remind_days, confirmed_by, confirmed_on)
    values (app.uuidv7(), app.org_id(), ${projectId}, 'once', ${fact.label}, ${owedBy}, 'fact', ${fact.id}, ${fact.key}, ${fact.hash}, ${fact.label},
      ${on ? 'date' : 'fact'}::due_anchor, ${on}::date, ${anchor?.id ?? null}::uuid, ${anchor?.key ?? null}, ${anchor?.hash ?? null}, ${anchor?.label ?? null},
      0, 'calendar_days', 'after', ${DEFAULT_REMIND_DAYS}::smallint, app.user_id(), ${today}::date)`);
}

/** The fact is taken back, and its day with it. */
export const letItsDayGo = (tx: Tx, projectId: string, factId: string) =>
  tx.execute(sql`update due_rule set status = 'stopped', updated_at = now(), version = version + 1 where project_id = ${projectId} and fact_fact_id = ${factId} and status = 'active'`);
