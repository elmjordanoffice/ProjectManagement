import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Today for a client's or a vendor's representative (docs/ui/house-style.md section 8), in English: what waits for their
 * answer, what they owe next and what it needs first, and both sides on one line of time. Nothing here says that our side
 * is late, whose work it is or when it is expected: a guest asks the project manager. `partyDayAr.ts` has exactly the same
 * shape, and partyDayWords.ts fills it.
 */
export const partyDayEn = {
  /** Who runs the project, where nobody is named or the name is in other letters. */
  manager: 'the project manager',
  steps: {
    /** The tile of what a piece of theirs needs first. */
    first: 'Before you can start',
    /** The pieces of our side's work that theirs can't start without. */
    needs: plural({ one: 'The delivery you need first', other: 'The {count} deliveries you need first' }),
    /** Which piece of theirs needs them, where the two stand in different tiles. */
    piece: 'For {name}',
    waits: plural({ one: 'Waits for one delivery', other: 'Waits for {count} deliveries' }),
    both: 'Waits for both',
    /** A date first agreed with them, which is no deadline of the contract. */
    agreed: '{date}, as first agreed',
    due: 'Due {date}',
    contract: 'Due {date} in the contract, after your part',
    follows: '{date}, after your part',
  },
  ask: {
    when: plural({ one: 'Ask {name} when to expect it', other: 'Ask {name} when to expect them' }),
    whenManager: plural({ one: 'Ask the project manager when to expect it', other: 'Ask the project manager when to expect them' }),
    question: 'Ask a question',
  },
  /** The letter from the guest's own email. */
  letter: {
    subject: '{project}: {name}',
    dear: 'Dear {name},',
    dearAll: 'Hello,',
    when: plural({ one: '“{name}” needs one of your deliveries first. When can we expect it?', other: '“{name}” needs {count} of your deliveries first. When can we expect them?' }),
    about: 'I have a question about “{name}”, delivered on {date}.',
    ends: 'Kind regards,',
  },
  time: {
    from: 'The day it arrives',
    to: 'Your answer',
    give: 'Give a day already',
    /** What they last said of their next piece. */
    last: 'What you last said',
    level: '{level}, on {date}',
    day: '{day}, said on {date}',
    done: '{percent} done',
    change: 'Change your answer',
    say: 'Say how sure you are',
    sees: '{name} and the project team see it.',
    seesManager: 'The project manager and the team see it.',
  },
  rights: {
    title: 'What the contract gives you',
    /** Between the days and the clause that gives them. */
    days: plural({ one: '1 working day', other: '{count} working days' }),
    answer: 'to answer each delivery, from the day it reaches you',
    read: 'Read it in the document',
    place: '{title}, page {page}',
  },
  owed: {
    /** What each side still has to do, told as a list and not as a debt. */
    both: '{mine} from you, {theirs} from {party}',
    mine: '{mine} from you',
    theirs: '{theirs} from {party}',
    done: 'All of it is done',
    open: 'Open Commitments',
    list: 'Show as a list',
    listTitle: 'Between you and {party}',
    you: 'From you',
    them: 'From {party}',
    is: 'done',
    /** Their piece, once what it waited for has reached them. */
    freed: 'Can start now',
    /** The group of the list that holds what either side has done. */
    finished: 'Done',
  },
  delivery: {
    round: plural({ one: 'Delivered on {date}', other: 'Delivered again on {date}, round {count}' }),
    /** A delivery whose milestone no manager tied to a deliverable: the milestone's own name often says "accepted" already. */
    milestone: 'What the milestone “{name}” hands over',
    by: 'Answer by {date}',
    byDays: 'Answer by {date}, {days} from the delivery',
    /** After the days that are left of their review: "11 days left to answer". */
    left: plural({ one: 'day left to answer', other: 'days left to answer' }),
    today: 'Today is the last day to answer',
    over: plural({ one: 'day since the review ended', other: 'days since the review ended' }),
    undated: 'A delivery waits for your answer',
    give: 'Give your answer',
    label: 'Your answer',
    accept: 'Accept it',
    acceptDoes: 'dated today, in your name',
    defects: 'List what is wrong',
    defectsDoes: 'the project manager gets your list',
    note: 'Anything to add (optional)',
    wrong: 'What is wrong with it?',
    needWrong: 'Write what is wrong first',
    sendAccept: 'Accept the delivery',
    sendDefects: 'Send your list',
    accepted: 'Accepted today',
    sentBack: 'Your list is with the project manager',
  },
  papers: { title: 'Shared with you', all: 'All {count} documents' },
  people: { title: 'Who to ask', message: 'Message', to: 'Message {name}' },
  /** What a button is about, for whoever hears two of them one after the other. */
  about: '{act}: {name}',
  stage: 'Management stage: {stage}',
};

export type PartyDay = typeof partyDayEn;
