import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The Conversation page (docs/ui/pages/sheets-states.md section 14), in English: what its line, its rows and its panels say
 * that `conversationEn.ts` and `conversationRecordsEn.ts` don't. `talkAr.ts` has exactly the same shape. Nothing here says
 * who has read, who is there or who is writing, and no count is of anyone's messages.
 */
export const talkEn = {
  views: { label: 'What to show', messages: 'Messages', recorded: 'Recorded' },
  /** Beside the page's name, and pressed to go to the first of them. */
  waits: plural({ one: '1 thing said here is not recorded yet', other: '{count} things said here are not recorded yet' }),
  /** The same where a window has less room. */
  waitsShort: plural({ one: '1 not recorded yet', other: '{count} not recorded yet' }),
  yours: plural({ one: '1 thing you said may be a commitment', other: '{count} things you said may be commitments' }),
  yoursShort: plural({ one: '1 to confirm', other: '{count} to confirm' }),
  noneWaits: 'Nothing here waits to be recorded',
  announce: 'Announce',
  more: 'More',
  menu: {
    recorded: 'What was recorded here',
    messages: 'Back to the messages',
    files: 'Files and pinned messages',
    find: 'Find in the conversation',
    copy: 'Copy the link',
    change: 'Change',
    /** On a record: goes to the message. */
    words: 'What was said on {date}',
  },
  /** The label of a message's menu on a phone, where it holds everything. */
  ways: 'Turn into a record, reply or pin: {name}, {time}',
  messages: 'Messages',
  today: 'Today',
  yesterday: 'Yesterday',
  newMessages: 'New messages',
  /** On the reader's own Today, each after its number. */
  onToday: {
    name: 'In the conversation',
    mentions: plural({ one: 'message mentions you', other: 'messages mention you' }),
    waits: plural({ one: 'thing said and not recorded yet', other: 'things said and not recorded yet' }),
    yours: plural({ one: 'thing you said may be a commitment', other: 'things you said may be commitments' }),
    nothing: 'Nothing waits for you',
  },
  waiting: 'Not recorded yet',
  announced: {
    /** Whole, over the messages: who announced it and its last day. */
    by: '{name}, until {date}',
    line: 'Announcement until {date}',
    /** Beside the time of the message itself. */
    mark: 'an announcement until {date}',
    past: 'an announcement',
  },
  /** After the name of who said it, for what was said somewhere else. */
  elsewhere: {
    teams: 'in Teams on {date} · added by {by}',
    email: 'by email on {date} · added by {by}',
    whatsapp: 'on WhatsApp on {date} · added by {by}',
    phone: 'by phone on {date} · added by {by}',
    in_person: 'in person on {date} · added by {by}',
    other: 'elsewhere on {date} · added by {by}',
  },
  /** What a card that waits is: over what it would become. */
  kinds: {
    commitment: 'A commitment',
    task: 'A task',
    decision: 'A decision',
    risk: 'A risk',
    issue: 'An issue',
    lesson: 'A lesson',
    request: 'A client request',
  },
  /** The same on a card that a person proposed. */
  proposed: { commitment: 'A commitment, proposed by {name}', task: 'A task, proposed by {name}', decision: 'A decision, proposed by {name}', risk: 'A risk, proposed by {name}', issue: 'An issue, proposed by {name}', lesson: 'A lesson, proposed by {name}', request: 'A client request, proposed by {name}' },
  promised: 'Did you promise this?',
  by: 'By {date}',
  /** What a card's own press does, in the fewest words; the day stands over it. */
  keep: { plan: 'Add to the plan', backlog: 'Add to the backlog', decision: 'Record the decision', register: 'Add to the register', request: 'Add to the change log', check: 'Check and add…' },
  /** What a message became, on the message. */
  became: {
    due: 'A commitment, due {date}',
    commitment: 'A commitment',
    task: 'A task',
    decision: 'A decision',
    open: 'A decision, still open',
    risk: 'A risk',
    issue: 'An issue',
    lesson: 'A lesson',
    request: 'A client request',
  },
  /** How a record a message names stands. */
  stands: { done: 'Done', due: 'by {name}', decided: 'Decided', open: 'Still open', sent: 'Sent on {name}' },
  saidRight: 'You said that’s right',
  dismissed: 'Dismissed',
  undone: 'Taken back',
  readBy: {
    /** Beside the writing box, where there is room for the names. */
    names: '{people} read this.',
    one: '{people} reads this.',
    deputyToo: 'Deputy reads it too, and suggests what to record.',
    /** Under it, where there isn't. */
    team: 'Read by the team',
    teamAndDeputy: 'Read by the team and Deputy',
    stop: 'Stop Deputy reading',
    start: 'Let Deputy read this',
    stopped: 'Deputy no longer reads this',
    started: 'Deputy reads this now',
  },
  empty: {
    title: 'Nothing said yet',
    body: 'A promise made here can go into the plan with one press, linked to the words it came from.',
  },
  notSent: 'Not sent',
  sending: 'Sending…',
  again: 'Try again',
  noReply: 'Stop replying',
  /** Over the writing box, while a message's own words are in it. */
  changing: 'Changing your message',
  leaveIt: 'Leave it as it was',
  copied: 'Link copied',
  unpinned: 'Unpinned',
  turn: {
    title: 'Turn into a record',
    label: 'Turn into',
    /** What each kind asks first. */
    what: {
      commitment: 'What is promised',
      task: 'What has to be done',
      decision: 'The question it answers',
      risk: 'What could go wrong',
      issue: 'What has gone wrong',
      lesson: 'What to do next time',
      request: 'What was asked for',
    },
    when: 'By when',
    decideBy: 'To be decided by',
    /** Over the two answers of a decision. */
    made: 'Is it decided?',
    inAWeek: 'In a week',
    another: 'Another day',
    onTheDays: 'On the days',
    whom: { commitment: 'By whom', task: 'By whom', risk: 'Who watches it', issue: 'Who settles it' },
    someone: 'Someone else',
    /** Under the button: where it goes. */
    under: 'Under {phase}, linked to these words',
    linked: 'Linked to these words',
    missing: { what: 'Say what it is first', whom: 'Choose who first', when: 'Choose the day first', why: 'Say what was chosen, and why' },
    inProject: 'Already in the project',
    /** Over what somebody began to set, once whoever wrote the message has changed it. */
    changedSince: 'The message was changed after you began this. It stands above as it reads now.',
  },
  /** The panel for what was said elsewhere. */
  said: { words: 'Write what was said first', who: 'Choose who said it first', day: 'Choose the day first', added: 'Added to the messages' },
  announcing: { title: 'Announce to the team', words: 'What the team has to know', last: 'On top until', do: 'Announce it', first: 'Write what they have to know first', done: 'Announced' },
  files: { title: 'Files and pinned messages', openIt: 'Open it in full', save: 'Download', goTo: 'Go to the message', link: 'Its address in Teams', saveLink: 'Save the link', dropLink: 'Take the link off', keepOne: 'Save a file in the archive', which: 'Which file' },
  find: { title: 'Find in the conversation', start: 'Type a word from a message or a file’s name.', inFile: 'In the file {name}' },
  remove: { do: 'Remove it', keep: 'Leave it' },
  /** On a record's own page: the messages that name it, and taking the words it was made from off it. */
  onRecord: { names: 'Messages that name it', takeThem: 'Take them off', keepThem: 'Keep them', taken: 'The words are off this record' },
};
