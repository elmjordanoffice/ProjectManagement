import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** Stages (docs/ui/pages/roles.md section 15) in English. `stagesViewAr.ts` has exactly the same shape. Why a check stands where it does is in `readinessReasons`. */
export const stagesViewEn = {
  /** What a stage is for, over its checks: an aim, never a claim that it is met. */
  aims: {
    initiating: 'To understand the contract and know the right people',
    planning: 'To give every deliverable a plan, an owner and a way to be accepted',
    executing: 'To deliver the work, keep the commitments and agree every change',
    closing: 'To have the work accepted, paid for and handed over, and its lessons written down',
    monitoring: 'To see slips early and check requests against the contract',
  },
  /** The path, and each stage on it as it is heard. */
  path: {
    label: 'The project’s stages',
    set: 'A manager sets where the project stands',
    ready: '{ready} of {total} ready',
    now: 'the management stage now',
    passed: 'passed',
  },
  /** Another stage's page, and the checks after the one that leads. */
  page: 'Stages, {stage}',
  rest: 'The rest of {stage}',
  /** The work beside a stage that comes before it. */
  begun: plural({ one: 'task has already started', other: 'tasks have already started' }),
  time: 'It may be time to move on',
  next: '{stage} comes next',
  beforeClosing: 'Before you close',
  canStart: '{stage} can start',
  last: 'Look through what the archive will hold',
  stands: { open: 'Open', ready: 'Ready', out: 'Not needed here' },
  yours: 'Yours to confirm',
  theirs: 'The project manager confirms it',
  mark: 'Mark as ready or not needed',
  markSaid: 'Mark as ready or not needed: {check}',
  out: 'Not needed here',
  outSaid: 'Not needed here: {check}',
  ready: 'Ready',
  shows: 'What shows that it is ready?',
  why: 'Why is it not needed here?',
  missing: 'A few words first',
  keepReady: 'Mark it ready',
  keepOut: 'Leave it out',
  marked: {
    readyToday: 'Marked ready by you today',
    readyBy: 'Marked ready by {name} on {date}',
    ready: 'Marked ready on {date}',
    outToday: 'Marked by you today as not needed here',
    outBy: 'Marked by {name} on {date} as not needed here',
    out: 'Marked on {date} as not needed here',
  },
  undoSaid: 'Undo: {check}',
  reopen: 'Open it again',
  reopenSaid: 'Open it again: {check}',
  reopened: 'It is open again',
  /** Under the list: a check that is ready and that this project doesn't need. */
  leave: 'Leave out one that is ready',
  start: 'Start {stage}',
  startOpen: plural({ one: 'Start {stage} with this one open', other: 'Start {stage} with these open' }),
  move: 'Move the project to {stage}',
  moved: 'The management stage is now {stage}',
  /** For a co-manager, once nothing is open. */
  moves: 'The project manager moves the project on',
  meanwhile: 'Someone else changed the project meanwhile. This is how it stands now.',
  archive: 'Check the archive',
  foot: 'Almodeer checks what it can see in the project’s own records. The rest are yours to confirm.',
  footOthers: 'Almodeer checks what it can see in the project’s own records. The project manager confirms the rest.',
  archived: 'Archived since {date}. The checks stay as they were.',
  /** Where a check is settled. */
  ways: {
    page: 'Open {page}',
    plan: 'Open {plan}',
    facts: 'Review the facts',
    gaps: 'Settle what is open',
    sponsor: 'Name the sponsor',
    rehearsal: 'Open the rehearsal room',
    approach: 'Set how the work runs',
  },
  waySaid: '{way}, for: {check}',
};
