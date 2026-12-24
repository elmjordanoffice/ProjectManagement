import type { Plural } from '../format';
import type { flowEn } from './flowEn';

const plural = (p: Plural): Plural => p;

/**
 * التدفّق المستمر والتحويل بين طرق العمل (docs/delivery-and-agile.md sections 14, 15 and 17), in
 * Arabic, with exactly the shape of `flowEn.ts`. Counts take the plural forms of section 2, and a count
 * after a preposition or as an object takes its own form for two («منذ يومَي عمل»). No line guesses
 * anyone's gender: a line about a person puts the name after a noun, uses the passive, or is a noun
 * phrase, as the preview's lines are («إلى قائمة العمل»).
 */
export const flowAr: typeof flowEn = {
  phrases: {
    rows: plural({ one: 'صف واحد', two: 'صفان', few: '{count} صفوف', many: '{count} صفًا', other: '{count} صف' }),
    milestones: plural({ one: 'مَعلَم واحد', two: 'مَعلَمان', few: '{count} معالم', many: '{count} مَعلَمًا', other: '{count} مَعلَم' }),
    workingDaysOf: plural({ one: 'يوم عمل واحد', two: 'يومَي عمل', few: '{count} أيام عمل', many: '{count} يوم عمل', other: '{count} يوم عمل' }),
    weeksOf: plural({ one: 'أسبوع واحد', two: 'أسبوعين', few: '{count} أسابيع', many: '{count} أسبوعًا', other: '{count} أسبوع' }),
    itemsOf: plural({ one: 'بند واحد', two: 'بندين', few: '{count} بنود', many: '{count} بندًا', other: '{count} بند' }),
  },
  page: 'التدفّق',
  question: 'هل يتراكم العمل في مكان ما؟',

  board: {
    empty: 'لا شيء على اللوحة بعد. تظهر هنا البنود التي تُضاف إلى قائمة العمل.',
  },

  overTime: {
    grown: 'زاد ما في «{column}» من {a} إلى {bItems} خلال أسبوعين.',
    none: 'لم يزد ما في أي عمود خلال أسبوعين.',
    tooLittle: 'يظهر التدفّق عبر الزمن بعد خمسة أيام عمل فيها نقل بند.',
    soFar: plural({
      zero: 'لا يوم عمل فيه نقل بند بعد.',
      one: 'أيام العمل التي فيها نقل بند حتى الآن: يوم عمل واحد.',
      two: 'أيام العمل التي فيها نقل بند حتى الآن: يوما عمل.',
      few: 'أيام العمل التي فيها نقل بند حتى الآن: {count} أيام عمل.',
      many: 'أيام العمل التي فيها نقل بند حتى الآن: {count} يوم عمل.',
      other: 'أيام العمل التي فيها نقل بند حتى الآن: {count} يوم عمل.',
    }),
    help: 'كل شريط يوم عمل: ما في كل عمود من أعمدة اللوحة في نهايته، والمنجز في أسفله. والجزء الذي يتّسع عمل يتراكم في ذلك العمود.',
    part: '{column} {count}',
    listRow: '{day}: {parts}',
    partsJoin: '، ',
    today: 'اليوم',
    textEquivalent: 'في آخر {weeks}، ما في كل عمود في نهاية كل يوم عمل. وفي آخر يوم: {parts}.',
  },

  age: {
    // The quotation marks come with the name, inside its own direction, so an English name that wraps keeps them at its ends.
    title: 'البند {name} قيد التنفيذ منذ {days}، وهو الأطول.',
    none: 'لا شيء قيد التنفيذ.',
    noneBody: 'تظهر البنود هنا، الأقدم أولًا، حين تنتقل إلى عمود قيد التنفيذ.',
    older: 'أقدم من أغلب البنود',
    line: 'استغرق إنجاز 85 من كل 100 بند {days} أو أقل.',
    lineLabel: '85 من كل 100: {days} أو أقل',
    noLine: plural({
      zero: 'يظهر خط 85 من كل 100 بند منجز بعد إنجاز عشرة بنود، ولم يُنجز أي بند بعد.',
      one: 'يظهر خط 85 من كل 100 بند منجز بعد إنجاز عشرة بنود. والمنجز حتى الآن: بند واحد.',
      two: 'يظهر خط 85 من كل 100 بند منجز بعد إنجاز عشرة بنود. والمنجز حتى الآن: بندان.',
      few: 'يظهر خط 85 من كل 100 بند منجز بعد إنجاز عشرة بنود. والمنجز حتى الآن: {count} بنود.',
      many: 'يظهر خط 85 من كل 100 بند منجز بعد إنجاز عشرة بنود. والمنجز حتى الآن: {count} بندًا.',
      other: 'يظهر خط 85 من كل 100 بند منجز بعد إنجاز عشرة بنود. والمنجز حتى الآن: {count} بند.',
    }),
    help: 'كل شريط بند قيد التنفيذ: أيام العمل منذ دخوله التنفيذ أول مرة. والأشرطة بنود، لا أشخاص.',
    listRow: '{name}: {days}، {column}',
  },

  forecast: {
    tooEarly: 'من السابق لأوانه التوقّع: يُقاس ما يُنجز أسبوعيًا بعد أربعة أسابيع فيها بنود منجزة.',
    weeksSoFar: plural({
      zero: 'لا أسبوع من آخر ستة فيه بند منجز بعد.',
      one: 'الأسابيع التي فيها بنود منجزة من آخر ستة حتى الآن: أسبوع واحد.',
      two: 'الأسابيع التي فيها بنود منجزة من آخر ستة حتى الآن: أسبوعان.',
      few: 'الأسابيع التي فيها بنود منجزة من آخر ستة حتى الآن: {count} أسابيع.',
      many: 'الأسابيع التي فيها بنود منجزة من آخر ستة حتى الآن: {count} أسبوعًا.',
      other: 'الأسابيع التي فيها بنود منجزة من آخر ستة حتى الآن: {count} أسبوع.',
    }),
    method: {
      perWeek: 'المنجز أسبوعيًا: {average}.',
      perWeekBody: 'متوسط البنود المنجزة في كل أسبوع من آخر ستة أسابيع: {list}.',
      left: 'المتبقي: {left}.',
      leftBody: 'البنود التي لم تُنجَز في «{release}» وفي الإصدارات التي قبله.',
      atPace: 'وبهذه الوتيرة',
      atPaceBody: 'تحتاج البنود المتبقية، {left}، إلى {weeks} من بداية الأسبوع القادم، فيُتوقَّع إنجاز الإصدار بحلول {likely}. وكان موعده المخطَّط {planned}.',
      closing: 'ولا يبيّن أيٌّ من الموعدين مدى احتماله. وإذا أُضيف عمل إلى الإصدار تغيّر الموعد.',
    },
    releaseLine: 'الإصدارات: يُتوقَّع إنجاز «{release}» بحلول {likely} بمتوسط ما أُنجز أسبوعيًا في آخر ستة أسابيع، {average}.',
    rule: {
      heading: 'العمل في تدفّق مستمر.',
      body: 'لا يُتوقَّع المَعلَم الذي يسلّمه إصدارٌ قبل اليوم الذي تُنجز فيه البنود المتبقية من الإصدار، مع بنود الإصدارات التي قبله، بمتوسط ما أُنجز أسبوعيًا في آخر ستة أسابيع، بدءًا من الأسبوع التالي.',
    },
  },

  commitments: { since: 'قيد التنفيذ منذ {date}' },

  standup: {
    asked: 'تُطرح الوقفة اليومية على كل من لديه بند قيد التنفيذ.',
    nobody: 'لا أحد لديه بند قيد التنفيذ، فلا وقفة يومية اليوم.',
  },

  retrospective: {
    name: 'وقفة التحسين {number}',
    heading: 'وقفات التحسين',
    time: 'حان وقت وقفة التحسين',
    due: 'مضت أربعة أسابيع منذ {date}.',
    start: 'بدء وقفة تحسين',
    started: 'بدأت وقفة التحسين {number}.',
    none: 'لا وقفة تحسين بعد. تُعرض كل أربعة أسابيع من البداية، ويمكن لقائد الفريق بدء واحدة في أي وقت.',
    held: 'عُقدت في {date}',
  },

  convert: {
    action: 'تحويل',
    title: 'التحويل إلى «{approach}»',
    intro: 'يغيّر التحويل طريقة حفظ صفوف الخطة، لا ما تحويه. ولا يُحذف شيء.',
    to: 'التحويل إلى',
    notOffered: 'من «{from}» يُحوَّل المشروع إلى: {targets}.',
    phases: {
      label: 'المراحل التي تُنفَّذ في دورات',
      help: 'تصبح كل مرحلة منها كتلة دورات تغطي مواعيدها، وتصبح صفوفها بنودًا في قائمة العمل.',
      none: 'اختر مرحلة واحدة على الأقل.',
    },
    sprintWeeks: 'مدة الدورة',
    preview: 'ما يتغيّر',
    previewFor: 'ما يتغيّر في «{phase}»',
    atTheTop: 'في أعلى الجدول الزمني',
    change: {
      item: 'إلى قائمة العمل',
      itemInSprint: 'إلى قائمة العمل، في الدورة {number}',
      epic: 'محور يضم ما تحته',
      phaseInSprints: 'بالدورات: {sprints}',
      milestoneOut: 'خارج مرحلته، بعدها مباشرة',
      milestoneBack: 'إلى داخل مرحلته من جديد',
      task: 'مهمة مدتها {days}، لا تبدأ قبل {date}',
      taskPlain: 'مهمة مدتها {days}',
      taskUnscheduled: 'مهمة مدتها {days}، تحت «لم تُجدوَل بعد»',
      phase: 'مرحلة',
      phaseDays: 'مرحلة مدتها {days}',
      leavesSprint: 'خارج الدورة، على اللوحة',
      toSprint: 'إلى الدورة {number}',
    },
    sprintsAdded: plural({
      one: 'تُضاف دورة واحدة: {list}.',
      two: 'تُضاف دورتان: {list}.',
      few: 'تُضاف {count} دورات: {list}.',
      many: 'تُضاف {count} دورة: {list}.',
      other: 'تُضاف {count} دورة: {list}.',
    }),
    sprintSpan: 'الدورة {number}، {dates}',
    sprintFromToday: 'تمتد الدورة {number} {dates}، بدءًا من اليوم، وتضم البنود قيد التنفيذ.',
    closes: 'تُغلق الدورة {number} اليوم، كما تُغلق في آخر أيامها.',
    ends: 'تنتهي الدورة {number} قبل أن تبدأ.',
    milestonesStay: plural({
      one: 'يبقى مَعلَم واحد في مكانه أعلى الجدول الزمني.',
      two: 'يبقى مَعلَمان في مكانهما أعلى الجدول الزمني.',
      few: 'تبقى {count} معالم في أماكنها أعلى الجدول الزمني.',
      many: 'يبقى {count} مَعلَمًا في أماكنها أعلى الجدول الزمني.',
      other: 'يبقى {count} مَعلَم في أماكنها أعلى الجدول الزمني.',
    }),
    stayInBacklog: plural({
      one: 'يبقى بند واحد في قائمة العمل كما هو، لأنه ليس قيد التنفيذ.',
      two: 'يبقى بندان في قائمة العمل كما هما، لأنهما ليسا قيد التنفيذ.',
      few: 'تبقى {count} بنود في قائمة العمل كما هي، لأنها ليست قيد التنفيذ.',
      many: 'يبقى {count} بندًا في قائمة العمل كما هي، لأنها ليست قيد التنفيذ.',
      other: 'يبقى {count} بند في قائمة العمل كما هي، لأنها ليست قيد التنفيذ.',
    }),
    unscheduled: 'تنتظر البنود التي لم تدخل أي دورة تحت مرحلة جديدة، «لم تُجدوَل بعد»، ليُخطَّط لها.',
    unscheduledName: 'لم تُجدوَل بعد',
    endedReason: 'تغيّرت طريقة العمل إلى «{approach}».',
    summary: plural({
      zero: 'لا يتغيّر أي صف في الخطة.',
      one: 'يتغيّر صف واحد في الخطة، ولا يُحذف شيء.',
      two: 'يتغيّر صفان في الخطة، ولا يُحذف شيء.',
      few: 'تتغيّر {count} صفوف في الخطة، ولا يُحذف شيء.',
      many: 'يتغيّر {count} صفًا في الخطة، ولا يُحذف شيء.',
      other: 'يتغيّر {count} صف في الخطة، ولا يُحذف شيء.',
    }),
    keeps: 'تبقى الأسماء والأشخاص والتعليقات والملفات والتقديرات والسجل والروابط وقيود السجلات والقرارات وحالات القبول والمستندات ومواعيد العقد كما هي.',
    status: 'وتتغيّر معه طريقة تحديد الحالة: تُطبَّق في القراءة التالية قاعدة «{approach}».',
    noUndo: 'لا يُتراجع عن التحويل بنقرة واحدة، والعودة تحويل آخر.',
    confirm: 'تحويل',
    done: 'حُوِّل المشروع إلى «{approach}».',
    projectManagerOnly: 'التحويل لمدير المشروع وحده.',
    errors: {
      conversionNotOffered: 'هذا التحويل غير متاح من طريقة العمل الحالية.',
      notAPhase: 'المرحلة التي تُنفَّذ في دورات صف في أعلى الجدول الزمني ليس مَعلَمًا.',
      noPhase: 'اختر مرحلة واحدة على الأقل.',
      changedElsewhere: 'تغيّرت الخطة أثناء اطّلاعك عليها. افتح المعاينة من جديد.',
    },
    history: {
      heading: 'التحويلات',
      line: 'من «{from}» إلى «{to}» · {date} · {name}',
      rows: plural({ one: 'تغيّر صف واحد', two: 'تغيّر صفان', few: 'تغيّرت {count} صفوف', many: 'تغيّر {count} صفًا', other: 'تغيّر {count} صف' }),
      added: plural({ one: 'أُضيفت دورة واحدة', two: 'أُضيفت دورتان', few: 'أُضيفت {count} دورات', many: 'أُضيفت {count} دورة', other: 'أُضيفت {count} دورة' }),
      ended: plural({ one: 'انتهت دورة واحدة', two: 'انتهت دورتان', few: 'انتهت {count} دورات', many: 'انتهت {count} دورة', other: 'انتهت {count} دورة' }),
      converted: 'حُوِّل · {date} · {name}',
      none: 'لم يُحوَّل المشروع بعد.',
    },
  },

  records: {
    heading: 'من فترة العمل في دورات',
    intro: 'محفوظة كما كانت، للقراءة فقط. لا يتغيّر هنا شيء.',
    introOne: 'الدورة محفوظة كما كانت، للقراءة فقط. لا يتغيّر هنا شيء.',
    readOnly: 'للقراءة فقط',
    sprint: 'الدورة {number} · {dates}',
    done: 'المنجز: {done} من {planned}',
    doneOnly: 'المنجز: {done}',
    cancelled: 'انتهت: {reason}',
    notStarted: 'لم تبدأ',
    notStartedConverted: 'لم تبدأ: تغيّرت طريقة العمل إلى «{approach}» في {date}.',
    notStartedReason: 'لم تبدأ: {reason}',
    endedConverted: 'انتهت: تغيّرت طريقة العمل إلى «{approach}» في {date}.',
    goal: 'الهدف',
    items: 'البنود',
    itemDone: 'أُنجز',
    itemNotDone: 'لم يُنجز',
    review: 'سُجّلت المراجعة',
    retrospective: 'سُجّلت وقفة التحسين',
    noReview: 'لا مراجعة مسجّلة',
    noRetrospective: 'لا وقفة تحسين مسجّلة',
    answers: 'قُبل: {accepted}، وأُعيد: {returned}',
    feedback: 'الملاحظات',
    notes: { helped: 'ما ساعدنا', held_back: 'ما أعاقنا', try: 'ما سنجرّبه' },
    open: 'فتح سجلات الدورة {number}',
  },
};
