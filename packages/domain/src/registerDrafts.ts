/**
 * What code drafts into the registers on its own, without Deputy (docs/spaces-and-registers.md
 * section 8; docs/prd.md section 6): only what comes straight from a source, never a judgement.
 *
 * Starting the registers composes:
 * - a stakeholder row for each person on the project except the project manager, with their party and role;
 * - a communication item for each confirmed reporting or notice obligation our side owes, with the
 *   obligation's wording as what it is and its frequency as written;
 * - a quality check for each acceptance criterion, on the deliverable it belongs to by the rule the
 *   scope plan uses (planCompose.ts);
 * and nothing for the matrix, whose empty rows are the confirmed deliverables themselves.
 *
 * Keeping them current, code alone drafts what needs no judgement: an issue for a risk that happened
 * or an assumption proved wrong, and a stakeholder row for someone new on the project. A lesson from
 * a decision that turned out otherwise than expected is drafted when its outcome is recorded
 * (decisions.ts, outcomeDraftsLesson).
 */
import type { ItemFields } from './contract';
import { deliverableOfCriterion, normName } from './planCompose';

/** A person of the project, as the stakeholder drafts read them. */
export interface DraftPerson {
  id: string;
  partyId: string;
  roleTitle: string | null;
  /** Their project role, when they have an account on the project. */
  projectRole: string | null;
  onProject: boolean;
}

/**
 * A stakeholder draft for each person on the project except the project manager, whose register it
 * is, leaving out anyone who already has a live row. The role is their role title.
 */
export function stakeholderDrafts(people: readonly DraftPerson[], hasRow: ReadonlySet<string>): { personId: string; partyId: string; role: string | null }[] {
  return people
    .filter((p) => p.onProject && p.projectRole !== 'manager' && !hasRow.has(p.id))
    .map((p) => ({ personId: p.id, partyId: p.partyId, role: p.roleTitle?.trim() ? p.roleTitle.trim().slice(0, 200) : null }));
}

export interface DraftFact<F = unknown> {
  id: string;
  fields: F;
}

/**
 * A communication item for each confirmed reporting or notice obligation our side owes, leaving out
 * any obligation an item already answers. A report repeats, so it is a report; a notice is a
 * message sent when its event happens.
 */
export function obligationMessages(
  obligations: readonly DraftFact<ItemFields<'obligation'>>[],
  answered: ReadonlySet<string>,
): { factId: string; what: string; frequency: string | null; kind: 'report' | 'message' }[] {
  return obligations
    .filter((o) => (o.fields.owedBy === 'supplier' || o.fields.owedBy === 'both') && (o.fields.kind === 'report' || o.fields.kind === 'notice') && !answered.has(o.id))
    .map((o) => {
      const frequency = (o.fields.recurrence ?? o.fields.dueRule ?? '').trim();
      return {
        factId: o.id,
        what: o.fields.description.trim().slice(0, 300),
        frequency: frequency === '' ? null : frequency.slice(0, 200),
        kind: o.fields.kind === 'report' ? ('report' as const) : ('message' as const),
      };
    });
}

/**
 * A quality check for each acceptance criterion the contract ties to one deliverable by name,
 * leaving out a criterion already checked on it. A criterion that could belong to two deliverables,
 * or names none, gets no check, as the scope plan gives it to none.
 */
export function qualityDrafts(
  deliverables: readonly DraftFact<ItemFields<'deliverable'>>[],
  criteria: readonly DraftFact<ItemFields<'acceptance_criterion'>>[],
  checked: ReadonlySet<string>,
): { deliverableFactId: string; criterionFactId: string; check: string }[] {
  return attachedCriteria(
    deliverables,
    criteria.filter((c) => !checked.has(c.id)),
  );
}

/** The contract's acceptance criteria that name one deliverable of the project, each with it. */
export function attachedCriteria(
  deliverables: readonly DraftFact<ItemFields<'deliverable'>>[],
  criteria: readonly DraftFact<ItemFields<'acceptance_criterion'>>[],
): { deliverableFactId: string; criterionFactId: string; check: string }[] {
  return criteria.flatMap((c) => {
    const deliverable = deliverableOf(deliverables, c);
    return deliverable ? [{ deliverableFactId: deliverable.id, criterionFactId: c.id, check: c.fields.criterion.trim().slice(0, 600) }] : [];
  });
}

/** The one deliverable a criterion names, or none. */
function deliverableOf(deliverables: readonly DraftFact<ItemFields<'deliverable'>>[], c: DraftFact<ItemFields<'acceptance_criterion'>>) {
  if (c.fields.deliverable === null) return undefined;
  const name = deliverableOfCriterion(
    c.fields.deliverable,
    deliverables.map((d) => d.fields.title),
  );
  return name === null ? undefined : deliverables.find((d) => normName(d.fields.title) === name);
}

/**
 * The contract's acceptance criteria that belong to no deliverable: they name none, or one that is not
 * among the project's, and no quality check carries them yet. The checklist lists them, so that a
 * criterion the contract holds is never left out without a word.
 */
export function unattachedCriteria<C extends DraftFact<ItemFields<'acceptance_criterion'>>>(deliverables: readonly DraftFact<ItemFields<'deliverable'>>[], criteria: readonly C[], checked: ReadonlySet<string>): C[] {
  return criteria.filter((c) => !checked.has(c.id) && !deliverableOf(deliverables, c));
}

/** The clauses a list of criteria cites, each once in the contract's order, for the sentence that names them; none unless every one of them cites a clause. */
export function clausesOf(criteria: readonly { clause: string | null }[]): string[] {
  const cited = criteria.map((c) => c.clause);
  if (cited.some((c) => c === null)) return [];
  return [...new Set(cited as string[])].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}
