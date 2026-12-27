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
  clause: 'clause {clause}',
  /** The message to another party. Those kept before it named its project have only its title, its first words and their lines, and stay as they went. */
  messageTitle: 'Request for word: {party}',
  messageIntro: 'We have not yet had word on the following, and would be grateful for an update:',
  messageLine: '{name}: needed by {date}',
  messageLineSince: '{name}: needed by {date}; the last we recorded was on {last}',
  letter: {
    subject: plural({ one: '{project}: one thing we need from you', other: '{project}: {count} things we need from you' }),
    hello: 'Hello,',
    opens: 'We are still waiting for the following from your side:',
    since: '{name}: needed by {date}. We last heard about it on {last}.',
    closes: plural({ one: 'Please tell us where it stands and when we can expect it.', other: 'Please tell us where each of them stands and when we can expect it.' }),
    thanks: 'Thank you,',
  },
}; the last we recorded was on {last}',
};

/** What a private review's records are called, in the words Deputy reads them in for "Suggest a habit". The page's own words are in `reviewEn`. */
export const privateReviewEn = {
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
  habits: {
    raise_duty_as_risk: 'Raise a client’s duty as a risk on the day it is made.',
    ask_before_review_ends: 'Ask for word a week before a review period ends.',
    checkin_two_weeks_before: 'Ask each owner for a check-in two weeks before a due date.',
    risk_behind_issue: 'When an issue comes, look for the risk that should have named it.',
    decide_slips_early: 'Decide a slip at least two weeks before its date.',
    record_outcomes: 'Record each decision’s outcome at its look-back date.',
  },
  /** What is said where Deputy's suggestion isn't to be had (section 9.3). */
  suggest: {
    failed: 'Deputy couldn’t suggest a habit this time. Try again in a moment.',
    dropped: 'Deputy’s suggestion mentioned something that isn’t in this review, so it was left out. Ask again, or choose or write a habit yourself.',
    notAsked: 'Deputy couldn’t be asked just now. Try again in a moment.',
  },
};
