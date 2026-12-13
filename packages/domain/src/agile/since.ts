/**
 * "Since you last looked" on a project with sprints (docs/delivery-and-agile.md section 17.6): new
 * kinds of line, each composed under the reader's own access through `app.changes_since`. Who gets a
 * kind follows their project role and their responsibilities: the product owner and the team lead
 * are held on top of a role, so they come as flags. A line about one item reaches its owner too; a
 * line for a client's representatives covers only what is shared with their party. No line takes a
 * person as its subject, and none counts anything by person.
 */
import { SINCE_KINDS_FOR, type SinceReader } from '../since';

export const AGILE_SINCE_KINDS = [
  'sprint_started',
  'sprint_closed',
  'item_answered',
  'added_after_start',
  'release_delivered',
  'release_accepted',
  'release_likely_late',
  'client_reordered',
  'client_asked',
  'newly_shared',
  'item_stuck',
  'rule_changed',
] as const;
export type AgileSinceKind = (typeof AGILE_SINCE_KINDS)[number];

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
  if (reader === 'client_rep' || reader === 'vendor_rep') out.add('newly_shared');
  if (SINCE_KINDS_FOR[reader].includes('status')) out.add('rule_changed');
  return AGILE_SINCE_KINDS.filter((k) => out.has(k));
}

/** What a line says about whom it may reach. */
export interface AgileSinceLineScope {
  kind: AgileSinceKind;
  /** For a line about one item: its owners, and the parties it is shared with. */
  ownerIds?: readonly string[];
  sharedWith?: readonly string[];
}

/**
 * Whether a reader gets one line: their kinds allow it, and a line about one item reaches a team
 * member only as its owner, a client's or vendor's representative only when it is shared with their
 * party. A release's likely date moving past its due date reaches only those who read the likely date.
 */
export function readsAgileLine(who: AgileSinceWho & { personId: string | null; partyId: string | null; readsLikely: boolean }, line: AgileSinceLineScope): boolean {
  if (!agileSinceKindsFor(who).includes(line.kind)) return false;
  if (line.kind === 'release_likely_late') return who.readsLikely;
  if (line.kind !== 'item_answered' && line.kind !== 'newly_shared') return true;
  if (who.reader === 'client_rep' || who.reader === 'vendor_rep') return who.partyId !== null && (line.sharedWith ?? []).includes(who.partyId);
  if (line.kind === 'newly_shared') return false;
  if (who.reader === 'manager' || who.teamLead || who.productOwner) return true;
  return who.personId !== null && (line.ownerIds ?? []).includes(who.personId);
}
