import type { Plural } from '../format';
import type { knowledgeEn } from './knowledgeEn';

const plural = (p: Plural): Plural => p;

/**
 * المعرفة (docs/knowledge-and-archive.md sections 3, 13 to 15 and 24.2), in Arabic, with exactly the
 * shape of `knowledgeEn.ts`. Counts take the plural forms of section 2; a count after «من» takes its
 * genitive form for two («من مشروعين»). No line guesses anyone's gender: a line about a person or a
 * contact is a noun phrase or passive («ما يمكن السؤال عنه»), never «اسأله».
 */
export const knowledgeAr: typeof knowledgeEn = {
  title: 'المعرفة',
  guestsOnly: 'المعرفة لأعضاء المؤسسة.',
  loadError: 'تعذّر تحميل المعرفة.',
  phrases: {
    lessons: plural({ one: 'درس واحد', two: 'درسان', few: '{count} دروس', many: '{count} درسًا', other: '{count} درس' }),
    projects: plural({ one: 'مشروع واحد', two: 'مشروعين', few: '{count} مشاريع', many: '{count} مشروعًا', other: '{count} مشروع' }),
    guides: plural({ one: 'دليل واحد', two: 'دليلان', few: '{count} أدلة', many: '{count} دليلًا', other: '{count} دليل' }),
    terms: plural({ one: 'مصطلح واحد', two: 'مصطلحان', few: '{count} مصطلحات', many: '{count} مصطلحًا', other: '{count} مصطلح' }),
    contacts: plural({ one: 'جهة اتصال واحدة', two: 'جهتا اتصال', few: '{count} جهات اتصال', many: '{count} جهة اتصال', other: '{count} جهة اتصال' }),
    questions: plural({ one: 'سؤال واحد من العملاء', two: 'سؤالان من العملاء', few: '{count} أسئلة من العملاء', many: '{count} سؤالًا من العملاء', other: '{count} سؤال من العملاء' }),
    templateFiles: plural({ one: 'ملف قالب واحد', two: 'ملفا قالب', few: '{count} ملفات قوالب', many: '{count} ملف قالب', other: '{count} ملف قالب' }),
  },

  lessons: {
    sentence: '{lessons} للمؤسسة كلها من {projects}، أُضيف منها {recent} في آخر 30 يومًا.',
    sentenceNoneRecent: '{lessons} للمؤسسة كلها من {projects}، ولم يُضَف أيٌّ منها في آخر 30 يومًا.',
    none: 'لم يُشارَك أي درس مع المؤسسة بعد.',
    bars: {
      title: 'سُجّل أكثرها في مرحلة الإدارة «{stage}».',
      more: 'سُجّل في مرحلة الإدارة «{stage}» أكثر مما سُجّل في أي مرحلة أخرى.',
      tied: 'أكثر مراحل الإدارة دروسًا: {stage}، بالتساوي.',
      even: 'توزّعت على المراحل كلها بالتساوي.',
      bar: '{stage}: {count}',
      text: 'الدروس حسب مرحلة الإدارة التي سُجّلت فيها: {parts}.',
      partsJoin: '؛ ',
    },
    from: 'من {project}',
    recorded: 'سُجّل في {date}، في مرحلة الإدارة «{stage}»',
    orgCopy: 'تقرأ المؤسسة هذا الدرس من غير اسم كاتبه ولا أسماء من ذُكروا فيه ولا مصادره.',
  },

  costOrSaving: {
    label: 'تكلفة أو وفر',
    kinds: { none: 'لا شيء', cost: 'تكلفة', saving: 'وفر' },
    amount: 'المبلغ',
    how: 'كيف حُسب',
    howHint: 'حتى 200 حرف.',
    line: { cost: 'التكلفة: {amount}', saving: 'الوفر: {amount}' },
    withHow: '{line}، {how}',
    typedOnly: 'يكتبه مدير المشروع أو المدير المشارك، ولا يملؤه النائب أبدًا.',
    invalid: 'يلزم مبلغ أكبر من الصفر.',
  },

  tags: { label: 'الوسوم', hint: 'حتى 10 وسوم، تفصل بينها فواصل.' },

  scope: {
    question: 'مَن يستفيد منه؟',
    organisation: 'المؤسسة كلها',
    project: 'هذا المشروع فقط',
    organisationLine: 'يقرؤه كل أعضاء المؤسسة في المعرفة، من غير اسم كاتبه ولا أسماء من ذُكروا فيه ولا مصادره.',
    projectLine: 'يبقى في هذا المشروع، للدرس السري، كالدرس عن هامش الربح.',
    preview: 'ما ستقرؤه المؤسسة',
    shared: 'مشارَك مع المؤسسة',
    kept: 'هذا المشروع فقط',
    change: 'تغيير مَن يستفيد منه',
    confirm: 'تأكيد الدرس',
  },

  offers: {
    view: 'من مشاريع أخرى',
    sentence: plural({
      zero: 'لا يناسب هذا المشروع أي درس من مشاريع أخرى بعد.',
      one: 'قد يفيد هنا درس واحد من مشاريع أخرى.',
      two: 'قد يفيد هنا درسان من مشاريع أخرى.',
      few: 'قد يفيد هنا {count} دروس من مشاريع أخرى.',
      many: 'قد يفيد هنا {count} درسًا من مشاريع أخرى.',
      other: 'قد يفيد هنا {count} درس من مشاريع أخرى.',
    }),
    open: plural({
      zero: 'وأُجيب عنها كلها.',
      one: 'ولم يُجَب عن واحد منها بعد.',
      two: 'ولم يُجَب عن اثنين منها بعد.',
      few: 'ولم يُجَب عن {count} منها بعد.',
      many: 'ولم يُجَب عن {count} منها بعد.',
      other: 'ولم يُجَب عن {count} منها بعد.',
    }),
    card: 'من مشاريع سابقة: قد يفيد درس من {project}.',
    nextTime: 'في المرة القادمة: {text}',
    why: {
      client: 'العميل نفسه: {client}.',
      term: {
        risk: 'يذكر {term}، كما يذكره الخطر «{title}».',
        assumption: 'يذكر {term}، كما يذكره الافتراض «{title}».',
        issue: 'يذكر {term}، كما تذكره المشكلة «{title}».',
        dependency: 'يذكر {term}، كما تذكره التبعية «{title}».',
        lesson: 'يذكر {term}، كما يذكره الدرس «{title}».',
        benefit: 'يذكر {term}، كما تذكره الفائدة «{title}».',
        deliverable: 'يذكر {term}، كما يذكره المُخرَج «{title}».',
        task: 'يذكر {term}، كما تذكره المهمة «{title}».',
      },
      approach: 'طريقة العمل نفسها: {approach}.',
    },
    answers: { useful: 'مفيد', not_relevant: 'لا يناسب هذا المشروع', made_risk: 'تحويله إلى خطر' },
    answered: { useful: 'عُدّ مفيدًا', not_relevant: 'لا يناسب هذا المشروع', made_risk: 'حُوّل إلى خطر مسودة' },
    unanswered: 'لم يُجَب عنه بعد',
    madeRisk: 'أُنشئ خطر مسودة من الدرس. ويُؤكَّد في المخاطر والمشكلات.',
    earlierLearned: 'تعلّمت مشاريع سابقة: {title}',
    fromLesson: 'من درس مشروع سابق',
    openLesson: 'فتح الدرس',
    openRisk: 'فتح الخطر',
    answerError: 'تعذّر حفظ الإجابة.',
  },

  moments: {
    missedDate: 'كان موعد «{milestone}» في {date} ({clause})، ولم يُسلَّم حتى ذلك الموعد.',
    missedDateNoClause: 'كان موعد «{milestone}» في {date}، ولم يُسلَّم حتى ذلك الموعد.',
    missedDuty: 'كان موعد «{duty}» في {date} ({clause})، ولم يُعلَّم منجزًا حتى ذلك الموعد.',
    missedDutyNoClause: 'كان موعد «{duty}» في {date}، ولم يُعلَّم منجزًا حتى ذلك الموعد.',
    slipMoved: 'انتقل موعد «{task}» من {old} إلى {new}: {reason}',
    slipKept: 'تأخّر «{task}» عن موعده في {old}: {reason}',
    changeSigned: 'وُقّع طلب التغيير CR-{number}، «{title}»، في {date}.',
    closeNotes: plural({
      one: 'ملاحظة واحدة في «ما أعاقنا» لم تتحول إلى شيء بعد. تحويلها إلى درس؟',
      two: 'ملاحظتان في «ما أعاقنا» لم تتحولا إلى شيء بعد. تحويل كل منهما إلى درس؟',
      few: '{count} ملاحظات في «ما أعاقنا» لم تتحول إلى شيء بعد. تحويل كل منها إلى درس؟',
      many: '{count} ملاحظةً في «ما أعاقنا» لم تتحول إلى شيء بعد. تحويل كل منها إلى درس؟',
      other: '{count} ملاحظة في «ما أعاقنا» لم تتحول إلى شيء بعد. تحويل كل منها إلى درس؟',
    }),
    madeLesson: 'أُنشئ درس مسودة',
  },

  library: {
    sentence: '{guides}، و{terms}، و{contacts}، و{questions}، و{files}؛ وحان موعد التحقق من {due} منها.',
    sentenceOneDue: '{guides}، و{terms}، و{contacts}، و{questions}، و{files}؛ وحان موعد التحقق من واحد منها.',
    noneDue: '{guides}، و{terms}، و{contacts}، و{questions}، و{files}؛ ولم يحن موعد التحقق من أيٍّ منها.',
    empty: 'لا شيء في المكتبة بعد.',
    kinds: { guide: 'الأدلة', term: 'المصطلحات', contact: 'جهات الاتصال', client_question: 'أسئلة العملاء', template_file: 'ملفات القوالب' },
    kind: { guide: 'دليل', term: 'مصطلح', contact: 'جهة اتصال', client_question: 'سؤال عميل', template_file: 'ملف قالب' },
    tileDue: plural({
      one: 'واحد حان موعد التحقق منه',
      two: 'اثنان حان موعد التحقق منهما',
      few: '{count} حان موعد التحقق منها',
      many: '{count} حان موعد التحقق منها',
      other: '{count} حان موعد التحقق منها',
    }),
    addKind: { guide: 'إضافة دليل', term: 'إضافة مصطلح', contact: 'إضافة جهة اتصال', client_question: 'إضافة سؤال عميل', template_file: 'إضافة ملف قالب' },
    fields: {
      askAbout: 'ما يمكن السؤال عنه',
      askAboutHint: 'مجالات المساعدة، لا الآراء في الأشخاص.',
      file: 'الملف',
    },
    reviewLine: 'موعد المراجعة: {date}',
    dueSince: 'حان موعد التحقق منه منذ {date}',
    shownOf: 'يُعرض {shown} من {count}',
  },

  nav: { knowledge: 'المعرفة' },
};
