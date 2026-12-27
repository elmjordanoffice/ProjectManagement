import type { Plural } from '../format';
import type { projectsEn } from './projectsEn';

const plural = (p: Plural): Plural => p;

/**
 * المشاريع الجديدة وطريقة العمل (docs/delivery-and-agile.md sections 3, 4 and 5), in Arabic, with
 * exactly the shape of `projectsEn.ts`. «طريقة العمل» replaces «نهج التنفيذ», since «التنفيذ» is the Run
 * space; the approaches are «خطوة بخطوة» و«دورات قصيرة» و«مختلط».
 */
export const projectsAr: typeof projectsEn = {
  howTheWorkRuns: 'طريقة العمل',
  howTheWorkWillRun: 'طريقة العمل',
  approaches: {
    step_by_step: 'خطوة بخطوة',
    sprints: 'دورات قصيرة',
    mixed: 'مختلط',
    flow: 'تدفّق مستمر',
    later: 'القرار بعد قراءة العقد',
  },
  approachLines: {
    step_by_step: 'مراحل ومعالم متتابعة، مخطَّط لها مسبقًا.',
    sprints: 'يبني الفريق في دورات قصيرة من قائمة عمل مرتّبة، وتُحدَّث الخطة مع كل دورة.',
    mixed: 'مراحل ومعالم العقد في الإطار، ودورات قصيرة داخل المراحل التي تختارها.',
    flow: 'يُسحب العمل عبر لوحة ذات حدود، بلا دورات.',
    later: 'يُعامل المشروع بطريقة «خطوة بخطوة» إلى أن تُختار طريقة العمل.',
  },
  doneLines: { meets_criteria: 'يستوفي معايير قبوله.' },
  fromTemplate: 'من القالب',
  fromTemplateNamed: 'من القالب {name}',
  suggestion: {
    title: 'اختر طريقة العمل.',
    suggests: 'يقترح النائب: {approach}.',
    suggested: 'مقترَح',
    choose: 'اختيار',
    nothingKept: 'لم يجتز اقتراح النائب فحوصه، فلا اقتراح.',
    passages: 'مقاطع ذات صلة',
  },

  choose: {
    reading: 'يقترح النائب طريقة العمل بعد قراءة العقد.',
    suggesting: 'يقرأ النائب العقد ليقترح طريقة العمل.',
    stopped: 'توقف اقتراح النائب قبل أن يكتمل، فلا اقتراح.',
    nothing: 'لا اقتراح. اختر الطريقة التي تناسب العقد.',
    chooseNamed: 'اختيار «{approach}»',
    chosen: 'طريقة العمل: {approach}.',
    later: 'يمكن الاختيار لاحقًا من إعدادات المشروع.',
  },

  newProject: {
    title: 'مشروع جديد',
    noProjectsBody: 'ابدأ مشروعًا من عقده، أو من قالب.',
  },

  settings: {
    notChosen: 'لم تُختر بعد، فيُعامل المشروع بطريقة «خطوة بخطوة».',
    chosenBy: 'اختيرت في {date} · {name}',
    weeks: plural({ one: 'أسبوع واحد', two: 'أسبوعان', few: '{count} أسابيع', many: '{count} أسبوعًا', other: '{count} أسبوع' }),
    none: 'لم يُحدَّد بعد',
    clientRep: '{name}، من جهة العميل',
    linesHelp: 'حتى 12 بندًا، كلٌّ منها شرط يستوفيه كل عمل ليُعدّ منجزًا.',
    pmOnly: 'تغيير طريقة العمل لدور «إدارة المشروع» وحده.',
    linesWho: 'تغيير تعريف الإنجاز لإدارة المشروع وقيادة الفريق.',
    changedElsewhere: 'غيّر أحدهم هذا في الأثناء، ويظهر الآن ما غيّره.',
    refused: {
      productOwner: 'لا يصلح هذا الاختيار لملكية المنتج: يلزم حساب ودور في الفريق، أو تمثيل العميل حين يشارك العميل في الدورات.',
      teamLead: 'لا يصلح هذا الاختيار لقيادة الفريق: يلزم حساب من جهتنا مع دور في الفريق أو في إدارة المشروع.',
      conversionNeeded: 'العمل قائم بهذه الطريقة. أعد الاختيار لترى ما ينتقل قبل أن ينتقل.',
      scheduleNeedsConversion: 'في الخطة مهام قائمة، و«دورات قصيرة» أو «تدفّق مستمر» ينقلها إلى قائمة العمل. اختر «خطوة بخطوة» ثم «تغيير» لترى ما ينتقل أولًا، أو اختر «مختلط» فتبقى في مكانها.',
      badLines: 'كل بند من حرف واحد إلى 200 حرف، والحد الأقصى 12 بندًا.',
    },
  },

  organisation: {
    title: 'المؤسسة',
    pages: { members: 'الأعضاء', projects: 'المشاريع', templates: 'القوالب', settings: 'الإعدادات' },
    members: plural({ one: 'عضو واحد', two: 'عضوان', few: '{count} أعضاء', many: '{count} عضوًا', other: '{count} عضو' }),
    guests: plural({ zero: '{count} ضيف', one: 'ضيف واحد', two: 'ضيفان', few: '{count} ضيوف', many: '{count} ضيفًا', other: '{count} ضيف' }),
    memberList: {
      roleChanged: 'دور {name} الآن: {role}.',
      removeTitle: 'إزالة {name}؟',
      removeBody: 'تنتهي أدوار {name} في كل مشاريع المؤسسة، ويبقى كل ما كُتب محفوظًا باسم كاتبه.',
      removed: 'أُزيل {name}.',
      guestsTitle: 'الضيوف',
      guestsBody: 'يمثل الضيوف عميلًا أو موردًا، ويُدعَون إلى مشروع باسم جهتهم.',
      refused: {
        lastOwner: 'تحتاج المؤسسة إلى مالك واحد على الأقل. عيّن مالكًا آخر أولًا.',
        ownerOnly: 'لا يغيّر المالكَ إلا مالكٌ آخر.',
        alreadyMember: 'هذا البريد لعضو في المؤسسة.',
        alreadyInvited: 'أُرسلت دعوة إلى هذا البريد من قبل.',
        notYourself: 'لا يمكنك إزالة نفسك.',
      },
    },
    templateList: {
      saveBody: 'يحفظ القالب هيكل المشروع ومدد مهامه وروابطها وطريقة عمله، ولا يحفظ أشخاصه ولا تواريخه ولا مواعيده النهائية ولا تقدّمه ولا ملاحظاته ولا قيوده.',
      name: 'الاسم',
      line: 'متى يُستخدم',
      saved: 'حُفظ {name} قالبًا.',
      madeFrom: 'من {project}، الحفظ: {name}، {date}',
      madeBy: 'الحفظ: {name}، {date}',
      retireTitle: 'إيقاف {name}؟',
      retireBody: 'لن يُعرض بعد الآن للمشاريع الجديدة، وتحتفظ المشاريع التي أُنشئت منه بما أخذته عنه.',
      retired: 'أُوقف {name}.',
    },
    settingsForm: {
      changedElsewhere: 'غيّر أحدهم هذه الإعدادات في الأثناء، وتظهر الآن كما غيّرها.',
    },
  },

  milestones: {
    add: 'إضافة معالم العقد',
    title: 'إضافة معالم العقد',
    body: 'مَعلَم لكل مَعلَم مؤكَّد في العقد، بتاريخه وبنده، مستحق لجهة {party}.',
    bodyNoClient: 'مَعلَم لكل مَعلَم مؤكَّد في العقد، بتاريخه وبنده.',
    onSchedule: 'في الجدول الزمني',
    needsRule: 'يحتاج إلى تاريخ من قاعدته',
    needsRuleBody: 'تُضاف هذه حين تُؤكَّد قاعدتها ويخرج منها تاريخ.',
    addCount: plural({ one: 'إضافة مَعلَم واحد', two: 'إضافة مَعلَمين', few: 'إضافة {count} معالم', many: 'إضافة {count} مَعلَمًا', other: 'إضافة {count} مَعلَم' }),
    added: plural({ one: 'أُضيف مَعلَم واحد.', two: 'أُضيف مَعلَمان.', few: 'أُضيفت {count} معالم.', many: 'أُضيف {count} مَعلَمًا.', other: 'أُضيف {count} مَعلَم.' }),
    undo: 'تراجع',
    undone: 'أُزيلت المعالم مرة أخرى.',
    nothing: 'كل معالم العقد المؤكَّدة ذات التاريخ في الجدول الزمني.',
    clause: 'البند {clause}',
  },
};
