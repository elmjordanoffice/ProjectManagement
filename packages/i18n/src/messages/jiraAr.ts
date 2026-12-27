import type { Plural } from '../format';
import type { jiraEn } from './jiraEn';

const plural = (p: Plural): Plural => p;

/**
 * الاستيراد من Jira (docs/delivery-and-agile.md section 16), in Arabic, with exactly the shape of
 * `jiraEn.ts`. An issue from Jira is an item, «بند», because «مشكلة» names an entry of the issue log
 * (docs/prd.md section 5). Counts take the plural forms of packages/i18n; no line addresses the reader
 * in a form that guesses their gender: a choice is a verbal noun, and what happens is said in the passive.
 */
export const jiraAr: typeof jiraEn = {
  menu: 'المزيد لقائمة العمل',
  open: 'استيراد من Jira',
  title: 'استيراد من Jira',
  body: 'يمكنك اختيار ملف مُصدَّر من Jira: «Export Excel CSV» بكل الحقول أو بالحقول الظاهرة، أو «Export XML». يُعرض ما فيه قبل أن يتغير أي شيء.',
  limits: 'حتى {size} ميغابايت و{max} بند. يقرأ «المدير» الملف ولا يتصل بـJira.',
  choose: 'اختيار ملف',
  chooseAnother: 'اختيار ملف آخر',
  reading: 'جارٍ قراءة الملف',
  errors: {
    tooLarge: 'حجم الملف أكبر من {size} ميغابايت. يمكن تصدير بنود أقل في كل مرة.',
    tooMany: 'في الملف أكثر من {max} بند. يمكن تصدير بنود أقل في كل مرة.',
    notJira: 'هذا الملف ليس تصديرًا من Jira. في بحث البنود في Jira، يُختار «Export Excel CSV» أو «Export XML».',
    unreadable: 'تعذّرت قراءة الملف. يمكن تصديره من Jira مرة أخرى واختيار الملف الجديد.',
    noIssues: 'لا بنود في الملف.',
    noSprintPhase: 'لا مرحلة تُنفَّذ في دورات بعد، فلا مكان في قائمة العمل لبنود Jira. يُعلَّم أولًا في الجدول الزمني أن مرحلةً تُنفَّذ في دورات.',
    failed: 'تعذّر إرسال الملف. يمكن التحقق من الاتصال والمحاولة مرة أخرى.',
  },
  foundIn: 'ما وُجد في {file}',
  issuesFound: '{issues}: {kinds}.',
  issues: plural({ one: 'بند واحد', two: 'بندان', few: '{count} بنود', many: '{count} بندًا', other: '{count} بند' }),
  kinds: {
    epics: plural({ one: 'محور واحد', two: 'محوران', few: '{count} محاور', many: '{count} محورًا', other: '{count} محور' }),
    stories: plural({ one: 'قصة واحدة', two: 'قصتان', few: '{count} قصص', many: '{count} قصة', other: '{count} قصة' }),
    bugs: plural({ one: 'عطل واحد', two: 'عطلان', few: '{count} أعطال', many: '{count} عطلًا', other: '{count} عطل' }),
    tasks: plural({ one: 'مهمة واحدة', two: 'مهمتان', few: '{count} مهام', many: '{count} مهمة', other: '{count} مهمة' }),
    subtasks: plural({ one: 'مهمة فرعية واحدة', two: 'مهمتان فرعيتان', few: '{count} مهام فرعية', many: '{count} مهمة فرعية', other: '{count} مهمة فرعية' }),
    others: plural({ one: 'بند واحد من نوع آخر', two: 'بندان من أنواع أخرى', few: '{count} بنود من أنواع أخرى', many: '{count} بندًا من أنواع أخرى', other: '{count} بند من أنواع أخرى' }),
  },
  where: 'تُضاف في آخر قائمة العمل، خارج الدورات، بترتيبها في Jira، في تغيير واحد يمكن التراجع عنه.',
  alreadyHere: plural({
    one: 'موجود هنا بالفعل: بند واحد.',
    two: 'موجود هنا بالفعل: بندان.',
    few: 'موجود هنا بالفعل: {count} بنود.',
    many: 'موجود هنا بالفعل: {count} بندًا.',
    other: 'موجود هنا بالفعل: {count} بند.',
  }),
  allHere: 'لا تُستورد التغييرات التي جرت في Jira بعد الاستيراد الأول.',
  skipped: plural({
    one: 'لا يُستورد صف واحد بلا مفتاح بند أو عنوان.',
    two: 'لا يُستورد صفان بلا مفتاح بند أو عنوان.',
    few: 'لا تُستورد {count} صفوف بلا مفتاح بند أو عنوان.',
    many: 'لا يُستورد {count} صفًا بلا مفتاح بند أو عنوان.',
    other: 'لا يُستورد {count} صف بلا مفتاح بند أو عنوان.',
  }),

  statusesTitle: 'الحالات',
  statusesLine: 'تذهب كل حالة إلى عمود اللوحة الذي يحمل اسمها. ويُختار عمود لكلٍّ من البقية قبل الاستيراد.',
  chooseColumn: 'اختيار عمود',
  columnFor: 'عمود «{status}»',

  sprintsTitle: 'الدورات في Jira',
  sprintsLine: 'يأتي كل بند خارج الدورات: يذكر التصدير أسماء الدورات لا تواريخها. ويحفظ كل بند في سجله الدورات التي كان فيها.',
  noSprints: 'لا يذكر الملف أي دورة.',

  versionsTitle: 'إصدارات Jira',
  versionsLine: 'يذهب كل إصدار من Jira إلى الإصدار الذي يحمل اسمه. ويُختار للبقية قبل الاستيراد.',
  chooseRelease: 'اختيار إصدار',
  releaseFor: 'الإصدار لـ«{version}»',
  createRelease: 'إنشاء إصدار',
  leaveWithout: 'دون إصدار',
  noVersions: 'لا يذكر الملف أي إصدار.',

  typesTitle: 'أنواع أخرى من البنود',
  typesLine: 'في Jira أنواع لا تعرفها قائمة العمل. يُستورد كلٌّ منها قصةً أو مهمة.',
  chooseKind: 'قصة أو مهمة',
  kindFor: 'نوع «{type}»',

  peopleTitle: 'الأشخاص',
  inTeam: 'في الفريق: {names}',
  notInTeam: 'خارج الفريق: {names}. تأتي البنود المسندة إلى هذه الأسماء دون مكلَّف.',
  noPeople: 'لا يكلّف الملف أحدًا.',

  itemsTitle: 'أول البنود',
  moreItems: plural({ one: 'وبند آخر', two: 'وبندان آخران', few: 'و{count} بنود أخرى', many: 'و{count} بندًا آخر', other: 'و{count} بند آخر' }),

  dueTitle: 'مواعيد الاستحقاق',
  dueSwitch: 'اعتماد مواعيد Jira مواعيد نهائية',
  dueLine: 'موعد الاستحقاق في Jira ليس موعدًا في العقد، والموعد النهائي يحدد استحقاق الالتزام.',
  dueCount: plural({
    one: 'لبند واحد موعد استحقاق.',
    two: 'لبندين موعد استحقاق.',
    few: 'لـ{count} بنود موعد استحقاق.',
    many: 'لـ{count} بندًا موعد استحقاق.',
    other: 'لـ{count} بند موعد استحقاق.',
  }),
  dueNone: 'لا موعد استحقاق لأي بند.',

  leftOutTitle: 'ما لا يُستورد',
  leftOut: plural({ one: 'لا تُستورد: {parts}.', other: 'لا تُستورد: {parts}.' }),
  nothingLeftOut: 'يُستورد كل ما في الملف.',
  leftOutParts: {
    comments: plural({ one: 'تعليق واحد', two: 'تعليقان', few: '{count} تعليقات', many: '{count} تعليقًا', other: '{count} تعليق' }),
    attachments: plural({ one: 'مرفق واحد', two: 'مرفقان', few: '{count} مرفقات', many: '{count} مرفقًا', other: '{count} مرفق' }),
    labels: plural({ one: 'وسم واحد', two: 'وسمان', few: '{count} وسوم', many: '{count} وسمًا', other: '{count} وسم' }),
    components: plural({ one: 'مكوّن واحد', two: 'مكوّنان', few: '{count} مكوّنات', many: '{count} مكوّنًا', other: '{count} مكوّن' }),
    priorities: plural({ one: 'أولوية واحدة', two: 'أولويتان', few: '{count} أولويات', many: '{count} أولوية', other: '{count} أولوية' }),
    timeTracking: plural({ one: 'تتبّع الوقت لبند واحد', two: 'تتبّع الوقت لبندين', few: 'تتبّع الوقت لـ{count} بنود', many: 'تتبّع الوقت لـ{count} بندًا', other: 'تتبّع الوقت لـ{count} بند' }),
    watchers: plural({ one: 'متابِع واحد', two: 'متابِعان', few: '{count} متابِعين', many: '{count} متابِعًا', other: '{count} متابِع' }),
  },
  leftOutWhy: 'لا يسجّل «المدير» الوقت، ولا يعرف كتّاب التعليقات لينسبها إليهم.',
  estimates: 'لا تُستورد هذه التقديرات، لأنها ليست بين 0 و100 بمنزلة عشرية واحدة أو ليست على بند: {list}.',
  otherLinks: plural({
    one: 'لا يُستورد رابط واحد من نوع «{type}»: يُستورد «Blocks» وحده.',
    two: 'لا يُستورد رابطان من نوع «{type}»: يُستورد «Blocks» وحده.',
    few: 'لا تُستورد {count} روابط من نوع «{type}»: يُستورد «Blocks» وحده.',
    many: 'لا يُستورد {count} رابطًا من نوع «{type}»: يُستورد «Blocks» وحده.',
    other: 'لا يُستورد {count} رابط من نوع «{type}»: يُستورد «Blocks» وحده.',
  }),
  linksMissing: plural({
    one: 'لا يُستورد رابط واحد إلى بند ليس في الملف.',
    two: 'لا يُستورد رابطان إلى بنود ليست في الملف.',
    few: 'لا تُستورد {count} روابط إلى بنود ليست في الملف.',
    many: 'لا يُستورد {count} رابطًا إلى بنود ليست في الملف.',
    other: 'لا يُستورد {count} رابط إلى بنود ليست في الملف.',
  }),
  linksEpics: plural({
    one: 'لا يُستورد رابط واحد من محور أو إليه: يتبع المحور بنوده.',
    two: 'لا يُستورد رابطان من محور أو إليه: يتبع المحور بنوده.',
    few: 'لا تُستورد {count} روابط من محور أو إليه: يتبع المحور بنوده.',
    many: 'لا يُستورد {count} رابطًا من محور أو إليه: يتبع المحور بنوده.',
    other: 'لا يُستورد {count} رابط من محور أو إليه: يتبع المحور بنوده.',
  }),
  linksLooping: plural({
    one: 'لا يُستورد رابط واحد كان سيصنع حلقة.',
    two: 'لا يُستورد رابطان كانا سيصنعان حلقة.',
    few: 'لا تُستورد {count} روابط كانت ستصنع حلقة.',
    many: 'لا يُستورد {count} رابطًا كانت ستصنع حلقة.',
    other: 'لا يُستورد {count} رابط كانت ستصنع حلقة.',
  }),
  parentsMissing: plural({
    one: 'يذكر بند واحد أصلًا أو محورًا ليس في الملف، فيأتي دونه.',
    two: 'يذكر بندان أصلًا أو محورًا ليس في الملف، فيأتيان دونه.',
    few: 'تذكر {count} بنود أصولًا أو محاور ليست في الملف، فتأتي دونها.',
    many: 'يذكر {count} بندًا أصولًا أو محاور ليست في الملف، فتأتي دونها.',
    other: 'يذكر {count} بند أصولًا أو محاور ليست في الملف، فتأتي دونها.',
  }),
  moreVersions: plural({
    one: 'لبند واحد أكثر من إصدار في Jira: يُعتمد الأول.',
    two: 'لبندين أكثر من إصدار في Jira: يُعتمد الأول.',
    few: 'لـ{count} بنود أكثر من إصدار في Jira: يُعتمد الأول.',
    many: 'لـ{count} بندًا أكثر من إصدار في Jira: يُعتمد الأول.',
    other: 'لـ{count} بند أكثر من إصدار في Jira: يُعتمد الأول.',
  }),
  delivered: plural({
    one: 'سُلِّم «{release}»، فلا يدخله بند واحد لم يُنجز، ويأتي دون إصدار.',
    two: 'سُلِّم «{release}»، فلا يدخله بندان لم يُنجزا، ويأتيان دون إصدار.',
    few: 'سُلِّم «{release}»، فلا تدخله {count} بنود لم تُنجز، وتأتي دون إصدار.',
    many: 'سُلِّم «{release}»، فلا يدخله {count} بندًا لم تُنجز، وتأتي دون إصدار.',
    other: 'سُلِّم «{release}»، فلا يدخله {count} بند لم تُنجز، وتأتي دون إصدار.',
  }),
  unreadableDates: plural({
    one: 'تعذّرت قراءة تاريخ واحد: «{example}». يأتي بنده دونه.',
    two: 'تعذّرت قراءة تاريخين، منهما «{example}». تأتي بنودهما دونهما.',
    few: 'تعذّرت قراءة {count} تواريخ، منها «{example}». تأتي بنودها دونها.',
    many: 'تعذّرت قراءة {count} تاريخًا، منها «{example}». تأتي بنودها دونها.',
    other: 'تعذّرت قراءة {count} تاريخ، منها «{example}». تأتي بنودها دونها.',
  }),

  import: plural({ one: 'استيراد بند واحد', two: 'استيراد بندين', few: 'استيراد {count} بنود', many: 'استيراد {count} بندًا', other: 'استيراد {count} بند' }),
  chooseFirst: 'قبل الاستيراد يلزم اختيار عمود لكل حالة، وإصدار لكل إصدار من Jira، و«قصة» أو «مهمة» لكل نوع آخر.',
  choicesWait: 'يلزم أولًا إكمال الاختيارات أعلاه',
  choicesLeft: plural({ one: 'بقي اختيار واحد:', two: 'بقي اختياران:', few: 'بقيت {count} اختيارات:', many: 'بقي {count} اختيارًا:', other: 'بقي {count} اختيار:' }),
  left: {
    statuses: plural({ one: 'حالة واحدة', two: 'حالتان', few: '{count} حالات', many: '{count} حالة', other: '{count} حالة' }),
    types: plural({ one: 'نوع واحد', two: 'نوعان', few: '{count} أنواع', many: '{count} نوعًا', other: '{count} نوع' }),
    versions: plural({ one: 'إصدار واحد', two: 'إصداران', few: '{count} إصدارات', many: '{count} إصدارًا', other: '{count} إصدار' }),
  },
  bannerDismiss: 'إخفاء',
  imported: plural({
    one: 'تم استيراد بند واحد من Jira.',
    two: 'تم استيراد بندين من Jira.',
    few: 'تم استيراد {count} بنود من Jira.',
    many: 'تم استيراد {count} بندًا من Jira.',
    other: 'تم استيراد {count} بند من Jira.',
  }),
  importedKinds: '{kinds}.',
  importedToDo: plural({
    zero: 'لم يزد ما بقي للإنجاز في قائمة العمل.',
    one: 'زاد ما بقي للإنجاز في قائمة العمل بندًا واحدًا.',
    two: 'زاد ما بقي للإنجاز في قائمة العمل بندين.',
    few: 'زاد ما بقي للإنجاز في قائمة العمل {count} بنود.',
    many: 'زاد ما بقي للإنجاز في قائمة العمل {count} بندًا.',
    other: 'زاد ما بقي للإنجاز في قائمة العمل {count} بند.',
  }),
  undone: 'تم التراجع عن الاستيراد.',
  cannotUndo: 'لم يعد التراجع عن هذا الاستيراد ممكنًا: عُمل على ما جاء به منذ ذلك الحين.',
  alreadyUndone: 'تم التراجع عن هذا الاستيراد من قبل.',
  undoFailed: 'تعذّر التراجع عن الاستيراد. أعد المحاولة بعد قليل.',

  history: {
    title: 'من Jira',
    key: 'استُورد من Jira في {date} · المفتاح {key}',
    inJira: 'في Jira: {sprints}',
    doneOn: 'أُنجز في {date}، بحسب Jira. ولا يُحسب في أي دورة هنا.',
  },
};
