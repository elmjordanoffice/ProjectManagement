/** What the app says about a press itself: that it is on its way, that it was taken back, that signing out isn't finished. `feelAr.ts` has exactly the same shape. */
export const feelEn = {
  /** Signed out without a connection: this device has forgotten everything, and the server hears of it later. */
  signOutOwed: 'You’re offline. The pages kept on this device are gone, and signing out finishes when it is online again.',
  /** A change has been on its way for more than a second. */
  saving: 'Saving',
  /** What was undone or made again, in the words that were said of it. */
  undone: 'Undone: {words}',
  redone: 'Made again: {words}',
  /** Ctrl+Z on a page where the last change wasn't made, with the button that undoes it from there. */
  lastChangeOn: 'Your last change was on {page}.',
  lastChangeElsewhere: 'Your last change was on another page.',
  undoIt: 'Undo it',
  /** Days were moved, and the server hasn't worked out the plan yet. */
  planning: 'Working out the plan',
  /** Said at a bar that is pulled and whose days come from something else. */
  phaseMoves: 'A phase moves with its tasks',
  sprintMoves: 'Its sprint gives its days',
  /** The Schedule's keys. */
  keysStart: 'Move its start a working day',
  keysEnd: 'Move its end a working day',
};
