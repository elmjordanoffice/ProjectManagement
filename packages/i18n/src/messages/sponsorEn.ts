import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The sponsor's home, Report's home, the project manager's note, comments and the project's
 * confidence trend's title (docs/reports-and-sponsor.md sections 4, 5.5, 9.7, 10, 11 and 11.2), in
 * English. `sponsorAr.ts` has exactly the same shape. Every figure, name and date is filled by code.
 */
export const sponsorEn = {
  home: {
    /** Block 1: the status word, then the forecast's sentence. */
    statusSentence: '{status}. {forecast}',
    milestones: {
      /** {expected}: each date with what it rests on; {dates}: the contract's two dates while neither is settled (finishWords). */
      late: '{milestone} is late, now expected on {expected}.',
      lateNoDate: '{milestone} is late.',
      lateTwo: '{milestone} is late, now expected on {expected}. It was {dates}.',
      lateTwoNoDate: '{milestone} is late. It was {dates}.',
      two: '{milestone} is expected on {expected}. It is {dates}.',
      twoNoDate: '{milestone} is {dates}.',
      expectedAfter: '{milestone} is expected on {expected}, after its due date, {due}.',
      next: '{milestone} is next, expected on {expected}, by its due date, {due}.',
      nextNoDue: '{milestone} is next, expected on {expected}.',
      nextDue: '{milestone} is next, due {due}.',
      nextNoDate: '{milestone} is next.',
      /** {delivered}: `deliveredText`, for the last one open while it waits for its party. */
      delivered: '{milestone}. {delivered}.',
      allDone: 'Every milestone is done.',
      none: 'The Schedule has no milestones yet. Milestones show here once the project manager adds them.',
    },
    risks: {
      rating: 'Likelihood: {likelihood}; impact: {impact}.',
      unrated: 'Not rated yet.',
      owner: '{owner} owns it',
      noOwner: 'No owner yet',
      noResponse: 'No response yet',
      reviewBy: 'review by {date}',
      noReview: 'no review date yet',
      /** The owner, the response and the review date, joined. */
      line: '{owner}; {review}.',
      lineNoResponse: '{owner}; {review}. {response}.',
    },
    /** Said by the screenshot matrix's picture of an answer. */
    asks: { buttons: { approve: 'Approve' }, sheetTitle: { approve: 'Approve' } },
    /** A sponsor of several projects: the short list, worst first. */
    projects: {
      likely: 'Likely {date}, at the pace so far',
      /** With no pace measured: a date that is not called likely. */
      restToPlan: 'If the rest goes to plan, {date}',
      tooEarly: 'Too early to say when it will finish',
      contract: 'contract {date}',
    },
  },
  /** The project manager's note beside the status (section 9.7). */
  note: {
    meta: '{name}, {date}, written when the status was {status}.',
    changed: 'The status has changed since this note was written.',
    earlier: 'Earlier notes',
    label: 'A note beside the status',
    readers: 'The co-manager, the team, the sponsor and observers on this project can read this.',
    write: 'Add the note',
    tooLong: 'A note holds up to 500 characters.',
  },
  /** Comments on a subject (section 11.2). */
  comments: {
    heading: 'Comments',
    /** The button that opens a thread holding comments. */
    count: plural({ one: '1 comment', other: '{count} comments' }),
    none: 'No comment yet.',
    label: 'Your comment',
    add: 'Comment',
    reply: 'Reply',
    replyLabel: 'Your reply to {name}',
    replyingTo: 'Replying to {name}',
    cancelReply: 'Cancel the reply',
    meta: '{name}, {date}',
    readers: {
      status: 'The project manager, the co-manager, the team and the sponsor can read this.',
      risk: 'The project manager, the co-manager, the sponsor and the team members this risk names can read this.',
      decision: 'The project manager, the co-manager and the people on our side this decision involves can read this.',
      reportTeamAndSponsor: 'The project manager, the co-manager, the team and the sponsor can read this.',
      reportTeam: 'The project manager, the co-manager and the team can read this.',
      reportSponsor: 'The project manager, the co-manager and the sponsor can read this.',
      reportManagers: 'Only the project manager and the co-manager can read this.',
    },
  },
  /** Report's home (section 4). */
  report: {
    eyebrow: 'Report · Management stage {k} of 4 · {stage}',
    sponsorSees: '{sponsor} sees {status}, since {date}.',
    projectIs: 'The project is {status}, since {date}.',
    waiting: plural({ one: '1 report waits for your approval.', other: '{count} reports wait for your approval.' }),
    nextDue: 'The next report is due on {date}.',
    noSchedule: 'No report is scheduled yet.',
    sentToParty: plural({ one: '1 report has been sent to {party}.', other: '{count} reports have been sent to {party}.' }),
    noneToParty: 'No report has been sent to {party} yet.',
    stillMissing: 'Still missing for {stage}',
    nothingMissing: 'Every readiness item for {stage} is ready.',
    pages: { health: 'Health', sponsorView: 'What the sponsor sees' },
    pageLines: {
      health: 'The seven health rings, the finish forecast and budget against work done.',
      sponsorView: 'The sponsor’s home as they see it, with a place for your note beside the status.',
    },
    things: { forecast: 'Finish forecast', budget: 'Budget against work done' },
    seeHealth: 'Open Health',
  },
  /** Report → Health (sections 5 to 7). */
  health: {
    reasonsHeading: 'Why each ring reads as it does',
    noReasons: 'No check with data needs attention.',
    budgetHeading: 'Budget against work done',
    forecastHeading: 'Finish forecast',
    checkFine: 'Fine',
    checkNoData: 'No data yet',
    opensList: 'Opens the list',
  },
  /**
   * The project's confidence trend's title, which says which way it moves (docs/design-system.md section 14.4).
   * It counts what owners say, late work among it, so it names them: "at risk" alone is work not late yet.
   */
  trend: {
    up: plural({ one: 'Owners say 1 commitment is at risk or will miss, more than last week.', other: 'Owners say {count} commitments are at risk or will miss, more than last week.' }),
    down: plural({ one: 'Owners say 1 commitment is at risk or will miss, fewer than last week.', other: 'Owners say {count} commitments are at risk or will miss, fewer than last week.' }),
    same: plural({ one: 'Owners say 1 commitment is at risk or will miss, as many as last week.', other: 'Owners say {count} commitments are at risk or will miss, as many as last week.' }),
    none: 'No owner says that a commitment is at risk or will miss, this week or last week.',
    point: plural({ one: 'Week of {date}: 1 at risk or will miss, its owner says', other: 'Week of {date}: {count} at risk or will miss, their owners say' }),
    summary: 'One point a week, from the week of {first} to this week.',
  },
  /** The finish forecast's and the budget's drawings, for screen readers. */
  visuals: {
    contractLine: 'Contract date · {date}',
    contractLineSource: 'Contract date · {date} · {source}',
    /** A forecast's date, `basis` what it rests on, as finishWords names it: "At the pace so far · 8 Dec 2027". */
    dateLabel: '{basis} · {date}',
    today: 'Today',
    budgetForecast: 'Forecast {amount}',
    budgetSummary: 'Spent {spent}, work done {earned}, budget {budget}.',
    budgetSummaryForecast: 'Spent {spent}, work done {earned}, forecast {forecast}, budget {budget}.',
  },
};
