import type { Plural } from '../format';
import type { askEn } from './askEn';

const plural = (p: Plural): Plural => p;

/**
 * البحث في كل مكان وطرح السؤال (docs/knowledge-and-archive.md sections 11 and 18), in Arabic, with
 * exactly the shape of `askEn.ts`. Counts take the plural forms of packages/i18n (section 2's
 * «{n مصدر}»), and no line guesses the reader's gender: what is asked of them is a verbal noun or the
 * passive.
 */
export const askAr: typeof askEn = {
  scopeLabel: 'البحث في',
  scopes: { project: 'هذا المشروع', all: 'كل مشاريعي' },
  ask: 'طرح السؤال',
  askHint: 'يجيب النائب عن الكلمات المكتوبة مرة واحدة، من السجلات التي يمكنك قراءتها.',
  askAbout: 'طرح السؤال على النائب: {question}',
  reading: plural({
    zero: 'جارٍ قراءة السجلات التي يمكنك قراءتها…',
    one: 'جارٍ قراءة مصدر واحد…',
    two: 'جارٍ قراءة مصدرين…',
    few: 'جارٍ قراءة {count} مصادر…',
    many: 'جارٍ قراءة {count} مصدرًا…',
    other: 'جارٍ قراءة {count} مصدر…',
  }),
  answerLabel: 'إجابة النائب',
  quotedFrom: 'مقتبس من {source}',
  fromSources: plural({
    zero: 'لا مصادر يمكنك قراءتها. يُرجى مراجعة الاقتباسات، فقد يخطئ النائب.',
    one: 'من مصدر واحد يمكنك قراءته. يُرجى مراجعة الاقتباسات، فقد يخطئ النائب.',
    two: 'من مصدرين يمكنك قراءتهما. يُرجى مراجعة الاقتباسات، فقد يخطئ النائب.',
    few: 'من {count} مصادر يمكنك قراءتها. يُرجى مراجعة الاقتباسات، فقد يخطئ النائب.',
    many: 'من {count} مصدرًا يمكنك قراءتها. يُرجى مراجعة الاقتباسات، فقد يخطئ النائب.',
    other: 'من {count} مصدر يمكنك قراءتها. يُرجى مراجعة الاقتباسات، فقد يخطئ النائب.',
  }),
  kept: plural({ one: 'أُبقيت جملة واحدة', two: 'أُبقيت جملتان', few: 'أُبقيت {count} جمل', many: 'أُبقيت {count} جملة', other: 'أُبقيت {count} جملة' }),
  dropped: plural({ one: 'حُذفت جملة واحدة', two: 'حُذفت جملتان', few: 'حُذفت {count} جمل', many: 'حُذفت {count} جملة', other: 'حُذفت {count} جملة' }),
  keptDropped: '{kept} و{dropped}',
  helpful: 'مفيد',
  wrong: 'فيه خطأ',
  feedbackKept: 'حُفظ في سجل ما فعله النائب.',
  notFound: 'لا شيء في السجلات التي يمكنك قراءتها يدعم إجابة.',
  refusals: {
    person: 'لا يقارن تطبيق «المدير» بين الأشخاص ولا يقيّمهم.',
    not_a_question: 'طرح السؤال للإجابة من السجلات فقط. أما المسودات فتُعدّ حيث تُرسل.',
    outside_records: 'الإجابة من السجلات فقط.',
  },
  where: { forecast: 'موعد الانتهاء المرجّح في {page}.' },
  failed: 'تعذّر على النائب الإجابة هذه المرة. يمكن طرح السؤال مرة أخرى بعد قليل.',
  handWritten: 'إجابة تجريبية مكتوبة يدويًا إلى أن يُوصَل النائب.',
  showQuotes: plural({ one: 'عرض الاقتباس', two: 'عرض الاقتباسين', few: 'عرض الاقتباسات ({count})', many: 'عرض الاقتباسات ({count})', other: 'عرض الاقتباسات ({count})' }),
  hideQuotes: plural({ one: 'إخفاء الاقتباس', two: 'إخفاء الاقتباسين', few: 'إخفاء الاقتباسات', many: 'إخفاء الاقتباسات', other: 'إخفاء الاقتباسات' }),
  recent: 'أسئلتك الأخيرة',
  recentNote: 'تُحفظ سبعة أيام، ولا يراها غيرك.',
  removeShort: 'إزالة هذا السؤال',
  remove: 'إزالة هذا السؤال، «{question}»',
  removed: 'أُزيل السؤال.',
  open: 'عرض الإجابة عن «{question}»',
  archived: 'مؤرشف',
  groups: { lessons: 'دروس المؤسسة', library: 'المكتبة', titles: 'عناوين المستندات' },
  libraryKinds: { guide: 'دليل', term: 'مصطلح', contact: 'جهة اتصال', client_question: 'سؤال عميل', template_file: 'نموذج' },
  fromProject: 'من {project}',
  sourceKinds: { passage: 'المادة {ref}', passageNoRef: 'فقرة', org_lesson: 'درس', library: 'المكتبة', decision: 'قرار', change_request: 'طلب تغيير', outgoing: 'مستند مُرسل' },
};
