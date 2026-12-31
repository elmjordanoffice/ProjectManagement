/**
 * What the lessons beside Decisions say of a project's own lessons, and of those offered to it from other projects
 * (docs/ui/house-style.md 5 and 6.4; docs/knowledge-and-archive.md sections 13 and 14). A lesson stays as it was written;
 * what the app already calls its parts is in `messages`. In Arabic a lesson is masculine.
 */
import { formatDate, interpolate, type Locale } from './format';
import { personName } from './names';

const words = {
  en: {
    add: 'Write a lesson',
    empty: 'A lesson is what you would tell the next project. One is drafted for you when something turns out other than expected.',
    emptyReader: 'Lessons are written down here as the project goes.',
    noneEver: 'No lessons were recorded.',
    labelled: 'Lesson {label}',
    toConfirm: 'To confirm',
    written: 'Written down',
    confirm: 'Confirm it',
    confirmed: 'The lesson is confirmed',
    notThis: 'Not this one',
    aside: { title: 'Set the lesson aside?', body: 'It leaves the list. Its history stays.', why: 'Why?', act: 'Set it aside', done: 'The lesson was set aside' },
    from: { deputy: 'From Deputy', other: 'Drafted from what happened' },
    applied: 'It has been applied',
    appliedDone: 'Marked as applied',
    correct: 'Correct it',
    saved: 'Saved',
    added: 'The lesson was written down',
    on: 'Written down on {date}',
    onBy: 'Written down on {date}, by {name}',
    drawnFrom: 'Where it comes from',
    panel: {
      title: 'Write a lesson',
      correct: 'Correct the lesson',
      first: 'What should the next project know?',
      firstMissing: 'Write the lesson first.',
      happened: 'What happened',
      learned: 'What we learned',
      next: 'What to do next time',
      more: 'What it cost, and more',
      less: 'Less',
      owner: 'Who answers for it',
      others: 'Someone else',
      about: 'More about it',
      save: 'Save',
      changed: 'Someone changed this lesson a moment ago. It stands here as it is now: try again.',
    },
    offered: {
      none: 'What other projects learned stands here when it fits this one: the same client, the same words in the registers, or the same way of working.',
      from: 'From {project}',
      waits: 'To answer',
      answer: 'Answer in Knowledge',
      used: 'Used on this project',
      left: 'Not for this project',
    },
    columns: { number: 'Number', lesson: 'Lesson', state: 'State', cost: 'Cost or saving', who: 'Who may learn from it', raised: 'Written down', sources: 'Sources', tags: 'Tags', from: 'Comes from', owner: 'Owner' },
    openAll: 'Full table',
  },
  ar: {
    add: 'كتابة درس',
    empty: 'الدرس هو ما ينفع المشروع القادم. وتُصاغ مسودة درس كلما جاءت نتيجة على غير المتوقع.',
    emptyReader: 'تُكتب الدروس هنا مع تقدّم المشروع.',
    noneEver: 'لم يُسجَّل أي درس.',
    labelled: 'الدرس {label}',
    toConfirm: 'بانتظار التأكيد',
    written: 'المسجّلة',
    confirm: 'تأكيده',
    confirmed: 'تأكّد الدرس',
    notThis: 'ليس هذا',
    aside: { title: 'استبعاد الدرس؟', body: 'يخرج من القائمة، ويبقى سجله.', why: 'ما السبب؟', act: 'استبعاده', done: 'استُبعد الدرس' },
    from: { deputy: 'من النائب', other: 'صيغ مما حدث' },
    applied: 'طُبّق هذا الدرس',
    appliedDone: 'سُجّل أنه طُبّق',
    correct: 'تصحيحه',
    saved: 'حُفظ',
    added: 'سُجّل الدرس',
    on: 'سُجّل في {date}',
    onBy: 'سُجّل في {date}، من {name}',
    drawnFrom: 'مصدره',
    panel: {
      title: 'كتابة درس',
      correct: 'تصحيح الدرس',
      first: 'ما الذي ينفع المشروع القادم؟',
      firstMissing: 'الدرس نفسه أولًا.',
      happened: 'ما الذي حدث',
      learned: 'ما الذي تعلّمناه',
      next: 'ما العمل في المرة القادمة',
      more: 'تكلفته، والمزيد',
      less: 'أقل',
      owner: 'المسؤول عنه',
      others: 'شخص آخر',
      about: 'المزيد عنه',
      save: 'حفظ',
      changed: 'غيّر شخص آخر هذا الدرس قبل لحظات. يظهر هنا كما هو الآن، ويمكن إعادة المحاولة.',
    },
    offered: {
      none: 'يظهر هنا ما تعلّمته مشاريع أخرى حين يناسب هذا المشروع: العميل نفسه، أو الكلمات نفسها في السجلات، أو طريقة العمل نفسها.',
      from: 'من {project}',
      waits: 'بانتظار الرد',
      answer: 'الرد في صفحة المعرفة',
      used: 'المستخدمة في هذا المشروع',
      left: 'غير المناسبة لهذا المشروع',
    },
    columns: { number: 'الرقم', lesson: 'الدرس', state: 'الحالة', cost: 'تكلفة أو وفر', who: 'مَن يستفيد منه', raised: 'سُجّل في', sources: 'المصادر', tags: 'الوسوم', from: 'مصدره', owner: 'المسؤول' },
    openAll: 'الجدول الكامل',
  },
} as const satisfies Record<Locale, unknown>;

/** The words of the lessons' two views, `today` being the project's day: a date in its year leaves the year out. */
export function lessonPageWords(locale: Locale, today: string) {
  const w = words[locale];
  const day = (on: string) => formatDate(locale, on, on.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'long');
  return {
    ...w,
    day,
    writtenOn: (on: string, by: string | null) => (by ? interpolate(w.onBy, { date: day(on), name: personName(locale, by) }) : interpolate(w.on, { date: day(on) })),
  };
}
export type LessonPageWords = ReturnType<typeof lessonPageWords>;
