/** What a person adds of the contract themselves: any kind of fact, with its clause or without one (docs/living-plans.md 4.5). */
export const byHandEn = {
  add: 'Add by hand',
  /** The kinds, in the menu that this opens. */
  kinds: {
    deliverable: 'A deliverable',
    acceptance_criterion: 'An acceptance test',
    obligation: 'A promise',
    milestone: 'A milestone',
    payment_term: 'A payment',
    penalty: 'A penalty',
    scope: 'A line of the scope',
    party: 'A party',
    agreement: 'What the agreement is for, or its dates',
  },
  /** The panel that adds one, and the button where a page offers that kind alone. */
  titles: {
    deliverable: 'Add a deliverable',
    acceptance_criterion: 'Add an acceptance test',
    obligation: 'Add a promise',
    milestone: 'Add a milestone',
    payment_term: 'Add a payment',
    penalty: 'Add a penalty',
    scope: 'Add to the scope',
    party: 'Add a party',
    agreement: 'Add to the agreement',
  },
  /** The page says it once the panel has closed. */
  added: {
    deliverable: '{name} is added',
    acceptance_criterion: 'The acceptance test is added',
    obligation: 'The promise is added',
    milestone: '{name} is added',
    payment_term: 'The payment is added',
    penalty: 'The penalty is added',
    scope: 'The line is added to the scope',
    party: '{name} is added',
    agreement: 'It is added to the agreement',
  },
  save: 'Add it',
  deliverable: {
    name: 'What we deliver',
    day: 'The day it is due (optional)',
    accepted: 'How it is accepted (optional)',
    acceptedHelp: 'One thing that has to be true. It becomes its first check, and more can be added.',
    needs: 'Write what we deliver first',
  },
  /** Over the fields that can be left out. */
  rest: 'Fill in what you know. The rest can stay empty.',
  /** A field with a few answers, before one is chosen. */
  pick: 'Choose one',
  /** What an acceptance test holds for, where it isn't one deliverable. */
  every: 'Every deliverable',
  needs: 'Write it first',
  needsOne: 'Write one of these first',
  clause: {
    label: 'Its clause in the contract (optional)',
    help: 'The words that say it then stand beside it.',
    choose: 'Choose the clause',
    which: 'Which clause says it?',
    words: 'Which words say it?',
    needs: 'Choose the words first',
    use: 'Use these words',
    other: 'Choose another clause',
    without: 'Leave the clause out',
  },
  /** Who stands behind it. */
  by: 'Added by hand: {name}, {date}',
  byNobody: 'Added by hand on {date}',
  /** What it said before somebody changed it. */
  first: 'At first: {values}',
  /** Beside a fact that Deputy read and somebody had added already. */
  again: 'Somebody has added this by hand already. Confirmed, these words and their clause take the place of what was written there.',
  /** Over what is being changed. */
  keeps: 'What it said first stays with it.',
  /** After it: what was read has given its words and its clause to what was written. */
  taken: 'Its words and clause now stand in what was added by hand',
  change: 'Change it',
  changed: '{name} is changed',
  away: 'Take it off the list',
  awayDone: '{name} is off the list',
  /** Kept with what was taken back. */
  reason: 'Taken back right after it was added',
};
