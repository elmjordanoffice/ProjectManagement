import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * The ceremonies' screens and the agile charts' marks (docs/delivery-and-agile.md sections 10, 11, 12
 * and 17.5), in English: the stand-up card and its summary, the sprint review and the retrospective
 * as records, the charts' lists and marks, and the agile blocks of a report. `ritualsAr.ts` has
 * exactly the same shape. The sentences the design sets are in `agileEn.ts`; these are the screens'
 * own words around them. Nothing here names who has not answered, and no note carries a name.
 */
export const ritualsEn = {
  standup: {
    /** Under the card's title: the sprint and the days left. */
    sprintLine: '{sprint} · {days} to go',
    sprintLastDay: '{sprint} · its last day',
    item: 'How sure are you about “{item}”?',
    stuckLine: 'What holds “{item}” up?',
    saved: 'Your stand-up is saved. You can change it until the day ends.',
    change: 'Change your answer',
    answered: 'Your stand-up for today is in.',
    answers: 'Answers',
    /** "{name} · 09:14", above an answer. */
    by: '{name} · {time}',
    stuckItem: 'Stuck: {item}',
    stuckWhy: '“{line}”',
    level: '{item}: {level}',
    noLevel: '{item}: no answer yet',
    recordTitle: 'Record an answer',
    recordIntro: 'For someone who told you in person, or who has no account. It reads “as told to you”, and it never replaces their own answer.',
    whoFor: 'Whose answer',
    recorded: 'The answer is recorded.',
    issueTitleLabel: 'Title of the issue',
    issueMade: 'The issue is in the issue log.',
    issueDraft: 'The issue is a draft until a manager confirms it.',
    noStandupForSponsor: 'The stand-up holds the team’s own words about their work, so it is not shown here.',
  },

  review: {
    title: '{sprint} review',
    notYet: 'The review is recorded from the sprint’s last day, {date}.',
    record: 'Save the review',
    saved: 'The review is saved.',
    readOnly: 'Recorded by {name}.',
    notRecorded: 'The review has not been recorded yet.',
    choosePeople: 'Choose who took part',
    people: plural({ one: '1 person took part', other: '{count} people took part' }),
    noPeople: 'No one chosen yet',
    doneItem: '{item} · {estimate}',
    nothingDone: 'No item in this sprint was done.',
    answer: {
      accepted: 'Accepted',
      returned: 'Returned: {reason}',
      waiting: 'Waiting for the product owner',
      recordedBy: 'Accepted by {name}, as recorded by {recorder}',
      returnedBy: 'Returned by {name}, as recorded by {recorder}: {reason}',
    },
    returnReason: 'Why it is returned',
    returnTitle: 'Return “{item}”',
    recordTitle: 'Record the answer of {name}',
    outcome: 'Their answer',
    evidence: 'How it was given',
    note: 'A note, if any',
    addFeedback: 'Add a line of feedback',
    from: 'From',
    noOne: 'No one named',
    feedbackAdded: 'The line is added.',
    became: { noted: 'Noted', item: 'Added to the backlog', request: 'Became a change request' },
    madeItem: 'It is at the foot of the backlog.',
    madeRequest: 'It is a client request in Scope and quality → Changes.',
    nextPlaceholder: 'One line on what comes next',
    nothingYet: 'No feedback yet.',
  },

  retro: {
    title: '{sprint} retrospective',
    notYet: 'The retrospective is recorded from the sprint’s last day, {date}.',
    noName: 'Notes carry no name. Only you see which are yours.',
    addNote: 'Add a note',
    addTo: 'Add to “{list}”',
    save: 'Save',
    edit: 'Change',
    remove: 'Remove',
    removed: 'The note is removed.',
    emptyList: 'Nothing here yet.',
    taskTitle: 'Make it a task in {sprint}',
    owner: 'Who will do it',
    noOwner: 'No one yet',
    becameTask: 'A task in {sprint}',
    becameLesson: 'A draft lesson',
    madeTask: 'The task is in {sprint}.',
    madeLesson: 'The lesson is a draft until a manager confirms it.',
    noTries: 'The last retrospective tried nothing.',
    record: 'Save the retrospective',
    savedAsYouGo: 'The day, like each note, is saved as soon as it is chosen.',
    saved: 'The retrospective is saved.',
    noRetroForSponsor: 'The retrospective is the team’s own, so it is not shown here.',
  },

  /** Run → Sprint's links to a sprint's records. */
  records: {
    review: 'Sprint review',
    retrospective: 'Retrospective',
    recordReview: 'Record the review',
    recordRetrospective: 'Record the retrospective',
    openReview: 'Open the review',
    openRetrospective: 'Open the retrospective',
    recorded: 'Recorded on {date}',
    notRecorded: 'Not recorded yet',
    noSprint: 'No sprint is running.',
  },

  /** The charts' marks and their text equivalents (section 12). */
  charts: {
    dayLeft: '{date}: {left} left',
    sprintDone: '{sprint}: {planned} planned, {done} done',
    sprintDoneOnly: '{sprint}: {done} done',
    releaseDone: '{release}: {done} of {scope} done',
    plannedOn: 'Planned {date}',
    likelyOn: 'Likely {date}',
    /** The same in the chart's list, which stands without its title. */
    likelyAtPace: 'Likely {date} at the pace so far',
    due: '{date} · {source}',
    dueOnly: '{date}',
    sprintDates: '{from} to {to}',
    /** Over the first sprint's bars of done per sprint, naming each bar, and under them on a phone. */
    plannedValue: 'Planned {value}',
    doneValue: 'Done {value}',
    plannedDone: 'Planned · Done',
    releases: 'Releases',
    releasesLine: plural({ one: '1 release is tied to a contract milestone.', other: '{count} releases are tied to contract milestones.' }),
    noRelease: 'No release is tied to a milestone yet.',
    method: 'How this forecast is worked out',
    loading: 'Drawing the chart',
    showList: 'Show as a list',
    showChart: 'Show the chart',
  },

  /** Today's cards of the sprint and Coming up (section 11.2). */
  today: {
    openStandup: 'Open the stand-up',
    openReview: 'Record the review',
    openRetrospective: 'Record the retrospective',
    openSprint: 'Open the sprint',
    accept: 'Accept or return',
    comingUp: 'Coming up in the sprints',
    waitingTitle: 'Waiting for your acceptance',
    accepted: 'Accepted.',
    returned: 'Returned to the team.',
  },

  /** Run → Sprint, as this part of the step builds it: the sprint with its burndown, and the stand-up. */
  sprintPage: {
    records: 'Records of this sprint',
    recordedShort: 'recorded',
    notRecordedShort: 'not recorded yet',
  },

  errors: {
    answeredByThem: 'Their own answer for today is in, so it stays as they gave it.',
    notYet: 'This is recorded from the sprint’s last day.',
    heldOnOutside: 'Choose a day from the sprint’s last day to today.',
    reasonRequired: 'Say why it is returned.',
    sprintNotActive: 'The stand-up runs while the sprint is running.',
    notASprintDay: 'A stand-up is answered on a day of the sprint.',
    notInSprint: 'Only someone who holds an item in this sprint answers its stand-up.',
    stuckNotTheirs: 'An item said to be stuck is one of the person’s own items in this sprint.',
    notStuck: 'That item is not stuck in this answer.',
    sprintNotHeld: 'A review or a retrospective is kept for a sprint that is running or closed.',
    alreadyBecame: 'This was already made into something. It shows what.',
    notATry: 'Only a “What we will try” note becomes a task.',
    notALesson: 'Only a “What held us back” or “What we will try” note becomes a lesson.',
    changedElsewhere: 'Someone changed this meanwhile. It now shows as it is.',
    failed: 'This didn’t save. Try again.',
  },

  /** The agile blocks of a report (section 17.5). */
  reports: {
    sprintRunning: '{sprint}, {from} to {to}: {done} of {scope} done so far.',
    sprintClosed: '{sprint}, {from} to {to}, closed with {done} of {scope} done.',
    goal: 'Goal: {goal}',
    carriedOn: plural({ one: '1 item was not done and moved on.', other: '{count} items were not done and moved on.' }),
    carriedIn: plural({ one: '1 item was carried over from an earlier sprint.', other: '{count} items were carried over from an earlier sprint.' }),
    item: '{name}: {states}.',
    states: { done: 'done', not_done: 'not done', carried: 'carried over', accepted: 'accepted', returned: 'returned', added: 'added after the start' },
    statesJoin: ', ',
    release: '{release}: {done} of {scope} done.',
    planned: 'Planned for {date}.',
    due: 'Its milestone is due on {due}.',
    likely: 'Likely done by {date} at the pace so far.',
    afterDue: 'Likely after its due date.',
    roles: {
      done: '{name}: done',
      scope: '{name}: scope',
      carried: '{name}: carried over',
      accepted: '{name}: accepted',
      returned: '{name}: returned',
      planned: '{name}: planned date',
      due: '{name}: due date',
      likely: '{name}: likely date at the pace so far',
      average: 'Done per sprint, the average of the last three',
    },
    add: { burndown: 'Add the burndown', forecast: 'Add the likely dates' },
    sources: { sprint: 'The sprint’s records', release: 'The releases', release_forecast: 'The release forecast', velocity: 'Done per sprint' },
  },
};
