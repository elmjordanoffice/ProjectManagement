/**
 * What Plan's own page says (docs/spaces-and-registers.md section 3.1): when go-live lands and on what that rests, what the
 * changes tried would do, and the one thing to know about each page the plan rests on. The dates come from the forecast and the
 * Schedule; this only says them, each with its basis.
 */
import { formatNumber, interpolate, pluralise, type Locale, type Plural } from './format';
import { finishAr } from './messages/finishAr';
import { finishEn } from './messages/finishEn';
import { isolateName, joinList } from './names';
import { landedLateness, slipDay, slipDue, slipMoved, slipSum, type SlipDue, type SlipReader } from './slipWords';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    head: {
      pace: 'At the pace so far, go-live lands on {date}',
      plan: 'If the rest goes to plan, go-live lands on {date}',
      asked: 'The contract asks for go-live on {date}',
      done: 'Live since {date}',
      doneNoDay: 'The project is live',
      delivered: 'Go-live is delivered and waits to be accepted',
      none: 'No go-live date yet',
      end: 'If the rest goes to plan, the work ends on {date}',
      plain: 'Plan',
      unlinked: finishEn.unlinked.title,
      tried: 'In the plan as it is, go-live lands on {date} at the pace so far',
    },
    line: {
      contract: 'The contract asks for {date}.',
      plan: 'If the rest goes to plan, it is {date}.',
      /** Beside the contract's date while no work leads to go-live: never go-live's own day. */
      workEnds: finishEn.unlinked.ends,
      onPlan: 'It is the same day if the rest goes to plan.',
      noKey: 'No milestone carries a go-live date yet. It is set on the Schedule, on the milestone it belongs to.',
      noKeyReader: 'No milestone carries a go-live date yet.',
    },
    lead: {
      late: { pace: plural({ one: 'day late at the pace so far', other: 'days late at the pace so far' }), plan: plural({ one: 'day late if the rest goes to plan', other: 'days late if the rest goes to plan' }) },
      early: { pace: plural({ one: 'day early at the pace so far', other: 'days early at the pace so far' }), plan: plural({ one: 'day early if the rest goes to plan', other: 'days early if the rest goes to plan' }) },
      on: { pace: 'On the contract’s date at the pace so far', plan: 'On the contract’s date if the rest goes to plan' },
      after: plural({ one: 'day after its contract date', other: 'days after its contract date' }),
      before: plural({ one: 'day before its contract date', other: 'days before its contract date' }),
      met: 'On its contract date',
      firstFacts: 'The dates become a plan once you confirm them. The pace is measured after four weeks of work.',
      firstTasks: 'The dates of the contract are here. The work that reaches them is not on the Schedule yet.',
      /** No work leads to go-live, though there is some. */
      unlinked: finishEn.unlinked.until,
      /** The same, where a phase was linked to it. */
      phase: 'A phase is linked to it, and a link on a phase is ignored. Link a task in the phase instead.',
      firstNone: 'The plan starts from the contract. Add it, and its dates stand here.',
    },
    act: {
      try: 'Try a change',
      order: finishEn.unlinked.act,
      task: finishEn.unlinked.add,
      facts: 'Check the contract’s facts',
      schedule: 'Open the Schedule',
      contract: 'Add the contract',
    },
    asList: 'Show as a list',
    sums: 'How this is worked out',
    after: 'After go-live',
    changes: {
      title: 'Changes tried',
      hint: 'Choose one to see the line bend. Nothing in the plan changes.',
      ideas: 'What a change would do',
      ideasHint: 'Nothing is tried yet. Choose one of these to see the line bend. Nothing in the plan changes.',
      open: 'Open in What if…',
      openAll: 'Open What if…',
      openThis: 'Open {name} in What if…',
      tryThis: 'Try this in What if…',
      fewer: { by: '{n} fewer', what: plural({ one: 'lands after its due date', other: 'land after their due dates' }) },
      more: { by: '{n} more', what: plural({ one: 'lands after its due date', other: 'land after their due dates' }) },
      stale: 'Worked out on {date}. The plan has changed since.',
      missed: { less: plural({ one: '1 fewer contract date is missed', other: '{count} fewer contract dates are missed' }), more: plural({ one: '1 more contract date is missed', other: '{count} more contract dates are missed' }) },
      back: plural({ one: '1 commitment is back on its date', other: '{count} commitments are back on their dates' }),
      moved: plural({ one: '1 task gets other dates', other: '{count} tasks get other dates' }),
      deferred: '{names} needs a change request',
    },
    rests: {
      title: 'What the plan rests on',
      noGaps: 'No gaps',
      noGapsIn: 'No gaps in the plan',
      gaps: plural({ one: '1 gap', other: '{count} gaps' }),
      gapsIn: plural({ one: '1 gap in the plan', other: '{count} gaps in the plan' }),
      drafts: plural({ one: '1 draft to confirm', other: '{count} drafts to confirm' }),
      changes: plural({ one: '1 proposed change', other: '{count} proposed changes' }),
      /** What a page holds, while it has nothing else to say. */
      holds: { scope: 'Deliverables, changes and benefits', plans: 'The charter and its plans' },
    },
    facts: {
      toCheck: plural({ one: '1 fact to check', other: '{count} facts to check' }),
      toDate: plural({ one: '1 date to set', other: '{count} dates to set' }),
      toSettle: plural({ one: '1 point to settle', other: '{count} points to settle' }),
      requests: plural({ one: '1 client request to check', other: '{count} client requests to check' }),
      criteria: plural({ one: '1 deliverable without acceptance criteria', other: '{count} deliverables without acceptance criteria' }),
      unwritten: plural({ one: '1 plan not written yet', other: '{count} plans not written yet' }),
      unapproved: plural({ one: '1 plan not approved yet', other: '{count} plans not approved yet' }),
      readable: plural({ one: '1 plan you can read', other: '{count} plans you can read' }),
      noPlans: 'No plan approved yet',
      plansWait: 'The plans wait for the contract',
      plansApproved: 'Every plan is approved',
      newer: plural({ one: '1 plan has a newer draft', other: '{count} plans have a newer draft' }),
      missing: { one: '{name} is missing', two: '{names} are missing', many: plural({ one: '1 file it names is missing', other: '{count} files it names are missing' }) },
      noContract: 'No contract yet',
      read: 'The contract, read',
      files: plural({ one: '1 file', other: '{count} files' }),
      toRead: plural({ one: '1 file to read', other: '{count} files to read' }),
      tasks: { all: plural({ one: '1 task', other: '{count} tasks' }), done: '{n} done', late: plural({ one: '1 past its planned finish', other: '{count} past their planned finish' }) },
      noTasks: 'No tasks yet',
      backlog: plural({ one: '1 item in no sprint yet', other: '{count} items in no sprint yet' }),
      over: '{sum} over, at the cost so far',
      spent: '{sum} spent so far',
      noBudget: 'No budget yet',
      noCosts: 'No costs yet',
      unreached: plural({ one: 'No message planned for 1 party', other: 'No message planned for {count} parties' }),
      shut: plural({ one: '1 person can’t sign in yet', other: '{count} people can’t sign in yet' }),
      tooMuch: plural({ one: '1 person has too much planned', other: '{count} people have too much planned' }),
      alone: 'Only you so far',
      team: { people: plural({ one: '1 person', other: '{count} people' }), parties: plural({ one: 'in 1 party', other: 'in {count} parties' }) },
      attention: plural({ one: '{n} of 1 needs attention', other: '{n} of {count} need attention' }),
      open: plural({ one: '1 open', other: '{count} open' }),
      toConfirm: plural({ one: '1 draft to confirm', other: '{count} drafts to confirm' }),
      ways: { all: plural({ one: '1 way to fail', other: '{count} ways to fail' }), asked: plural({ one: '1 way', other: '{count} ways' }), none: 'none answered', open: '{n} not answered yet', done: 'all answered', one: 'not answered yet', oneDone: 'answered', two: { none: 'none answered', open: '1 not answered yet', done: 'both answered' } },
      notRehearsed: 'Not rehearsed yet',
      pastDay: plural({ one: '1 decision past its day', other: '{count} decisions past their day' }),
      due: { one: '1 decision due on {date}', two: '2 decisions due, {dates}', many: '{n} decisions due, the next on {date}' },
      lookBack: plural({ one: '1 decision to look back on', other: '{count} decisions to look back on' }),
    },
  },
  ar: {
    head: {
      pace: 'بالوتيرة الحالية، موعد التشغيل {date}',
      plan: 'إذا سار باقي العمل وفق الخطة، فموعد التشغيل {date}',
      asked: 'موعد التشغيل في العقد {date}',
      done: 'بدأ التشغيل في {date}',
      doneNoDay: 'بدأ التشغيل',
      delivered: 'سُلِّم التشغيل وينتظر القبول',
      none: 'لا موعد للتشغيل بعد',
      end: 'إذا سار باقي العمل وفق الخطة، ينتهي العمل في {date}',
      plain: 'الخطة',
      unlinked: finishAr.unlinked.title,
      tried: 'في الخطة كما هي، موعد التشغيل بالوتيرة الحالية {date}',
    },
    line: {
      contract: 'موعده في العقد {date}.',
      plan: 'وإذا سار باقي العمل وفق الخطة، فموعده {date}.',
      workEnds: finishAr.unlinked.ends,
      onPlan: 'وهو اليوم نفسه إذا سار باقي العمل وفق الخطة.',
      noKey: 'لا يحمل أي مَعلَم موعد التشغيل بعد. يُحدَّد في الجدول الزمني، على المَعلَم الخاص به.',
      noKeyReader: 'لا يحمل أي مَعلَم موعد التشغيل بعد.',
    },
    lead: {
      late: {
        pace: plural({ zero: 'يوم تأخير بالوتيرة الحالية', one: 'يوم تأخير بالوتيرة الحالية', two: 'يوما تأخير بالوتيرة الحالية', few: 'أيام تأخير بالوتيرة الحالية', many: 'يومًا من التأخير بالوتيرة الحالية', other: 'يوم تأخير بالوتيرة الحالية' }),
        plan: plural({ zero: 'يوم تأخير إذا سار باقي العمل وفق الخطة', one: 'يوم تأخير إذا سار باقي العمل وفق الخطة', two: 'يوما تأخير إذا سار باقي العمل وفق الخطة', few: 'أيام تأخير إذا سار باقي العمل وفق الخطة', many: 'يومًا من التأخير إذا سار باقي العمل وفق الخطة', other: 'يوم تأخير إذا سار باقي العمل وفق الخطة' }),
      },
      early: {
        pace: plural({ zero: 'يوم قبل الموعد بالوتيرة الحالية', one: 'يوم قبل الموعد بالوتيرة الحالية', two: 'يومان قبل الموعد بالوتيرة الحالية', few: 'أيام قبل الموعد بالوتيرة الحالية', many: 'يومًا قبل الموعد بالوتيرة الحالية', other: 'يوم قبل الموعد بالوتيرة الحالية' }),
        plan: plural({ zero: 'يوم قبل الموعد إذا سار باقي العمل وفق الخطة', one: 'يوم قبل الموعد إذا سار باقي العمل وفق الخطة', two: 'يومان قبل الموعد إذا سار باقي العمل وفق الخطة', few: 'أيام قبل الموعد إذا سار باقي العمل وفق الخطة', many: 'يومًا قبل الموعد إذا سار باقي العمل وفق الخطة', other: 'يوم قبل الموعد إذا سار باقي العمل وفق الخطة' }),
      },
      on: { pace: 'في موعد العقد بالوتيرة الحالية', plan: 'في موعد العقد إذا سار باقي العمل وفق الخطة' },
      after: plural({ zero: 'يوم بعد موعده في العقد', one: 'يوم بعد موعده في العقد', two: 'يومان بعد موعده في العقد', few: 'أيام بعد موعده في العقد', many: 'يومًا بعد موعده في العقد', other: 'يوم بعد موعده في العقد' }),
      before: plural({ zero: 'يوم قبل موعده في العقد', one: 'يوم قبل موعده في العقد', two: 'يومان قبل موعده في العقد', few: 'أيام قبل موعده في العقد', many: 'يومًا قبل موعده في العقد', other: 'يوم قبل موعده في العقد' }),
      met: 'في موعده المحدد في العقد',
      firstFacts: 'تصبح هذه المواعيد خطة بعد تأكيدها. ولا تُقاس الوتيرة قبل مضيّ أربعة أسابيع عمل.',
      firstTasks: 'هذه مواعيد العقد، أما العمل الذي يوصل إليها فليس في الجدول الزمني بعد.',
      unlinked: finishAr.unlinked.until,
      phase: 'رُبطت به مرحلة، والربط بالمراحل لا يُحتسب. اربط به مهمة من المرحلة بدلًا منها.',
      firstNone: 'تبدأ الخطة من العقد. أضفه فتظهر مواعيده هنا.',
    },
    act: {
      try: 'تجربة تغيير',
      order: finishAr.unlinked.act,
      task: finishAr.unlinked.add,
      facts: 'مراجعة معلومات العقد',
      schedule: 'فتح الجدول الزمني',
      contract: 'إضافة العقد',
    },
    asList: 'عرضها كقائمة',
    sums: 'طريقة الحساب',
    after: 'بعد التشغيل',
    changes: {
      title: 'تغييرات سبقت تجربتها',
      hint: 'اختيار أحدها يحرّك الخط، ولا يتغيّر شيء في الخطة.',
      ideas: 'ما الذي يفعله تغيير واحد',
      ideasHint: 'لم يُجرَّب شيء بعد. اختيار أحد هذه التغييرات يحرّك الخط، ولا يتغيّر شيء في الخطة.',
      open: 'فتحه في «ماذا لو…»',
      openAll: 'فتح «ماذا لو…»',
      openThis: 'فتح {name} في «ماذا لو…»',
      tryThis: 'تجربته في «ماذا لو…»',
      fewer: {
        by: plural({ one: 'أقل بالتزام واحد', two: 'أقل بالتزامين', few: 'أقل بـ{count} التزامات', many: 'أقل بـ{count} التزامًا', other: 'أقل بـ{count} التزام' }),
        what: plural({ one: 'يتجاوز موعده', two: 'يتجاوزان موعديهما', other: 'تتجاوز مواعيدها' }),
      },
      more: {
        by: plural({ one: 'أكثر بالتزام واحد', two: 'أكثر بالتزامين', few: 'أكثر بـ{count} التزامات', many: 'أكثر بـ{count} التزامًا', other: 'أكثر بـ{count} التزام' }),
        what: plural({ one: 'يتجاوز موعده', two: 'يتجاوزان موعديهما', other: 'تتجاوز مواعيدها' }),
      },
      stale: 'حُسب في {date}، وتغيّرت الخطة بعده.',
      missed: {
        less: plural({ one: 'يقل ما يفوت من مواعيد العقد بموعد واحد', two: 'يقل ما يفوت من مواعيد العقد بموعدين', few: 'يقل ما يفوت من مواعيد العقد بـ{count} مواعيد', many: 'يقل ما يفوت من مواعيد العقد بـ{count} موعدًا', other: 'يقل ما يفوت من مواعيد العقد بـ{count} موعد' }),
        more: plural({ one: 'يزيد ما يفوت من مواعيد العقد بموعد واحد', two: 'يزيد ما يفوت من مواعيد العقد بموعدين', few: 'يزيد ما يفوت من مواعيد العقد بـ{count} مواعيد', many: 'يزيد ما يفوت من مواعيد العقد بـ{count} موعدًا', other: 'يزيد ما يفوت من مواعيد العقد بـ{count} موعد' }),
      },
      back: plural({ one: 'يعود التزام واحد إلى موعده', two: 'يعود التزامان إلى موعديهما', few: 'تعود {count} التزامات إلى مواعيدها', many: 'يعود {count} التزامًا إلى مواعيدها', other: 'يعود {count} التزام إلى مواعيدها' }),
      moved: plural({ one: 'تتغيّر مواعيد مهمة واحدة', two: 'تتغيّر مواعيد مهمتين', few: 'تتغيّر مواعيد {count} مهام', many: 'تتغيّر مواعيد {count} مهمة', other: 'تتغيّر مواعيد {count} مهمة' }),
      deferred: 'يحتاج {names} إلى طلب تغيير',
    },
    rests: {
      title: 'ما تقوم عليه الخطة',
      noGaps: 'لا فجوات',
      noGapsIn: 'لا فجوات في الخطة',
      gaps: plural({ one: 'فجوة واحدة', two: 'فجوتان', few: '{count} فجوات', many: '{count} فجوة', other: '{count} فجوة' }),
      gapsIn: plural({ one: 'فجوة واحدة في الخطة', two: 'فجوتان في الخطة', few: '{count} فجوات في الخطة', many: '{count} فجوة في الخطة', other: '{count} فجوة في الخطة' }),
      drafts: plural({ one: 'مسودة للتأكيد', two: 'مسودتان للتأكيد', few: '{count} مسودات للتأكيد', many: '{count} مسودة للتأكيد', other: '{count} مسودة للتأكيد' }),
      changes: plural({ one: 'تغيير مقترح', two: 'تغييران مقترحان', few: '{count} تغييرات مقترحة', many: '{count} تغييرًا مقترحًا', other: '{count} تغيير مقترح' }),
      holds: { scope: 'المُخرَجات والتغييرات والمنافع', plans: 'ميثاق المشروع وخططه' },
    },
    facts: {
      toCheck: plural({ one: 'معلومة واحدة بانتظار المراجعة', two: 'معلومتان بانتظار المراجعة', few: '{count} معلومات بانتظار المراجعة', many: '{count} معلومة بانتظار المراجعة', other: '{count} معلومة بانتظار المراجعة' }),
      toDate: plural({ one: 'موعد واحد ينتظر التحديد', two: 'موعدان ينتظران التحديد', few: '{count} مواعيد تنتظر التحديد', many: '{count} موعدًا ينتظر التحديد', other: '{count} موعد ينتظر التحديد' }),
      toSettle: plural({ one: 'نقطة واحدة تحتاج إلى حسم', two: 'نقطتان تحتاجان إلى حسم', few: '{count} نقاط تحتاج إلى حسم', many: '{count} نقطة تحتاج إلى حسم', other: '{count} نقطة تحتاج إلى حسم' }),
      requests: plural({ one: 'طلب واحد من العميل للنظر فيه', two: 'طلبان من العميل للنظر فيهما', few: '{count} طلبات من العميل للنظر فيها', many: '{count} طلبًا من العميل للنظر فيها', other: '{count} طلب من العميل للنظر فيها' }),
      criteria: plural({ one: 'مُخرَج واحد بلا معايير قبول', two: 'مُخرَجان بلا معايير قبول', few: '{count} مُخرَجات بلا معايير قبول', many: '{count} مُخرَجًا بلا معايير قبول', other: '{count} مُخرَج بلا معايير قبول' }),
      unwritten: plural({ one: 'خطة واحدة لم تُكتب بعد', two: 'خطتان لم تُكتبا بعد', few: '{count} خطط لم تُكتب بعد', many: '{count} خطة لم تُكتب بعد', other: '{count} خطة لم تُكتب بعد' }),
      unapproved: plural({ one: 'خطة واحدة لم تُعتمد بعد', two: 'خطتان لم تُعتمدا بعد', few: '{count} خطط لم تُعتمد بعد', many: '{count} خطة لم تُعتمد بعد', other: '{count} خطة لم تُعتمد بعد' }),
      readable: plural({ one: 'خطة واحدة متاحة للقراءة', two: 'خطتان متاحتان للقراءة', few: '{count} خطط متاحة للقراءة', many: '{count} خطة متاحة للقراءة', other: '{count} خطة متاحة للقراءة' }),
      noPlans: 'لم تُعتمد أي خطة بعد',
      plansWait: 'تنتظر الخطط قراءة العقد',
      plansApproved: 'الخطط كلها معتمدة',
      newer: plural({ one: 'خطة واحدة لها مسودة أحدث', two: 'خطتان لهما مسودة أحدث', few: '{count} خطط لها مسودة أحدث', many: '{count} خطة لها مسودة أحدث', other: '{count} خطة لها مسودة أحدث' }),
      missing: { one: '{name} مفقود', two: '{names} مفقودان', many: plural({ one: 'ملف واحد يذكره العقد مفقود', two: 'ملفان يذكرهما العقد مفقودان', few: '{count} ملفات يذكرها العقد مفقودة', many: '{count} ملفًا يذكرها العقد مفقودة', other: '{count} ملف يذكرها العقد مفقودة' }) },
      noContract: 'لا عقد بعد',
      read: 'العقد، وقد قُرئ',
      files: plural({ one: 'ملف واحد', two: 'ملفان', few: '{count} ملفات', many: '{count} ملفًا', other: '{count} ملف' }),
      toRead: plural({ one: 'ملف واحد بانتظار القراءة', two: 'ملفان بانتظار القراءة', few: '{count} ملفات بانتظار القراءة', many: '{count} ملفًا بانتظار القراءة', other: '{count} ملف بانتظار القراءة' }),
      tasks: { all: plural({ one: 'مهمة واحدة', two: 'مهمتان', few: '{count} مهام', many: '{count} مهمة', other: '{count} مهمة' }), done: 'أُنجزت {n}', late: plural({ one: 'واحدة تجاوزت موعد انتهائها المخطط', two: 'اثنتان تجاوزتا موعد انتهائهما المخطط', other: '{count} تجاوزت موعد انتهائها المخطط' }) },
      noTasks: 'لا مهام بعد',
      backlog: plural({ one: 'بند واحد ليس في أي دورة بعد', two: 'بندان ليسا في أي دورة بعد', few: '{count} بنود ليست في أي دورة بعد', many: '{count} بندًا ليس في أي دورة بعد', other: '{count} بند ليس في أي دورة بعد' }),
      over: 'تجاوز {sum} بمعدل الإنفاق الحالي',
      spent: 'أُنفق {sum} حتى الآن',
      noBudget: 'لا ميزانية بعد',
      noCosts: 'لا تكاليف بعد',
      unreached: plural({ one: 'لا رسالة مخططة لطرف واحد', two: 'لا رسالة مخططة لطرفين', few: 'لا رسالة مخططة لـ{count} أطراف', many: 'لا رسالة مخططة لـ{count} طرفًا', other: 'لا رسالة مخططة لـ{count} طرف' }),
      shut: plural({ one: 'شخص واحد لا يمكنه الدخول بعد', two: 'شخصان لا يمكنهما الدخول بعد', few: '{count} أشخاص لا يمكنهم الدخول بعد', many: '{count} شخصًا لا يمكنهم الدخول بعد', other: '{count} شخص لا يمكنهم الدخول بعد' }),
      tooMuch: plural({ one: 'شخص واحد بعمل يفوق أيام الأسبوع', two: 'شخصان بعمل يفوق أيام الأسبوع', few: '{count} أشخاص بعمل يفوق أيام الأسبوع', many: '{count} شخصًا بعمل يفوق أيام الأسبوع', other: '{count} شخص بعمل يفوق أيام الأسبوع' }),
      alone: 'لا أحد غيرك بعد',
      team: { people: plural({ one: 'شخص واحد', two: 'شخصان', few: '{count} أشخاص', many: '{count} شخصًا', other: '{count} شخص' }), parties: plural({ one: 'في طرف واحد', two: 'في طرفين', few: 'في {count} أطراف', many: 'في {count} طرفًا', other: 'في {count} طرف' }) },
      attention: plural({ one: '{n} من 1 بحاجة إلى انتباه', other: '{n} من {count} بحاجة إلى انتباه' }),
      open: plural({ one: 'بند واحد مفتوح', two: 'بندان مفتوحان', few: '{count} بنود مفتوحة', many: '{count} بندًا مفتوحًا', other: '{count} بند مفتوح' }),
      toConfirm: plural({ one: 'مسودة للتأكيد', two: 'مسودتان للتأكيد', few: '{count} مسودات للتأكيد', many: '{count} مسودة للتأكيد', other: '{count} مسودة للتأكيد' }),
      ways: { all: plural({ one: 'طريقة واحدة للتعثّر', two: 'طريقتان للتعثّر', few: '{count} طرق للتعثّر', many: '{count} طريقة للتعثّر', other: '{count} طريقة للتعثّر' }), asked: plural({ one: 'طريقة واحدة', two: 'طريقتان', few: '{count} طرق', many: '{count} طريقة', other: '{count} طريقة' }), none: 'لم يُجب عن أي منها', open: 'بقي منها {n} بلا إجابة', done: 'أُجيب عنها كلها', one: 'لم يُجب عنها بعد', oneDone: 'أُجيب عنها', two: { none: 'لم يُجب عنهما', open: 'بقيت إحداهما بلا إجابة', done: 'أُجيب عنهما' } },
      notRehearsed: 'لم يُجرَ تمرين بعد',
      pastDay: plural({ one: 'قرار واحد فات موعده', two: 'قراران فات موعدهما', few: '{count} قرارات فات موعدها', many: '{count} قرارًا فات موعدها', other: '{count} قرار فات موعدها' }),
      due: { one: 'قرار مطلوب في {date}', two: 'قراران مطلوبان في {dates}', many: '{n} قرارات مطلوبة، أقربها في {date}' },
      lookBack: plural({ one: 'قرار واحد حان النظر في نتيجته', two: 'قراران حان النظر في نتيجتيهما', few: '{count} قرارات حان النظر في نتائجها', many: '{count} قرارًا حان النظر في نتائجها', other: '{count} قرار حان النظر في نتائجها' }),
    },
  },
} as const satisfies Record<Locale, unknown>;

/** Where go-live stands, as the page's title says it. A date is never without what it rests on. */
export type PlanHead =
  | { is: 'pace' | 'plan'; on: string; /** A change is being tried, and this is the plan as it is. */ tried?: boolean }
  | { is: 'asked' | 'done' | 'end'; on: string }
  /** No work leads to go-live yet: the contract's date stands under it, and the day the open work ends, if there is any. */
  | { is: 'unlinked'; workEnds: string | null }
  | { is: 'doneNoDay' | 'delivered' | 'none' | 'plain' };

/** What a page of Plan has to say for itself (apps/app/src/planHome/facts.ts). */
export type PlanFactForWords =
  | { is: 'toCheck' | 'toDate' | 'toSettle' | 'requests' | 'criteria' | 'backlog' | 'unreached' | 'shut' | 'tooMuch' | 'open' | 'toConfirm' | 'lookBack' | 'pastDay' | 'files' | 'toRead' | 'readable' | 'unwritten' | 'unapproved' | 'newer'; n: number }
  | { is: 'missing'; names: readonly string[] }
  | { is: 'noContract' | 'read' | 'noTasks' | 'noBudget' | 'noCosts' | 'notRehearsed' | 'alone' | 'noPlans' | 'plansWait' | 'plansApproved' }
  | { is: 'tasks'; all: number; done: number; late: number }
  | { is: 'over' | 'spent'; minor: string; digits: number; currency: string }
  | { is: 'team'; people: number; parties: number }
  | { is: 'attention'; n: number; of: number }
  | { is: 'ways'; n: number; open: number }
  | { is: 'due'; on: readonly string[] };

export function planHomeWords(locale: Locale, today: string) {
  const w = words[locale];
  const at: SlipReader = { locale, today };
  const day = (on: string) => slipDay(at, on);
  const count = (n: number) => formatNumber(locale, n);
  const plenty = (p: Plural, n: number, params: Record<string, string> = {}) => pluralise(locale, p, n, params);
  const comma = locale === 'ar' ? '، ' : ', ';
  const then = locale === 'ar' ? '، و' : ', ';

  /** "15 and 24 March": two days of one month name it once. */
  const pairOfDays = (a: string, b: string): string => {
    const [first, second] = [day(a), day(b)];
    if (a.slice(0, 7) !== b.slice(0, 7)) return joinList(locale, [first, second]);
    const number = first.split('\u00a0')[0]!;
    return locale === 'ar' ? `${number} و${second}` : `${number} and ${second}`;
  };

  /** `asked`: it stands beside the question it answers, "How could it fail?", and doesn't say that again. */
  const fact = (f: PlanFactForWords, asked = false): string => {
    const of = w.facts;
    switch (f.is) {
      case 'missing': {
        const names = f.names.map((name) => isolateName(locale, name));
        if (names.length > 2) return plenty(of.missing.many, names.length);
        return names.length === 2 ? interpolate(of.missing.two, { names: joinList(locale, names) }) : interpolate(of.missing.one, { name: names[0]! });
      }
      case 'tasks': {
        const all = plenty(of.tasks.all, f.all);
        const done = f.done ? interpolate(of.tasks.done, { n: count(f.done) }) : null;
        const late = f.late ? plenty(of.tasks.late, f.late) : null;
        // Arabic opens what is said of them with a colon, and joins the second to the first.
        return locale === 'ar' ? [all, [done, late].filter(Boolean).join(then)].filter(Boolean).join(': ') : [all, done, late].filter(Boolean).join(comma);
      }
      case 'over':
      case 'spent':
        return interpolate(of[f.is], { sum: slipSum(locale, f.minor, f.digits, f.currency) });
      case 'team':
        return `${plenty(of.team.people, f.people)} ${plenty(of.team.parties, f.parties)}`;
      case 'attention':
        return plenty(of.attention, f.of, { n: count(f.n) });
      case 'ways': {
        const all = plenty(asked ? of.ways.asked : of.ways.all, f.n);
        const answered = f.n === 1 ? (f.open ? of.ways.one : of.ways.oneDone) : f.n === 2 ? of.ways.two[f.open === 2 ? 'none' : f.open ? 'open' : 'done'] : f.open === f.n ? of.ways.none : f.open ? interpolate(of.ways.open, { n: count(f.open) }) : of.ways.done;
        return locale === 'ar' && f.open === f.n ? `${all} ${answered}` : `${all}${comma}${answered}`;
      }
      case 'due':
        if (f.on.length === 1) return interpolate(of.due.one, { date: day(f.on[0]!) });
        if (f.on.length === 2 && f.on[0] !== f.on[1]) return interpolate(of.due.two, { dates: pairOfDays(f.on[0]!, f.on[1]!) });
        return interpolate(of.due.many, { n: count(f.on.length), date: day(f.on[0]!) });
      case 'noContract':
      case 'read':
      case 'noTasks':
      case 'noBudget':
      case 'noCosts':
      case 'notRehearsed':
      case 'alone':
      case 'noPlans':
      case 'plansWait':
      case 'plansApproved':
        return of[f.is];
      default:
        return plenty(of[f.is], f.n);
    }
  };

  return {
    ...w,
    at,
    day,
    title: (head: PlanHead): string => ('on' in head ? interpolate(w.head[head.is === 'pace' && head.tried ? 'tried' : head.is], { date: day(head.on) }) : w.head[head.is]),
    /** Under the title: the contract's date, then what go-live is if the rest goes to plan, where the title says the pace. `days`: how late that is as well, where nothing else on the page says it. */
    under: ({ due, plan, title, days = false }: { due: SlipDue | null; plan: string | null; title: PlanHead; days?: boolean }): string => {
      const said = 'on' in title ? title.on : null;
      return [due && title.is !== 'asked' ? interpolate(w.line.contract, { date: slipDue(at, due) }) : null, title.is === 'unlinked' && title.workEnds ? interpolate(w.line.workEnds, { date: day(title.workEnds) }) : null, title.is === 'pace' && plan ? (plan === said ? w.line.onPlan : interpolate(w.line.plan, { date: [day(plan), days && due ? landedLateness(locale, plan, due) : null].filter(Boolean).join(comma) })) : null].filter(Boolean).join(' ');
    },
    /** How go-live stands to the contract: how many days, and the words they begin. On its very day there is no number. */
    against: (days: number, basis: 'pace' | 'plan'): { figure?: string; words: string } => (days === 0 ? { words: w.lead.on[basis] } : { figure: count(Math.abs(days)), words: plenty(w.lead[days > 0 ? 'late' : 'early'][basis], Math.abs(days)) }),
    wentLive: (days: number | null): { figure?: string; words: string } | null => (days === null ? null : days === 0 ? { words: w.lead.met } : { figure: count(Math.abs(days)), words: plenty(w.lead[days > 0 ? 'after' : 'before'], Math.abs(days)) }),
    /** What a change moves while go-live stays. */
    moves: (beside: { is: 'lands'; days: number; name: string } | { is: 'late'; fewer: number }): { by: string; what: string } => {
      if (beside.is === 'lands') return { by: slipMoved(locale, beside.days)!, what: beside.name };
      const n = Math.abs(beside.fewer);
      const { by, what } = w.changes[beside.fewer > 0 ? 'fewer' : 'more'];
      return { by: typeof by === 'string' ? interpolate(by, { n: count(n) }) : plenty(by, n), what: plenty(what, n) };
    },
    /** What else the chosen change does, one short sentence after another. Null where the table beside it says it all. */
    does: (of: { missed: number; back: number; moved: number; deferred: readonly string[] }): string | null => {
      const said = [
        of.missed ? plenty(w.changes.missed[of.missed < 0 ? 'less' : 'more'], Math.abs(of.missed)) : null,
        of.back ? plenty(w.changes.back, of.back) : null,
        of.moved ? plenty(w.changes.moved, of.moved) : null,
        of.deferred.length ? interpolate(w.changes.deferred, { names: joinList(locale, of.deferred.map((name) => isolateName(locale, name))) }) : null,
      ].filter(Boolean);
      return said.length ? `${said.join('. ')}.` : null;
    },
    openThis: (name: string) => interpolate(w.changes.openThis, { name: isolateName(locale, name) }),
    staleSince: (on: string) => interpolate(w.changes.stale, { date: day(on) }),
    fact,
    /** `alone`: under no heading that says what they are gaps in. */
    gaps: (n: number, alone = false) => (n ? plenty(w.rests[alone ? 'gapsIn' : 'gaps'], n) : w.rests[alone ? 'noGapsIn' : 'noGaps']),
    drafts: (n: number) => plenty(w.rests.drafts, n),
    proposals: (n: number) => plenty(w.rests.changes, n),
  };
}

export type PlanHomeWords = ReturnType<typeof planHomeWords>;
