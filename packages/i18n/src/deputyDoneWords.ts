import { pluralise, type Locale, type Plural } from './format';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    /** A plan, or a paper for the kick-off. */
    plan: 'Deputy has written it',
    paper: 'Deputy has written it',
    checked: 'Deputy has checked it',
    /**
     * The words a report or a closure pack opens with. `written`, `theirs` and `failed` are how it can end. `own` and `approve` are
     * said while Deputy is at work: what becomes of words that a person writes meanwhile, and what is approved then.
     */
    report: {
      written: 'Deputy has written the opening words',
      theirs: 'A manager wrote the opening words meanwhile, so those stay.',
      failed: 'Deputy couldn’t write the opening words.',
      own: 'Words that you write yourself stay.',
      approve: 'If you approve the report now, it stays as it reads here, without the words that Deputy is still writing.',
    },
    pack: {
      written: 'Deputy has written the opening words',
      theirs: 'A manager wrote the opening words meanwhile, so those stay.',
      failed: 'Deputy couldn’t write the opening words.',
      own: 'Words that you write yourself stay.',
      approve: 'If you approve the pack now, it stays as it reads here, without the words that Deputy is still writing.',
    },
    options: plural({ zero: 'Deputy wrote no options', one: 'Deputy wrote 1 option', other: 'Deputy wrote {count} options' }),
  },
  ar: {
    plan: 'كتب النائب هذه النسخة',
    paper: 'كتبها النائب',
    checked: 'أتمّ النائب المقارنة بالعقد',
    report: {
      written: 'كتب النائب الافتتاحية',
      theirs: 'كُتبت الافتتاحية يدويًا أثناء عمل النائب، فبقيت كما هي.',
      failed: 'تعذّر على النائب كتابة الافتتاحية.',
      own: 'ما يُكتب يدويًا يبقى كما هو.',
      approve: 'إذا اعتُمد التقرير الآن بقي كما هو هنا، من دون الافتتاحية التي ما زال النائب يكتبها.',
    },
    pack: {
      written: 'كتب النائب الكلمات الافتتاحية',
      theirs: 'كُتبت الكلمات الافتتاحية يدويًا أثناء عمل النائب، فبقيت كما هي.',
      failed: 'تعذّر على النائب كتابة الكلمات الافتتاحية.',
      own: 'ما يُكتب يدويًا يبقى كما هو.',
      approve: 'إذا اعتُمدت الحزمة الآن بقيت كما هي هنا، من دون الكلمات التي ما زال النائب يكتبها.',
    },
    options: plural({ zero: 'لم يكتب النائب خيارات', one: 'كتب النائب خيارًا واحدًا', two: 'كتب النائب خيارين', few: 'كتب النائب {count} خيارات', many: 'كتب النائب {count} خيارًا', other: 'كتب النائب {count} خيار' }),
  },
} satisfies Record<Locale, object>;

/** What is said once Deputy has finished something that was asked of it, to someone who can't see it come. */
export function deputyDoneWords(locale: Locale) {
  const w = words[locale];
  return { ...w, options: (count: number) => pluralise(locale, w.options, count) };
}
