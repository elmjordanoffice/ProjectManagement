import { pluralise, type Locale, type Plural } from './format';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    /** A plan, or a paper for the kick-off. */
    plan: 'Deputy has written it',
    paper: 'Deputy has written it',
    checked: 'Deputy has checked it',
    /** The words a report or a closure pack opens with. */
    report: { done: 'Deputy has written the opening words', failed: 'Deputy couldn’t write the opening words.' },
    pack: { done: 'Deputy has written the opening words', failed: 'Deputy couldn’t write the opening words.' },
    options: plural({ zero: 'Deputy wrote no options', one: 'Deputy wrote 1 option', other: 'Deputy wrote {count} options' }),
  },
  ar: {
    plan: 'كتب النائب هذه النسخة',
    paper: 'كتبها النائب',
    checked: 'أتمّ النائب المقارنة بالعقد',
    report: { done: 'كتب النائب الافتتاحية', failed: 'تعذّر على النائب كتابة الافتتاحية.' },
    pack: { done: 'كتب النائب الكلمات الافتتاحية', failed: 'تعذّر على النائب كتابة الكلمات الافتتاحية.' },
    options: plural({ zero: 'لم يكتب النائب خيارات', one: 'كتب النائب خيارًا واحدًا', two: 'كتب النائب خيارين', few: 'كتب النائب {count} خيارات', many: 'كتب النائب {count} خيارًا', other: 'كتب النائب {count} خيار' }),
  },
} satisfies Record<Locale, object>;

/** What is said once Deputy has finished something that was asked of it, to someone who can't see it come. */
export function deputyDoneWords(locale: Locale) {
  const w = words[locale];
  return { ...w, options: (count: number) => pluralise(locale, w.options, count) };
}
