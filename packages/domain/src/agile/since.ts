/**
 * "Since you last looked" on a project with sprints (docs/delivery-and-agile.md section 17.6): new
 * kinds of line, each composed under the reader's own access through `app.changes_since`. Who gets a
 * kind follows their project role and their responsibilities: the product owner and the team lead
 * are held on top of a role, so they come as flags. A line about one item reaches its owner too; a
 * line for a client's representatives covers only what is shared with their party. No line takes a
 * person as its subject, and none counts anything by person.
 */
import { AGILE_SINCE_KINDS, SINCE_KINDS_FOR, type AgileSinceKind, type SinceReader } from '../since';

/** Who reads the list, with the responsibilities held on top of a role. */
export interface AgileSinceWho {
  reader: SinceReader;
  productOwner: boolean;
  teamLead: boolean;
}

/** The kinds each reader may get (section 17.6's table); a line about one item also needs `readsAgileLine`. */
export function agileSinceKindsFor(who: AgileSinceWho): AgileSinceKind[] {
  const { reader, productOwner, teamLead } = who;
  const manager = reader === 'manager';
  const out = new Set<AgileSinceKind>();
  if (manager || reader === 'team' || reader === 'sponsor' || productOwner) out.add('sprint_started').add('sprint_closed');
  // An item's owner gets the answer on their own item: every team member may own one.
  if (manager || teamLead || productOwner || reader === 'team' || reader === 'client_rep' || reader === 'vendor_rep') out.add('item_answered');
  if (manager || teamLead) out.add('added_after_start').add('item_stuck');
  if (manager || reader === 'sponsor') out.add('release_delivered').add('release_accepted').add('release_likely_late');
  if (manager) out.add('client_reordered').add('client_asked');
  if (reader === 'client_rep' && productOwner) out.add('request_answered');
  if (reader === 'client_rep' || reader === 'vendor_rep') out.add('newly_shared');
  if (SINCE_KINDS_FOR[reader].includes('status')) out.add('rule_changed');
  return AGILE_SINCE_KINDS.filter((k) => out.has(k));
}
