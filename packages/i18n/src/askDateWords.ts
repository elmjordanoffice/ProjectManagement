/**
 * Asking whoever has late work for the day it will be done: the button, what is said once they are asked, and who the app
 * can't reach. The same words wherever it is asked: Today, All my projects, Run, Commitments and a task's panel.
 */
import { secondCount } from './counts';
import { interpolate, type Locale } from './format';
import { firstName, names } from './names';

const WORDS = {
  en: {
    one: 'Ask {names} for a date',
    both: 'Ask both for a date',
    all: 'Ask all {count} for a date',
    asked: 'Asked {names} today',
    on: { today: 'Asked today', day: 'Asked on {date}' },
    unreached: '{names} can’t be reached in the app, so ask in person.',
    elsewhere: '{names} works for another company, so ask in person or by email.',
    inPerson: 'I’ve asked in person',
    aside: 'Ask in person',
  },
  ar: {
    one: 'سؤال {names} عن موعد الإنجاز',
    both: 'سؤالهما عن موعد الإنجاز',
    all: 'سؤالهم عن موعد الإنجاز، وعددهم {count}',
    asked: 'وُجّه السؤال اليوم إلى {names}',
    on: { today: 'وُجّه السؤال اليوم', day: 'وُجّه السؤال في {date}' },
    unreached: 'لا يصل السؤال من هنا إلى {names}، فيكون مباشرة.',
    elsewhere: 'يعمل {names} في جهة أخرى، فيكون السؤال مباشرة أو بالبريد.',
    inPerson: 'طُرح السؤال مباشرة',
    aside: 'السؤال مباشرة',
  },
} as const;

export function askDateWords(locale: Locale) {
  const w = WORDS[locale];
  const called = (people: readonly string[]) => names(locale, people.map(firstName));
  return {
    /** The button. One is named, and so are the two who have a piece together (`named`); the owners of two pieces are "both". */
    askFor: (people: readonly string[], named = false) =>
      named || people.length === 1 ? interpolate(w.one, { names: called(people) }) : people.length === 2 ? w.both : interpolate(w.all, { count: secondCount(locale, people.length) }),
    /** What stands in the button's place. */
    asked: (people: readonly string[]) => interpolate(w.asked, { names: called(people) }),
    /** Beside a name that is said already: asked on this day, or today where there is none. */
    askedOn: (date: string | null) => (date === null ? w.on.today : interpolate(w.on.day, { date })),
    /** Who the app can't ask; `elsewhere` where they work for another company. */
    unreached: (people: readonly string[], elsewhere = false) => interpolate(elsewhere ? w.elsewhere : w.unreached, { names: called(people) }),
    inPerson: w.inPerson,
    /** Beside whoever the button leaves out, because the app can't reach them. */
    aside: w.aside,
  };
}
