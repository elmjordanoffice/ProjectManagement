import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** An answer given without a connection, which goes by itself later (apps/app/src/task/waiting.ts). `waitingAr.ts` has exactly the same shape. */
export const waitingEn = {
  /** Why it couldn't be recorded when it went, after "This was not saved." */
  since: 'Something newer had been recorded by the time it went.',
  passed: 'The day you gave had passed by the time it went.',
  old: 'You gave it more than 30 days before it went, which is too old to record.',
  /** Said wherever the person is by then, with the button that opens the task. */
  refused: 'An answer you gave offline couldn’t be recorded: {task}',
  see: 'See why',
  /** Beside it, the way to be done with it. */
  drop: 'Let it go',
  /** Under "Sign out", while there are any. */
  signOut: plural({
    one: 'An answer you gave offline hasn’t gone yet. Signing out loses it.',
    other: '{count} answers you gave offline haven’t gone yet. Signing out loses them.',
  }),
};
