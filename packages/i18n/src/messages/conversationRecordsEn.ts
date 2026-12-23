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
  riskOrIssue: 'Risk or issue',
  /** The one question that tells a risk from an issue. */
  happened: { question: 'Could it happen, or has it?', risk: 'It could happen', issue: 'It has happened' },

  /** "Not recorded yet": what was said and waits for a manager. */
  waiting: {
    title: 'Not recorded yet',
    /** The channel's first sentence for the managers. */
    lead: plural({ one: '1 thing said here is not recorded yet.', other: '{count} things said here are not recorded yet.' }),
    /** The same for a team member: what Deputy read in their own words. */
    yours: plural({ one: '1 thing you said may be a commitment.', other: '{count} things you said may be commitments.' }),
    none: 'Nothing waits to be recorded.',
    /** The managers' row on Today, among what waits for their decision. */
    today: plural({ one: '1 thing said is not recorded yet.', other: '{count} things said are not recorded yet.' }),
    proposedBy: 'Proposed by {name}',
    suggested: 'Suggested by Deputy',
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
    dismissHelp: 'It leaves every list, and the same words are not suggested again.',
    readUpTo: 'Deputy read this channel up to {date}.',
    reading: 'Deputy is reading what is new.',
    stopped: 'Deputy stopped before it finished. It tries again the next time this page opens.',
    keptDropped: 'Kept {kept}, dropped {dropped}',
    /** On a card the hand-written fixtures gave, in tests and the demo: never shown when Deputy answers. */
    handWritten: 'A demo suggestion, written by hand until Deputy is connected.',
  },

  /** Under one's own message, while a commitment Deputy read in it waits. */
  yours: {
    dated: 'Deputy read this as your commitment: {title}, due {date}.',
    undated: 'Deputy read this as your commitment: {title}.',
    right: 'That’s right',
    not: 'Not a commitment',
    notHelp: 'It leaves every list, and nobody is told.',
  },

  /** "Recorded": what the channel's messages became. */
  recorded: {
    title: 'Recorded',
    none: 'Nothing recorded from this channel yet.',
    count: plural({ one: '1 record came from this channel.', other: '{count} records came from this channel.' }),
    lead: '{parts} came from this channel.',
    parts: {
      tasks: plural({ one: '1 commitment or task', other: '{count} commitments and tasks' }),
      decisions: plural({ one: '1 decision', other: '{count} decisions' }),
      risksAndIssues: plural({ one: '1 risk or issue', other: '{count} risks and issues' }),
      lessons: plural({ one: '1 lesson', other: '{count} lessons' }),
      requests: plural({ one: '1 client request', other: '{count} client requests' }),
    },
    /** Beneath a message, and on a record's row: a commitment with its date. */
    commitmentDue: 'Commitment · Due {date}',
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
    lead: {
      commitment: 'A commitment by {name}, due {date}.',
      commitmentUndated: 'A commitment by {name}. When is it due?',
      commitmentUnowned: 'A commitment. Who owes it?',
      commitmentInBacklog: 'A commitment by {name}. Its sprint sets the date.',
      task: 'A task for {name}.',
      taskUnowned: 'A task, with no owner yet.',
      decision: 'A decision for the decision log.',
      risk: 'A risk to watch.',
      issue: 'An issue to settle.',
      lesson: 'A lesson to keep.',
      request: 'A request by {name}.',
    },
    said: 'What was said',
    fields: {
      title: 'Title',
      owes: 'Who owes it',
      does: 'Who does it',
      owner: 'Owner',
      due: 'Due',
      place: 'Where it goes',
      waits: 'Who waits on it',
      question: 'The question it answers',
      chosen: 'What was chosen',
      reason: 'Why',
      involved: 'Who is involved',
      named: 'Who else is named in it',
      asked: 'Who asked',
      receivedOn: 'Received on',
      request: 'What was asked for',
    },
    /** Under the title, while it is the sentence itself. */
    asSaid: 'This is the sentence as it was said. You can shorten it.',
    /** Where the date came from. */
    dateFrom: '“{words}”, said on {date}',
    noDate: 'These words name no one day.',
    places: {
      phase: 'At the end of {phase}',
      beside: 'After {task}',
      plan: 'At the end of the plan',
      backlog: 'In the backlog, outside any sprint',
    },
    waits: { manager: '{name}, who manages the project', party: 'A party outside', task: 'A task that needs it' },
    decided: 'It is decided',
    /** The co-manager's: only the project manager decides. */
    savedOpen: 'It is saved open. The project manager decides it.',
    lessonStays: 'It stays with this project until it is shared.',
    alike: 'Already in the project',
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
    plan: 'Added to the plan.',
    backlog: 'Added to the backlog.',
    decision: 'Added to the decision log.',
    register: 'Added to the register.',
    request: 'Added to the change log.',
    linked: 'Linked to the message.',
    proposed: 'Proposed. A manager records it.',
    undone: 'Taken back.',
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
    notFromClient: 'A client request comes from the words of someone on the client’s or a vendor’s side.',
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
