/**
 * The step that runs when the manager or co-manager opens the Overview or Contract dates
 * (docs/living-plans.md 5). It runs as the person who opened, in their transaction, so the database
 * checks it like any other request, and it is safe to repeat: two people opening at once leave the
 * same result as one.
 *
 * 1. A new reading gives every fact a new id. A link that finds its fact again by key, unchanged,
 *    is pointed at the new id, so later checks by id keep working. A changed or missing fact is
 *    left alone: it shows as "Check again" or "Needs a new source" until a person looks at it.
 * 2. A delivery the client accepted in the app gets its payment request, which the client
 *    representative cannot compose. A delivery whose request the project manager cancelled gets no
 *    new one here: cancelling is their decision, and they compose it again by hand if they want it
 *    (payments.fromAcceptance).
 *
 * Rows are read and changed in id order, so two people opening at once take their row locks in the
 * same order and never wait on each other in a cycle.
 */
import { resolveFactLink, type FactLink } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { currentFacts, linkFrom, type LiveFact } from './load';
import { composeFromAcceptance, recompose, type DraftRow, type PaymentProblem } from './payments';

/** The new id of a link whose fact a new reading found again, unchanged; null when it needs nothing. */
function movedTo(link: FactLink | null, facts: readonly LiveFact[]): string | null {
  if (!link) return null;
  const { state, fact } = resolveFactLink(link, facts);
  return state === 'current' && fact && fact.id !== link.id ? fact.id : null;
}

/**
 * Points links at the facts' new ids. Only the id changes, and the row version does not: what a
 * person confirmed is the same fact, unchanged, so their next save is not refused for it. Returns how
 * many rows changed: a rule kept off the calendar is the project manager's, so row-level security
 * leaves it to them, and it is not counted for the co-manager.
 */
export async function refreshLinks(tx: Tx, projectId: string, facts: readonly LiveFact[]): Promise<number> {
  let refreshed = 0;
  const rules = (
    await tx.execute<Record<string, string | null>>(
      sql`select id, fact_fact_id, fact_fact_key, fact_fact_hash, fact_fact_label, anchor_fact_id, anchor_fact_key, anchor_fact_hash, anchor_fact_label,
                 silence_fact_id, silence_fact_key, silence_fact_hash, silence_fact_label
          from due_rule where project_id = ${projectId} and status <> 'stopped' order by id`,
    )
  ).rows;
  for (const r of rules) {
    const fact = movedTo(linkFrom(r, 'fact'), facts);
    const anchor = movedTo(linkFrom(r, 'anchor'), facts);
    const silence = movedTo(linkFrom(r, 'silence'), facts);
    if (!fact && !anchor && !silence) continue;
    const changed = await tx.execute(sql`update due_rule set fact_fact_id = coalesce(${fact}::uuid, fact_fact_id),
                                           anchor_fact_id = coalesce(${anchor}::uuid, anchor_fact_id),
                                           silence_fact_id = coalesce(${silence}::uuid, silence_fact_id), updated_at = now()
                                         where id = ${r.id} returning id`);
    refreshed += changed.rows.length;
  }

  // "About the contract" is the confirmation of the project manager who gave it: only they point it
  // at the new id. Until then composing and approving use the id it keeps, whose fact is unchanged.
  const setup = (
    await tx.execute<Record<string, string | null>>(
      sql`select id, pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label from contract_setup
          where project_id = ${projectId} and confirmed_by = app.user_id() and app.is_project_manager(project_id)`,
    )
  ).rows[0];
  const pay = setup ? movedTo(linkFrom(setup, 'pay'), facts) : null;
  if (setup && pay) {
    const changed = await tx.execute(sql`update contract_setup set pay_fact_id = ${pay}, updated_at = now() where id = ${setup.id} returning id`);
    refreshed += changed.rows.length;
  }

  // A delivery whose payment request is approved or sent is frozen, and keeps the link it was approved with.
  const deliveries = (
    await tx.execute<Record<string, string | null>>(
      sql`select a.id, a.pay_fact_id, a.pay_fact_key, a.pay_fact_hash, a.pay_fact_label from acceptance a
          where a.project_id = ${projectId} and a.pay_fact_id is not null
            and not exists (select 1 from outgoing o where o.acceptance_id = a.id and o.status in ('approved', 'sent'))
          order by a.id`,
    )
  ).rows;
  for (const a of deliveries) {
    const moved = movedTo(linkFrom(a, 'pay'), facts);
    if (!moved) continue;
    const changed = await tx.execute(sql`update acceptance set pay_fact_id = ${moved}, updated_at = now() where id = ${a.id} returning id`);
    refreshed += changed.rows.length;
  }

  // A draft cites the facts' quotes by id, so it is composed again from the same facts, unchanged,
  // under their new ids. A draft resting on a changed or missing fact waits for "Compose again".
  const drafts = (
    await tx.execute<DraftRow>(
      sql`select id, project_id, acceptance_id, trigger_fact_id, trigger_fact_key, trigger_fact_hash, trigger_fact_label, trigger_on::text,
                 trigger_note, content
          from outgoing where project_id = ${projectId} and status = 'draft' and kind = 'payment_request' order by id`,
    )
  ).rows;
  for (const d of drafts) {
    // The silence clause is the delivery's, which keeps its own link; these two are the draft's.
    const links = [d.content.basis.instalment, d.content.due.term];
    const states = links.map((l) => resolveFactLink(l, facts));
    if (states.some((r) => r.state !== 'current') || !links.some((l) => movedTo(l, facts))) continue;
    const again = await recompose(tx, d, facts, {});
    if (!again.ok) continue;
    const changed = await tx.execute(sql`update outgoing set content = ${JSON.stringify(again.content)}::jsonb, trigger_fact_id = ${again.trigger.id},
                                           trigger_fact_key = ${again.trigger.key}, trigger_fact_hash = ${again.trigger.hash},
                                           trigger_fact_label = ${again.trigger.label}, updated_at = now()
                                         where id = ${d.id} and status = 'draft' returning id`);
    refreshed += changed.rows.length;
  }
  return refreshed;
}

export interface Prepared {
  refreshed: number;
  /** Payment requests composed now. */
  composed: number;
  /** Accepted deliveries whose payment request cannot be composed yet, with the reason. */
  waiting: { acceptanceId: string; problem: PaymentProblem }[];
}

export async function prepare(tx: Tx, projectId: string): Promise<Prepared> {
  const facts = await currentFacts(tx, projectId);
  const refreshed = await refreshLinks(tx, projectId, facts);
  const accepted = (
    await tx.execute<{ id: string }>(
      sql`select a.id from acceptance a
          where a.project_id = ${projectId} and a.status in ('accepted', 'deemed') and a.pay_fact_id is not null
            and not exists (select 1 from outgoing o where o.acceptance_id = a.id)
          order by a.accepted_on, a.id`,
    )
  ).rows;
  let composed = 0;
  const waiting: Prepared['waiting'] = [];
  for (const a of accepted) {
    const outcome = await composeFromAcceptance(tx, a.id, facts);
    if (!outcome.ok) waiting.push({ acceptanceId: a.id, problem: outcome.problem });
    else if (outcome.id) composed++;
  }
  return { refreshed, composed, waiting };
}
