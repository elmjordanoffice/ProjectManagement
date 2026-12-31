import type { Plural } from '../format';
import type { closureEn } from './closureEn';

const plural = (p: Plural): Plural => p;

/**
 * حزمة الإغلاق: التسليم والقبول (docs/closure-and-portfolio.md الأقسام 3 و4 و14)، بالعربية، بنفس شكل
 * `closureEn.ts`. تُذكر الأسماء بعد نقطتين أو نقطة وسطى، فلا يأخذ فعلٌ جنسًا من اسم، والأفعال مبنية للمجهول.
 * الحزمة «حزمة الإغلاق» أو «الحزمة»، والملف ملفٌّ دائمًا، فلا تُسمّى الحزمة «ملفًا» (الاختبار glossary.test.ts).
 * وتتبع الأفعال والصفات الحزمةَ في التأنيث. ويبقى `document.numbered` كما قرأه النائب في تقييمه المسجَّل،
 * ويعرض المستند `document.packNumbered` مكانه (layout.ts).
 */
export const closureAr: typeof closureEn = {
  title: 'حزمة الإغلاق',
  packTitle: 'حزمة الإغلاق {k} إلى {party}',
  packShort: 'حزمة الإغلاق {k}',
  question: 'هل التسليم جاهز؟',
  phrases: {
    items: plural({ zero: 'لا عناصر', one: 'عنصر واحد', two: 'عنصران', few: '{count} عناصر', many: '{count} عنصرًا', other: '{count} عنصر' }),
    // After «في» alone, so two is «تنبيهين».
    flags: plural({ zero: 'لا تنبيهات', one: 'تنبيه واحد', two: 'تنبيهين', few: '{count} تنبيهات', many: '{count} تنبيهًا', other: '{count} تنبيه' }),
    milestones: plural({ zero: 'لا معالم', one: 'مَعلَم واحد', two: 'مَعلَمان', few: '{count} معالم', many: '{count} مَعلَمًا', other: '{count} مَعلَم' }),
    opens: plural({ zero: 'لم يُفتح', one: 'فُتح مرة واحدة', two: 'فُتح مرتين', few: 'فُتح {count} مرات', many: 'فُتح {count} مرة', other: 'فُتح {count} مرة' }),
  },
  noItems: 'لا عناصر',
  card: {
    none: 'لا حزمة إغلاق بعد. وهي ما يتسلّمه {party} في الختام: ما سُلِّم وقُبل، والملفات المسلَّمة، وشهادة للتوقيع.',
    noParty: 'لا يُستحق لأي طرف مَعلَم في هذا المشروع، فلا أحد يُسلَّم إليه.',
    prepare: 'إعداد حزمة الإغلاق',
    open: 'فتح حزمة الإغلاق',
    earlier: 'حزم الإغلاق السابقة',
    failed: 'تعذّر تحميل حزمة الإغلاق.',
    loading: 'جارٍ تحميل حزمة الإغلاق',
  },
  sentence: {
    draft: '{items} و{milestones} إلى {party}؛ ويلزم البتّ في {flags} قبل الاعتماد.',
    draftReady: '{items} و{milestones} إلى {party}، وهي جاهزة للاعتماد.',
    approved: 'اعتُمدت في {date}؛ تُصدَّر أو يُنشأ لها رابط، ثم تُسلَّم وتُسجَّل مسلَّمةً.',
    sent: 'سُلِّمت في {date}، والرد مطلوب بحلول {due}.',
    accepted: 'قُبلت في التطبيق في {date} · {name}.',
    signed: 'وُقِّعت في {date}، والنسخة الموقَّعة في الأرشيف.',
    signedNoCopy: 'وُقِّعت في {date}، ويلزم إرفاق النسخة الموقَّعة.',
    returned: 'أُعيدت في {date} · {party}: {reason}',
    cancelled: 'أُلغيت، ولم يصل شيء منها إلى {party}.',
    nothingYet: plural({
      zero: 'لا شيء يُسلَّم بعد: لا عنصر، ولا مَعلَم.',
      one: 'لا شيء يُسلَّم بعد: لا عنصر، ولم يُنجز مَعلَمها الوحيد.',
      two: 'لا شيء يُسلَّم بعد: لا عنصر، ولم يُنجز أيٌّ من مَعلَميها.',
      few: 'لا شيء يُسلَّم بعد: لا عنصر، ولم يُنجز أيٌّ من معالمها الـ{count}.',
      many: 'لا شيء يُسلَّم بعد: لا عنصر، ولم يُنجز أيٌّ من معالمها الـ{count}.',
      other: 'لا شيء يُسلَّم بعد: لا عنصر، ولم يُنجز أيٌّ من معالمها الـ{count}.',
    }),
    noItemYet: plural({
      one: 'لا عنصر يُسلَّم بعد؛ وأُنجز مَعلَم واحد من معالمها الـ{total}.',
      two: 'لا عنصر يُسلَّم بعد؛ وأُنجز مَعلَمان من معالمها الـ{total}.',
      few: 'لا عنصر يُسلَّم بعد؛ وأُنجزت {count} معالم من معالمها الـ{total}.',
      many: 'لا عنصر يُسلَّم بعد؛ وأُنجز {count} مَعلَمًا من معالمها الـ{total}.',
      other: 'لا عنصر يُسلَّم بعد؛ وأُنجز {count} مَعلَم من معالمها الـ{total}.',
    }),
    noItemAllDone: plural({
      one: 'لا عنصر يُسلَّم بعد، وقد أُنجز مَعلَمها الوحيد.',
      two: 'لا عنصر يُسلَّم بعد، وقد أُنجز مَعلَماها.',
      few: 'لا عنصر يُسلَّم بعد، وقد أُنجزت معالمها الـ{count} كلها.',
      many: 'لا عنصر يُسلَّم بعد، وقد أُنجزت معالمها الـ{count} كلها.',
      other: 'لا عنصر يُسلَّم بعد، وقد أُنجزت معالمها الـ{count} كلها.',
    }),
    toParty: 'سُلِّمت هذه الحزمة من {org} في {date}؛ ويُرجى الرد بحلول {due}.',
  },
  states: { draft: 'مسودة', approved: 'معتمدة', sent: 'مسلَّمة', accepted: 'مقبولة', signed: 'موقَّعة', returned: 'مُعادة', cancelled: 'ملغاة' },
  awaitingYou: 'بانتظار الرد',
  list: {
    question: 'ما الذي يتسلّمه كل طرف في الختام؟',
    sentence: plural({ zero: 'لا حزم إغلاق.', one: 'حزمة إغلاق واحدة.', two: 'حزمتا إغلاق.', few: '{count} حزم إغلاق.', many: '{count} حزمة إغلاق.', other: '{count} حزمة إغلاق.' }),
    counted: plural({ zero: 'لا حزم إغلاق', one: 'حزمة إغلاق واحدة', two: 'حزمتا إغلاق', few: '{count} حزم إغلاق', many: '{count} حزمة إغلاق', other: '{count} حزمة إغلاق' }),
    summary: '{packs}: {states}.',
    noneShared: 'لم تُشارَك معك أي حزمة إغلاق بعد.',
    states: {
      draft: 'مسودة إلى {party}',
      approved: 'معتمدة إلى {party}، ولم تُسلَّم بعد',
      sent: 'سُلِّمت إلى {party}، ولا رد بعد',
      accepted: 'قُبلت · {party}',
      signed: 'وُقِّعت · {party}',
      returned: 'أُعيدت · {party}',
      cancelled: 'أُلغيت، وكانت إلى {party}',
    },
    party: 'إلى {party}',
    prepareFor: 'إعداد حزمة إلى {party}',
  },
  items: {
    groups: { sources: 'المصادر', files: 'الملفات', plans: 'نسخ الخطط', outgoing: 'المستندات المرسَلة', task_files: 'ملفات المهام' },
    version: 'النسخة {k} من {n}',
    empty: 'لا شيء في الأرشيف جاهز للتسليم بعد. تظهر الملفات هنا بعد وصولها إلى المستندات.',
  },
  document: {
    heading: 'التسليم والقبول',
    from: 'من {org} إلى {party}',
    agreement: 'بموجب {agreement}',
    /** يقرؤه النائب في السطر H1 كما سُجِّل في تقييمه، فلا يُغيَّر حتى تسجيل تشغيل حيّ (docs/closure-and-portfolio.md القسم 11.2)؛ ويُعرض `packNumbered`. */
    numbered: 'الملف {k} · {date}',
    packNumbered: 'الحزمة {k} · {date}',
    preparedBy: 'الإعداد: {name}',
    sections: {
      summary: 'الموجز',
      delivered: 'ما سُلِّم وقُبل',
      handed: 'الملفات المسلَّمة',
      payments: 'الدفعات المطلوبة',
      open: 'ما بقي مفتوحًا',
      certificate: 'شهادة التسليم والقبول',
    },
    due: 'الاستحقاق {date}',
    dueUnder: 'الاستحقاق {date} ({clause})',
    done: 'أُنجز في {date}',
    doneNoDate: 'أُنجز',
    notDone: 'لم يُنجز بعد.',
    acceptance: {
      app: 'قُبل في التطبيق في {date} · {name}',
      recorded: 'قُبل في {date}، والتسجيل: {name}',
      deemed: 'عُدّ مقبولًا بموجب {clause} في {date}',
      delivered: 'سُلِّم في {date}، ولم يُسجَّل قبول.',
      none: 'لم يُسجَّل قبول.',
    },
    itemLine: '{name} ({kind})، {lifecycle} في {date}',
    itemVersion: 'النسخة {k} من {n}',
    payment: '{instalment}: {amount}، أُرسلت في {date}',
    paymentNumber: 'طلب الدفعة {n}',
    paid: 'دُفعت في {date}',
    notPaid: 'لم يُسجَّل سداد.',
    nothingOpen: 'لا شيء مفتوح بيننا وبين {party}.',
    noPayments: 'لم يُرسَل طلب دفعة إلى {party}.',
    openLine: { commitment: '{text}، الاستحقاق {date}', change: '{text}، أُرسل في {date}، ولا نتيجة بعد', duty: '{text}، بحلول {date}', entry: '{text}' },
    certificate: 'يُقَرّ باسم {party} بقبول ما سُلِّم في هذه الحزمة، باستثناء ما يُذكر أدناه.',
    answerBy: 'يُرجى الرد بحلول {due}.',
    exceptions: 'الاستثناءات',
    forParty: 'عن {party}',
    name: 'الاسم',
    role: 'الصفة',
    signature: 'التوقيع',
    date: 'التاريخ',
    accepted: 'القبول',
    signedOff: { app: 'في التطبيق، {date}', paper: 'على الورق، {date}' },
    noExceptions: 'لا يوجد',
    handedFor: 'سُلِّم عن {org}',
  },
  letter: {
    code: 'تبيّن هذه الحزمة ما سُلِّم إلى {party} من {org} بموجب {agreement}، والقبول المسجَّل لكل مَعلَم، والملفات المسلَّمة. يُرجى مراجعتها وتوقيع الشهادة في آخرها وإعادتها بحلول {date}.',
    codeNoAgreement: 'تبيّن هذه الحزمة ما سُلِّم إلى {party} من {org}، والقبول المسجَّل لكل مَعلَم، والملفات المسلَّمة. يُرجى مراجعتها وتوقيع الشهادة في آخرها وإعادتها بحلول {date}.',
  },
  package: {
    fileName: 'التسليم والقبول',
    forParty: 'إلى {party}',
    index: 'الفهرس',
    columns: { number: 'الرقم', title: 'العنصر', kind: 'النوع', version: 'النسخة', lifecycle: 'الحالة', date: 'التاريخ', identity: 'البصمة', sha256: 'SHA-256 في الملف المضغوط', path: 'المسار في الملف المضغوط' },
  },
  link: {
    history: 'أُنشئ الرابط في {date} · {name}، وتنتهي صلاحيته في {expires}؛ {opens}، آخرها في {last}.',
    historyUnopened: 'أُنشئ الرابط في {date} · {name}، وتنتهي صلاحيته في {expires}؛ ولم يُفتح بعد.',
  },
  send: {
    unread: {
      team: 'تتضمن {items}، ولا يقرؤها الفريق خارج هذه الحزمة.',
      observer: 'تتضمن {items}، ولا يقرؤها المراقبون خارج هذه الحزمة.',
    },
  },
  answer: {
    archived: 'هذا المشروع مؤرشف. ويمكن تسجيل الرد بعد استعادته.',
  },
  errors: {
    itemChanged: 'تغيّر عنصر منذ اعتماد الحزمة: {item}. يلزم إعادة فتح الحزمة ومراجعتها.',
    packLive: 'ما زالت حزمة إغلاق إلى {party} مفتوحة. تُستكمل قبل إعداد حزمة أخرى.',
    notOwed: 'لا مَعلَم مستحق لـ{party}، فلا شيء يُسلَّم إليه.',
    reasonNeeded: 'يلزم ذكر ما يجب تغييره.',
    shareRefused: 'أحد من حُدِّدوا لا يمكنه قراءة كل ما في الحزمة.',
    alreadyAnswered: 'سُجِّل الرد من قبل.',
    unknownItem: 'لم يعد أحد العناصر المختارة في المشروع، أو لم يعد متاحًا لهذا الطرف. تعرض القائمة ما يمكن إدراجه الآن.',
    generic: 'لم ينجح ذلك. يُرجى المحاولة مجددًا.',
  },
  archive: {
    awaiting: 'سُلِّمت حزمة الإغلاق {k} إلى {party} في {date}، ولم يصل رد بعد. وبعد أرشفة المشروع لا يُسجَّل الرد إلا باستعادته.',
  },
  kinds: {
    source: 'مصدر',
    plan: 'نسخة خطة',
    outgoing: 'مستند مرسَل',
    task_file: 'ملف مهمة',
    sent: { payment_request: 'طلب دفعة', change_request: 'طلب تغيير', report: 'تقرير', word_request: 'طلب إفادة', minutes: 'محضر' },
  },
  since: {
    accepted: 'قُبل التسليم في التطبيق: {title}',
    signed: 'وُقِّع التسليم ورقيًّا: {title}',
    returned: 'أُعيد مع ملاحظات: {title}',
  },
};
