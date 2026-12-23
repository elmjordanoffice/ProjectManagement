import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The sponsor's home, Report's home, the project manager's note, comments and the project's
 * confidence trend's title (docs/reports-and-sponsor.md sections 4, 5.5, 9.7, 10, 11 and 11.2), in
 * English. `sponsorAr.ts` has exactly the same shape. Every figure, name and date is filled by code.
 */
export const sponsorEn = {
  home: {
    blocks: {
      status: 'Status',
      milestones: 'Milestones done and next',
      budget: 'Budget spent against work done',
      risks: 'The top risks',
      needs: 'What {name} needs from you',
      needsNoName: 'What the project manager needs from you',
    },
    /** Block 1: the status word, then the forecast's sentence. */
    statusSentence: '{status}. {forecast}',
    /** The line under the status while something waits for the sponsor; it jumps to block 5. */
    needsLine: plural({ one: '{name} needs 1 thing from you', other: '{name} needs {count} things from you' }),
    needsLineNoName: plural({ one: 'The project manager needs 1 thing from you', other: 'The project manager needs {count} things from you' }),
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
      noneDone: 'No milestone is done yet.',
      allDone: 'Every milestone is done.',
      none: 'The Schedule has no milestones yet. Milestones show here once the project manager adds them.',
      expected: 'Expected {date}',
      lateWord: 'Late',
      expectedAfterWord: 'Expected after its due date',
      doneHeading: 'Done',
      nextHeading: 'Next',
    },
    risks: {
      noneConfirmed: 'No risk confirmed yet. Risks show here once the project manager confirms them in the risk register.',
      noneOpen: 'No risk is open. Closed risks stay in the risk register in Plan.',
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
      /** The risk map's title on the sponsor's home. */
      mapTitle: plural({ one: '1 risk is open.', other: '{count} risks are open.' }),
    },
    asks: {
      kinds: { decide: 'Decide', approve: 'Approve', escalate: 'Escalated to you' },
      neededBy: 'Needed by {date}',
      wasNeededBy: 'Was needed by {date}',
      nothing: 'Nothing is waiting for you.',
      why: 'Why: {why}',
      buttons: { approve: 'Approve', decide: 'Decide' },
      choices: { approve: 'Approve', decline: 'Decline', take_on: 'I will take this on', back_to_project: 'Back to the project, with my guidance' },
      chooseOption: 'Choose this option',
      /** The choices to approve or decline, or to take an escalation on: the sponsor's answer. */
      yourAnswer: 'Your answer',
      reason: 'Your reason, in one line',
      guidance: 'Your guidance, in one line',
      send: 'Send your answer',
      sending: 'Sending',
      oneLine: 'Write the reason in one line.',
      answered: 'Your answer is recorded, and {name} sees it.',
      answeredNoName: 'Your answer is recorded, and the project manager sees it.',
      sheetTitle: { decide: 'Decide', approve: 'Approve', escalate: 'Escalated to you' },
    },
    /** Report → What the sponsor sees, the managers' preview. */
    preview: {
      banner: 'This is {name}’s view.',
      bannerNoName: 'This is the sponsor’s view.',
      inert: 'The buttons here are the sponsor’s, so they do nothing for you.',
      noSponsor: 'The project has no sponsor yet. Invite one from Plan → Team and roles to see what they will see.',
    },
    /** A sponsor of several projects: the short list, worst first. */
    projects: {
      title: 'Your projects',
      likely: 'Likely {date}, at the pace so far',
      /** With no pace measured: a date that is not called likely. */
      restToPlan: 'If the rest goes to plan, {date}',
      tooEarly: 'Too early to say when it will finish',
      contract: 'contract {date}',
      waiting: plural({ one: '1 thing needs you', other: '{count} things need you' }),
      none: 'You are not the sponsor of any project yet.',
      open: 'Open {name}',
    },
  },
  /** The project manager's note beside the status (section 9.7). */
  note: {
    heading: 'Note from {name}',
    headingNoName: 'Note from the project manager',
    meta: '{name}, {date}, written when the status was {status}.',
    changed: 'The status has changed since this note was written.',
    earlier: 'Earlier notes',
    hideEarlier: 'Hide earlier notes',
    label: 'A note beside the status',
    readers: 'The co-manager, the team, the sponsor and observers on this project can read this.',
    add: 'Add a note',
    write: 'Add the note',
    saved: 'Your note is beside the status.',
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
  /** Today's warning card and the project at a glance (section 10). */
  warning: {
    heading: 'What the sponsor will see',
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
