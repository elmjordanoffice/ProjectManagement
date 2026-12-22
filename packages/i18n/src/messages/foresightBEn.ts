import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Not heard yet and the private milestone review (docs/foresight.md sections 8, 9 and 16), in English.
 * `foresightBAr.ts` has exactly the same shape. Code fills every date, name and count. A line names a
 * record, never a person; the review names no one but its reader.
 */
export const notHeardEn = {
  title: 'Not heard yet',
  question: 'What should we have heard by now?',
  sentence: plural({
    one: '1 thing we have not heard about.',
    other: '{count} things we have not heard about, the soonest needed first.',
  }),
  explainer: 'Records we expected word on by now: commitments, parties, review periods, replies, dependencies, contract duties and risks. It reads only the dates on records, never what anyone opened or when they signed in.',
  emptyTitle: 'Nothing is waiting for word',
  emptyBody: 'Every record we expected news on has had some, or its line has your answer. Work that waits for something late is not listed, because it cannot start yet. Lines appear here when a date nears and nothing has been recorded.',
  loading: 'Reading the records’ dates…',
  /**
   * Each line is its record's name, then what has not been heard, with the date it is needed by: the
   * name is said once, as the line's title (section 8.2). A party's line is its sentence alone.
   */
  lines: {
    commitment: 'No check-in since {date}. Due {due}.',
    commitmentNever: 'No check-in yet. Due {due}.',
    party: 'Nothing recorded from {party} since {date}. Needed by {needed}.',
    partyNever: 'Nothing recorded from {party} yet. Needed by {needed}.',
    review: '{party}’s review ends on {date}; nothing recorded yet.',
    reviewUnder: 'The review ends on {date}; nothing recorded yet.',
    reviewSilence: 'Under {clause}, silence counts as accepted.',
    reply: 'Sent on {date}; no answer recorded. Needed by {needed}.',
    dependency: 'Needed by {date}; nothing recorded since {last}.',
    duty: 'Owed by {party} under {clause}, due by {date}; nothing records that it was done.',
    dutyNoClause: 'Owed by {party}, due by {date}; nothing records that it was done.',
    dutyUnder: 'Under {clause}, due by {date}; nothing records that it was done.',
    dutyUnderNoClause: 'Due by {date}; nothing records that it was done.',
    risk: 'Due for review on {date}; no review recorded since.',
  },
  /** Beside a line whose date has passed, in words as well as red. */
  overdue: 'Overdue',
  documents: { payment_request: 'Payment request {number}', change_request: 'Change request {number}', question: '“{title}”' },
  theParty: 'the other party',
  clause: 'clause {clause}',
  asked: 'Asked on {date}',
  prepared: 'Message prepared on {date}, waiting for your approval',
  actions: {
    askForWord: 'Ask for word',
    prepareMessage: 'Prepare a message',
    heard: 'We heard; nothing to record',
    notNeeded: 'Not needed',
    more: 'Answer {name}',
    /** Each answer names its line for a screen reader. */
    on: '{action}: {name}',
    openMessage: 'Open the message',
    openTask: 'Open the task',
    showAll: 'Show every line',
  },
  failed: 'That was not kept. Try again.',
  loadError: 'Not heard yet couldn’t load.',
  alreadyAsked: 'Word was already asked for on this line.',
  sheet: {
    heardTitle: 'We heard; nothing to record',
    heardBody: 'The line stays quiet for 10 working days.',
    heardLabel: 'What we heard',
    notNeededTitle: 'Not needed',
    notNeededBody: 'The line stays closed until the record’s date changes.',
    notNeededLabel: 'Why it is not needed',
    save: 'Save',
  },
  askedOwners: 'Asked. The owners read it beside their commitment.',
  askedParty: 'The message is a draft. It reaches no one until you approve it and mark it sent.',
  askedCoManager: 'The message is a draft. It reaches no one until the project manager approves it and marks it sent.',
  saved: 'Kept, with who answered and when.',
  /** The owner's note, beside their own commitment. */
  askNote: '{manager} asks for word on {task}.',
  checkInNow: 'Say how sure you are',
  /** The draft message to another party. */
  messageTitle: 'Request for word: {party}',
  messageIntro: 'We have not yet had word on the following, and would be grateful for an update:',
  messageLine: '{name}: needed by {date}',
  messageLineSince: '{name}: needed by {date}; the last we recorded was on {last}',
  messageActions: { approve: 'Approve', markSent: 'Mark as sent today' },
  messageStatuses: { draft: 'Draft', approved: 'Approved', sent: 'Sent', cancelled: 'Cancelled' },
  /** On Today, the managers' three soonest lines. */
  todayTitle: 'Not heard yet',
  todayOpen: 'Open Not heard yet',
  todayMore: plural({ one: 'And 1 more', other: 'And {count} more' }),
  /** The stakeholders ring's check. */
  partiesQuiet: 'Parties gone quiet',
};

export const privateReviewEn = {
  title: 'Your private review',
  listTitle: 'Your private reviews',
  listSentence: plural({ one: 'Only you can read this review.', other: 'Only you can read these {count} reviews.' }),
  listEmpty: 'A review is prepared for you when a milestone is done, or its date passes with it not done.',
  card: 'Your private review of {milestone} is ready. Only you can see it.',
  listDone: 'Done on {date}',
  listPassed: 'Not done by its date, {date}',
  open: 'Open your review',
  sentenceDone: 'Since {last}, {milestone} was done on {date}.',
  sentencePassed: 'Since {last}, {milestone} was due on {date} and is not done.',
  /** A review is kept as it was prepared: once the milestone is done, or its project is no longer seen, it says only what was so on the day. */
  sentencePassedThen: 'Since {last}, {milestone} was due on {date} and was not done by then.',
  sentenceClosing: 'Since {last}, the project came to its close on {date}.',
  projectStart: 'the project’s start',
  onlyYou: 'Only you can see this review. No one else reads it, whatever their role, and it cannot be exported, printed or shared.',
  sections: {
    early: 'Caught early',
    late: 'Caught late',
    decisions: 'How your decisions turned out',
    habit: 'One habit to work on',
    ownWords: 'Your own words',
    /** The section that opens a review when a habit was chosen last time, named short for the phone's pager. */
    lastTime: 'Last time',
  },
  hints: {
    early: 'Where the first sign came at least 10 working days before the date or the event.',
    late: 'Where the first sign came fewer than 10 working days before, or none came.',
  },
  none: {
    early: 'Nothing gave 10 working days’ warning this time.',
    late: 'Nothing was caught late this time.',
    decisions: 'You took no decision in this period.',
  },
  facts: {
    risk_before: 'A risk raised on {sign}, before it happened on {event}.',
    risk_before_issue: 'A risk raised on {sign}, before the issue on {event}.',
    at_risk: 'An at-risk check-in on {sign}, before its due date of {event}.',
    will_miss: 'A will-miss check-in on {sign}, before its due date of {event}.',
    at_risk_late: 'An at-risk check-in on {sign}, with its due date on {event}.',
    will_miss_late: 'A will-miss check-in on {sign}, with its due date on {event}.',
    followed: 'Then decided on {on}: {decision}',
    asked_before: 'Word asked for on {sign}, before its due date of {event}.',
    issue_no_risk: 'An issue raised on {event}, with no risk before it.',
    issue_late_risk: 'An issue raised on {event}; its risk came on {sign}.',
    overdue_no_sign: 'Due on {event} and not done, with no at-risk check-in or ask before it.',
    contract_date_missed: 'A contract date, {event}, missed.',
    late_slip: 'A slip decided on {sign}, within 10 working days of {event}.',
  },
  /** A record whose own name would name someone is kept by its kind and date (section 9.2). */
  unnamed: {
    task: 'Commitment due on {date}',
    risk: 'Risk raised on {date}',
    issue: 'Issue raised on {date}',
    decision: 'Decision of {date}',
    milestone: 'Milestone of {date}',
  },
  decision: 'Decided on {date}.',
  outcome: 'How it turned out, recorded on {date}: {outcome}',
  outcomeUnnamed: 'How it turned out was recorded on {date}.',
  noOutcome: 'No outcome recorded yet.',
  lookBack: 'Look back on {date}.',
  lookBackPassed: 'The look-back date was {date}; no outcome is recorded.',
  recordOutcome: 'Record how it turned out',
  habits: {
    raise_duty_as_risk: 'Raise a client’s duty as a risk on the day it is made.',
    ask_before_review_ends: 'Ask for word a week before a review period ends.',
    checkin_two_weeks_before: 'Ask each owner for a check-in two weeks before a due date.',
    risk_behind_issue: 'When an issue comes, look for the risk that should have named it.',
    decide_slips_early: 'Decide a slip at least two weeks before its date.',
    record_outcomes: 'Record each decision’s outcome at its look-back date.',
  },
  habitIntro: 'Drawn from what this review holds, below. Choosing is optional.',
  /** The habits' list, named for a screen reader as for the eye. */
  habitChoose: 'Choose one, or write your own',
  /** Beside each habit offered: the records it is drawn from. */
  habitFrom: 'From: {records}',
  habitNoneOffered: 'Nothing in this review calls for one of the usual habits. You can write one of your own, if you like.',
  habitOwn: 'In your own words',
  habitOwnHint: 'At most 200 characters.',
  lastTime: 'Last time you chose: {habit}',
  lastTimeBearing: 'Since then, these bear on it:',
  lastTimeNothing: 'Nothing since then bears on it.',
  ownWordsHint: 'For you alone. Deputy never reads them. At most 4,000 characters.',
  save: 'Save',
  saved: 'Saved',
  delete: 'Delete this review',
  deleteConfirm: 'Delete your private review of {milestone}? It cannot be brought back.',
  deleted: 'Your review is deleted.',
  closing: 'The project’s close',
  archivedNote: 'The project is archived. Your review stays yours to read or delete.',
  loadError: 'Your private review couldn’t load.',
  listLoadError: 'Your private reviews couldn’t load.',
  milestoneSheet: 'Your private review',
  /** "Suggest a habit" (section 9.3): offered with Deputy on, when the review has something caught late or a decision. */
  suggest: {
    button: 'Suggest a habit',
    intro: 'Deputy can suggest one habit from this review’s facts. It reads only those facts, never your own words.',
    working: 'Deputy is reading this review’s facts…',
    failed: 'Deputy couldn’t suggest a habit this time. Try again in a moment.',
    retry: 'Try again',
    dropped: 'Deputy’s suggestion held a date, a figure or a name the review’s facts don’t, so it isn’t shown. Ask again, or choose or write a habit yourself.',
    again: 'Ask for another',
    title: 'Deputy suggests',
    from: 'From this review: {facts}',
    handWritten: 'A demo suggestion, written by hand until Deputy is connected.',
    option: 'Suggested by Deputy',
    notAsked: 'Deputy couldn’t be asked just now. Try again in a moment.',
  },
  /** On a phone, one section per screen. */
  pager: {
    label: 'The review’s sections',
    position: 'Section {n} of {total}',
    next: 'Next: {section}',
    back: 'Back: {section}',
  },
};
