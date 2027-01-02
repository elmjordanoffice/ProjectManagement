/**
 * The words of the frame round every page (docs/ui/house-style.md section 11; pages/sheets-states.md sections 7 to 9):
 * the counts of the bars as a screen reader hears them, and the words of the project menu, the account menu, Deputy's
 * panel and search. What the app already says elsewhere stays in the messages, and go-live's days are in `slipWords`.
 */
import { pluralise, type Locale, type Plural } from './format';

const plural = (forms: Plural): Plural => forms;

const en = {
  today: 'Today',
  deputyName: 'Deputy',
  /** On its button in the sidebar: what opens there. Asking has its own field on Today, and finding is Search. */
  deputyWork: 'Deputy’s work',
  needs: plural({ one: 'Today, {count} thing needs you', other: 'Today, {count} things need you' }),
  waits: plural({ one: 'Deputy’s work, {count} thing waiting for you', other: 'Deputy’s work, {count} things waiting for you' }),
  projects: plural({ one: '{count} project', other: '{count} projects' }),
  noProjects: 'No projects',
  /** On a phone, whose Plan, Run and Report the tabs open while all of a person's projects are shown. */
  isOpen: '{name} is open',
  openProject: 'The open project:',
  menu: {
    projects: 'Projects',
    find: 'Find a project',
    noneFound: 'No project here has that name.',
    finished: 'Finished',
    all: 'All projects',
    settings: 'Settings of this project',
    device: 'As the device',
    /** A person in more than one organisation. */
    organisations: 'Organisations',
  },
  deputy: {
    forYou: 'Waiting for you',
    working: 'Working on it',
    clear: 'Nothing waits for you',
    more: plural({ one: '{count} more', other: '{count} more' }),
    askPage: 'Ask about this page',
    askProject: 'Ask about the project',
    did: 'What Deputy did',
    how: 'How Deputy works',
    field: 'Ask about the project',
    ask: 'Ask',
    foot: 'Nothing is sent or changed until you approve it.',
    /** Questions Deputy can answer from the records themselves, by what the open page holds. */
    questions: {
      contract: ['What does the contract say about delay?', 'What does the client have to do, and by when?'],
      scope: ['What is outside the scope?', 'What did the client ask to change?'],
      risks: ['What could delay go-live?', 'What do we depend on others for?'],
      decisions: ['What did we decide, and why?', 'Who can agree a change to the contract?'],
      payment: ['When does the contract say we are paid?', 'What does the contract say about extra work?'],
      acceptance: ['How does the client accept a delivery?', 'What does the contract ask for at go-live?'],
    },
  },
  search: {
    placeholder: 'Search, or ask a question',
    results: 'Results',
    lately: 'Opened lately',
    questions: 'Your last questions',
    do: 'Do',
    every: 'Every action',
    everyPage: 'Every page',
    /** After the first of what a row like those two stands for. */
    others: { actions: plural({ one: '{count} other action', other: '{count} other actions' }), goTo: plural({ one: '{count} other page', other: '{count} other pages' }) },
    decide: 'Add a question to decide',
    documents: 'In the documents',
    /** For a client or a vendor: what was sent to them, before all else that is found. */
    sent: 'Sent to you',
    passages: plural({ one: '1 more passage', other: '{count} more passages' }),
    move: 'to move',
    open: 'to open',
    close: 'to close',
    /** A phone's own way out of search, which has the whole screen. */
    shut: 'Close',
    clear: 'Clear',
    /** Where it looks: the project that is open. Every project's name for all of them is "All my projects". */
    here: 'This project',
    nothing: 'Nothing here mentions “{words}”',
    /** The same when every project was searched, by what that search looks through; and the way to what it leaves out, where a project is open. */
    nowhere: 'Nothing in the documents, the registers or the library mentions “{words}”',
    tasksHere: 'Search this project’s tasks',
    tasksOf: 'Search the tasks of {project}',
    /** Under it where none is. */
    apart: 'Tasks and commitments are searched in one project at a time.',
    short: 'Write at least two letters to search the records',
    failed: 'Search didn’t work',
    /** Beside whatever else was found, while a list it looks through isn't there: "Search didn’t reach the plans and the documents". */
    missed: 'Search didn’t reach {parts}',
    parts: { plans: 'the plans', people: 'the people', parties: 'the parties', documents: 'the documents' },
    everywhere: 'Search all my projects',
    helped: 'It helped',
    wrong: 'Something is wrong',
    /** Beside what was said of an answer, for saying otherwise. */
    change: 'Change',
    more: 'More for this question',
    remove: 'Delete from my history',
    noted: 'Thank you, noted',
    unsaved: 'That wasn’t saved. Try again.',
    /** While a question is answered. How many records it reads isn't known until Deputy has searched with words of its own, so no number is given. */
    reading: 'Reading what was found…',
    /** The name of the place an answer stands in, when the words there are the app's and not Deputy's: nothing found, a refusal, or no answer this time. */
    outcome: 'What Ask found',
    unsent: 'The question couldn’t be sent',
    unread: 'The answer didn’t load',
    sources: plural({ one: '{count} source you can read. Deputy can be wrong.', other: '{count} sources you can read. Deputy can be wrong.' }),
    source: 'Source {number}',
    /** At the foot where a question got no answer. */
    only: { here: 'Answers come from the project’s records only.', everywhere: 'Answers come from your projects’ records only.' },
    /** Why a question gets no answer: about a person, asking for something to be made, or beyond the records. */
    refused: {
      person: { words: 'Almodeer doesn’t compare people', why: 'It can say what is late and what waits on it, for everyone alike.' },
      not_a_question: { words: 'Deputy drafts mail on the page it is sent from', why: null },
      outside_records: { words: 'Deputy answers from the records only', why: null },
    },
  },
  /** What somebody else did to a person's place while their pages stood open, said until it is read. */
  place: {
    gone: '{name} is no longer open to you.',
    role: 'Your role on {name} is now: {role}.',
    noRole: 'You no longer have a role on {name}.',
    left: 'You’re no longer in {name}.',
    read: 'Got it',
  },
};

export type FrameWords = typeof en;

const ar: FrameWords = {
  today: 'اليوم',
  deputyName: 'النائب',
  deputyWork: 'عمل النائب',
  needs: plural({
    one: 'اليوم، أمر واحد بحاجة إليك',
    two: 'اليوم، أمران بحاجة إليك',
    few: 'اليوم، {count} أمور بحاجة إليك',
    many: 'اليوم، {count} أمرًا بحاجة إليك',
    other: 'اليوم، {count} أمر بحاجة إليك',
  }),
  waits: plural({
    one: 'عمل النائب، أمر واحد ينتظرك',
    two: 'عمل النائب، أمران ينتظرانك',
    few: 'عمل النائب، {count} أمور تنتظرك',
    many: 'عمل النائب، {count} أمرًا ينتظرك',
    other: 'عمل النائب، {count} أمر ينتظرك',
  }),
  projects: plural({ one: 'مشروع واحد', two: 'مشروعان', few: '{count} مشاريع', many: '{count} مشروعًا', other: '{count} مشروع' }),
  noProjects: 'لا مشاريع',
  isOpen: 'المشروع المفتوح: {name}',
  openProject: 'المشروع المفتوح:',
  menu: {
    projects: 'المشاريع',
    find: 'البحث عن مشروع',
    noneFound: 'لا مشروع هنا بهذا الاسم.',
    finished: 'المشاريع المنتهية',
    all: 'كل المشاريع',
    settings: 'إعدادات هذا المشروع',
    device: 'حسب الجهاز',
    organisations: 'المؤسسات',
  },
  deputy: {
    forYou: 'بانتظارك',
    working: 'قيد الإعداد',
    clear: 'لا شيء ينتظرك',
    more: plural({ one: 'أمر آخر', two: 'أمران آخران', few: '{count} أمور أخرى', many: '{count} أمرًا آخر', other: '{count} أمر آخر' }),
    askPage: 'أسئلة عن هذه الصفحة',
    askProject: 'أسئلة عن المشروع',
    did: 'ما أنجزه النائب',
    how: 'كيف يعمل النائب',
    field: 'سؤال عن المشروع',
    ask: 'سؤال',
    foot: 'لا يُرسل شيء ولا يتغيّر قبل موافقتك.',
    questions: {
      contract: ['ماذا يقول العقد عن التأخير؟', 'ما المطلوب من العميل، ومتى؟'],
      scope: ['ما الذي يقع خارج النطاق؟', 'ما الذي طلب العميل تغييره؟'],
      risks: ['ما الذي قد يؤخر التشغيل؟', 'ما الذي نعتمد فيه على غيرنا؟'],
      decisions: ['ماذا قررنا، ولماذا؟', 'من يوافق على تغيير في العقد؟'],
      payment: ['متى تُستحق الدفعات حسب العقد؟', 'ماذا يقول العقد عن العمل الإضافي؟'],
      acceptance: ['كيف يقبل العميل التسليم؟', 'ماذا يشترط العقد عند التشغيل؟'],
    },
  },
  search: {
    placeholder: 'بحث، أو سؤال',
    results: 'النتائج',
    lately: 'آخر ما فُتح',
    questions: 'أسئلتك الأخيرة',
    do: 'إجراءات',
    every: 'كل الإجراءات',
    everyPage: 'كل الصفحات',
    others: {
      actions: plural({ one: 'إجراء آخر', two: 'إجراءان آخران', few: '{count} إجراءات أخرى', many: '{count} إجراءً آخر', other: '{count} إجراء آخر' }),
      goTo: plural({ one: 'صفحة أخرى', two: 'صفحتان أخريان', few: '{count} صفحات أخرى', many: '{count} صفحةً أخرى', other: '{count} صفحة أخرى' }),
    },
    decide: 'إضافة سؤال للبتّ فيه',
    documents: 'في المستندات',
    sent: 'ما أُرسل إليك',
    passages: plural({ one: 'مقطع آخر', two: 'مقطعان آخران', few: '{count} مقاطع أخرى', many: '{count} مقطعًا آخر', other: '{count} مقطع آخر' }),
    move: 'للتنقل',
    open: 'للفتح',
    close: 'للإغلاق',
    shut: 'إغلاق',
    clear: 'مسح',
    here: 'هذا المشروع',
    nothing: 'لا نتائج عن «{words}»',
    nowhere: 'لا نتائج عن «{words}» في المستندات أو السجلات أو المكتبة',
    tasksHere: 'البحث في مهام هذا المشروع',
    tasksOf: 'البحث في مهام {project}',
    apart: 'يجري البحث عن المهام والالتزامات في مشروع واحد في كل مرة.',
    short: 'يلزم حرفان على الأقل للبحث في السجلات',
    failed: 'تعذّر البحث',
    missed: 'تعذّر البحث في {parts}',
    parts: { plans: 'الخطط', people: 'الأشخاص', parties: 'الأطراف', documents: 'المستندات' },
    everywhere: 'البحث في كل مشاريعي',
    helped: 'إجابة مفيدة',
    wrong: 'فيها خطأ',
    change: 'تغيير',
    more: 'المزيد لهذا السؤال',
    remove: 'الحذف من سجلّ أسئلتي',
    noted: 'سُجّل رأيك',
    unsaved: 'لم يُحفظ ذلك. يُرجى المحاولة مرة أخرى.',
    reading: 'جارٍ قراءة ما عُثر عليه…',
    outcome: 'نتيجة طرح السؤال',
    unsent: 'تعذّر إرسال السؤال',
    unread: 'تعذّر تحميل الإجابة',
    sources: plural({
      one: 'من مصدر واحد يمكنك قراءته. وقد يخطئ النائب.',
      two: 'من مصدرين يمكنك قراءتهما. وقد يخطئ النائب.',
      few: 'من {count} مصادر يمكنك قراءتها. وقد يخطئ النائب.',
      many: 'من {count} مصدرًا يمكنك قراءتها. وقد يخطئ النائب.',
      other: 'من {count} مصدر يمكنك قراءتها. وقد يخطئ النائب.',
    }),
    source: 'المصدر {number}',
    only: { here: 'الإجابات من سجلات المشروع وحدها.', everywhere: 'الإجابات من سجلات مشاريعك وحدها.' },
    refused: {
      person: { words: 'لا يقارن التطبيق بين الأشخاص', why: 'يمكنه أن يقول ما المتأخر وما الذي ينتظره، للجميع على السواء.' },
      not_a_question: { words: 'يُعدّ النائب الرسائل في الصفحة التي تُرسل منها', why: null },
      outside_records: { words: 'الإجابة من السجلات وحدها', why: null },
    },
  },
  place: {
    gone: 'لم يعد مشروع {name} متاحًا لك.',
    role: 'دورك في مشروع {name} الآن: {role}.',
    noRole: 'لم يعد لك دور في مشروع {name}.',
    left: 'انتهت عضويتك في {name}.',
    read: 'تم الاطلاع',
  },
};

export function frameWords(locale: Locale): FrameWords {
  return locale === 'ar' ? ar : en;
}

/** What the eye reads as a name and a number, or a name and a dot, said as a sentence. */
export function spokenCount(locale: Locale, of: 'today' | 'deputy', count: number): string {
  const w = frameWords(locale);
  if (count === 0) return of === 'today' ? w.today : w.deputyWork;
  return pluralise(locale, of === 'today' ? w.needs : w.waits, count);
}

/** How many projects a person has; none of them is said, not counted. */
export function projectCount(locale: Locale, count: number): string {
  const w = frameWords(locale);
  return count === 0 ? w.noProjects : pluralise(locale, w.projects, count);
}

/** What a question starts with. A word alone is never one: "What" may be the start of a name. */
const ASKING =
  /^(?:who|whose|what|when|where|which|why|how|is|are|was|were|do|does|did|has|have|can|could|should|will|would|ما|ماذا|متى|أين|من|مَن|لماذا|كيف|كم|هل|أي|أيّ|أيّهما|لمَ)[ \u00A0]/i;

/** Whether what was typed asks something, so that asking Deputy stands first and chosen; a name comes to what was found. */
export function asksSomething(words: string): boolean {
  const said = words.trim();
  if (/[?؟]$/.test(said)) return true;
  return ASKING.test(said) && said.split(/\s+/).length >= 3;
}
