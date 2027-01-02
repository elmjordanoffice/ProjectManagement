import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Today over several projects (docs/ui/house-style.md section 8), in English: one list of what needs the person, by day,
 * whichever project it stands on; then how the projects stand and what is quieter. `allDayAr.ts` has exactly the same
 * shape. A matter is said in the words of its own project's Today (dayEn.ts); only what a row needs beside them is here.
 */
export const allDayEn = {
  when: { late: 'Late', today: 'Today', tomorrow: 'Tomorrow', byDay: 'by {date}' },
  /** What wasn't counted, under the large thing. */
  lost: plural({ one: '{names} couldn’t be loaded, so what needs you there isn’t counted.', other: '{names} couldn’t be loaded, so what needs you there isn’t counted.' }),
  notLoaded: '{names} couldn’t be loaded',
  /** `{count}` is a word up to nine. */
  projects: plural({ one: 'Your project', other: 'Your {count} projects' }),
  due: 'Due {date}',
  more: plural({ one: 'and 1 more', other: 'and {count} more' }),
  moreThings: plural({ one: '1 more', other: '{count} more' }),
  /** Which question is asked before the others, and how soon the first is needed: its date stands at the row's end. */
  first: 'First: {question}',
  firstNeeded: plural({ one: 'First needed in 1 day', other: 'First needed in {count} days' }),
  askedBy: { today: '{name} asked today', on: '{name} asked on {date}' },
  /** Work whose planned days have passed: what is to be done with it, and what the plan says of go-live then. */
  moves: {
    act: plural({ one: 'Move 1 task still planned before today', other: 'Move {count} tasks still planned before today' }),
    to: 'Planned go-live: {date}',
    stays: 'Planned go-live stays {date}',
  },
  /** A decision whose day to be looked back on has come. */
  look: 'How did a decision turn out?',
  sprint: {
    review: 'Record the review of Sprint {number}',
    ends: { today: 'Ends today', tomorrow: 'Ends tomorrow', on: 'Ends on {day}', past: 'Ended on {day}' },
    plan: 'Plan Sprint {number}',
    start: 'Start Sprint {number}',
    starts: { today: 'Starts today', tomorrow: 'Starts tomorrow', on: 'Starts on {day}', past: 'Was to start on {day}' },
    close: 'Close Sprint {number}',
    over: 'Its days are over',
  },
  act: {
    questions: 'Open the questions',
    moves: 'See what moves',
    look: 'Look back on it',
    decide: 'Give your answer',
    answer: 'Answer it',
    facts: 'Check the first fact',
    recordReview: 'Record the review',
    planSprint: 'Plan the sprint',
    startSprint: 'Start the sprint',
    closeSprint: 'Close the sprint',
    /** What a button is about, for whoever hears the list's buttons one after the other. */
    about: '{act}: {what}',
  },
  /** What a client's or a vendor's side does next. */
  next: 'What comes next from you',
  waits: {
    title: 'Others wait on you',
    one: plural({ one: '{name}: 1 person waits on you', other: '{name}: {count} people wait on you' }),
    several: plural({ one: 'Others wait on you for 1 thing', other: 'Others wait on you for {count} things' }),
    people: plural({ one: '1 person waits on it', other: '{count} people wait on it' }),
  },
  silence: {
    page: 'Open the page',
    checkIn: { since: 'No check-in since {date}', never: 'No check-in yet' },
    word: { since: 'Nothing since {date}', never: 'Nothing heard yet' },
    reply: 'Sent {date}, no answer yet',
    look: 'Not looked at again yet',
  },
  lesson: {
    all: 'From earlier projects',
    offered: plural({ one: 'A past lesson', other: '{count} past lessons' }),
    from: 'From {from}, for {to}',
    label: 'Does this lesson fit?',
    answers: { useful: 'Keep it', risk: 'Make it a risk', not_relevant: 'Not here' },
    told: { useful: 'Kept for this project', risk: 'Now a risk', not_relevant: 'Won’t show here again' },
    openRisk: 'Open the risk',
  },
  archived: 'Due on an archived project',
  review: 'Your private review is ready',
  /** Behind the lock, when it holds nothing. */
  nothingPrivate: 'Nothing here today',
  /** The way to what changed since the last visit, and on how many projects something did. `{count}` is a word up to nine. */
  changed: 'What changed',
  changes: plural({ one: 'Changes on one project', other: 'Changes on {count} projects' }),
};
