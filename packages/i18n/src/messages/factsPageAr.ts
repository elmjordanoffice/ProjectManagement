import type { Plural } from '../format';
import type { factsPageEn } from './factsPageEn';

const plural = (p: Plural): Plural => p;

/** The same words in Arabic. */
export const factsPageAr: typeof factsPageEn = {
  name: 'المعلومات',
  checked: 'رُوجعت آخر معلومة في {date}.',
  open: plural({ one: 'بقيت في العقد مسألة واحدة بانتظار الحسم.', two: 'بقيت في العقد مسألتان بانتظار الحسم.', few: 'بقيت في العقد {count} مسائل بانتظار الحسم.', many: 'بقيت في العقد {count} مسألة بانتظار الحسم.', other: 'بقيت في العقد {count} مسألة بانتظار الحسم.' }),
  settle: plural({ one: 'حسم المسألة', two: 'حسم المسألتين', few: 'حسم {count} مسائل', many: 'حسم {count} مسألة', other: 'حسم {count} مسألة' }),
  none: 'لم يجد النائب في هذه الملفات موعدًا ولا مبلغًا ولا التزامًا.',
  reading: 'يعيد النائب قراءة الملفات الآن.',
  kinds: {
    milestone: 'المعالم',
    deliverable: 'المُخرَجات',
    payment_term: 'الدفعات',
    penalty: 'الغرامات',
    obligation: 'الالتزامات',
    scope: 'النطاق',
    acceptance_criterion: 'القبول',
    party: 'الأطراف',
    agreement: 'الاتفاقية',
  },
  start: {
    milestone: 'مراجعة المعالم',
    deliverable: 'مراجعة المُخرَجات',
    payment_term: 'مراجعة الدفعات',
    penalty: 'مراجعة الغرامات',
    obligation: 'مراجعة الالتزامات',
    scope: 'مراجعة النطاق',
    acceptance_criterion: 'مراجعة شروط القبول',
    party: 'مراجعة الأطراف',
    agreement: 'مراجعة بيانات الاتفاقية',
  },
  show: plural({ one: 'إظهار المؤكدة', two: 'إظهار المؤكدتين', few: 'إظهار {count} مؤكدة', many: 'إظهار {count} مؤكدة', other: 'إظهار {count} مؤكدة' }),
  hide: 'إخفاء المؤكدة',
  more: 'المزيد لهذه المعلومة: {fact}',
  confirm: 'تأكيد: {fact}',
  look: 'مراجعتها من جديد',
  read: 'قراءتها في المستند',
  left: { title: 'ما استُبعد', back: 'استعادتها', backSaid: 'استعادتها: {fact}' },
  told: { opened: 'عادت تنتظر المراجعة' },
  again: {
    title: 'القراءة',
    on: 'قرأ النائب الملفات في {date}.',
    answers: 'لم يستخدم النائب إجاباتك بعد، ويستخدمها حين يعيد قراءة الملفات.',
    keeps: 'ما راجعته يبقى كما هو حيثما بقيت العبارة نفسها.',
    do: 'إعادة قراءة الملفات',
  },
};
