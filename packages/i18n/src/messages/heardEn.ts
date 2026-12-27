import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** Not heard yet, its page (docs/ui/pages/roles.md section 8). The letter to another company keeps its words in `notHeard`. */
export const heardEn = {
  /** Under the thing's name: what kind of thing it is. */
  kinds: {
    ours: 'Our own work',
    theirs: 'Their work',
    client: 'The client',
    review: 'In review',
    dependency: 'Dependency',
    duty: 'Contract duty',
    dutyClause: 'Contract duty, {clause}',
    risk: 'Risk',
    payment_request: 'Payment request {number}',
    change_request: 'Change request {number}',
    question: 'Question to the sponsor',
  },
  of: '{kind}, {party}',
  /** What was expected, and by when, of one of several things under their company's name. */
  asks: {
    checkInWas: 'It was due {date}, and nobody has checked in on it for a while.',
    checkIn: 'It is due {date}, and nobody has checked in on it for a while.',
    firstWas: 'It was due {date}, with no check-in yet.',
    first: 'It is due {date}, with no check-in yet.',
    reviewWas: 'Their review ended {date}, with no answer recorded.',
    review: 'Their review ends {date}, with no answer recorded.',
    silence: 'Under {clause}, silence counts as accepted.',
    replyWas: 'An answer was needed by {date}.',
    reply: 'An answer is needed by {date}.',
    needWas: 'It was needed by {date}.',
    need: 'It is needed by {date}.',
    duty: 'It was due by {date}, and nothing says it was done.',
    risk: 'Its review was due {date}.',
    many: plural({ one: '{count} thing waits for their word.', other: '{count} things wait for their word.' }),
  },
  /** The drawing: the days without a word. */
  needed: 'Needed {date}',
  last: plural({ one: 'Last word {date}, {count} day ago', other: 'Last word {date}, {count} days ago' }),
  sent: plural({ one: 'Sent {date}, {count} day ago', other: 'Sent {date}, {count} days ago' }),
  none: {
    ahead: plural({ one: 'No word yet, {count} day to go', other: 'No word yet, {count} days to go' }),
    today: 'No word yet, and it is needed today',
  },
  /** Once the day is past, after how late it is. */
  past: { last: 'Last word {date}', sent: 'Sent {date}', none: 'No word yet' },
  asked: 'Asked {date}',
  ways: {
    write: 'Write to {party}',
    ask: 'Ask for word',
    /** For a co-manager, who prepares it and doesn't send it. */
    reads: 'Read the message',
    wentOut: 'Read what was sent',
    commitment: 'Open the task',
    review: 'Open the review',
    question: 'Open the question',
    request: 'Open the request',
    document: 'Open the document',
    dependency: 'Open the dependency',
    duty: 'Open its dates',
    risk: 'Open the risk',
    /** What a screen reader hears after a way that several things have. */
    about: '{way}, about {name}',
  },
  heard: 'We heard',
  how: 'How did you hear?',
  hows: { phone: 'By phone', message: 'In a message', meeting: 'In a meeting' },
  heardToday: { phone: 'Heard today, by phone', message: 'Heard today, in a message', meeting: 'Heard today, in a meeting' },
  heardOn: { phone: 'Heard {date}, by phone', message: 'Heard {date}, in a message', meeting: 'Heard {date}, in a meeting' },
  /** The day it came, which starts at today, and the one line of what was said. */
  cameOn: 'The day it came',
  said: 'What was said (optional)',
  quoted: '“{words}”',
  /** What was said the last time, on a line that is back: how it came, or how and when. */
  before: '{how}: “{words}”',
  /** Offered once "Not needed" was pressed. */
  why: 'Why it isn’t needed',
  cancel: 'Cancel',
  notNeeded: 'Not needed',
  askedToday: 'Asked today',
  /** The message itself, where the parts of every message (`partsWords`) don't say it. */
  letter: {
    title: 'Message to {party}',
    other: 'The project manager reads it and sends it.',
    went: 'Sent {date}',
    drop: 'Drop the draft',
    dropped: 'The draft is dropped',
  },
  next: {
    title: 'Expected next',
    kinds: { dependency: 'Dependency', commitment: 'Their work', review: 'Their review ends' },
    nobody: 'Dependency, not tied to a company',
  },
  reads: 'Read from the dates on commitments, reviews, replies, dependencies, risks and contract duties. Never from what anyone opened, or when they signed in.',
  held: 'Work that waits for something late is not listed, because it can’t start yet.',
};
