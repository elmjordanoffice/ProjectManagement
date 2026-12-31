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
    /** After the days that are left: "8 days left for a task you are asked about". */
    leftAsked: plural({ one: 'day left for a task you are asked about', other: 'days left for a task you are asked about' }),
    askedToday: 'A task you are asked about is due today',
    leftUnsure: plural({ one: 'day left for a task that may miss its date', other: 'days left for a task that may miss its date' }),
    unsureToday: 'A task due today may miss its date',
    /** The same with nothing known to wait on it: "2 of your tasks are past their dates". */
    past: plural({ one: 'of your tasks is past its date', other: 'of your tasks are past their dates' }),
    /** Once each of them is done, in the same place. */
    allDone: plural({ one: 'Your late task is done', other: 'Your {count} late tasks are done' }),
    next: { one: 'Your next task', two: 'is due {date}' },
  },
  manager: 'the project manager',
  /** Who asked, and when, over the work they asked about. */
  asked: { today: '{name} asked today', on: '{name} asked on {date}' },
  /** What was last said about a piece of work: "60% done · on 2 March you said it would likely be on time". */
  said: {
    percent: '{percent} done',
    level: 'on {date} you said {level}',
    levelToday: 'today you said {level}',
    levels: { sure: 'it would be on time', likely: 'it would likely be on time', at_risk: 'it was at risk', will_miss: 'it would miss its date' },
    day: 'on {date} you said {day}',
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
    far: 'How far is it?',
    done: 'Done',
    sayFar: 'How far it is',
    help: 'I need help',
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
    next: '{name} can start after it.',
    nextOnce: '{name} can start after it, once {names} is in too.',
    nextOnceAll: '{name} can start after it, once {names} are in too.',
  },
  parts: { next: 'Next for you', waits: 'What your work waits for', stands: 'How your work stands', commitments: 'Your commitments', nextDate: 'Your next date' },
  /** The dark tile's line, which its figure begins: "19 commitments wait on your late task". */
  held: { count: plural({ one: 'commitment waits {on}', other: 'commitments wait {on}' }), on: plural({ one: 'on your late task', other: 'on your {count} late tasks' }) },
  all: plural({ one: 'Your task', other: 'Your {count} tasks' }),
  allWaits: 'Everything it waits for',
  row: {
    owed: 'Owed to {party}',
    owedClient: 'Owed to the client',
    both: 'The contract gives both days.',
    ends: 'Planned to end {date}',
    with: 'With {names}',
    /** Over what that piece of theirs waits for. */
    yoursWaits: '{name} waits for',
    sayWhen: 'Say when it will be done',
    asIs: 'Say how it stands',
    /** What a button is about, for whoever hears it. */
    about: '{act}: {name}',
  },
  otherProjects: plural({ one: 'Your other project', other: 'Your other {count} projects' }),
};
