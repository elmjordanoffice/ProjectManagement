import type { sprintsEn } from './sprintsEn';

/**
 * شاشات العمل في دورات (docs/delivery-and-agile.md sections 6 to 9 and 13), in Arabic, with exactly
 * the shape of `sprintsEn.ts`. A sprint is «دورة»; buttons are verbal nouns; no line guesses anyone's
 * gender: a line about a person puts the name after a noun or a colon, or uses the passive.
 */
export const sprintsAr: typeof sprintsEn = {

  item: {
    name: 'الاسم',
    answer: {
      acceptedBy: 'قُبل · {name}',
    },
  },

  request: {
    offered: 'تقرّر أنه ضمن النطاق: يمكن أن يصبح بندًا في قائمة العمل، مُشارَكًا مع الطرف الذي جاء منه.',
    add: 'إضافة إلى قائمة العمل',
    added: 'أُضيف إلى قائمة العمل: {name}',
    addedToast: 'أُضيف إلى قائمة العمل.',
  },

  errors: {
    notInScope: 'يجب أن يتقرّر أولًا أن الطلب ضمن النطاق.',
    alreadyAdded: 'هذا الطلب في قائمة العمل بالفعل.',
    sprintNotOpen: 'تلك الدورة مغلقة أو ملغاة، فلا يدخلها بند ولا يخرج منها.',
    badEstimate: 'التقدير من 0 إلى 100، بمنزلة عشرية واحدة.',
    notEnded: 'تُغلَق الدورة في آخر أيامها أو بعده.',
    anotherActive: 'دورة أخرى جارية، وتُغلَق أولًا.',
    choicesDontMatch: 'تغيّرت البنود منذ فُتحت الورقة، فافتحها من جديد.',
    noNextSprint: 'لا دورة مخطَّط لها بعد هذه.',
    notDone: 'يُقبل البند المنجز وحده أو يُعاد.',
    alreadyAccepted: 'قُبل هذا البند بالفعل.',
    reasonRequired: 'يُذكر سبب الإعادة.',
    alreadyDelivered: 'سُلّم هذا الإصدار بالفعل.',
    milestoneDelivered: 'سُلّم المَعلَم الذي يسلّمه هذا الإصدار بالفعل.',
    dateInFuture: 'يُختار يوم قد جاء.',
    notAMilestone: 'يُختار مَعلَم من معالم المشروع.',
    boardShape: 'للوحة من عمودين إلى 8 أعمدة: أولها للعمل الذي لم يبدأ، وآخرها للعمل المنجز، وواحد للعمل قيد التنفيذ.',
    columnHoldsItems: 'في هذا العمود بنود. اختر لها أولًا عمودًا من النوع نفسه.',
    changedElsewhere: 'غيّر أحدٌ هذا في الأثناء، وهو يظهر الآن كما صار.',
    decisionOpen: 'قرار هذا الطلب مفتوح بالفعل.',
    noSprints: 'الدورات والإصدارات لمشروع يُنفَّذ عمله في دورات.',
    generic: 'لم ينجح ذلك. يُرجى المحاولة مرة أخرى.',
  },
};
