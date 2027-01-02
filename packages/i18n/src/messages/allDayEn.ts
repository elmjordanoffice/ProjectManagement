import type { Plural } from '../format';

const plural = (p: Plural): Plural => p;

/**
 * Today over several projects (docs/ui/house-style.md section 8), in English: one list of what needs the person, by day,
 * whichever project it stands on; then how the projects stand and what is quieter. `allDayAr.ts` has exactly the same
 * shape. A matter is said in the words of its own project's Today (dayEn.ts); only what a row needs beside them is here.
 */
export const allDayEn = {
  when: { late: 'Late', today: 'Today', by: 'By {date}', byDay: 'by {date}', any: 'Any day' },
  /** What wasn't counted, under the large thing. */
  lost: plural({ one: '{names} couldn’t be loaded, so what needs you there isn’t counted.', other: '{names} couldn’t be loaded, so what needs you there isn’t counted.' }),
  notLoaded: '{names} couldn’t be loaded',
  /** `{count}` is a word up to nine. */
  projects: plural({ one: 'Your project', other: 'Your {count} projects' }),
  asked: plural({ one: 'Asked today. The date shows here once there’s an answer.', other: 'Asked today. Their dates show here once they answer.' }),
  due: 'Due {date}',
  more: plural({ one: 'and 1 more', other: 'and {count} more' }),
  moreThings: plural({ one: '1 more', other: '{count} more' }),
  /** Which question is asked before the others. */
  first: 'First: {question}',
  askedBy: { today: '{name} asked today', on: '{name} asked on {date}' },
  moves: { to: 'Moving them puts go-live on {date}', stays: 'Moving them leaves go-live on {date}' },
  /** A decision whose day to be looked back on has come. */
  look: 'How did a decision turn out?',
  sprint: {
    ends: { today: 'Sprint {number} ends today', tomorrow: 'Sprint {number} ends tomorrow', on: 'Sprint {number} ends on {day}', past: 'Sprint {number} ended on {day}' },
    starts: { today: 'Sprint {number} starts today', tomorrow: 'Sprint {number} starts tomorrow', on: 'Sprint {number} starts on {day}', past: 'Sprint {number} was to start on {day}' },
    toRecord: 'Its review is still to record',
    over: 'Sprint {number} is over',
    toClose: 'It is still open',
    toStart: 'It is planned, and hasn’t started',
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
    title: 'From an earlier project',
    all: 'From earlier projects',
    more: plural({ one: 'One more', other: '{count} more' }),
    from: 'From {from}, for {to}',
    label: 'Does this lesson fit?',
    fits: 'Say if it fits',
    answers: { useful: 'Keep it', risk: 'Make it a risk', not_relevant: 'Not here' },
    told: { useful: 'Kept for this project', risk: 'Now a risk', not_relevant: 'Won’t show here again' },
    openRisk: 'Open the risk',
  },
  archived: 'Due on an archived project',
  review: 'Your private review is ready',
  /** Behind the lock, when it holds nothing. */
  nothingPrivate: 'Nothing here today',
  changes: 'Changes since your last visit',
};
