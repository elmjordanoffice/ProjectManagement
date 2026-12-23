import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Work in sprints (docs/delivery-and-agile.md sections 6 to 13 and 17), in English: the backlog,
 * sprints, the board, the ceremonies, the charts, the Scrum moments, and how agile work joins the
 * status, the rings, reports, "Since you last looked" and readiness. `agileAr.ts` has exactly the
 * same shape. Code fills every count, figure, date and name. A counted phrase ("9 points", "2 working
 * days") comes from `phrases`, so the Arabic can take its plural forms; "points" reads "items" when
 * a figure counts items (decision E48). Nothing here ranks or names anyone who has not answered.
 */
export const agileEn = {
  phrases: {
    items: plural({ one: '1 item', other: '{count} items' }),
    points: plural({ one: '1 point', other: '{count} points' }),
    sprints: plural({ one: '1 sprint', other: '{count} sprints' }),
    stories: plural({ one: '1 story', other: '{count} stories' }),
    bugs: plural({ one: '1 bug', other: '{count} bugs' }),
    releases: plural({ one: '1 release', other: '{count} releases' }),
    answers: plural({ one: '1 answer', other: '{count} answers' }),
    /** After a preposition or as an object, where Arabic takes another form for two: "of 4 items", «من أصل بندين». */
    itemsOf: plural({ one: '1 item', other: '{count} items' }),
    pointsOf: plural({ one: '1 point', other: '{count} points' }),
    sprintsOf: plural({ one: '1 sprint', other: '{count} sprints' }),
    answersOf: plural({ one: '1 answer', other: '{count} answers' }),
    epicsOf: plural({ one: '1 epic', other: '{count} epics' }),
    /** As a subject: "2 working days to go". */
    workingDays: plural({ one: '1 working day', other: '{count} working days' }),
    weeks: plural({ one: '1 week', other: '{count} weeks' }),
  },
  kinds: { epic: 'Epic', story: 'Story', bug: 'Bug', task: 'Task' },
  /** The sub-pages and views work in sprints adds (section 3.1). */
  pages: { backlog: 'Backlog', sprint: 'Sprint', flow: 'Flow' },
  backlogViews: { backlog: 'Backlog', epics: 'Epics', releases: 'Releases' },
  sprintViews: { sprint: 'Sprint', board: 'Board', standup: 'Stand-up' },

  backlog: {
    /** The Epics view's answer, over each epic's bar of done of all. */
    epicsDone: '{done} of {total} are done.',
    question: 'What is next, and how much is left?',
    /** "3 of 4 items are not done yet.", `total` a counted phrase of items. */
    open: '{open} of {total} are not done yet.',
    openWithRelease: '{open} of {total} are not done yet. {release} is likely done by {likely} at the pace so far.',
    allDone: 'Every item in the backlog is done.',
    emptyAdd: 'The backlog is empty. Add the first item.',
    empty: 'The backlog is empty.',
    groups: { notInSprint: 'Not in a sprint', done: 'Done' },
    shared: 'Shared with {party}',
    addStory: 'Add a story',
    addEpic: 'Add an epic',
    addRelease: 'Add a release',
    tieToMilestone: 'Tie to a milestone',
    moves: { up: 'Move up', down: 'Move down', top: 'Move to the top', bottom: 'Move to the bottom' },
    noRelease: 'No release yet. A release groups items for a contract milestone.',
    /** Beside a release bar: "60 of 96 points", `scope` a counted phrase. */
    doneOf: '{done} of {scope}',
    afterDue: 'Likely after its due date',
    countedInItems: plural({ one: 'Counted in items: 1 item has no estimate.', other: 'Counted in items: {count} items have no estimate.' }),
    /** "Estimated 5 points by the team": an estimate is the team's, never a person's. */
    estimatedPoints: 'Estimated {points} by the team',
  },

  settings: {
    title: 'How the work runs',
    sprintLength: 'Sprint length',
    estimates: 'Estimates',
    estimatesPoints: 'Points',
    estimatesItems: 'Count items',
    productOwner: 'Product owner',
    productOwnerLine: 'Orders the backlog and accepts finished work.',
    teamLead: 'Team lead',
    teamLeadLine: 'Keeps the sprints, the board and the team’s meetings going.',
    client: 'The client in the sprints',
    clientTakesPart: 'The client takes part',
    ourSideOnly: 'Our side only',
    definitionOfDone: 'Definition of done',
    fromTemplate: 'From the template',
  },

  sprint: {
    name: 'Sprint {number}',
    question: 'Will the sprint land?',
    goal: 'Goal: {goal}',
    goalPrompt: 'What this sprint is for.',
    none: 'No sprint yet. Plan the first sprint from the backlog.',
    plan: 'Plan Sprint {number}',
    start: 'Start the sprint',
    cancel: 'Cancel the sprint',
    close: 'Close Sprint {number}',
    closeNext: 'Next sprint',
    closeBacklog: 'Back to the backlog',
    carriedOver: 'Carried over from Sprint {number}',
    addedAfterStart: 'Added after the start',
    /** "21 points chosen". */
    chosen: '{points} chosen',
    moreThanBest: 'More than any of the last three sprints finished.',
    addSprintsUntil: 'Add sprints until {date}',
    runsInSprints: 'Runs in sprints',
    addPhaseInSprints: 'Add a phase that runs in sprints',
    plannedSprints: 'Planned sprints: {count}',
    /** In planning, while the sprint before still runs. */
    comingOver: plural({ one: '1 unfinished item from Sprint {number} may come over when it closes.', other: '{count} unfinished items from Sprint {number} may come over when it closes.' }),
    comingOverPoints: plural({
      one: '1 unfinished item from Sprint {number}, {points}, may come over when it closes.',
      other: '{count} unfinished items from Sprint {number}, {points}, may come over when it closes.',
    }),
    closeFirst: 'Close Sprint {number} first, so its unfinished items move with it.',
  },

  burndown: {
    name: 'Work left in the sprint',
    title: {
      running: '{left} left with {days} to go.',
      lastDay: '{left} left on the sprint’s last day.',
      nothingLeft: 'Every item in the sprint is done, with {days} to go.',
      pastEnd: 'Sprint {number} ended on {date} with {left} left.',
      closed: 'Sprint {number} closed with {done} of {scope} done.',
    },
    straightLine: 'A straight line from the start would leave {ideal} by now.',
    addedAfter: plural({ one: '{added} was added after the start.', other: '{added} were added after the start.' }),
    notStarted: 'The burndown starts when the sprint starts.',
    noItems: 'No item in this sprint yet.',
    added: '+{amount} added {date}',
    late: 'Late',
    textStart: 'Sprint {number}: started with {start}',
    textAdded: '{added} added on {date}',
    textLeft: '{left} left on {today}',
    textDays: '{days} to go',
    textJoin: '; ',
  },

  velocity: {
    name: 'Done per sprint',
    help: 'Velocity, in plain words: what the team finished in each sprint.',
    title: 'The last three sprints finished {a}, {b} and {c}: {average} on average.',
    tooFew: plural({ one: '1 sprint has closed. The average needs three.', other: '{count} sprints have closed. The average needs three.' }),
    none: 'No sprint has closed yet.',
    average: 'Average of the last three: {average}',
  },

  release: {
    name: 'Release {number}',
    question: 'Will the release land, and when?',
    progress: 'Release progress',
    title: {
      before: '{release} is likely done by {likely} at the pace so far, before its due date, {due}.',
      on: '{release} is likely done by {likely} at the pace so far, its due date.',
      after: '{release} is likely done by {likely} at the pace so far, after its due date, {due}.',
      noMilestone: '{release} is likely done by {likely} at the pace so far.',
      tooEarly: 'Too early to forecast: done per sprint is measured once three sprints have closed.',
      nothingDone: 'The last three sprints finished nothing, so no date is given.',
      delivered: '{release} was delivered on {date}.',
    },
    /** The Releases view's answer, every release not yet delivered in one sentence: "At the pace so far, Release 1 is likely done by 22 Apr, before its due date; Release 2 by 3 Jun." */
    together: {
      before: 'At the pace so far, {release} is likely done by {likely}, before its due date',
      on: 'At the pace so far, {release} is likely done by {likely}, its due date',
      after: 'At the pace so far, {release} is likely done by {likely}, after its due date',
      noMilestone: 'At the pace so far, {release} is likely done by {likely}',
      next: '{release} by {likely}',
      nextAfter: '{release} by {likely}, after its due date',
      join: '; ',
      end: '.',
      allDelivered: 'Every release is delivered.',
    },
    under: '{done} of {scope} are done. It was planned for {planned}.',
    likelyOn: 'Likely {date}',
    plannedOn: 'Planned {date}',
    markDelivered: 'Mark Release {number} delivered',
    /** What the release still waits for, in two counts that are never added: "9 items are not finished and 4 wait for the product owner." */
    left: {
      notDone: plural({ one: '1 item is not finished', other: '{count} items are not finished' }),
      waiting: plural({ one: '1 item waits for the product owner', other: '{count} items wait for the product owner' }),
      alsoWaiting: plural({ one: '1 waits for the product owner', other: '{count} wait for the product owner' }),
      both: '{notDone} and {waiting}.',
      one: '{part}.',
    },
    /** Under "How this forecast is worked out" (section 12.3), in points or in items. */
    method: {
      title: 'How this forecast is worked out',
      points: {
        perSprint: 'Done per sprint: {average}.',
        perSprintBody: 'The average of the points finished in the last three sprints, {list}.',
        left: 'Left: {left}.',
        leftBody: 'The points not done in {release} and in the releases before it.',
        atPace: 'At that pace,',
        atPaceBody: 'the {left} take {sprints} after this one, so the release is likely done by {likely}. It was planned for {planned}.',
        closing: 'Neither date says how likely it is. Points are the team’s own estimates; when work is added to a release, the date moves.',
      },
      items: {
        perSprint: 'Done per sprint: {average}.',
        perSprintBody: 'The average of the items finished in the last three sprints, {list}.',
        left: 'Left: {left}.',
        leftBody: 'The items not done in {release} and in the releases before it.',
        atPace: 'At that pace,',
        atPaceBody: 'the {left} take {sprints} after this one, so the release is likely done by {likely}. It was planned for {planned}.',
        closing: 'Neither date says how likely it is. Items are counted because some have no estimate; when work is added to a release, the date moves.',
      },
      listJoin: ', ',
      listLast: ' and ',
    },
  },

  board: {
    columns: { to_do: 'To do', in_progress: 'In progress', in_review: 'In review', done: 'Done' },
    limit: { over: 'Over its limit: {count} of {limit}', at: 'At its limit: {count} of {limit}', under: '{count} of {limit}' },
    /** The phone's column switch: "In review 3/3", under, at and over its limit. */
    switch: { under: '{column} {count}/{limit}', at: '{column} {count}/{limit}', over: '{column} {count}/{limit}' },
    ask: '{column} already holds {limit}, its limit. Move it anyway?',
    moveIt: 'Move it',
    notNow: 'Not now',
    moveTo: 'Move to {column}',
    settings: 'Board settings',
    stuck: 'Stuck',
    returned: 'Returned',
    accepted: 'Accepted',
    returnedBy: 'Returned by {name}: {reason}',
    doneAccepted: 'Done · Accepted by {name}',
    recordedAcceptance: 'Accepted by {name}, as recorded by {recorder}',
    waitsFor: 'Waits for {item}',
    /** The board's answer, over its columns: "4 of 9 items are done. In review is over its limit: 4 of 3. 1 item is stuck." */
    doneOf: '{done} of {total} are done.',
    overLimit: '{column} is over its limit: {count} of {limit}.',
  },

  standup: {
    name: 'Stand-up',
    card: 'Your stand-up for today.',
    itemsDone: 'Your items in this sprint are done.',
    stuck: 'Stuck',
    stuckPrompt: 'What holds it up?',
    today: 'What I will work on today',
    todayLine: 'Today: {line}',
    save: 'Save',
    thanks: 'Thank you for saying so early. It reaches {lead}, the team lead.',
    recordFor: 'Record an answer for {name}',
    asTold: 'as told to {lead}',
    makeIssue: 'Make it an issue',
    issueTitle: '{item} is held up',
    summary: {
      /** Before any answer is in, with no word on what is stuck, which only answers can say. */
      noneIn: plural({ one: 'No answer is in yet. 1 answer is still to come.', other: 'No answer is in yet. {count} answers are still to come.' }),
      someIn: '{answered} of {asked} are in.',
      toCome: plural({ one: '1 answer is still to come.', other: '{count} answers are still to come.' }),
      allIn: plural({ one: 'The answer is in.', other: 'All {count} answers are in.' }),
      stuck: plural({ one: '1 item is stuck.', other: '{count} items are stuck.' }),
      nothingStuck: 'Nothing is stuck.',
      notRunning: 'The stand-up runs while a sprint is running.',
    },
  },

  review: {
    name: 'Sprint review',
    heldOn: 'Held on',
    tookPart: 'Who took part',
    whatWasDone: 'What was done',
    answers: 'The product owner’s answers',
    feedback: 'Feedback',
    next: 'What comes next',
    accept: 'Accept',
    return: 'Return',
    toBacklog: 'Add to the backlog',
    requestFrom: 'A request from {party}',
    evidence: { said_in_review: 'Said in the review', email: 'By email', letter: 'By letter' },
    recordAcceptance: 'Record acceptance by {name}',
    answered: 'Sprint {number}: {done} of {scope} done; {accepted} accepted, {returned} returned.',
    noneReturned: 'Sprint {number}: {done} of {scope} done; {accepted} accepted.',
    noneAnswered: 'Sprint {number}: {done} of {scope} done; the product owner has not answered yet.',
  },

  retro: {
    name: 'Retrospective',
    lists: { helped: 'What helped', held_back: 'What held us back', try: 'What we will try' },
    yours: 'Yours',
    makeTask: 'Make it a task in Sprint {number}',
    makeLesson: 'Make it a lesson',
    lastTries: 'Last time’s tries',
    tryStates: { done: 'Done', not_done: 'Not done yet', not_made: 'Not made a task' },
    sentence: '{helped} helped, {heldBack} held us back, {try} to try.',
  },

  acceptance: {
    waiting: plural({ one: '1 item waits for your acceptance.', other: '{count} items wait for your acceptance.' }),
  },

  moments: {
    names: { planning: 'Sprint planning', standup: 'Stand-up', review: 'Sprint review', retrospective: 'Retrospective', close: 'Closing the sprint', release: 'Release' },
    cards: {
      chooseApproach: 'Choose how the work will run.',
      standup: 'Your stand-up for today.',
      planSprint: 'Plan Sprint {number}, which starts on {date}.',
      reviewAndRetrospective: 'Sprint {number} ends on {date}: record its review and retrospective.',
      closeSprint: 'Close Sprint {number}.',
    },
    warnings: {
      planning: plural({
        one: 'Sprint {number} starts on {date} and 1 of the first items has no estimate.',
        other: 'Sprint {number} starts on {date} and {count} of the first items have no estimate.',
      }),
      review: 'Sprint {number} ends on {date} with {left} left.',
      close: 'Sprint {number} ended on {date} and is not closed.',
      release: plural({ one: '{release} is planned for {date} and {left} is not done.', other: '{release} is planned for {date} and {left} are not done.' }),
    },
    options: { estimate: 'Estimate them', plan_without: 'Plan without them', move_now: 'Move what will not land now', at_close: 'At the close', close: 'Close the sprint', deliver_sheet: 'Open the delivery sheet' },
    comingUp: { review: 'Sprint {number} review · {date}', planning: 'Sprint {number} starts · {date}', release: '{release} planned · {date}' },
  },

  status: {
    /** Version 2's paragraph in "How this status is set" (section 17.3). */
    rule: {
      heading: 'Work in sprints.',
      /** The paragraph as it counts points done per sprint; continuous flow's form joins in 3f-b. */
      points: 'A milestone that a release delivers is expected no earlier than the day the release’s points left, with those of the releases before it, would be done at the average of the points finished in the last three sprints, counted from the next sprint. A phase that runs in sprints lasts at least until then, and the work after it moves with it.',
    },
    /** One line per release in the finish forecast's method, before step 3c's text. */
    releaseLine: 'Releases: {release} is likely done by {likely} at the average of the last three sprints, {average}.',
    mixedPace: 'At the pace so far, {pace}, each step-by-step task left takes its days divided by the pace.',
    tooEarly: {
      title: 'Too early to forecast.',
      releases: 'Done per sprint is measured once three sprints have closed.',
      pace: 'The pace of the step-by-step work is measured once enough of it was due by today.',
    },
    /** Block 2 of the sponsor's home, for a milestone a release delivers. */
    releaseMilestone: '{milestone} · {release}, {done} of {scope} · likely {likely} at the pace so far · due {due}',
  },

  rings: {
    checks: {
      releases_after_due: {
        heading: plural({ one: '1 release likely after its milestone’s due date', other: '{count} releases likely after their milestone’s due date' }),
        item: '{name}, likely {likely} at the pace so far, due {due}',
        nothingDone: '{name}: the last three sprints finished nothing, due {due}',
      },
      items_unanswered: { heading: plural({ one: '1 done item the product owner has not answered', other: '{count} done items the product owner has not answered' }), item: '{name}' },
      items_without_criteria: { heading: plural({ one: '1 item in the sprint with no acceptance criteria', other: '{count} items in the sprint with no acceptance criteria' }), item: '{name}' },
      columns_over_limit: { heading: plural({ one: '1 board column over its limit', other: '{count} board columns over their limit' }), item: '{name}: {count} of {limit}' },
      sprints_unrecorded: {
        heading: plural({ one: '1 closed sprint with no review or retrospective', other: '{count} closed sprints with no review or retrospective' }),
        review: 'Sprint {number}: no review',
        retrospective: 'Sprint {number}: no retrospective',
        both: 'Sprint {number}: no review or retrospective',
      },
    },
  },

  reports: {
    blocks: { sprints: 'Sprints', releases: 'Releases', velocity: 'Done per sprint' },
    flagged: {
      burndown: 'The burndown is the team’s own, and goes in only when included on purpose.',
      likely_date: 'A likely date beside a contract date reads as a promise, and goes in only when included on purpose.',
      forecast: 'The chart’s forecast reads as a promise, and goes in only when included on purpose.',
      velocity: 'Done per sprint is the team’s own, and goes in only when included on purpose.',
    },
  },

  since: {
    sprintStarted: 'Sprint {number} started.',
    sprintStartedGoal: 'Sprint {number} started. Goal: {goal}',
    sprintClosed: 'Sprint {number} closed with {done} of {scope} done.',
    itemAccepted: 'Accepted: {item}.',
    itemReturned: 'Returned: {item}. {reason}',
    addedAfterStart: plural({ one: '1 item was added to Sprint {number} after its start.', other: '{count} items were added to Sprint {number} after its start.' }),
    releaseDelivered: '{release} was delivered.',
    releaseAccepted: '{release} was accepted.',
    releaseLikelyLate: '{release} is now likely done by {likely} at the pace so far, after its milestone’s due date, {due}.',
    clientReordered: plural({ one: '1 shared item was reordered.', other: '{count} shared items were reordered.' }),
    clientAsked: 'A request for something new: {text}',
    newlyShared: { item: 'Shared with you: {name}.', epic: 'Shared with you: {name} and the stories in it.', release: 'Shared with you: {name} and the items in it.' },
    itemStuck: 'Stuck on the stand-up: {item}.',
    ruleChanged: 'How the status is set changed on {date}: version {version} of the rule.',
  },

  readiness: {
    keys: {
      productOwnerNamed: 'A product owner named',
      doneDefined: 'How done is judged',
      firstReleaseEstimated: 'The first release estimated',
      sprintsReviewed: 'Sprints reviewed and improved',
    },
    reasons: {
      product_owner_named: 'How the work runs names a product owner.',
      product_owner_missing: 'No product owner is named yet.',
      done_defined: plural({ one: 'The definition of done has 1 line.', other: 'The definition of done has {count} lines.' }),
      done_empty: 'The definition of done is empty.',
      no_release: 'No release yet.',
      release_unestimated: plural({ one: '1 item in {release} has no estimate.', other: '{count} items in {release} have no estimate.' }),
      release_estimated: 'Every item in {release} is estimated.',
      items_counted: 'The project counts items, so no estimate is needed.',
      no_sprint_closed: 'No sprint has closed yet.',
      sprints_unreviewed: plural({ one: '1 closed sprint has no review or retrospective.', other: '{count} closed sprints have no review or retrospective.' }),
      sprints_reviewed: plural({ one: 'The closed sprint has its review and retrospective.', other: 'Each of the {count} closed sprints has its review and retrospective.' }),
      marked_not_applicable: 'Marked as not applying to this project.',
    },
  },
};
