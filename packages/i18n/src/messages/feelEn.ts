import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** What the app says about a press itself: that it is on its way, that it was taken back, that signing out isn't finished. `feelAr.ts` has exactly the same shape. */
export const feelEn = {
  /** Signed out without a connection: this device has forgotten everything, and the server hears of it later. */
  signOutOwed: 'You’re offline. The pages kept on this device are gone, and signing out finishes when it is online again.',
  /** A change has been on its way for more than a second. */
  saving: 'Saving',
  /** Settings, in the apps for iPhone and Android: when the phone vibrates, and the switch. */
  vibration: 'Vibration',
  vibrationBody: 'Your phone vibrates lightly when you let go of a date you have moved, when an approval or an acceptance is recorded, when a milestone is met, and when a change is refused. Saved to your account.',
  vibrationSwitch: 'Vibrate at these moments',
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
  /** Beside that, where something stands in a field that is kept nowhere. */
  notKept: 'What you typed on this page and didn’t save is lost when it does.',
  loadAgain: 'Load it again',
  /** Such a part has been on its way for long. */
  slowPart: 'This is taking longer than usual',
  slowPartBody: 'The connection is slow. It opens by itself as soon as it is here.',
};
