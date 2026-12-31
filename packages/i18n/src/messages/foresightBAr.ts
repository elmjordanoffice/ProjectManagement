import type { Plural } from '../format';
import type { notHeardEn, privateReviewEn } from './foresightBEn';

const plural = (p: Plural): Plural => p;

/**
 * لم يصلنا بعد والمراجعة الخاصة (docs/foresight.md sections 8, 9 and 16)، بالعربية، بشكل
 * `foresightBEn.ts` نفسه. الجمع على قاعدة القسم 5: «3 أمور» و«11 أمرًا». الأزرار مصادر («طلب
 * إفادة»، «إعداد رسالة»)، وما يخاطب القارئ يستعمل اسمًا لا فعلًا مذكرًا أو مؤنثًا («اختيارك في المرة
 * السابقة»). السطر يسمّي سجلًا ولا يسمّي شخصًا.
 */
export const notHeardAr: typeof notHeardEn = {
  title: 'لم يصلنا بعد',
  question: 'ما الذي كان ينبغي أن يصلنا خبره حتى الآن؟',
  clause: 'البند {clause}',
  messageTitle: 'طلب إفادة: {party}',
  messageIntro: 'لم تصلنا بعد إفادة عن الأمور التالية، ونرجو موافاتنا بما استجدّ:',
  messageLine: '«{name}»: مطلوب بحلول {date}',
  messageLineSince: '«{name}»: مطلوب بحلول {date}، وآخر ما سجّلناه كان في {last}',
  letter: {
    subject: plural({ one: 'أمر واحد نحتاجه منكم لمشروع {project}', two: 'أمران نحتاجهما منكم لمشروع {project}', few: '{count} أمور نحتاجها منكم لمشروع {project}', many: '{count} أمرًا نحتاجها منكم لمشروع {project}', other: '{count} أمر نحتاجها منكم لمشروع {project}' }),
    hello: 'السلام عليكم،',
    opens: 'ما زلنا بانتظار ما يلي من جانبكم:',
    since: '«{name}»: مطلوب بحلول {date}، وآخر ما وصلنا عنه كان في {last}.',
    closes: plural({ one: 'نرجو إفادتنا بما وصل إليه وبالموعد المتوقع له.', two: 'نرجو إفادتنا بما وصل إليه كل منهما وبالموعد المتوقع له.', few: 'نرجو إفادتنا بما وصل إليه كل منها وبالموعد المتوقع له.', other: 'نرجو إفادتنا بما وصل إليه كل منها وبالموعد المتوقع له.' }),
    thanks: 'مع الشكر،',
  },
};

export const privateReviewAr: typeof privateReviewEn = {
  facts: {
    risk_before: 'خطر سُجّل في {sign}، قبل وقوعه في {event}.',
    risk_before_issue: 'خطر سُجّل في {sign}، قبل المشكلة في {event}.',
    at_risk: 'تقدير «معرّض للخطر» في {sign}، قبل موعد الاستحقاق في {event}.',
    will_miss: 'تقدير «سيفوت» في {sign}، قبل موعد الاستحقاق في {event}.',
    at_risk_late: 'تقدير «معرّض للخطر» في {sign}، وموعد الاستحقاق في {event}.',
    will_miss_late: 'تقدير «سيفوت» في {sign}، وموعد الاستحقاق في {event}.',
    followed: 'ثم قرار في {on}: {decision}',
    asked_before: 'طُلبت إفادة في {sign}، قبل موعد الاستحقاق في {event}.',
    issue_no_risk: 'مشكلة سُجّلت في {event}، دون خطر قبلها.',
    issue_late_risk: 'مشكلة سُجّلت في {event}، وجاء خطرها في {sign}.',
    overdue_no_sign: 'استحقاق في {event} لم يُنجز، دون تقدير «معرّض للخطر» أو طلب إفادة قبله.',
    contract_date_missed: 'فات موعد في العقد: {event}.',
    late_slip: 'تأجيل تقرّر في {sign}، قبل أقل من عشرة أيام عمل من {event}.',
  },
  unnamed: {
    task: 'التزام، الاستحقاق {date}',
    risk: 'خطر سُجّل في {date}',
    issue: 'مشكلة سُجّلت في {date}',
    decision: 'قرار صدر في {date}',
    milestone: 'مَعلَم موعده {date}',
  },
  decision: 'تقرّر في {date}.',
  outcome: 'ما آل إليه، كما سُجّل في {date}: {outcome}',
  outcomeUnnamed: 'سُجّل ما آل إليه في {date}.',
  noOutcome: 'لم يُسجَّل ما آل إليه بعد.',
  lookBack: 'مراجعته في {date}.',
  habits: {
    raise_duty_as_risk: 'تسجيل التزام العميل خطرًا في يوم نشوئه.',
    ask_before_review_ends: 'طلب إفادة قبل انتهاء فترة المراجعة بأسبوع.',
    checkin_two_weeks_before: 'طلب تقدير من كل صاحب التزام قبل موعد استحقاقه بأسبوعين.',
    risk_behind_issue: 'البحث، عند كل مشكلة، عن الخطر الذي كان ينبغي أن يسمّيها.',
    decide_slips_early: 'البتّ في كل تأجيل قبل موعده بأسبوعين على الأقل.',
    record_outcomes: 'تسجيل ما آل إليه كل قرار في موعد مراجعته.',
  },
  suggest: {
    failed: 'تعذّر على النائب اقتراح عادة هذه المرة. يمكن المحاولة مرة أخرى بعد قليل.',
    dropped: 'ذكر اقتراح النائب شيئًا ليس في هذه المراجعة، فاستُبعد. يمكن طلب اقتراح آخر، أو اختيار عادة أو كتابتها.',
    notAsked: 'تعذّر سؤال النائب الآن. يمكن المحاولة مرة أخرى بعد قليل.',
  },
};
