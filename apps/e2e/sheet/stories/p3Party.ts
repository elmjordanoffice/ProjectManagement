import type { OwnCommitment, PartyData } from '@/commitments/data';
import { TODAY } from './p3Records';

/** What Salma reads of the same plan: her side's own in the order the server sends it, what she can act on first, and the project team by no name. */
export const PARTY: PartyData = {
  today: TODAY,
  myPersonId: 'salma',
  partyName: 'Qamar Health Cluster',
  teamName: 'Sarab Systems',
  managerName: 'Layla Haddad',
  calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] },
  links: [{ predecessorId: '9', successorId: '10' }],
  commitments: [],
};
type PartyRow = PartyData['commitments'][number];
const promised = (taskId: string, name: string, due: string) => ({ taskId, name, due, agreed: false, otherDue: null, kept: false, doneOn: null, waiting: [] });
export const owes = (taskId: string, name: string, due: string, more: Partial<OwnCommitment> = {}): OwnCommitment => ({
  ...promised(taskId, name, due),
  relation: 'owes',
  freed: null,
  percentComplete: 0,
  overdue: false,
  waitsToStart: false,
  needs: 0,
  heldUpBy: [],
  teamWaits: true,
  owners: [{ personId: 'salma', name: 'Salma Rahman', partyName: 'Qamar Health Cluster', confidence: null, checkedOn: null, expectedOn: null, stale: false, note: null }],
  ...more,
});
export const owed = (taskId: string, name: string, due: string, more: Partial<Extract<PartyRow, { relation: 'owed' }>> = {}): PartyRow => ({ ...promised(taskId, name, due), relation: 'owed', needsYou: false, ...more });
export const SALMA: PartyRow[] = [
  owes('35', 'Name the test environment’s approver', '2027-03-01', { overdue: true }),
  owes('9', 'Client review of the design', '2027-02-28', { agreed: true, waitsToStart: true, needs: 2 }),
  owes('21', 'Anonymised test data from the client', '2027-05-23', { agreed: true }),
  owed('10', 'Solution design accepted', '2027-03-07', { needsYou: true }),
  owed('17', 'Integration complete', '2027-04-30'),
];
