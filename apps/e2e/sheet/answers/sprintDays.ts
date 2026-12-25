import type { ComingUp } from '@almodeer/domain';

/** The days ahead of a project that works in sprints: a review, the next start and two releases, one with a name of its own. */
export const sprintDays: ComingUp[] = [
  { kind: 'sprint', on: '2027-03-18', moment: 'review', number: 4 },
  { kind: 'sprint', on: '2027-03-21', moment: 'start', number: 5 },
  { kind: 'release', on: '2027-03-22', number: 1, name: '', milestoneId: null },
  { kind: 'release', on: '2027-03-24', number: 2, name: 'Pharmacies approve refills', milestoneId: null },
];
