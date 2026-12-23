import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Today for someone on the team (docs/ui/house-style.md section 8), in English: their own work that is late or was asked
 * about, the one question it has, and what comes next. `mineDayAr.ts` has exactly the same shape. The large thing is a
 * fixed form (headlines.ts, `mine`) or one of the two-line forms under `lead`; every count, name and date is filled by
 * code (mineDayWords.ts).
 */
export const mineDayEn = {
  lead: {
    asked: { one: 'You are asked about', two: 'one of your tasks' },
    mayMiss: { one: 'One of your tasks', two: 'may miss its date' },
    next: { one: 'Your next task', two: 'is due {date}' },
  },
  manager: 'the project manager',
  /** Who asked, and when, over the work they asked about. */
  asked: { today: '{name} asked today', on: '{name} asked on {date}' },
  /** What was last said about a piece of work: "60% done · you said likely on 2 March". */
  said: {
    percent: '{percent} done',
    level: 'you said {level} on {date}',
    levelToday: 'you said {level} today',
    day: 'you said {day} on {date}',
    dayToday: '{day}, said today',
    done: 'Done, you said so today',
  },
  ask: {
    when: 'When will it be done?',
    holds: 'Will it be done by {date}?',
    dayOf: 'The day it will be done',
    later: 'A later day',
    another: 'Another day',
    itsDone: 'It’s done',
    noDay: 'No day to give.',
    far: 'How far is it?',
    done: 'Done',
    change: 'Change',
    help: 'Say what would help',
    helps: 'What would help?',
    send: 'Send to {name}',
    sendManager: 'Send to the project manager',
    sayDone: 'Say it’s done',
    needDay: 'Pick a day first',
    needLevel: 'Say how likely it is first',
    sees: '{name} and the team see it. The sponsor and the client don’t.',
    seesManager: 'The project manager and the team see it. The sponsor and the client don’t.',
  },
  told: {
    has: '{name} has your answer',
    hasManager: 'The project manager has your answer',
    knows: '{name} knows it’s done',
    knowsManager: 'The project manager knows it’s done',
    again: 'Change your answer',
    yourDay: 'the day you gave',
    then: 'can start after it',
    thenOnce: 'can start after it, once {names} is in too',
    thenOnceAll: 'can start after it, once {names} are in too',
    /** After how long the next step takes. */
    once: 'once {names} is in too',
    onceAll: 'once {names} are in too',
    next: '{name} can start after it.',
    nextOnce: '{name} can start after it, once {names} is in too.',
    nextOnceAll: '{name} can start after it, once {names} are in too.',
  },
  /** What stands behind the work, on a phone: "19 commitments wait on it". */
  behind: { count: plural({ one: '1 commitment waits on it', other: '{count} commitments wait on it' }), more: plural({ one: '1 more', other: '{count} more' }), follows: plural({ one: 'starts after it', other: 'start after it' }), alone: plural({ one: 'and {count} waits on this task alone', other: 'and {count} wait on this task alone' }) },
  parts: { next: 'Next for you', waits: 'What your work waits for' },
  all: plural({ one: 'Your task', other: 'Your {count} tasks' }),
  allWaits: 'Everything it waits for',
  row: {
    owed: 'Owed to {party}',
    owedClient: 'Owed to the client',
    both: 'The contract gives both days.',
    ends: 'Planned to end {date}',
    with: 'With {names}',
    forYours: '{name} waits for it',
    sayWhen: 'Say when it will be done',
    asIs: 'Say how it stands',
    /** Under the day a piece is due, whose name stands over the drawing. */
    itsDate: 'its date',
  },
  otherProjects: plural({ one: 'Your other project', other: 'Your other {count} projects' }),
};
