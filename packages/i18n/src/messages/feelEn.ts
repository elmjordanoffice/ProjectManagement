import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** What the app says about a press itself: that it is on its way, that it was taken back, that signing out isn't finished. `feelAr.ts` has exactly the same shape. */
export const feelEn = {
  /** Signed out without a connection: this device has forgotten everything, and the server hears of it later. */
  signOutOwed: 'You’re offline. The pages kept on this device are gone, and signing out finishes when it is online again.',
  /** A change has been on its way for more than a second. */
  saving: 'Saving',
  /** What was undone or made again, in the words that were said of it. */
  undone: 'Undone: {words}',
  redone: 'Made again: {words}',
  /** An undo that came to nothing, with Undo beside it: it never left the device, or no answer came back. `already`: it was pressed again, and it no longer can. */
  notUndone: {
    offline: 'You’re offline, so it wasn’t undone. Undo it again once you’re connected.',
    unanswered: 'No answer came back, so it may not be undone. Check your connection, then undo it again.',
    already: 'It was undone already, or has changed since.',
  },
  notRedone: {
    offline: 'You’re offline, so it wasn’t redone. Redo it once you’re connected.',
    unanswered: 'No answer came back. Check your connection, and look whether it was redone before you redo it again.',
    already: 'It was redone already, or has changed since.',
  },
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
  /** A phone's card shows part of what it rests on: the way to the rest of it, and back. */
  showAll: 'Show all of it',
  showLess: 'Show less',
  /** A phone's one control over a list, before what it shows now, and over the sheet it opens. */
  showing: 'What is shown',
  showingDone: 'Done',
  /** In that sheet, the way to everything else tasks can be narrowed by. */
  narrowBy: 'By person, phase or due date',
  /** Under the days somebody chooses from, before one is chosen, and after it where the next piece waits for more than this one. */
  waitsForIt: '{name} waits for this.',
  startsWithMore: plural({ one: '{name} can start after it, once 1 more is in too.', other: '{name} can start after it, once {count} more are in too.' }),
  /** A part of the app, which a browser fetches as it is needed, can't be had: a new version has taken its place. */
  newVersion: 'Almodeer has a new version',
  newVersionBody: 'It has to load again to open this.',
  /** Beside that stands one of three. While a file or a change is on its way: the app waits for it by itself, and a press doesn't. */
  stillSending: 'Something is still being sent, and loading before it is through would cut it off.',
  /** Where something was filled in, on this page or another, that is kept nowhere. */
  notKept: 'What you filled in and didn’t save is lost when it does.',
  /** Where there is both. */
  bothLost: 'Loading now would cut off what is still being sent, and what you filled in and didn’t save would be lost.',
  loadAgain: 'Load it again',
  /** Such a part has been on its way for long. */
  slowPart: 'This is taking longer than usual',
  slowPartBody: 'The connection is slow. It opens by itself as soon as it is here.',
};
