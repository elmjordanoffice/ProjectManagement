import type { knowledgeEn } from './knowledgeEn';

/**
 * المعرفة (docs/knowledge-and-archive.md sections 3, 13 to 15 and 24.2), in Arabic, with exactly the
 * shape of `knowledgeEn.ts`. Counts take the plural forms of section 2; a count after «من» takes its
 * genitive form for two («من مشروعين»). No line guesses anyone's gender: a line about a person or a
 * contact is a noun phrase or passive («ما يمكن السؤال عنه»), never «اسأله».
 */
export const knowledgeAr: typeof knowledgeEn = {
  title: 'المعرفة',
  guestsOnly: 'المعرفة لأعضاء المؤسسة.',

  lessons: {
    recorded: 'سُجّل في {date}، في مرحلة الإدارة «{stage}»',
  },

  costOrSaving: {
    label: 'تكلفة أو وفر',
    kinds: { none: 'لا شيء', cost: 'تكلفة', saving: 'وفر' },
    amount: 'المبلغ',
    how: 'كيف حُسب',
    howHint: 'حتى 200 حرف.',
    line: { cost: 'التكلفة: {amount}', saving: 'الوفر: {amount}' },
    over: { cost: 'التكلفة', saving: 'الوفر' },
    typedOnly: 'تكتبه إدارة المشروع، ولا يملؤه النائب أبدًا.',
    invalid: 'يلزم مبلغ أكبر من الصفر.',
  },

  tags: { label: 'الوسوم', hint: 'حتى 10 وسوم، تفصل بينها فواصل.' },

  scope: {
    question: 'مَن يستفيد منه؟',
    organisation: 'المؤسسة كلها',
    project: 'هذا المشروع فقط',
    organisationLine: 'يقرؤه كل أعضاء المؤسسة في المعرفة، من غير اسم كاتبه ولا أسماء من ذُكروا فيه ولا مصادره.',
    projectLine: 'يبقى في هذا المشروع، للدرس السري، كالدرس عن هامش الربح.',
    shared: 'مشارَك مع المؤسسة',
    kept: 'هذا المشروع فقط',
    confirm: 'تأكيد الدرس',
  },

  offers: {
    why: {
      client: 'العميل نفسه: {client}.',
      term: {
        risk: 'يذكر {term}، كما يذكره الخطر «{title}».',
        assumption: 'يذكر {term}، كما يذكره الافتراض «{title}».',
        issue: 'يذكر {term}، كما تذكره المشكلة «{title}».',
        dependency: 'يذكر {term}، كما تذكره الاعتمادية «{title}».',
        lesson: 'يذكر {term}، كما يذكره الدرس «{title}».',
        benefit: 'يذكر {term}، كما تذكره المنفعة «{title}».',
        deliverable: 'يذكر {term}، كما يذكره المُخرَج «{title}».',
        task: 'يذكر {term}، كما تذكره المهمة «{title}».',
      },
      approach: 'طريقة العمل نفسها: {approach}.',
    },
    answered: { useful: 'محفوظ لهذا المشروع', not_relevant: 'لا يناسب هذا المشروع', made_risk: 'حُوّل إلى خطر مسودة' },
    openRisk: 'فتح الخطر',
  },

  moments: {
    missedDate: 'كان موعد «{milestone}» في {date} ({clause})، ولم يُسلَّم حتى ذلك الموعد.',
    missedDateNoClause: 'كان موعد «{milestone}» في {date}، ولم يُسلَّم حتى ذلك الموعد.',
    missedDuty: 'كان موعد «{duty}» في {date} ({clause})، ولم يُعلَّم منجزًا حتى ذلك الموعد.',
    missedDutyNoClause: 'كان موعد «{duty}» في {date}، ولم يُعلَّم منجزًا حتى ذلك الموعد.',
    slipMoved: 'انتقل موعد «{task}» من {old} إلى {new}: {reason}',
    slipKept: 'تأخّر «{task}» عن موعده في {old}: {reason}',
    changeSigned: 'وُقّع طلب التغيير CR-{number}، «{title}»، في {date}.',
  },

  library: {
    kinds: { guide: 'الأدلة', term: 'المصطلحات', contact: 'جهات الاتصال', client_question: 'أسئلة العملاء', template_file: 'ملفات القوالب' },
    kind: { guide: 'دليل', term: 'مصطلح', contact: 'جهة اتصال', client_question: 'سؤال عميل', template_file: 'ملف قالب' },
    addKind: { guide: 'إضافة دليل', term: 'إضافة مصطلح', contact: 'إضافة جهة اتصال', client_question: 'إضافة سؤال عميل', template_file: 'إضافة ملف قالب' },
    fields: {
      file: 'الملف',
    },
    shownOf: 'يُعرض {shown} من {count}',
  },

  nav: { knowledge: 'المعرفة' },
};
