import type { Plural } from '../format';
import { finishEn } from './finishEn';

const plural = (p: Plural): Plural => p;

/**
 * Projects, the portfolio, and one project in it (docs/ui/pages/roles.md sections 5 and 6), as pages of tiles. A count that
 * stands in large digits is said by the words beside it, so those hold no figure.
 */
export const portfolioPageEn = {
  title: 'Projects',
  counted: 'Counted from dates and records, never from anyone’s check-in.',
  views: { label: 'Which projects', current: 'Current', archived: 'Archived' },
  filter: {
    open: 'Filter',
    title: 'Filter the projects',
    on: 'Filtered: {by}',
    all: 'Show every project',
    shown: plural({ one: '1 of {total} projects', other: '{count} of {total} projects' }),
    /** How many are left, on the button that closes the filter. */
    show: plural({ zero: 'No project matches', one: 'Show 1 project', other: 'Show {count} projects' }),
    none: 'No project matches this filter',
  },
  newProject: 'New project',
  export: 'Export',
  empty: { says: 'Every project of the organisation shows here, with how it stands and when it is likely to finish.', noCreate: 'It shows here once someone starts it.' },
  /** Before the space that someone signed up with is a company's: invitations and reports carry their own name until it is named. */
  unnamed: { name: 'Your company’s name', says: 'Until your company has its name here, invitations and reports carry your own.', give: 'Name the company' },
  /** The projects that need attention. */
  needs: {
    days: plural({ one: 'day late at the pace so far', other: 'days late at the pace so far' }),
    /** Its contract date has passed and nothing says when it finishes: it has no plan. */
    past: plural({ one: 'day past its contract date', other: 'days past its contract date' }),
    noPlan: 'No plan yet',
    noPlanWhy: 'It has no plan yet, so no date can be given for its finish.',
    /** It has a plan, and a go-live that nothing in it comes before. */
    unlinked: finishEn.unlinked.title,
    unlinkedWhy: 'No work leads to its go-live yet, so no date can be given for its finish.',
    see: 'See this project',
    seeSaid: 'See this project: {project}',
    /** Under the days it is late: when it finishes, and when the contract has it. */
    instead: '{likely} instead of {contract}',
    noManager: 'Waits for a project manager',
    noManagerWhy: 'Nothing is worked out for it until someone manages it.',
    /** Behind the first one: what of its work is late. */
    late: plural({ one: '1 commitment is past its date', other: '{count} commitments are past their dates' }),
    waits: { all: '{late}, only because earlier work is late.', some: plural({ one: '{late}. 1 of them only waits for earlier work.', other: '{late}. {count} of them only wait for earlier work.' }), none: '{late}.' },
  },
  ends: { title: 'When each project finishes', one: 'When it finishes', finished: 'When it finished', drawn: 'On the calendar', said: 'Each project’s work so far, its contract date and where it is heading', oneSaid: 'Its work so far, its contract date and where it is heading' },
  open: {
    title: 'What stands open',
    see: 'See it project by project',
    late: {
      name: 'Late work',
      words: plural({ one: 'commitment is past its date', other: 'commitments are past their dates' }),
      of: plural({ one: 'of {open} open commitments is past its date', other: 'of {open} open commitments are past their dates' }),
      none: 'No commitment is past its date',
      nothing: 'No commitment yet',
      noneOpen: 'No commitment is open',
      /** Of a project that is finished, whose commitments are all done. */
      over: { name: 'Commitments', done: plural({ one: 'The only one is done', other: 'All {count} are done' }) },
      /** Under the number: how many of them nobody here can hurry. */
      waits: {
        all: plural({ one: 'It only waits for earlier work', other: 'All of them only wait for earlier work' }),
        some: plural({ one: '1 of them only waits for earlier work', other: '{count} of them only wait for earlier work' }),
        none: plural({ one: 'It doesn’t wait for earlier work', other: 'None of them waits for earlier work' }),
      },
      /** What each colour of the stones stands for. */
      key: {
        late: plural({ one: '1 late', other: '{count} late' }),
        risk: plural({ one: '1 at risk', other: '{count} at risk' }),
        done: plural({ one: '1 done', other: '{count} done' }),
        due: plural({ one: '1 to come', other: '{count} to come' }),
      },
      /** Under the stones: dates of the contract that nothing says will be met. */
      unlinked: plural({ one: '1 of those not due yet has no work leading to it', other: '{count} of those not due yet have no work leading to them' }),
    },
    decisions: {
      name: 'Decisions that wait',
      words: plural({ one: 'open decision', other: 'open decisions' }),
      past: plural({ one: '1 is past the day it was needed', other: '{count} are past the day they were needed' }),
      fine: plural({ one: 'It isn’t past the day it is needed', other: 'None is past the day it is needed' }),
      none: 'No decision is open',
    },
    risks: {
      name: 'Risks',
      words: plural({ one: 'risk needs attention', other: 'risks need attention' }),
      none: 'No risk needs attention',
      noRegister: 'No risk is confirmed yet',
      /** Which project, or how many. */
      in: 'In {projects}',
    },
    /** The table behind them. `commitments` and `decisions` each stand over their own columns. Those that wait are the late ones that only wait for earlier work. */
    columns: { project: 'Project', commitments: 'Commitments', open: 'Open', late: 'Late', waits: 'Only waiting', unlinked: 'No work leads to', decisions: 'Decisions', risks: 'Risks that need attention', stage: 'Management stage' },
    note: { late: plural({ one: '1 open commitment, past its date', other: '{late} of {count} commitments past their dates' }), open: plural({ one: '1 open commitment', other: '{count} open commitments' }), risks: plural({ one: '1 risk needs attention', other: '{count} risks need attention' }) },
  },
  /** The archived ones. */
  archived: {
    kept: 'Kept in the archive',
    none: 'A project comes here when it is closed and archived. Everything in it stays readable.',
    goes: 'Deleted on {date}',
    restore: 'Restore this project',
    why: { reason: 'Say why first', manager: 'Choose the project manager first', code: 'Type the project’s code first' },
    deleted: 'Deleted projects',
  },
  /** One project. */
  one: {
    /** Its name, and whom it is for. */
    for: 'For {client}',
    stands: 'How it stands',
    rest: 'What else is recorded',
    /** Over the names of what nothing is recorded of, each with that said. */
    nothing: 'Nothing yet',
    ask: { name: 'Who to ask', manager: '{name} manages this project', none: 'This project has no project manager', open: 'Open the project' },
    registers: { name: 'In the registers', none: 'No register entry is confirmed yet', open: 'Open its risks and issues' },
    decisions: 'Open its decisions',
    money: {
      name: 'Money',
      spent: 'spent',
      worth: 'What the work done is worth',
      ends: 'What it is likely to cost in the end',
      early: 'Too early to say',
      /** What the likely cost rests on, and why nothing is said of the budget. */
      rests: 'If costs carry on as they have so far. Only the project’s managers see the budget.',
      none: 'No budget is entered yet',
    },
    stage: { name: 'Management stage', /** What is asked for before the project goes on to its next stage. */ ready: plural({ one: '{ready} of 1 check for the next stage ready', other: '{ready} of {count} checks for the next stage ready' }) },
    failed: 'The figures couldn’t be worked out',
  },
};
