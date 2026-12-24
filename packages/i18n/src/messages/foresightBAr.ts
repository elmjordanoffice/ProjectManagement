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
  sentence: plural({
    one: 'أمر واحد لم يصلنا عنه خبر بعد.',
    two: 'أمران لم يصلنا عنهما خبر بعد، الأقرب موعدًا أولًا.',
    few: '{count} أمور لم يصلنا عنها خبر بعد، الأقرب موعدًا أولًا.',
    many: '{count} أمرًا لم يصلنا عنه خبر بعد، الأقرب موعدًا أولًا.',
    other: '{count} أمر لم يصلنا عنه خبر بعد، الأقرب موعدًا أولًا.',
  }),
  explainer: 'سجلات توقّعنا خبرًا عنها حتى الآن: الالتزامات والأطراف وفترات المراجعة والردود والاعتماديات وواجبات العقد والمخاطر. لا يقرأ إلا تواريخ السجلات، ولا يقرأ أبدًا ما فتحه أحد أو متى دخل.',
  emptyTitle: 'لا شيء ينتظر خبرًا',
  emptyBody: 'وصلنا خبر عن كل سجلّ توقّعنا خبرًا عنه، أو سُجّلت الإجابة عن سطره. ولا يُدرَج العمل الذي ينتظر عملًا فات موعده لأنه لا يمكن أن يبدأ بعد. تظهر هنا السطور حين يقترب موعد ولم يُسجَّل شيء.',
  loading: 'قراءة تواريخ السجلات…',
  lines: {
    commitment: 'لا تقدير منذ {date}. الاستحقاق {due}.',
    commitmentNever: 'لا تقدير بعد. الاستحقاق {due}.',
    party: 'لم يُسجَّل شيء من {party} منذ {date}. مطلوب بحلول {needed}.',
    partyNever: 'لم يُسجَّل شيء من {party} بعد. مطلوب بحلول {needed}.',
    review: 'تنتهي مراجعة {party} في {date}، ولم يُسجَّل شيء بعد.',
    reviewUnder: 'تنتهي المراجعة في {date}، ولم يُسجَّل شيء بعد.',
    reviewSilence: 'وبموجب {clause} يُعدّ السكوت قبولًا.',
    reply: 'أُرسل في {date}، ولم يُسجَّل رد. مطلوب بحلول {needed}.',
    dependency: 'مطلوب بحلول {date}، ولم يُسجَّل شيء منذ {last}.',
    duty: 'على {party} بموجب {clause}، وموعده {date}، ولا شيء يُسجّل أنه تم.',
    dutyNoClause: 'على {party}، وموعده {date}، ولا شيء يُسجّل أنه تم.',
    dutyUnder: 'بموجب {clause}، موعده {date}، ولا شيء يُسجّل أنه تم.',
    dutyUnderNoClause: 'موعده {date}، ولا شيء يُسجّل أنه تم.',
    risk: 'كان موعد المراجعة {date}، ولم تُسجَّل مراجعة منذ ذلك.',
  },
  overdue: 'فات الموعد',
  documents: { payment_request: 'طلب الدفع {number}', change_request: 'طلب التغيير {number}', question: '«{title}»' },
  theParty: 'الطرف الآخر',
  clause: 'البند {clause}',
  asked: 'طُلبت إفادة في {date}',
  prepared: 'أُعدّت رسالة في {date}، بانتظار اعتمادك',
  actions: {
    askForWord: 'طلب إفادة',
    prepareMessage: 'إعداد رسالة',
    heard: 'وصلنا الخبر، ولا شيء يُسجَّل',
    notNeeded: 'لا حاجة',
    more: 'الرد على «{name}»',
    on: '{action}: «{name}»',
    openMessage: 'فتح الرسالة',
    openTask: 'فتح المهمة',
    showAll: 'عرض كل السطور',
  },
  failed: 'لم يُحفظ ذلك. يُرجى المحاولة مرة أخرى.',
  loadError: 'تعذّر تحميل «لم يصلنا بعد».',
  alreadyAsked: 'طُلبت إفادة على هذا السطر من قبل.',
  sheet: {
    heardTitle: 'وصلنا الخبر، ولا شيء يُسجَّل',
    heardBody: 'يبقى السطر هادئًا 10 أيام عمل.',
    heardLabel: 'ما وصلنا',
    notNeededTitle: 'لا حاجة',
    notNeededBody: 'يبقى السطر مغلقًا حتى يتغيّر تاريخ السجل.',
    notNeededLabel: 'سبب عدم الحاجة',
    save: 'حفظ',
  },
  askedOwners: 'طُلبت الإفادة. يقرؤها أصحاب الالتزام بجانبه.',
  askedParty: 'الرسالة مسودة، ولا تصل إلى أحد قبل اعتمادها ووسمها بأنها أُرسلت.',
  askedCoManager: 'الرسالة مسودة، ولا تصل إلى أحد قبل أن يعتمدها مدير المشروع ويسمها بأنها أُرسلت.',
  saved: 'حُفظ، مع من ردّ ومتى.',
  // A noun rather than a verb, so the line takes no gender from the manager who asked.
  askNote: 'طلبُ إفادة من {manager} عن {task}.',
  messageTitle: 'طلب إفادة: {party}',
  messageIntro: 'لم تصلنا بعد إفادة عن الأمور التالية، ونرجو موافاتنا بما استجدّ:',
  messageLine: '«{name}»: مطلوب بحلول {date}',
  messageLineSince: '«{name}»: مطلوب بحلول {date}، وآخر ما سجّلناه كان في {last}',
  messageActions: { approve: 'اعتماد', markSent: 'وسمها بأنها أُرسلت اليوم' },
  messageStatuses: { draft: 'مسودة', approved: 'معتمدة', sent: 'مرسَلة', cancelled: 'ملغاة' },
  partiesQuiet: 'أطراف انقطع خبرها',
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
    dropped: 'حمل اقتراح النائب تاريخًا أو رقمًا أو اسمًا لا تحمله وقائع المراجعة، فلم يُعرض. يمكن طلب اقتراح آخر، أو اختيار عادة أو كتابتها.',
    handWritten: 'اقتراح تجريبي مكتوب يدويًا إلى أن يُربط النائب.',
    notAsked: 'تعذّر سؤال النائب الآن. يمكن المحاولة مرة أخرى بعد قليل.',
  },
};
