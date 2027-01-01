import type { Plural } from '../format';
import type { handEn } from './handEn';

const plural = (p: Plural): Plural => p;

/** The thing in hand on Today, and what was done, in Arabic. A count of one or two stands in its noun, so no figure stands beside those. */
export const handAr: typeof handEn = {
  more: 'و{count} غيرها',
  moreTasks: plural({ one: 'ومهمة أخرى', two: 'ومهمتان أخريان', few: 'و{count} مهام أخرى', many: 'و{count} مهمة أخرى', other: 'و{count} مهمة أخرى' }),
  by: 'بحلول {date}',
  today: 'اليوم',
  bring: 'عرضه أولًا',
  kind: {
    decision: 'قرار',
    request: 'طلب تغيير',
    will_miss: 'لن تنتهي في موعدها',
    delivery: 'تسليم ما زال بلا رد',
    sponsor: 'بانتظار رد الراعي',
    accepted: 'مقبول، وما زال مفتوحًا في الجدول الزمني',
    risk: 'الخطر {label}، للمراجعة من جديد',
    issue: 'المشكلة {label}',
    dependency: 'الاعتمادية {label}',
  },
  done: {
    title: 'ما أنجزته اليوم',
    more: plural({ one: 'وآخر قبله', two: 'واثنان قبله', other: 'و{count} قبله' }),
    notNow: 'ليس هذا الأسبوع: {what}',
    notToday: 'ليس اليوم: {what}',
    marked: 'سُجّل تحققه: {name}',
    kept: 'محفوظ مع العقد',
    answered: plural({ one: 'وصل رد {names}', two: 'وصل الرد من {names}', other: 'وصل الرد من {names}' }),
    short: { questions: 'أسئلة {name}', questionsClient: 'أسئلة العميل', unassigned: 'مهام لا يعمل عليها أحد', unlinked: 'معالم لا عمل قبلها', past_contract: 'مواعيد العقد التي تتجاوزها الخطة', replan: 'المهام المخططة قبل اليوم', late: 'المهام التي فات موعدها' },
  },
  questions: { of: plural({ one: 'سؤال واحد\n{for}', two: 'سؤالان\n{for}', few: 'أسئلة\n{for}', many: 'سؤالًا\n{for}', other: 'سؤال\n{for}' }), named: 'إلى {name}', client: 'إلى العميل' },
  replan: {
    planned: plural({ one: 'مهمة واحدة ما زالت\nمخططة قبل اليوم', two: 'مهمتان ما زالتا\nمخططتين قبل اليوم', few: 'مهام ما زالت\nمخططة قبل اليوم', other: 'مهمة ما زالت\nمخططة قبل اليوم' }),
    people: 'أيام جديدة لكل من {names}',
    peopleMore: plural({ one: '{names} وشخص آخر', two: '{names} وشخصين آخرين', few: '{names} و{count} آخرين', other: '{names} و{count} غيرهم' }),
    see: 'عرض ما سيتغيّر',
  },
  decision: {
    left: plural({ one: 'يوم واحد متبقٍّ\nلقرارك', two: 'يومان متبقيان\nلقرارك', few: 'أيام متبقية\nلقرارك', many: 'يومًا متبقيًا\nلقرارك', other: 'يوم متبقٍّ\nلقرارك' }),
    dueToday: 'قرار مطلوب\nمنك اليوم',
    toMake: 'قرار مطلوب منك',
    decide: 'اتخاذ القرار',
    page: 'فتح صفحته',
    asked: 'من سُئلوا قبله: {names}',
    first: 'الاختيار مطلوب أولًا',
    whyFirst: 'السبب مطلوب أولًا',
    decided: 'القرار: {option}',
    choosing: 'اعتماد: {option}',
    why: 'السبب في سطر واحد',
    readers: plural({ one: 'القرار وسببه يطّلع عليهما {names} وإدارة المشروع.', other: 'القرار وسببه يطّلع عليهما {names} وإدارة المشروع.' }),
    managersOnly: 'لا يطّلع على القرار وسببه إلا إدارة المشروع.',
  },
  newDay: { choose: 'تحديد اليوم', first: 'اختيار اليوم مطلوب أولًا', to: 'تحديد {date}', another: 'تحديد يوم آخر' },
  entry: {
    goesOn: { issue: 'ما زالت مفتوحة', dependency: 'لم تصل بعد' },
    given: 'وصلت إليهم',
    ended: { happened: 'وقع بالفعل: {name}', closed: 'أُغلق: {name}', resolved: 'حُلّت: {name}', met: 'جرى تسليمها: {name}', given: 'وصلت إليهم: {name}' },
    next: { risk: 'ما زال مرجّحًا، والمراجعة التالية في {date}: {name}', issue: 'ما زالت مفتوحة، والمراجعة التالية في {date}: {name}', dependency: 'مطلوبة بحلول {date}: {name}' },
  },
  request: { from: 'من {name}، في {date}', came: 'ورد في {date}', by: 'الرد مطلوب بحلول {date}: {name}' },
  delivery: {
    silent: 'لم يصل رد من {party} بعد',
    said: { accepted: 'قُبل: {name}', defects: 'طُلبت تعديلات: {name}', counted: 'عُدّ مقبولًا: {name}' },
    drafted: '{said}. وصيغ طلب دفعته.',
  },
  next: {
    name: 'التالي في العقد',
    left: plural({ one: 'يوم واحد متبقٍّ، {date}', two: 'يومان متبقيان، {date}', few: 'أيام متبقية، {date}', many: 'يومًا متبقيًا، {date}', other: 'يوم متبقٍّ، {date}' }),
    today: 'موعده اليوم، {date}',
  },
  calm: {
    contract: { until: plural({ one: 'يوم واحد حتى الموعد التالي في العقد', two: 'يومان حتى الموعد التالي في العقد', few: 'أيام حتى الموعد التالي في العقد', many: 'يومًا حتى الموعد التالي في العقد', other: 'يوم حتى الموعد التالي في العقد' }), today: 'الموعد التالي في العقد اليوم' },
    yours: { until: plural({ one: 'يوم واحد حتى موعدك التالي', two: 'يومان حتى موعدك التالي', few: 'أيام حتى موعدك التالي', many: 'يومًا حتى موعدك التالي', other: 'يوم حتى موعدك التالي' }), today: 'موعدك التالي اليوم' },
    next: { until: plural({ one: 'يوم واحد حتى الموعد التالي', two: 'يومان حتى الموعد التالي', few: 'أيام حتى الموعد التالي', many: 'يومًا حتى الموعد التالي', other: 'يوم حتى الموعد التالي' }), today: 'الموعد التالي اليوم' },
    basis: 'في العقد',
    contractDay: '{date}، العقد',
    said: 'من {first} إلى {last}، واليوم {today}: {dates}.',
    dated: '{name}، {date}',
  },
  accepted: { named: 'قُبل: {name}', has: 'وصل إلى {party}', acceptedHas: 'قُبل، ووصل إلى {party}' },
};
