import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Late, at risk, waiting, held up and stuck, in the words of the one set of rules
 * (packages/domain/src/trouble.ts; docs/architecture.md section 3.19). "Late" is said only of work past
 * its due date, and "stuck" only when a person said that something blocks them.
 */
export const troubleEn = {
  /** Where a commitment sits (`placeOf`): each sits in one. */
  places: { done: 'Done', late: 'Late', at_risk: 'At risk', on_track: 'On track', later: 'Starts later' },
  /** Not done, for a reader who is told no more than that. */
  open: 'Open',
  /** It cannot start yet. */
  waiting: 'Waiting',
  stuck: 'Stuck',
  /** Unfinished work whose planned finish has passed, though its due date has not: it is not late. */
  pastPlannedDay: 'Past its planned day',
  /** Work past its planned start that nothing holds up. */
  shouldHaveStarted: 'Should have started',
  /** Progress below the plan, on work that is not waiting. */
  behind: 'Behind',
  reasons: {
    overdue: 'Past its due date',
    will_miss: 'Its owner says it will miss its date',
    lands_late: 'On the plan it finishes after it is due',
    at_risk: 'Its owner says it is at risk',
    stuck_today: 'Its owner said on today’s stand-up that something holds it up',
    held_up: 'It cannot start until earlier work is done',
    behind: 'Less is done than the plan expects by now',
  },
  days: plural({ one: '1 day', other: '{count} days' }),
  daysLate: plural({ one: '1 day late', other: '{count} days late' }),
  /** One piece that holds another up: "UX design and clickable prototype (Dana Yassin, 28 days late)". */
  piece: '{name} ({detail})',
  pieceAlone: '{name}',
  /** A piece whose owners are those of the work that waits: "Write the solution design document, 24 days late". */
  pieceLate: '{name}, {days}',
  /** The same, when everyone who owns it also owns the work that waits, said to one of them. */
  yourPiece: 'your own {name} ({detail})',
  yourPieceAlone: 'your own {name}',
  detail: '{owners}, {days}',
  heldUpBy: 'Held up by {piece}',
  waitsFor: 'Waits for {pieces}',
  heldUpByTwoLate: 'Held up by two late pieces: {pieces}',
  heldUpByManyLate: plural({ other: 'Held up by {count} late pieces: {pieces}' }),
  heldUpByTwo: 'Held up by two pieces: {pieces}',
  heldUpByMany: plural({ other: 'Held up by {count} pieces: {pieces}' }),
  /** For a client or vendor: earlier work that is not on their own page, and everyone who waits on theirs outside their own side. Never which, whose, who or how much. */
  projectTeam: 'the project team',
  projectTeamAlone: 'The project team',
  /** Work of ours that a client's or vendor's own needs first: how much of it, and nothing else. */
  fromTeam: plural({ one: 'one delivery from the project team', other: '{count} deliveries from the project team' }),
  /** Who waits on a client's or vendor's own work, as they read it (E165). */
  teamWaitsOnIt: 'The project team waits on it',
  waitOnIt: plural({ one: '{who} waits on it', other: '{who} wait on it' }),
};
