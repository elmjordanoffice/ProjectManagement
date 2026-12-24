import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Continuous flow and converting between approaches (docs/delivery-and-agile.md sections 14, 15 and
 * 17), in English: Run → Flow with its board, flow over time and item age; the forecast by the week;
 * the stand-up and the retrospective of continuous flow; converting, with its preview and its record;
 * and the sprint records kept read-only once the work no longer runs in sprints. `flowAr.ts` has
 * exactly the same shape. Code fills every count, date and name; nothing here ranks or names a person.
 */
export const flowEn = {
  phrases: {
    /** Rows of the plan a conversion changes. */
    rows: plural({ one: '1 row', other: '{count} rows' }),
    milestones: plural({ one: '1 milestone', other: '{count} milestones' }),
    /** After a preposition or as an object, where Arabic takes another form for two. */
    workingDaysOf: plural({ one: '1 working day', other: '{count} working days' }),
    weeksOf: plural({ one: '1 week', other: '{count} weeks' }),
    itemsOf: plural({ one: '1 item', other: '{count} items' }),
  },
  page: 'Flow',
  question: 'Is work piling up anywhere?',
  /** Each view's own question, under the page's title. */
  questions: { board: 'What is on the board?', 'over-time': 'Is work piling up anywhere?', age: 'What has been in progress too long?' },
  views: { board: 'Board', 'over-time': 'Flow over time', age: 'Item age' },

  board: {
    inProgress: plural({ one: '1 item is in progress.', other: '{count} items are in progress.' }),
    nothingInProgress: 'Nothing is in progress.',
    doneRecently: plural({ zero: 'Nothing was done in the last two weeks.', one: '1 item was done in the last two weeks.', other: '{count} items were done in the last two weeks.' }),
    empty: 'Nothing is on the board yet. Items added to the backlog show here.',
    toBacklog: 'Go to the backlog',
    noLimit: 'No limit',
    noLimitSet: 'No limit: set one in Board settings',
    showsDone: 'The board shows every item not done, and the items done in the last two weeks.',
    move: 'Move to {column}',
  },

  overTime: {
    grown: '“{column}” has grown from {a} to {bItems} in two weeks.',
    none: 'No column has grown in two weeks.',
    tooLittle: 'Flow over time shows once five working days hold a move.',
    soFar: plural({ zero: 'No working day holds a move yet.', one: 'So far, 1 working day holds a move.', other: 'So far, {count} working days hold a move.' }),
    help: 'Each bar is a working day: how many items each column held at its end, done at the base. A part that widens is work piling up in that column.',
    part: '{column} {count}',
    listRow: '{day}: {parts}',
    partsJoin: ', ',
    today: 'Today',
    textEquivalent: 'In the last {weeks}, the items in each column at each working day’s end. On the last day: {parts}.',
  },

  age: {
    title: '{name} has been in progress for {days}, the longest.',
    none: 'Nothing is in progress.',
    noneBody: 'Items show here, oldest first, once they move into a column of work in progress.',
    value: '{days} · {column}',
    older: 'Older than most',
    line: '85 of 100 finished items took {days} or less.',
    /** At the line itself, short. */
    lineLabel: '85 of 100: {days} or less',
    noLine: plural({ zero: 'The line for 85 of every 100 finished items shows once ten items have finished. None has yet.', one: 'The line for 85 of every 100 finished items shows once ten items have finished. 1 has so far.', other: 'The line for 85 of every 100 finished items shows once ten items have finished. {count} have so far.' }),
    help: 'Each bar is an item in progress: the working days since it first entered progress. Bars are items, never people.',
    listRow: '{name}: {days}, {column}',
  },

  forecast: {
    tooEarly: 'Too early to forecast: items finished per week are measured once four weeks have finished items.',
    weeksSoFar: plural({ zero: 'None of the last six weeks holds a finished item yet.', one: 'So far, 1 of the last six weeks holds a finished item.', other: 'So far, {count} of the last six weeks hold a finished item.' }),
    method: {
      perWeek: 'Finished per week: {average}.',
      perWeekBody: 'The average of the items finished in each of the last six weeks, {list}.',
      left: 'Left: {left}.',
      leftBody: 'The items not done in {release} and in the releases before it.',
      atPace: 'At that pace,',
      atPaceBody: 'the {left} take {weeks} from the start of next week, so the release is likely done by {likely}. It was planned for {planned}.',
      closing: 'Neither date says how likely it is. When work is added to a release, the date moves.',
    },
    /** One line per release in the finish forecast's method. */
    releaseLine: 'Releases: {release} is likely done by {likely} at the items finished per week over the last six weeks, {average}.',
    /** Version 2's paragraph of "How this status is set", in its continuous flow form (section 17.3). */
    rule: {
      heading: 'Work in continuous flow.',
      body: 'A milestone that a release delivers is expected no earlier than the day the release’s items left, with those of the releases before it, would be done at the average of the items finished per week over the last six weeks, counted from the start of next week.',
    },
  },

  commitments: { since: 'In progress since {date}' },

  standup: {
    asked: 'The stand-up asks everyone with an item in progress.',
    nobody: 'Nobody has an item in progress, so the stand-up asks nobody today.',
    title: 'Today’s stand-up',
  },

  retrospective: {
    name: 'Retrospective {number}',
    heading: 'Retrospectives',
    time: 'Time for a retrospective',
    due: 'Four weeks have passed since {date}.',
    start: 'Start a retrospective',
    started: 'Retrospective {number} started.',
    none: 'No retrospective yet. One is offered four weeks after the start, or whenever the team lead starts one.',
    held: 'Held on {date}',
  },

  convert: {
    action: 'Convert',
    title: 'Convert to {approach}',
    intro: 'Converting changes how rows of the plan are kept, never what they hold. Nothing is deleted.',
    to: 'Convert to',
    notOffered: 'From {from}, the project converts to {targets}.',
    phases: {
      label: 'The phases to run in sprints',
      help: 'Each one becomes a block of sprints covering its dates; its rows become backlog items.',
      none: 'Choose at least one phase.',
    },
    sprintWeeks: 'Sprint length',
    preview: 'What changes',
    previewFor: 'What changes in {phase}',
    atTheTop: 'At the top of the Schedule',
    change: {
      item: 'To the backlog',
      itemInSprint: 'To the backlog, in Sprint {number}',
      epic: 'An epic, holding what is under it',
      phaseInSprints: 'In sprints: {sprints}',
      milestoneOut: 'Out of its phase, right after it',
      milestoneBack: 'Back under its phase',
      task: 'A task of {days}, starting no earlier than {date}',
      taskPlain: 'A task of {days}',
      taskUnscheduled: 'A task of {days}, under “Not yet scheduled”',
      phase: 'A phase',
      phaseDays: 'A phase of {days}',
      leavesSprint: 'Out of the sprint, on the board',
      toSprint: 'Into Sprint {number}',
    },
    sprintsAdded: plural({ one: '1 sprint is laid out: {list}.', other: '{count} sprints are laid out: {list}.' }),
    sprintSpan: 'Sprint {number}, {dates}',
    /** Converting from continuous flow: the one sprint laid out, from today. */
    sprintFromToday: 'Sprint {number} runs {dates}, from today. It holds the items in progress.',
    closes: 'Sprint {number} closes today, as on its last day.',
    ends: 'Sprint {number} ends before it starts.',
    milestonesStay: plural({ one: '1 milestone at the top stays where it is.', other: '{count} milestones at the top stay where they are.' }),
    /** Converting from continuous flow to sprints: the items not in progress, which the new sprint does not take. */
    stayInBacklog: plural({ one: '1 item not in progress stays in the backlog, as it is.', other: '{count} items not in progress stay in the backlog, as they are.' }),
    unscheduled: 'Items never in a sprint wait under a new phase, “Not yet scheduled”, for the managers to plan.',
    unscheduledName: 'Not yet scheduled',
    endedReason: 'The work changed to {approach}.',
    summary: plural({ zero: 'No row of the plan changes.', one: '1 row of the plan changes. Nothing is deleted.', other: '{count} rows of the plan change. Nothing is deleted.' }),
    keeps: 'Names, people, comments, files, check-ins, history, links, register entries, decisions, acceptances, documents and contract dates stay as they are.',
    status: 'How the status is set changes with it: the next read uses the rule for {approach}.',
    noUndo: 'A conversion is not undone with one tap. Converting back is another conversion.',
    confirm: 'Convert',
    done: 'Converted to {approach}.',
    projectManagerOnly: 'Only the project manager converts the project.',
    errors: {
      conversionNotOffered: 'This conversion is not offered from how the work runs now.',
      notAPhase: 'A phase that runs in sprints is a row at the top of the Schedule that is not a milestone.',
      noPhase: 'Choose at least one phase.',
      changedElsewhere: 'The plan changed while you looked. Open the preview again.',
    },
    history: {
      heading: 'Conversions',
      line: 'From {from} to {to}, on {date} by {name}',
      rows: plural({ one: '1 row changed', other: '{count} rows changed' }),
      added: plural({ one: '1 sprint laid out', other: '{count} sprints laid out' }),
      ended: plural({ one: '1 sprint ended', other: '{count} sprints ended' }),
      /** How the work runs, when a conversion made it so: the conversion's day, not the moment it was recorded. */
      converted: 'Converted on {date} by {name}',
      none: 'The project has not been converted.',
    },
  },

  records: {
    heading: 'From when the project worked in sprints',
    intro: 'Kept as they were, to read. Nothing here changes.',
    introOne: 'Kept as it was, to read. Nothing here changes.',
    readOnly: 'Read-only',
    sprint: 'Sprint {number} · {dates}',
    done: 'Done: {done} of {planned}',
    doneOnly: 'Done: {done}',
    cancelled: 'Ended: {reason}',
    notStarted: 'Did not start',
    /** A sprint that never started, ended by a conversion or with a reason someone typed. */
    notStartedConverted: 'Not started: the work changed to {approach} on {date}.',
    notStartedReason: 'Not started: {reason}',
    endedConverted: 'Ended: the work changed to {approach} on {date}.',
    goal: 'Goal',
    items: 'Items',
    itemDone: 'Done',
    itemNotDone: 'Not done',
    review: 'Review recorded',
    retrospective: 'Retrospective recorded',
    noReview: 'No review recorded',
    noRetrospective: 'No retrospective recorded',
    answers: '{accepted} accepted, {returned} returned',
    feedback: 'Feedback',
    notes: { helped: 'What helped', held_back: 'What held us back', try: 'What we will try' },
    open: 'Open Sprint {number}’s records',
  },
};
