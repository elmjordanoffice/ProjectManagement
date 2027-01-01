import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/** Report's home (`reportHomeWords`): what the sponsor sees, how the project stands to its promises, and what is reported of it. */
export const reportHomeEn = {
  /** Under the page's line, for the managers. */
  sees: {
    since: '{name} has seen this since {date}.',
    /** Where the page's line is about the report and not the status. */
    as: '{name} has seen {status} since {date}.',
    /** The change that is coming, on its day: "Off track from 24 March, unless the likely finish comes back to 31 August or earlier." */
    worse: '{status} from {date}, unless {conditions}.',
    better: '{status} from {date}.',
    none: 'There is no status for {name} to see yet.',
    noneAlone: 'There is no status yet.',
    joins: 'Money and work join the line below once there is a Schedule and a budget.',
  },
  /** The dark tile while neither the first day nor the contract's date is known. */
  undated: 'Nothing is promised for a day yet',
  undatedNote: 'Once the contract’s date for go-live is confirmed, it is drawn here with the time that is left.',
  /** The project was started with the contract's date, and nobody has confirmed it yet. */
  written: '{date} is in the contract',
  writtenNote: 'Once it is confirmed, the time that is left is drawn here.',
  write: 'Write a report',
  latest: 'Read the latest report',
  /** On the tile of the reports, whose number the page's line says: the day of the first. */
  since: 'Since {date}',
  asks: {
    title: plural({ one: '1 decision waits for {name}', other: '{count} decisions wait for {name}' }),
    /** Where the sponsor isn't known by name. */
    alone: plural({ one: '1 decision waits for the sponsor', other: '{count} decisions wait for the sponsor' }),
    open: 'Open the decisions',
    /** Its name while it isn't known how many there are. */
    name: 'Decisions that wait for the sponsor',
  },
  open: { reports: 'Open the reports', health: 'Open Project health', stages: 'Open Stages' },
  /** What each stone in the list of areas means, in the words that Project health counts them by. */
  key: { late: 'missed', risk: 'to watch', done: 'fine', none: 'no data' },
  stands: 'How the project stands',
  /** For whoever a report is sent to: when the latest came. It follows "5 reports for you". */
  given: {
    to: plural({ one: 'It was given to {party} on {date}.', other: 'The latest was given to {party} on {date}.' }),
    on: plural({ one: 'It was given on {date}.', other: 'The latest was given on {date}.' }),
  },
  missing: { title: 'Still open in {stage}', none: 'Everything for {stage} is ready' },
  /** Under each sum of how the drawing's figures are worked out. */
  sums: {
    title: 'The sums',
    pace: 'The budget, times what was spent, over what that work was worth in it. Costs are in up to {date}.',
    plan: 'The budget, with what was spent, less what that work was worth in it. Costs are in up to {date}.',
    work: 'Each piece of work counts as what the budget gives it, for the share of it that is done.',
  },
  foot: { schedule: 'Schedule', budget: 'Budget', communication: 'Communication plan' },
};
