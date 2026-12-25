import type { ComingUp, Matter } from '@almodeer/domain';

/** The days ahead of a project that works in sprints: a review, the next start and two releases, the nearer with work left. */
export const sprintDays: ComingUp[] = [
  { kind: 'sprint', on: '2027-03-18', moment: 'review', number: 4 },
  { kind: 'sprint', on: '2027-03-21', moment: 'start', number: 5 },
  { kind: 'release', on: '2027-03-22', number: 1, name: '', milestoneId: null, undone: { amount: 36, unit: 'points' } },
  { kind: 'release', on: '2027-03-24', number: 2, name: 'Pharmacies approve refills', milestoneId: null },
];

const card = (of: Extract<Matter, { kind: 'sprint' }>['card'] & { on: string }): Matter => ({ kind: 'sprint', key: of.kind, state: 'open', on: of.on, parts: [of.kind], card: of, sprint: 4 });
/** Its cards once their reminders run, each with what may still be changed. */
export const sprintsNear: Matter[] = [
  card({ kind: 'plan_sprint', number: 5, on: '2027-03-14', unestimated: 3 }),
  card({ kind: 'review_and_retrospective', number: 4, on: '2027-03-11', undone: { amount: 9, unit: 'points' } }),
];
