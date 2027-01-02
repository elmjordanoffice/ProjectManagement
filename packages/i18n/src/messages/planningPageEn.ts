import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** Planning the next sprint (docs/ui/pages/workbench.md section 4), in English. Points and items are counted in the app's one way. */
export const planningPageEn = {
  title: 'Plan the next sprint',
  /** The page that the arrow leads back to. */
  back: 'Sprint',
  /** Its days stand beside its name, and it may start as soon as the one before it has closed. */
  starts: 'Can start early, from {date}, once {sprint} closes',
  startsOnce: 'Starts once {sprint} closes',
  start: 'Start {sprint}',
  started: '{sprint} has started',
  over: 'Its last day has passed',
  menu: { add: 'Add an item to the backlog', dates: 'Change the dates', sprints: 'Add sprints until a date', jira: 'Import from Jira', backlog: 'Open the backlog' },
  goal: { ask: 'What is {sprint} for?', name: 'The goal of {sprint}', none: 'Its goal isn’t written yet', saved: 'Goal saved' },
  dates: {
    title: 'The dates of {sprint}',
    from: 'First day',
    to: 'Last day',
    keep: 'Change the dates',
    /** What goes with it: the sprints after it make room, by whole weeks. */
    later: plural({ one: 'The sprint after it starts {weeks} later.', other: 'The {count} sprints after it start {weeks} later.' }),
    /** On a Mixed project, where a phase is as long as its sprints. */
    after: 'Work planned after the sprints can move with them.',
    changed: '{sprint} now runs from {dates}',
    missing: 'Both days are needed.',
    order: 'The last day comes before the first.',
    taken: '{sprint} runs until {date}, so this one starts after it.',
    over: 'That day has passed, and the sprint hasn’t started yet.',
    long: 'A sprint runs for a month at the most.',
  },
  /** `n` stands out in bold. */
  chosen: '{n} chosen',
  mayCome: '{n} may come back from {sprint}',
  /** Where it is counted another way than what is chosen: "3 items". */
  mayComeCounted: '{amount} may come back from {sprint}',
  room: '{amount} of room',
  full: 'Full, at the average',
  past: '{amount} over the average',
  best: 'More than any of the last three sprints finished',
  noAverage: 'The average stands here once three sprints have closed.',
  dashed: 'Dashed: goes back in if {sprint} doesn’t finish it',
  mark: { average: '{n} average', sprint: '{n} {sprint}' },
  release: '{amount}, due {date}',
  noRelease: 'No release yet',
  add: 'Add {name} to {sprint}',
  added: 'In {sprint}: {name}',
  out: 'Take out {name}',
  takenOut: 'Back in the backlog: {name}',
  estimate: 'Estimate {name}',
  estimated: '{name}: {amount}',
  estimateGone: '{name}: no estimate',
  inside: 'In {sprint}',
  ifNot: 'If {sprint} doesn’t finish it',
  who: 'Who does what',
  empty: { title: 'The backlog is empty', words: 'What the team will do waits there, in the order it will be done.', add: 'Add the first item' },
  allIn: 'Everything in the backlog is in a sprint already.',
  none: { title: 'No sprint is laid out after this one', first: 'No sprint is laid out yet', words: 'The project manager or the team lead lays them out.', add: 'Add sprints' },
  list: 'The backlog',
};
