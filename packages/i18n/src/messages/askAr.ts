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
  scopes: { all: 'كل مشاريعي' },
  foundIn: '{field}: {words}',
  askAbout: 'طرح السؤال على النائب: {question}',
  answerLabel: 'إجابة النائب',
  quotedFrom: 'مقتبس من {source}',
  kept: plural({ one: 'أُبقيت جملة واحدة', two: 'أُبقيت جملتان', few: 'أُبقيت {count} جمل', many: 'أُبقيت {count} جملة', other: 'أُبقيت {count} جملة' }),
  dropped: plural({ one: 'حُذفت جملة واحدة', two: 'حُذفت جملتان', few: 'حُذفت {count} جمل', many: 'حُذفت {count} جملة', other: 'حُذفت {count} جملة' }),
  keptDropped: '{kept} و{dropped}',
  notFound: 'لا شيء في السجلات التي يمكنك قراءتها يدعم إجابة.',
  matching: plural({ one: 'لم يُجب النائب، لكن هذا السطر يتصل بالسؤال', two: 'لم يُجب النائب، لكن هذين السطرين يتصلان بالسؤال', other: 'لم يُجب النائب، لكن هذه السطور تتصل بالسؤال' }),
  unanswered: 'لم يجد النائب إجابة',
  where: { forecast: 'موعد الانتهاء المرجّح في {page}.', letter: 'تبدأ رسالة السؤال عمّا ننتظره من جهة أخرى من صفحة «{page}».' },
  failed: 'تعذّر على النائب الإجابة هذه المرة. يمكن طرح السؤال مرة أخرى بعد قليل.',
  archived: 'مؤرشف',
  groups: { lessons: 'دروس المؤسسة', library: 'المكتبة', titles: 'عناوين المستندات' },
  libraryKinds: { guide: 'دليل', term: 'مصطلح', contact: 'جهة اتصال', client_question: 'سؤال عميل', template_file: 'نموذج' },
  fromProject: 'من {project}',
  sourceKinds: { passage: 'البند {ref}', passageNoRef: 'فقرة', org_lesson: 'درس', library: 'المكتبة', decision: 'قرار', change_request: 'طلب تغيير', outgoing: 'مستند مُرسل' },
};
