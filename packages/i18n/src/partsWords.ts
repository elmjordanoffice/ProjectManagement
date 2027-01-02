/**
 * The words the shared parts of a page say by themselves (docs/ui/house-style.md sections 7 to 10 and 12): the way back
 * from a press, a message's three steps, the panel, the strip and what stands where a part can't show itself. A page
 * gives its own words to a part; these are the ones no page has to give.
 */
import { bothDays } from './bothDays';
import { formatDate, formatNumber, interpolate, pluralise, type Locale, type Plural } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { firstName, isolateName, personName } from './names';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    undo: 'Undo',
    save: 'Save',
    send: { read: 'Read and send', drafted: 'The message is drafted. Read it and send it from your own email.', sent: 'Marked as sent today' },
    message: {
      title: 'Message',
      to: 'To',
      subject: 'Subject',
      body: 'The message',
      open: 'Open in your email',
      again: 'Open it again',
      sent: 'Mark as sent',
      copy: 'Copy',
      copied: 'Copied',
      note: 'Almodeer sends nothing. The message goes from your own email.',
      /** What a message of the reader's own begins and ends with. */
      dear: 'Dear {name},',
      ends: 'Kind regards,',
      address: 'Copy the address',
      addressCopied: 'Address copied',
      noteSent: 'Send it there, then say so here.',
    },
    needs: plural({ one: '1 thing needs you', other: '{count} things need you' }),
    deck: { label: 'What needs you', which: 'Which one', of: '{n} of {count}: {words}' },
    more: plural({ one: 'Show 1 more', other: 'Show {count} more' }),
    /** In a column of dates, where one should stand. */
    noDate: 'No date',
    /** Under an empty day's field that is narrow: one way to write it. */
    dayLike: 'For example 24 March 2027',
    /** The marks on a line of days, where no words beside them say what they are. */
    key: { contract: 'Contract date', planned: 'Planned', done: 'Done', left: 'Planned', lands: 'Earliest', baseline: 'Baseline' },
    ways: 'More',
    find: 'Find a name',
    found: plural({ zero: 'No names', one: '1 name', other: '{count} names' }),
    /** How much a search found, told once typing stops. */
    results: plural({ zero: 'No results', one: '1 result', other: '{count} results' }),
    nothingFound: 'Nothing matches “{query}”.',
    /** In the place of a page that is not for this person: whom it is for, or that nothing in it is theirs to read yet. */
    managersOnly: 'This page is for whoever manages the project.',
    nothingYours: 'Nothing here is yours to read yet.',
    asList: 'Show as a list',
    toList: 'Back to the list',
    private: 'Private to you',
    recorded: 'Recorded today, with this answer as its source.',
    lower: '{label}: lower',
    higher: '{label}: higher',
    waiting: 'One moment',
    /** On words that stand where Deputy's would, in the demo and in tests: a mark, and what it says when it is pressed. Never on what Deputy wrote. */
    demo: { mark: 'Demo', heard: 'Demo, written by hand', said: 'Written by hand for this demo, not by Deputy’s AI.' },
    /** The week from Sunday, as a column of days is headed: whole where it fits, then shorter. */
    week: { long: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], short: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], letter: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] },
    notSaved: 'It wasn’t saved.',
    /** Of what was asked for, where nothing was to be kept. */
    notCome: { file: 'The file couldn’t be prepared.', link: 'The link couldn’t be made.' },
    tryAgain: 'Try again.',
    /** Of a change that was sent from a panel, once that is closed. */
    lost: { of: '{name}: {words}', changed: 'Someone changed this meanwhile, so your change wasn’t saved.', kept: 'It’s saved now.' },
    /** A table that is worked by keyboard: what a cell that can be changed is called, and the keys, said once. */
    table: {
      cell: '{column}: {words}',
      nothing: 'nothing yet',
      of: '{column}, {row}',
      keys: 'The arrow keys move from row to row, and Enter opens a row.',
      change: 'Along a row they come to what can be changed: Enter changes it.',
      choose: 'Space chooses a row, and Shift with an arrow the next one too.',
      chosen: plural({ one: '1 row chosen', other: '{count} rows chosen' }),
      none: 'No row chosen',
      refused: { typed: 'Not saved. Open it to see your words.', given: 'Unsaved: {said}', only: 'Unsaved' },
    },
    changed: { title: 'Yours isn’t saved yet. Another was given a moment ago.', theirs: 'From {name}', someone: 'From someone else', yours: 'Yours' },
  },
  ar: {
    undo: 'تراجع',
    save: 'حفظ',
    send: { read: 'قراءتها وإرسالها', drafted: 'صيغت الرسالة، بانتظار قراءتها وإرسالها من بريدك.', sent: 'أُكّد إرسالها اليوم' },
    message: {
      title: 'رسالة',
      to: 'إلى',
      subject: 'الموضوع',
      body: 'نص الرسالة',
      open: 'فتحها في بريدك',
      again: 'فتحها مجددًا',
      sent: 'تأكيد الإرسال',
      copy: 'نسخ',
      copied: 'نُسخت الرسالة',
      note: 'لا يرسل التطبيق شيئًا، وتُرسل الرسالة من بريدك.',
      dear: 'تحية طيبة {name}،',
      ends: 'مع التحية،',
      address: 'نسخ العنوان',
      addressCopied: 'نُسخ العنوان',
      noteSent: 'تُرسل من بريدك، ثم يُؤكَّد إرسالها هنا.',
    },
    needs: plural({
      zero: 'لا شيء بحاجة إليك',
      one: 'أمر واحد بحاجة إليك',
      two: 'أمران بحاجة إليك',
      few: '{count} أمور بحاجة إليك',
      many: '{count} أمرًا بحاجة إليك',
      other: '{count} أمر بحاجة إليك',
    }),
    deck: { label: 'ما يحتاج إليك', which: 'أيها', of: '{n} من {count}: {words}' },
    more: plural({ one: 'عرض واحد آخر', two: 'عرض اثنين آخرين', other: 'عرض {count} أخرى' }),
    noDate: 'بلا موعد',
    dayLike: 'مثلًا: 24 مارس 2027',
    key: { contract: 'موعد العقد', planned: 'المخطط', done: 'المنجز', left: 'المخطط', lands: 'أقرب موعد', baseline: 'خط الأساس' },
    ways: 'المزيد',
    find: 'البحث عن اسم',
    found: plural({ zero: 'لا أسماء', one: 'اسم واحد', two: 'اسمان', few: '{count} أسماء', many: '{count} اسمًا', other: '{count} اسم' }),
    results: plural({ zero: 'لا نتائج', one: 'نتيجة واحدة', two: 'نتيجتان', few: '{count} نتائج', many: '{count} نتيجة', other: '{count} نتيجة' }),
    nothingFound: 'لا نتائج تطابق «{query}».',
    managersOnly: 'هذه الصفحة لإدارة المشروع.',
    nothingYours: 'لا شيء هنا يخصّك بعد.',
    asList: 'عرضها كقائمة',
    toList: 'العودة إلى القائمة',
    private: 'خاص بك',
    recorded: 'سُجّلت الإجابة اليوم، وهي المصدر.',
    lower: '{label}: خفض',
    higher: '{label}: رفع',
    waiting: 'لحظة واحدة',
    demo: { mark: 'تجريبي', heard: 'تجريبي، مكتوب يدويًا', said: 'كُتب هذا يدويًا لهذا العرض التجريبي، ولم يكتبه ذكاء النائب الاصطناعي.' },
    week: {
      long: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
      short: ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'],
      letter: ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'],
    },
    notSaved: 'لم يُحفظ.',
    notCome: { file: 'تعذّر تجهيز الملف.', link: 'تعذّر إنشاء الرابط.' },
    tryAgain: 'يُرجى المحاولة مرة أخرى.',
    lost: { of: '{name}: {words}', changed: 'غيّر شخص آخر هذا في الأثناء، فلم يُحفظ تغييرك.', kept: 'حُفظ الآن.' },
    table: {
      cell: '{column}: {words}',
      nothing: 'لا شيء بعد',
      of: '{column}، {row}',
      keys: 'الأسهم للتنقل من صف إلى صف، ومفتاح الإدخال لفتح الصف.',
      change: 'والأسهم على طول الصف تصل إلى ما يمكن تغييره، ومفتاح الإدخال لتغييره.',
      choose: 'ومفتاح المسافة لتحديد الصف، ومع Shift والسهم يُحدَّد الصف التالي أيضًا.',
      chosen: plural({ zero: 'لا صفوف محددة', one: 'صف واحد محدد', two: 'صفان محددان', few: '{count} صفوف محددة', many: '{count} صفًا محددًا', other: '{count} صف محدد' }),
      none: 'لا صفوف محددة',
      refused: { typed: 'لم يُحفظ، وما كُتب يظهر عند الفتح.', given: 'لم يُحفظ: {said}', only: 'لم يُحفظ' },
    },
    changed: { title: 'لم تُحفظ قيمتك بعد، فقد سُجّلت قيمة أخرى قبل لحظات.', theirs: 'من {name}', someone: 'من شخص آخر', yours: 'قيمتك' },
  },
} as const satisfies Record<Locale, unknown>;

/** The parts' own words in one language, with those that count or name something as functions. */
export function partsWords(locale: Locale) {
  const w = words[locale];
  const { common, handheld } = locale === 'ar' ? ar : en;
  return {
    ...w,
    close: common.close,
    /** A phone's sheet, to the whole screen and back. */
    taller: handheld.sheetTaller,
    shorter: handheld.sheetShorter,
    loading: common.loading,
    offline: common.offline,
    notShared: common.notFound,
    /** Nothing here answers what was typed. */
    nothingFound: (query: string) => interpolate(w.nothingFound, { query }),
    /** "4 things need you", «4 أمور بحاجة إليك». */
    needs: (count: number) => pluralise(locale, w.needs, count),
    /** A card's button: "2 of 4: Four questions for Salma". */
    oneOf: (n: number, count: number, about: string) => interpolate(w.deck.of, { n: formatNumber(locale, n), count: formatNumber(locale, count), words: about }),
    more: (count: number) => pluralise(locale, w.more, count),
    /** A day whole, for whoever hears it: "Thursday 18 March 2027". */
    wholeDay: (on: string) => formatDate(locale, on, 'full'),
    found: (count: number) => pluralise(locale, w.found, count),
    results: (count: number) => pluralise(locale, w.results, count),
    table: {
      /** "Owner: Layla Haddad", for a cell that can be changed. */
      cell: (column: string, said: string) => interpolate(w.table.cell, { column, words: said || w.table.nothing }),
      /** The field that a cell becomes: "Response, Hosting ready late". */
      of: (column: string, row: string) => interpolate(w.table.of, { column, row }),
      /** The keys, for whoever comes into the table with one: only those that do something in it. */
      keys: ({ changes, chooses }: { changes: boolean; chooses: boolean }) => [w.table.keys, changes ? w.table.change : null, chooses ? w.table.choose : null].filter(Boolean).join(' '),
      chosen: (count: number) => (count ? pluralise(locale, w.table.chosen, count) : w.table.none),
      /** Under a cell whose change was refused: words that were typed are there when it is opened, and anything else is named. */
      refused: ({ typed, said }: { typed: boolean; said: string | null }) => (!said ? w.table.refused.only : typed ? w.table.refused.typed : interpolate(w.table.refused.given, { said: isolateName(locale, said) })),
    },
    lower: (label: string) => interpolate(w.lower, { label }),
    higher: (label: string) => interpolate(w.higher, { label }),
    /** Whose value stands against yours. */
    theirs: (name: string | null) => (name ? interpolate(w.changed.theirs, { name: personName(locale, name) }) : w.changed.someone),
  };
}

/** A message of somebody's own before they write it: what it is about, whom it greets and who sends it. */
export function ownLetter(locale: Locale, { about, to, from }: { about: string; to: string; from: string }): { subject: string; body: string } {
  const w = words[locale].message;
  return { subject: about, body: [interpolate(w.dear, { name: firstName(to) }), '', `${w.ends}\n${from}`].join('\n\n') };
}

/**
 * A row's date in its own column: "15 Mar", or two dates that are one doubt, "15 or 22 Jun", "30 Apr or 4 May". The
 * year stands only where it isn't this one.
 */
export function columnDate(locale: Locale, today: string, { on, or }: { on: string; or?: string }): string {
  const style = (iso: string) => (iso.slice(0, 4) === today.slice(0, 4) ? 'short' : 'medium');
  return bothDays(locale, on, or, { day: (iso) => formatDate(locale, iso, style(iso)), first: (iso) => formatDate(locale, iso, 'short') });
}

/** The people on one row: "Tariq Habib, Yousef Karim", «Tariq Habib، Yousef Karim», each name whole and in its own direction. */
export function rowPeople(locale: Locale, list: readonly string[]): string {
  return list.map((name) => personName(locale, name)).join(locale === 'ar' ? '، ' : ', ');
}
