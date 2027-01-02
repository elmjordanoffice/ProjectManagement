import type { Plural } from '../format';
import type { agileEn } from './agileEn';

const plural = (p: Plural): Plural => p;

/**
 * العمل في دورات (docs/delivery-and-agile.md sections 6 to 13 and 17), in Arabic, with exactly the
 * shape of `agileEn.ts`. A sprint is «دورة»; estimates are «نقاط», the one place besides the second
 * opinion the word is used. Counts take the plural forms of packages/i18n: a phrase as a subject
 * («يوما عمل»), and after a preposition or as an object («من أصل بندين»). No line guesses anyone's
 * gender: a line about a person puts the name after a noun or uses the passive.
 */
export const agileAr: typeof agileEn = {
  phrases: {
    items: plural({ one: 'بند واحد', two: 'بندان', few: '{count} بنود', many: '{count} بندًا', other: '{count} بند' }),
    workItems: plural({ one: 'بند عمل واحد', two: 'بندا عمل', few: '{count} بنود عمل', many: '{count} بند عمل', other: '{count} بند عمل' }),
    workItemsOf: plural({ one: 'بند عمل واحد', two: 'بندَي عمل', few: '{count} بنود عمل', many: '{count} بند عمل', other: '{count} بند عمل' }),
    points: plural({ one: 'نقطة واحدة', two: 'نقطتان', few: '{count} نقاط', many: '{count} نقطة', other: '{count} نقطة' }),
    sprints: plural({ one: 'دورة واحدة', two: 'دورتان', few: '{count} دورات', many: '{count} دورة', other: '{count} دورة' }),
    stories: plural({ one: 'قصة واحدة', two: 'قصتان', few: '{count} قصص', many: '{count} قصة', other: '{count} قصة' }),
    bugs: plural({ one: 'عطل واحد', two: 'عطلان', few: '{count} أعطال', many: '{count} عطلًا', other: '{count} عطل' }),
    releases: plural({ one: 'إصدار واحد', two: 'إصداران', few: '{count} إصدارات', many: '{count} إصدارًا', other: '{count} إصدار' }),
    answers: plural({ one: 'إجابة واحدة', two: 'إجابتان', few: '{count} إجابات', many: '{count} إجابة', other: '{count} إجابة' }),
    itemsOf: plural({ one: 'بند واحد', two: 'بندين', few: '{count} بنود', many: '{count} بندًا', other: '{count} بند' }),
    pointsOf: plural({ one: 'نقطة واحدة', two: 'نقطتين', few: '{count} نقاط', many: '{count} نقطة', other: '{count} نقطة' }),
    sprintsOf: plural({ one: 'دورة واحدة', two: 'دورتين', few: '{count} دورات', many: '{count} دورة', other: '{count} دورة' }),
    answersOf: plural({ one: 'إجابة واحدة', two: 'إجابتين', few: '{count} إجابات', many: '{count} إجابة', other: '{count} إجابة' }),
    workingDays: plural({ one: 'يوم عمل واحد', two: 'يوما عمل', few: '{count} أيام عمل', many: '{count} يوم عمل', other: '{count} يوم عمل' }),
    weeks: plural({ one: 'أسبوع واحد', two: 'أسبوعان', few: '{count} أسابيع', many: '{count} أسبوعًا', other: '{count} أسبوع' }),
  },
  kinds: { epic: 'محور', story: 'قصة', bug: 'عطل', task: 'مهمة' },
  pages: { backlog: 'قائمة العمل', sprint: 'الدورة', flow: 'التدفّق' },
  backlogViews: { epics: 'المحاور', releases: 'الإصدارات' },

  backlog: {
    question: 'ما التالي، وكم تبقّى؟',
    doneOf: 'أُنجز {done} من {scope}',
    afterDue: 'يُرجَّح بعد موعده',
    countedInItems: plural({
      one: 'بالعدد: بند واحد بلا تقدير.',
      two: 'بالعدد: بندان بلا تقدير.',
      few: 'بالعدد: {count} بنود بلا تقدير.',
      many: 'بالعدد: {count} بندًا بلا تقدير.',
      other: 'بالعدد: {count} بند بلا تقدير.',
    }),
  },

  settings: {
    estimatesPoints: 'نقاط',
    estimatesItems: 'عدّ البنود',
    productOwnerLine: 'ترتيب قائمة العمل وقبول العمل المنجز.',
    teamLeadLine: 'إدارة الدورات واللوحة ولقاءات الفريق.',
    teamLeadLineFlow: 'إدارة اللوحة ولقاءات الفريق.',
    clientTakesPart: 'يشارك العميل',
    ourSideOnly: 'من جانبنا فقط',
  },

  sprint: {
    name: 'الدورة {number}',
    question: 'هل تكتمل الدورة؟',
  },

  burndown: {
    title: {
      running: 'المتبقي {left}، وأمام الدورة {days}.',
      lastDay: 'المتبقي {left} في آخر أيام الدورة.',
      nothingLeft: 'أُنجزت كل بنود الدورة، وأمامها {days}.',
      pastEnd: 'انتهت الدورة {number} في {date}، والمتبقي {left}.',
      closed: 'أُغلقت الدورة {number} وقد أُنجز {done} من {scope}.',
    },
    onTheWay: {
      points: plural({
        one: 'أُضيفت {added} في أثناء الدورة',
        two: 'أُضيفت {added} في أثناء الدورة',
        few: 'أُضيفت {added} في أثناء الدورة',
        many: 'أُضيفت {added} في أثناء الدورة',
        other: 'أُضيفت {added} في أثناء الدورة',
      }),
      items: plural({
        one: 'أُضيف {added} في أثناء الدورة',
        two: 'أُضيف {added} في أثناء الدورة',
        few: 'أُضيفت {added} في أثناء الدورة',
        many: 'أُضيف {added} في أثناء الدورة',
        other: 'أُضيف {added} في أثناء الدورة',
      }),
    },
    notStarted: 'يبدأ الرسم حين تبدأ الدورة.',
    noItems: 'لا بند في هذه الدورة بعد.',
    added: '+{amount} بعد البدء · {date}',
    late: 'بعد الموعد',
    textStart: 'الدورة {number}: بدأت بـ{start}',
    textAdded: 'ما أُضيف في {date}: {added}',
    textLeft: 'المتبقي في {today}: {left}',
    textDays: 'وأمامها {days}',
    textJoin: '؛ ',
  },

  velocity: {
    title: 'أنجزت آخر ثلاث دورات {a} و{b} و{c}، بمتوسط {average}.',
    tooFew: plural({
      one: 'أُغلقت دورة واحدة. ويحتاج المتوسط إلى ثلاث.',
      two: 'أُغلقت دورتان. ويحتاج المتوسط إلى ثلاث.',
      few: 'أُغلقت {count} دورات. ويحتاج المتوسط إلى ثلاث.',
      many: 'أُغلقت {count} دورة. ويحتاج المتوسط إلى ثلاث.',
      other: 'أُغلقت {count} دورة. ويحتاج المتوسط إلى ثلاث.',
    }),
    none: 'لم تُغلَق أي دورة بعد.',
    average: 'متوسط آخر ثلاث: {average}',
  },

  release: {
    name: 'الإصدار {number}',
    title: {
      before: 'يُتوقَّع إنجاز «{release}» بحلول {likely} بالوتيرة الحالية، قبل موعده {due}.',
      on: 'يُتوقَّع إنجاز «{release}» بحلول {likely} بالوتيرة الحالية، وهو موعده.',
      after: 'يُتوقَّع إنجاز «{release}» بحلول {likely} بالوتيرة الحالية، بعد موعده {due}.',
      noMilestone: 'يُتوقَّع إنجاز «{release}» بحلول {likely} بالوتيرة الحالية.',
      tooEarly: 'من السابق لأوانه التوقّع: يُقاس المنجز في كل دورة بعد إغلاق ثلاث دورات.',
      nothingDone: 'لم تُنجز آخر ثلاث دورات شيئًا، لذا لا يُعطى موعد.',
      delivered: 'سُلِّم «{release}» في {date}.',
    },
    together: {
      before: 'بالوتيرة الحالية، يُتوقَّع إنجاز «{release}» بحلول {likely}، قبل موعده',
      on: 'بالوتيرة الحالية، يُتوقَّع إنجاز «{release}» بحلول {likely}، وهو موعده',
      after: 'بالوتيرة الحالية، يُتوقَّع إنجاز «{release}» بحلول {likely}، بعد موعده',
      noMilestone: 'بالوتيرة الحالية، يُتوقَّع إنجاز «{release}» بحلول {likely}',
      next: 'و«{release}» بحلول {likely}',
      nextAfter: 'و«{release}» بحلول {likely}، بعد موعده',
      join: '؛ ',
      end: '.',
      allDelivered: 'سُلِّمت الإصدارات كلها.',
    },
    under: 'أُنجز {done} من {scope}. وكان موعده المخطَّط {planned}.',
    markDelivered: 'تسجيل تسليم الإصدار {number}',
    left: {
      notDone: plural({ one: 'بند عمل واحد لم يكتمل', two: 'بندا عمل لم يكتملا', few: '{count} بنود عمل لم تكتمل', many: '{count} بند عمل لم يكتمل', other: '{count} بند عمل لم يكتمل' }),
      waiting: plural({
        one: 'بند عمل واحد ينتظر مالك المنتج',
        two: 'بندا عمل ينتظران مالك المنتج',
        few: '{count} بنود عمل تنتظر مالك المنتج',
        many: '{count} بند عمل ينتظر مالك المنتج',
        other: '{count} بند عمل ينتظر مالك المنتج',
      }),
      alsoWaiting: plural({
        one: 'بند واحد ينتظر مالك المنتج',
        two: 'بندان ينتظران مالك المنتج',
        few: '{count} بنود تنتظر مالك المنتج',
        many: '{count} بندًا ينتظر مالك المنتج',
        other: '{count} بند ينتظر مالك المنتج',
      }),
      both: '{notDone}، و{waiting}.',
      one: '{part}.',
    },
    method: {
      title: 'كيف يُحسب هذا التوقّع',
      points: {
        perSprint: 'المنجز في كل دورة: {average}.',
        perSprintBody: 'متوسط النقاط التي أُنجزت في آخر ثلاث دورات: {list}.',
        left: 'المتبقي: {left}.',
        leftBody: 'النقاط التي لم تُنجَز في «{release}» وفي الإصدارات التي قبله.',
        atPace: 'وبهذه الوتيرة',
        atPaceBody: 'يحتاج ما بقي من النقاط، وهو {left}، إلى {sprints} بعد الدورة الحالية، فيُتوقَّع إنجاز الإصدار بحلول {likely}. وكان موعده المخطَّط {planned}.',
        closing: 'ولا يبيّن أيٌّ من الموعدين مدى احتماله. والنقاط تقديرات الفريق نفسه، وإذا أُضيف عمل إلى الإصدار تغيّر الموعد.',
      },
      items: {
        perSprint: 'المنجز في كل دورة: {average}.',
        perSprintBody: 'متوسط بنود العمل التي أُنجزت في آخر ثلاث دورات: {list}.',
        left: 'المتبقي: {left}.',
        leftBody: 'بنود العمل التي لم تُنجَز في «{release}» وفي الإصدارات التي قبله.',
        atPace: 'وبهذه الوتيرة',
        atPaceBody: 'يحتاج ما بقي من بنود العمل، وهو {left}، إلى {sprints} بعد الدورة الحالية، فيُتوقَّع إنجاز الإصدار بحلول {likely}. وكان موعده المخطَّط {planned}.',
        closing: 'ولا يبيّن أيٌّ من الموعدين مدى احتماله. وتُعدّ بنود العمل لأن بعضها بلا تقدير، وإذا أُضيف عمل إلى الإصدار تغيّر الموعد.',
      },
      listJoin: '، ',
      listLast: ' و',
    },
  },

  board: {
    columns: { to_do: 'المطلوب', in_progress: 'قيد التنفيذ', in_review: 'قيد المراجعة', done: 'المنجز' },
    returnedBy: 'أُعيد · {name}: {reason}',
    recordedAcceptance: 'قُبل · {name}، بتسجيل {recorder}',
  },

  standup: {
    card: 'وقفتك اليومية لهذا اليوم',
    itemsDone: 'أُنجزت بنودك في هذه الدورة.',
    summary: {
      noneIn: plural({
        one: 'لم تصل الإجابة بعد.',
        two: 'لم تصل بعد أي إجابة من أصل إجابتين.',
        few: 'لم تصل بعد أي إجابة من أصل {count} إجابات.',
        many: 'لم تصل بعد أي إجابة من أصل {count} إجابة.',
        other: 'لم تصل بعد أي إجابة من أصل {count} إجابة.',
      }),
      someIn: 'وصلت {answered} من أصل {asked}.',
      toCome: plural({
        one: 'لم تصل بعد: إجابة واحدة.',
        two: 'لم تصل بعد: إجابتان.',
        few: 'لم تصل بعد: {count} إجابات.',
        many: 'لم تصل بعد: {count} إجابة.',
        other: 'لم تصل بعد: {count} إجابة.',
      }),
      allIn: plural({
        one: 'وصلت الإجابات كلها: إجابة واحدة.',
        two: 'وصلت الإجابات كلها: إجابتان.',
        few: 'وصلت الإجابات كلها: {count} إجابات.',
        many: 'وصلت الإجابات كلها: {count} إجابة.',
        other: 'وصلت الإجابات كلها: {count} إجابة.',
      }),
      stuck: plural({ one: 'متعثّر: بند واحد.', two: 'متعثّر: بندان.', few: 'متعثّر: {count} بنود.', many: 'متعثّر: {count} بندًا.', other: 'متعثّر: {count} بند.' }),
      nothingStuck: 'لا شيء متعثّر.',
      notRunning: 'تُعقد الوقفة اليومية أثناء الدورة.',
    },
  },

  review: {
    heldOn: 'عُقدت في',
    tookPart: 'المشاركون',
    whatWasDone: 'ما أُنجز',
    answers: 'إجابات مالك المنتج',
    feedback: 'الملاحظات',
    next: 'ما التالي',
    accept: 'قبول',
    return: 'إعادة',
    toBacklog: 'إضافة إلى قائمة العمل',
    requestFrom: 'طلب من {party}',
    evidence: { said_in_review: 'في مراجعة الدورة', email: 'بالبريد الإلكتروني', letter: 'بخطاب' },
    answered: 'الدورة {number}: أُنجز {done} من {scope}، وقُبل {accepted}، وأُعيد {returned}.',
    noneReturned: 'الدورة {number}: أُنجز {done} من {scope}، وقُبل {accepted}.',
    noneAnswered: 'الدورة {number}: أُنجز {done} من {scope}، ولم يُجب مالك المنتج بعد.',
  },

  retro: {
    lists: { helped: 'ما ساعدنا', held_back: 'ما أعاقنا', try: 'ما سنجرّبه' },
    yours: 'ملاحظتك',
    makeLesson: 'تحويلها إلى درس',
    lastTries: 'تجارب المرة الماضية',
    tryStates: { done: 'منجز', not_done: 'لم يُنجز بعد', not_made: 'لم تُحوَّل إلى مهمة بعد' },
  },

  acceptance: {
    waiting: plural({
      one: 'بانتظار قبولك: بند واحد.',
      two: 'بانتظار قبولك: بندان.',
      few: 'بانتظار قبولك: {count} بنود.',
      many: 'بانتظار قبولك: {count} بندًا.',
      other: 'بانتظار قبولك: {count} بند.',
    }),
  },

  moments: {
    cards: {
      chooseApproach: 'اختر طريقة العمل.',
      standup: 'وقفتك اليومية لهذا اليوم.',
      planSprint: 'خطّط للدورة {number}، التي تبدأ في {date}.',
      startSprint: 'ابدأ الدورة {number}، المخطَّط لها من {date}.',
      reviewAndRetrospective: 'تنتهي الدورة {number} في {date}: سجّل مراجعتها ووقفة التحسين.',
      closeSprint: 'أغلق الدورة {number}.',
    },
    warnings: {
      planning: plural({
        one: 'بند واحد من البنود الأولى بلا تقدير',
        two: 'بندان من البنود الأولى بلا تقدير',
        few: '{count} بنود من البنود الأولى بلا تقدير',
        many: '{count} بندًا من البنود الأولى بلا تقدير',
        other: '{count} بند من البنود الأولى بلا تقدير',
      }),
      review: 'المتبقي {left}',
      release: 'لم يُنجز بعد {left}',
    },
  },

  status: {
    rule: {
      heading: 'العمل في دورات.',
      points: 'لا يُتوقَّع المَعلَم الذي يسلّمه إصدارٌ قبل اليوم الذي تُنجز فيه النقاط المتبقية من الإصدار، مع نقاط الإصدارات التي قبله، بمتوسط ما أُنجز في آخر ثلاث دورات، بدءًا من الدورة التالية. وتمتد المرحلة التي تُنفَّذ في دورات حتى ذلك اليوم على الأقل، وينتقل معها العمل الذي يليها.',
    },
    releaseLine: 'الإصدارات: يُتوقَّع إنجاز «{release}» بحلول {likely} بمتوسط آخر ثلاث دورات، {average}.',
    tooEarly: {
      releases: 'يُقاس المنجز في كل دورة بعد إغلاق ثلاث دورات.',
      releasesFlow: 'يُقاس ما يُنجز أسبوعيًا بعد أربعة أسابيع فيها بنود منجزة.',
      pace: 'تُقاس وتيرة العمل خطوة بخطوة حين يحين موعد ما يكفي منه.',
    },
  },

  reports: {
    blocks: { sprints: 'الدورات', releases: 'الإصدارات', velocity: 'المنجز في كل دورة' },
  },

  since: {
    sprintStarted: 'بدأت الدورة {number}.',
    sprintStartedGoal: 'بدأت الدورة {number}. الهدف: {goal}',
    sprintClosed: 'أُغلقت الدورة {number} وقد أُنجز {done} من {scope}.',
    itemAccepted: 'قُبل: «{item}».',
    itemReturned: 'أُعيد: «{item}». {reason}',
    addedAfterStart: plural({
      one: 'أُضيف إلى الدورة {number} بعد بدايتها: بند واحد.',
      two: 'أُضيف إلى الدورة {number} بعد بدايتها: بندان.',
      few: 'أُضيف إلى الدورة {number} بعد بدايتها: {count} بنود.',
      many: 'أُضيف إلى الدورة {number} بعد بدايتها: {count} بندًا.',
      other: 'أُضيف إلى الدورة {number} بعد بدايتها: {count} بند.',
    }),
    releaseDelivered: 'سُلِّم «{release}».',
    releaseAccepted: 'قُبل «{release}».',
    releaseLikelyLate: 'يُتوقَّع الآن إنجاز «{release}» بحلول {likely} بالوتيرة الحالية، بعد موعد مَعلَمه {due}.',
    clientReordered: plural({
      one: 'أُعيد ترتيب بند مشارَك واحد.',
      two: 'أُعيد ترتيب بندين مشارَكين.',
      few: 'أُعيد ترتيب {count} بنود مشارَكة.',
      many: 'أُعيد ترتيب {count} بندًا مشارَكًا.',
      other: 'أُعيد ترتيب {count} بند مشارَك.',
    }),
    clientAsked: 'طلبُ شيءٍ جديد: {text}',
    requestAnswered: { in_scope: 'ما طلبته ضمن العقد: {text}', added: 'ما طلبته أصبح في قائمة العمل: {text}', change: 'ما طلبته عُومل بوصفه تغييرًا: {text}' },
    newlyShared: { item: 'مُشارَك معك الآن: «{name}».', epic: 'مُشارَك معك الآن: «{name}» وقصصه.', release: 'مُشارَك معك الآن: «{name}» وبنوده.' },
    itemStuck: 'متعثّر في الوقفة اليومية: «{item}».',
    ruleChanged: 'تغيّرت القاعدة التي تحدد الحالة.',
  },

  readiness: {
    keys: {
      productOwnerNamed: 'تسمية مالك المنتج',
      doneDefined: 'كيف يُحكم على الإنجاز',
      firstReleaseEstimated: 'تقدير الإصدار الأول',
      sprintsReviewed: 'مراجعة الدورات وتحسينها',
    },
    reasons: {
      product_owner_named: 'تسمّي طريقة العمل مالك المنتج.',
      product_owner_missing: 'لم يُسمَّ مالك المنتج بعد.',
      done_defined: plural({
        one: 'في تعريف الإنجاز سطر واحد.',
        two: 'في تعريف الإنجاز سطران.',
        few: 'في تعريف الإنجاز {count} أسطر.',
        many: 'في تعريف الإنجاز {count} سطرًا.',
        other: 'في تعريف الإنجاز {count} سطر.',
      }),
      done_empty: 'تعريف الإنجاز فارغ.',
      no_release: 'لا إصدار بعد.',
      release_unestimated: plural({
        one: 'بلا تقدير في «{release}»: بند واحد.',
        two: 'بلا تقدير في «{release}»: بندان.',
        few: 'بلا تقدير في «{release}»: {count} بنود.',
        many: 'بلا تقدير في «{release}»: {count} بندًا.',
        other: 'بلا تقدير في «{release}»: {count} بند.',
      }),
      release_estimated: 'كل بنود «{release}» مقدَّرة.',
      items_counted: 'يعدّ المشروع البنود، فلا حاجة إلى تقدير.',
      no_sprint_closed: 'لم تُغلَق أي دورة بعد.',
      sprints_unreviewed: plural({
        one: 'دورات مغلقة بلا مراجعة أو وقفة تحسين: دورة واحدة.',
        two: 'دورات مغلقة بلا مراجعة أو وقفة تحسين: دورتان.',
        few: 'دورات مغلقة بلا مراجعة أو وقفة تحسين: {count} دورات.',
        many: 'دورات مغلقة بلا مراجعة أو وقفة تحسين: {count} دورة.',
        other: 'دورات مغلقة بلا مراجعة أو وقفة تحسين: {count} دورة.',
      }),
      sprints_reviewed: plural({
        one: 'سُجّلت مراجعة الدورة المغلقة ووقفة تحسينها.',
        two: 'سُجّلت لكل دورة مغلقة مراجعتها ووقفة تحسينها: دورتان.',
        few: 'سُجّلت لكل دورة مغلقة مراجعتها ووقفة تحسينها: {count} دورات.',
        many: 'سُجّلت لكل دورة مغلقة مراجعتها ووقفة تحسينها: {count} دورة.',
        other: 'سُجّلت لكل دورة مغلقة مراجعتها ووقفة تحسينها: {count} دورة.',
      }),
      marked_not_applicable: 'عُلّم بأنه لا ينطبق على هذا المشروع.',
    },
  },
};
