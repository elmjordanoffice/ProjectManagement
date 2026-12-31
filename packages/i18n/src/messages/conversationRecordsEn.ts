import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * What is said in the project conversation, on its way to a record (docs/conversation.md sections 3, 6, 8.1
 * and 12), in English. `conversationRecordsAr.ts` has exactly the same shape. The counts are of what waits and
 * of what was recorded, never of anyone's messages; a team member's own line counts what waits for their word.
 * Deputy's lines say what it read and suggests, never that it decided.
 */
export const conversationRecordsEn = {
  /** The first action on every message, and the sheet's title. */
  turnInto: 'Turn into…',
  kinds: {
    commitment: 'Commitment',
    task: 'Task',
    decision: 'Decision',
    risk: 'Risk',
    issue: 'Issue',
    lesson: 'Lesson',
    request: 'Client request',
  },

  /** "Not recorded yet": what was said and waits for a manager. */
  waiting: {
    /** The managers' row on Today, among what waits for their decision. */
    today: plural({ one: '1 thing said is not recorded yet.', other: '{count} things said are not recorded yet.' }),
    agreed: '{name}: that’s right',
    /** Above the request a promise agrees to, or the question a decision answers. */
    asked: 'What it answers',
    /** Above the words that say why a decision was made. */
    reason: 'The reason given',
    /** Above what the same person said later that names a time: the day stands or falls by whoever reads it. */
    saidLater: 'Said later, on {date}. It may change the day.',
    /** The button of a card that is not ready to be recorded as it reads: the sheet opens, with what is there. */
    check: 'Check and add…',
    /** On what a person proposed, once its message is another: its words are always the message’s own of now. */
    changed: 'The message was changed after this was proposed. These are its words now.',
    dismiss: 'Dismiss',
    reading: 'Deputy is reading what is new.',
    stopped: 'Deputy stopped before it finished. It tries again the next time this page opens.',
  },

  /** Under one's own message, while a commitment Deputy read in it waits. */
  yours: {
    right: 'That’s right',
    not: 'Not a commitment',
  },

  /** "Recorded": what the channel's messages became. */
  recorded: {
    none: 'Nothing recorded from this channel yet.',
  },

  /** On a record's own page, for those who read both ends. */
  from: {
    line: 'From the team channel · {date}',
    words: 'The words it was made from',
    wordsHelp: 'As they stood that day. The project’s managers keep them.',
    linkedOnly: 'Linked to a message. It was here already.',
    takeOff: 'Take the words off',
    takeOffQuestion: 'Take these words off the record?',
    takeOffBody: 'The record and its link to the message stay. The words can’t be brought back.',
  },

  /** The sheet of "Turn into…": its first sentence says what this is, and who owes it. */
  sheet: {
    fields: {
      chosen: 'What was chosen',
      reason: 'Why',
    },
    /** Under the title, while it is the sentence itself. */
    asSaid: 'This is the sentence as it was said. You can shorten it.',
    decided: 'It is decided',
    /** The co-manager's: only the project manager decides. */
    savedOpen: 'It is saved open. The project manager decides it.',
    link: 'Link to this instead',
    /** Beside the refusals `alreadyRecorded` and `cardWaits`: saves it all the same, and leaves the card that waits. */
    another: 'This is another one',
    save: {
      plan: 'Add to the plan',
      planDue: 'Add to the plan, due {date}',
      backlog: 'Add to the backlog',
      decision: 'Add to the decision log',
      register: 'Add to the register',
      request: 'Add to the change log',
      propose: 'Propose it',
    },
    proposeHelp: 'It waits for the project manager or the co-manager, with your name.',
  },

  done: {
    proposed: 'Proposed. A manager records it.',
  },

  /** Asked before removing a message that became something. */
  removing: {
    commitment: 'This became a commitment: {title}. The commitment stays, and the project’s managers keep the words it was made from.',
    task: 'This became a task: {title}. The task stays, and the project’s managers keep the words it was made from.',
    decision: 'This became a decision: {title}. The decision stays, and the project’s managers keep the words it was made from.',
    risk: 'This became a risk: {title}. The risk stays, and the project’s managers keep the words it was made from.',
    issue: 'This became an issue: {title}. The issue stays, and the project’s managers keep the words it was made from.',
    lesson: 'This became a lesson: {title}. The lesson stays, and the project’s managers keep the words it was made from.',
    request: 'This became a client request: {title}. The request stays, and the project’s managers keep the words it was made from.',
    waits: 'What waits to be recorded from it goes with it.',
  },

  /** The refusals by name (`CONVERSATION_RECORD_REFUSALS` of packages/domain). The number is that file's limit. */
  refusals: {
    dueNeeded: 'A commitment in the plan needs the day it is due.',
    reasonNeeded: 'A decided decision needs what was chosen and why.',
    notFromClient: 'A client request comes from the words of someone on the client’s side.',
    alreadyProposed: 'Someone has proposed this message already. It waits for a manager.',
    alreadyRecorded: 'This message became such a record already. A second one would count the same thing twice.',
    cardWaits: 'This message is waiting to be recorded already. Open it again to see what waits.',
    messageChanged: 'The message was changed while this was open. Open it again to see its words now.',
    proposalSettled: 'This was settled a moment ago. Open the list again.',
    recordUnfit: 'That record can’t be linked here. It may be gone, or be of another kind.',
    alreadyLinked: 'This message is linked to that record already.',
    proposalTooLong: 'This is too long to propose. Shorten it.',
  },
};
