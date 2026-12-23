import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * One Today across a person's projects (docs/one-today.md sections 4.5, 4.6 and 13), in English.
 * `todayAllAr.ts` has exactly the same shape. Code fills every count and name. Today's card titles, its
 * Set up sentence, the sponsor list's likely finish and "{n} things need you", and every line's own words
 * are reused where they are, so each keeps one wording in both scopes.
 */
export const todayAllEn = {
  /** The scope's name, the same words search uses for the same set of projects (decision E79). */
  allProjects: 'All my projects',
  /** The person's projects on All my projects, worst first, as the sponsor's list names them. */
  yourProjects: 'Your projects',
  /** The mark on a project's row while its "Since you last looked" holds a line not yet opened (decision E140). */
  changesSince: 'Changes since your last visit',
  /** A project whose lines did not arrive, with Try again. */
  couldNotLoad: 'Couldn’t load {project}.',
  /** A line's accessible name: the project's name, then the line (docs/one-today.md section 5.2). */
  lineName: '{project}: {line}',
  /** How many people wait on one of the person's own commitments: never who, across projects (docs/one-today.md section 5.1). */
  peopleWait: plural({ one: '1 person waits on it', other: '{count} people wait on it' }),
  /** The same for a client or vendor, some of whose own side wait beside ours: ours are the project team, neither named nor counted (E165). */
  yoursAndTeamWait: plural({ one: '1 person on your side and the project team wait on it', other: '{count} people on your side and the project team wait on it' }),
  /** The button of "Choose how the work will run", which opens the project's Today where the choices are. */
  chooseApproach: 'Choose',
  /** The button of a delivery waiting for the client's answer, whose sheet offers Accept and List defects. */
  answerDelivery: 'Answer',
  /** The group under "Show more" that holds the lessons offered from earlier projects. */
  fromEarlier: 'From earlier projects',
  /**
   * Today's sentence across projects (section 4.5), the count of things choosing the form. {project} is a
   * project's name; {some} counts the projects holding something, and {total} the person's projects.
   */
  sentence: {
    none: 'Nothing needs you today on any of your projects.',
    /** One project holds everything: with one thing, "1 thing needs you today, on {project}." */
    onOne: plural({ one: '1 thing needs you today, on {project}.', other: '{count} things need you today, all on {project}.' }),
    /** Two or more of the person's projects hold something, and not every one. */
    onSome: plural({ one: '1 thing needs you today, on {some} of your {total}.', other: '{count} things need you today, on {some} of your {total}.' }),
    /** Every one of them holds something; the count of projects is left out, as "on 2 of your 2 projects" reads as a puzzle. */
    onAll: plural({ one: '1 thing needs you today, across all your projects.', other: '{count} things need you today, across all your projects.' }),
    /** The person's projects, counted after "of your". */
    total: plural({ one: '1 project', other: '{count} projects' }),
  },
};
