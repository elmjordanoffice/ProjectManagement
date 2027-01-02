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
    /** The same count where a clause of the contract can stand on the page: Arabic then gives an item its full name, «بند عمل», since «البند» is a clause. */
    workItems: plural({ one: '1 item', other: '{count} items' }),
    workItemsOf: plural({ one: '1 item', other: '{count} items' }),
    /** After a preposition or as an object, where Arabic takes another form for two: "of 4 items", «من أصل بندين». */
    itemsOf: plural({ one: '1 item', other: '{count} items' }),
    pointsOf: plural({ one: '1 point', other: '{count} points' }),
    sprintsOf: plural({ one: '1 sprint', other: '{count} sprints' }),
    answersOf: plural({ one: '1 answer', other: '{count} answers' }),
    /** As a subject: "2 working days to go". */
    workingDays: plural({ one: '1 working day', other: '{count} working days' }),
    weeks: plural({ one: '1 week', other: '{count} weeks' }),
  },
  kinds: { epic: 'Epic', story: 'Story', bug: 'Bug', task: 'Task' },
  /** The sub-pages and views work in sprints adds (section 3.1). */
  pages: { backlog: 'Backlog', sprint: 'Sprint', flow: 'Flow' },
  backlogViews: { epics: 'Epics', releases: 'Releases' },

  backlog: {
    question: 'What is next, and how much is left?',
    /** Beside a release bar: "60 of 96 points", `scope` a counted phrase. */
    doneOf: '{done} of {scope}',
    afterDue: 'Likely after its due date',
    countedInItems: plural({ one: 'Counted in items: 1 item has no estimate.', other: 'Counted in items: {count} items have no estimate.' }),
  },

  settings: {
    estimatesPoints: 'Points',
    estimatesItems: 'Count items',
    productOwnerLine: 'Orders the backlog and accepts finished work.',
    teamLeadLine: 'Keeps the sprints, the board and the team’s meetings going.',
    /** In continuous flow, which has no sprints. */
    teamLeadLineFlow: 'Keeps the board and the team’s meetings going.',
    clientTakesPart: 'The client takes part',
    ourSideOnly: 'Our side only',
  },

  sprint: {
    name: 'Sprint {number}',
    question: 'Will the sprint land?',
  },

  burndown: {
    title: {
      running: '{left} left with {days} to go.',
      lastDay: '{left} left on the sprint’s last day.',
      nothingLeft: 'Every item in the sprint is done, with {days} to go.',
      pastEnd: 'Sprint {number} ended on {date} with {left} left.',
      closed: 'Sprint {number} closed with {done} of {scope} done.',
    },
    /** Beside the count of a sprint that came to more than was planned: "2 points were added on the way". */
    onTheWay: {
      points: plural({ one: '{added} was added on the way', other: '{added} were added on the way' }),
      items: plural({ one: '{added} was added on the way', other: '{added} were added on the way' }),
    },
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
    title: 'The last three sprints finished {a}, {b} and {c}: {average} on average.',
    tooFew: plural({ one: '1 sprint has closed. The average needs three.', other: '{count} sprints have closed. The average needs three.' }),
    none: 'No sprint has closed yet.',
    average: 'Average of the last three: {average}',
  },

  release: {
    name: 'Release {number}',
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
    returnedBy: 'Returned by {name}: {reason}',
    recordedAcceptance: 'Accepted by {name}, as recorded by {recorder}',
  },

  standup: {
    card: 'Your stand-up for today',
    itemsDone: 'Your items in this sprint are done.',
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
    answered: 'Sprint {number}: {done} of {scope} done; {accepted} accepted, {returned} returned.',
    noneReturned: 'Sprint {number}: {done} of {scope} done; {accepted} accepted.',
    noneAnswered: 'Sprint {number}: {done} of {scope} done; the product owner has not answered yet.',
  },

  retro: {
    lists: { helped: 'What helped', held_back: 'What held us back', try: 'What we will try' },
    yours: 'Yours',
    makeLesson: 'Make it a lesson',
    lastTries: 'To try, from last time',
    tryStates: { done: 'Done', not_done: 'Not done yet', not_made: 'Not made a task' },
  },

  acceptance: {
    waiting: plural({ one: '1 item waits for your acceptance.', other: '{count} items wait for your acceptance.' }),
  },

  moments: {
    cards: {
      chooseApproach: 'Choose how the work will run.',
      standup: 'Your stand-up for today.',
      planSprint: 'Plan Sprint {number}, which starts on {date}.',
      startSprint: 'Start Sprint {number}, planned from {date}.',
      reviewAndRetrospective: 'Sprint {number} ends on {date}: record its review and retrospective.',
      closeSprint: 'Close Sprint {number}.',
    },
    /** What may still be changed before the moment comes: beside its card, or beside a release's date. */
    warnings: {
      planning: plural({ one: '1 of the first items has no estimate', other: '{count} of the first items have no estimate' }),
      review: '{left} left',
      release: '{left} not done',
    },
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
    /** Why a date can't follow the pace yet. */
    tooEarly: {
      releases: 'Done per sprint is measured once three sprints have closed.',
      releasesFlow: 'What is finished per week is measured once four weeks have finished items.',
      pace: 'The pace of the step-by-step work is measured once enough of it was due by today.',
    },
  },

  reports: {
    blocks: { sprints: 'Sprints', releases: 'Releases', velocity: 'Done per sprint' },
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
    requestAnswered: { in_scope: 'What you asked for is part of the contract: {text}', added: 'What you asked for is in the backlog now: {text}', change: 'What you asked for is treated as a change: {text}' },
    newlyShared: { item: 'Shared with you: {name}.', epic: 'Shared with you: {name} and the stories in it.', release: 'Shared with you: {name} and the items in it.' },
    itemStuck: 'Stuck on the stand-up: {item}.',
    ruleChanged: 'The rule that sets the status changed.',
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
