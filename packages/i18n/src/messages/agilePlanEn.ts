import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * How work in sprints shows in the plan (docs/delivery-and-agile.md sections 4.2, 5.3, 6.2, 7.1, 17.1,
 * 17.5 and 17.8), in English: the New project sheet's details from the contract, a phase that runs in
 * sprints, laying out planned sprints, the backlog's export, a client report's flagged parts, the plan
 * set's releases, and the Schedule's sprint lane. `agilePlanAr.ts` has exactly the same shape. Code
 * fills every count, date and name.
 */
export const agilePlanEn = {
  /** The New project sheet's second step, filled from the contract (section 4.2). */
  details: {
    reading: 'The reading fills these in when it is done. You can type them now and the reading will not change what you typed.',
    busy: 'Reading the contract for these details…',
    fromContract: 'From the contract',
    /** Over the contract's own words, which go on a line of their own, in their own direction, between `quoteOpen` and `quoteClose`. */
    markClause: 'From the contract, clause {clause}:',
    mark: 'From the contract:',
    quoteOpen: '“',
    quoteClose: '”',
    nothingFound: 'The contract does not give these, so they are yours to type.',
    failed: 'The contract could not be read for these details, so they are yours to type.',
  },

  /** A phase that runs in sprints, on its task sheet (section 5.3). */
  phase: {
    title: 'Runs in sprints',
    help: 'On the Schedule it is one block of its planned sprints, and its stories and bugs are planned on the backlog.',
    planned: 'Planned sprints',
    fewer: 'One sprint fewer',
    more: 'One sprint more',
    turnOn: 'Run it in sprints',
    turnOff: 'Run it step by step',
    on: plural({ one: '{name} runs in 1 sprint.', other: '{name} runs in {count} sprints.' }),
    off: '{name} runs step by step again.',
    lengthens: 'Each sprint added makes it {days} longer, and the work after it moves with it.',
    sprintsLaid: 'Its sprints: {from} to {to}.',
    holdsWork: 'A sprint of it has started or holds items, so it keeps running in sprints.',
    notEmpty: 'It holds tasks now, so it cannot run in sprints.',
    overlaps: 'Its sprints would share days with another phase’s sprints. Move it to start after them.',
  },

  /** "Add sprints until {date}" on a project in Sprints (section 7.1). */
  addSprints: {
    open: 'Add sprints',
    title: 'Add sprints',
    until: 'Until',
    help: 'Sprints of {weeks} are laid back to back up to the day chosen.',
    lastEnds: 'The last sprint laid out ends on {date}; the next starts with the week after it.',
    lastEnded: 'The last sprint laid out ended on {date}; the next starts with the first week that begins on or after today.',
    noneYet: 'No sprint is laid out yet; the first starts with the first week that begins on or after today.',
    added: plural({ one: '1 sprint added.', other: '{count} sprints added.' }),
    noneFits: 'No sprint starts on or before {date}. Choose a later day.',
    /** Above the button, once a day is chosen: how many sprints it adds and where the first and last fall. */
    preview: plural({
      one: 'Adds 1 sprint: {first}, {firstDates}.',
      other: 'Adds {count} sprints: {first}, {firstDates}, to {last}, {lastDates}.',
    }),
    dates: '{start} – {end}',
  },

  /** Plan → Backlog's "Export to Excel" (section 6.2). */
  export: {
    action: 'Export to Excel',
    sheet: 'Backlog',
    title: '{code} backlog',
    columns: {
      kind: 'Kind',
      name: 'Name',
      epic: 'Epic',
      estimate: 'Estimate',
      sprint: 'Sprint',
      release: 'Release',
      column: 'Column',
      owner: 'Owner',
      criteria: 'Acceptance criteria',
      state: 'State',
    },
    states: { not_started: 'Not started', in_progress: 'In progress', done: 'Done' },
    accepted: 'Accepted',
    returned: 'Returned',
  },

  /** A client report's flagged parts of work in sprints (section 17.5). */
  parts: {
    title: 'Parts for {party}',
    help: 'Each is left out unless you add it. Once added, it is flagged, and goes to the client only when you include it on purpose as you approve.',
    burndown: 'The sprint’s burndown',
    burndownWhy: 'It shows how the team’s sprint goes day by day.',
    forecast: 'The releases’ likely dates',
    forecastWhy: 'Beside a contract date, a forecast reads as a promise or as an admission.',
    added: 'Added, flagged',
    left: 'Left out',
    addedToast: '{part} is in the report, flagged until you include it on purpose.',
    removedToast: '{part} is left out of the report.',
  },

  /** The plan set's Schedule on a project with sprints (section 17.8). */
  plan: {
    releasePlan: 'Release plan',
    releasePlanInSentence: 'the release plan',
    sprintsFromTo: 'Sprints {first} to {last}',
    checkReleaseLate: 'A release is planned after its milestone’s due date.',
  },

  /** Plan → Schedule on a project with sprints (section 17.1). */
  schedule: {
    lane: 'Sprints',
    /** In "Move unfinished work to after today", for a running sprint past its last day (section 17.1). */
    closeFirst: 'Close {sprint} first, so its unfinished items move with it.',
    states: { planned: 'Planned', active: 'Running', closed: 'Closed', cancelled: 'Cancelled' },
    /** A sprint in the lane, as a button: "Sprint 4, 28 Feb to 11 Mar 2027, running". */
    sprint: '{name}, {from} to {to}, {state}',
    opens: 'Opens it on Run → Sprint',
    notInSprint: plural({ one: '1 backlog item is not in a sprint yet.', other: '{count} backlog items are not in a sprint yet.' }),
    openBacklog: 'Open the backlog',
    /** After an epic's name: its items with no sprint have no row, though its progress counts them. */
    epicLeft: plural({ one: '1 item not in a sprint yet', other: '{count} items not in a sprint yet' }),
    /** After a row's name: "Story · Sprint 4 · 5 points". */
    detail: '{kind} · {sprint}',
    row: '{label}, {detail}',
    block: plural({ one: 'A block of 1 sprint', other: 'A block of {count} sprints' }),
    fixed: 'Dated by its sprint, so links do not move it.',
    exportKind: 'Kind',
    exportSprint: 'Sprint',
    exportEstimate: 'Estimate',
    exportStarts: 'Starts',
    exportEnds: 'Ends',
    exportState: 'State',
    exportPhase: 'Phase',
  },
};
