/**
 * What the demo's services agreement gives the client, as a manager would confirm it from the contract:
 * ten working days to answer a delivery (7.1), and that no answer counts as acceptance (7.3). Beside
 * them, two that are not theirs to be told of: a term of one deliverable (7.2), and one of our own duties.
 * Hand-written, and taken out again by the test that adds it.
 */
import type pg from 'pg';
import { DEMO } from './harness';

const TERMS: [string, string, string, Record<string, unknown>][] = [
  ['fffffff0-0000-4000-8000-000000001221', 'obligation', '7.1', { owedBy: 'client', kind: 'approval', description: 'Review each deliverable and accept it or list its defects in writing', dueRule: 'Within ten working days of receipt', recurrence: null, noticeDays: 10 }],
  ['fffffff0-0000-4000-8000-000000001222', 'acceptance_criterion', '7.2', { deliverable: 'Portal release', criterion: 'Passes the acceptance tests', measurable: true }],
  ['fffffff0-0000-4000-8000-000000001223', 'acceptance_criterion', '7.3', { deliverable: null, criterion: 'A deliverable is deemed accepted if the Client does not respond within the review period', measurable: true }],
  ['fffffff0-0000-4000-8000-000000001224', 'obligation', '11.3', { owedBy: 'supplier', kind: 'approval', description: 'Agree each change to the plan', dueRule: null, recurrence: null, noticeDays: 5 }],
];
export const REVIEW_TERM = TERMS[0]![0];

export async function addTerms(owner: pg.Client): Promise<() => Promise<void>> {
  for (const [i, [id, kind, clause, fields]] of TERMS.entries()) {
    await owner.query(
      "insert into contract_item (id, org_id, project_id, kind, ordinal, fields, origin, review_status, reviewed_by, reviewed_at) values ($1, $2, $3, $4, $5, $6, 'manual', 'confirmed', $7, now())",
      [id, DEMO.org, DEMO.project, kind, i, JSON.stringify(fields), DEMO.users.layla.id],
    );
    await owner.query(
      `insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
       select app.uuidv7(), $1, $2, 'contract_item', $3, p.id, p.text, 0, length(p.text) from passage p join source_document d on d.id = p.document_id where d.project_id = $2 and p.clause_ref = $4`,
      [DEMO.org, DEMO.project, id, clause],
    );
  }
  return async () => {
    const ids = TERMS.map(([id]) => id);
    await owner.query("delete from citation where subject_type = 'contract_item' and subject_id = any($1)", [ids]);
    await owner.query('delete from contract_item where id = any($1)', [ids]);
  };
}
