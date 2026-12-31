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
    write: 'Write to {names}',
    wrote: 'Wrote to {names} today',
    askedAndWrote: 'Asked {asked} and wrote to {wrote} today',
    wroteOn: { today: 'Written to today', day: 'Written to on {date}' },
    others: 'Other late work the app can’t ask about',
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
    write: 'رسالة إلى {names}',
    wrote: 'وُجّهت اليوم رسالة إلى {names}',
    askedAndWrote: 'وُجّه السؤال اليوم إلى {asked}، ووُجّهت رسالة إلى {wrote}',
    wroteOn: { today: 'وُجّهت الرسالة اليوم', day: 'وُجّهت الرسالة في {date}' },
    others: 'أعمال متأخرة أخرى لا يصل السؤال عنها من هنا',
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
    /** Beside a name that is said already: asked on this day, or today where there is none; `wrote` where it went in a letter. */
    askedOn: (date: string | null, wrote = false) => {
      const on = wrote ? w.wroteOn : w.on;
      return date === null ? on.today : interpolate(on.day, { date });
    },
    /** The button for whoever the app can't reach, and what stands in its place once the letter went. */
    writeTo: (people: readonly string[]) => interpolate(w.write, { names: called(people) }),
    wroteTo: (people: readonly string[]) => interpolate(w.wrote, { names: called(people) }),
    /** What was done today, in one line: who was asked, and who was written to. */
    askedAndWrote: (asked: readonly string[], wrote: readonly string[]) =>
      wrote.length === 0 ? interpolate(w.asked, { names: called(asked) }) : asked.length === 0 ? interpolate(w.wrote, { names: called(wrote) }) : interpolate(w.askedAndWrote, { asked: called(asked), wrote: called(wrote) }),
    /** Over the rest of them, in the panel of one letter. */
    others: w.others,
    /** Who the app can't ask; `elsewhere` where they work for another company. */
    unreached: (people: readonly string[], elsewhere = false) => interpolate(elsewhere ? w.elsewhere : w.unreached, { names: called(people) }),
    inPerson: w.inPerson,
    /** Beside whoever the button leaves out, because the app can't reach them. */
    aside: w.aside,
  };
}
