/**
 * What Deputy's panel says of one draft of an entry (docs/ui/pages/sheets-states.md section 8): what it is, where it comes from,
 * whose name it goes in under, and what was done with it. In Arabic each kind has its own gender, and what is said of it agrees.
 */
import { dayWords } from './dayWords';
import { interpolate, type Locale } from './format';
import { isolateName } from './names';

type Kind = 'risk' | 'assumption' | 'issue' | 'dependency' | 'lesson' | 'benefit';

const en = {
  kinds: { risk: 'A risk', assumption: 'An assumption', issue: 'An issue', dependency: 'A dependency', lesson: 'A lesson', benefit: 'A benefit' },
  record: { risk: 'Record as a risk', assumption: 'Record as an assumption', issue: 'Record as an issue', dependency: 'Record as a dependency', lesson: 'Record as a lesson', benefit: 'Record as a benefit' },
  recorded: { risk: 'Recorded as a risk', assumption: 'Recorded as an assumption', issue: 'Recorded as an issue', dependency: 'Recorded as a dependency', lesson: 'Recorded as a lesson', benefit: 'Recorded as a benefit' },
  aside: { risk: 'Set aside', assumption: 'Set aside', issue: 'Set aside', dependency: 'Set aside', lesson: 'Set aside', benefit: 'Set aside' },
  wasAside: { risk: 'Set aside', assumption: 'Set aside', issue: 'Set aside', dependency: 'Set aside', lesson: 'Set aside', benefit: 'Set aside' },
  back: 'All drafts',
  next: 'Next draft',
  open: 'Open it',
  words: 'The words',
  change: 'Change the words',
  keep: 'Keep these words',
  leave: 'Leave them as they were',
  changed: 'The words are changed',
  checkin: 'From {name}’s check-in, {date}',
  comment: 'From {name}’s comment, {date}',
  from: 'From {source}',
  owner: 'Owner',
  nobody: 'Nobody yet',
  ownerNow: '{name} is the owner',
  ownerNone: 'It has no owner now',
  about: 'About',
  waitsFor: 'We wait for',
  by: {
    deputy: 'Deputy drafted this. You record it in your own name.',
    records: 'Put together from the project’s own records. You record it in your own name.',
    own: 'You record it in your own name.',
  },
  gone: 'Someone else has dealt with this draft already.',
  elsewhere: 'Someone else changed this draft while it was open. It now shows what they wrote.',
};

const ar: typeof en = {
  kinds: { risk: 'خطر', assumption: 'افتراض', issue: 'مشكلة', dependency: 'اعتمادية', lesson: 'درس', benefit: 'منفعة' },
  record: { risk: 'تسجيله خطرًا', assumption: 'تسجيله افتراضًا', issue: 'تسجيلها مشكلة', dependency: 'تسجيلها اعتمادية', lesson: 'تسجيله درسًا', benefit: 'تسجيلها منفعة' },
  recorded: { risk: 'سُجّل خطرًا', assumption: 'سُجّل افتراضًا', issue: 'سُجّلت مشكلة', dependency: 'سُجّلت اعتمادية', lesson: 'سُجّل درسًا', benefit: 'سُجّلت منفعة' },
  aside: { risk: 'استبعاده', assumption: 'استبعاده', issue: 'استبعادها', dependency: 'استبعادها', lesson: 'استبعاده', benefit: 'استبعادها' },
  wasAside: { risk: 'استُبعد', assumption: 'استُبعد', issue: 'استُبعدت', dependency: 'استُبعدت', lesson: 'استُبعد', benefit: 'استُبعدت' },
  back: 'كل المسودات',
  next: 'المسودة التالية',
  open: 'فتح البند',
  words: 'النص',
  change: 'تعديل النص',
  keep: 'اعتماد هذا النص',
  leave: 'إبقاؤه كما كان',
  changed: 'عُدّل النص',
  checkin: 'من تقدير {name}، {date}',
  comment: 'من تعليق {name}، {date}',
  from: 'من {source}',
  owner: 'المسؤول',
  nobody: 'لا أحد بعد',
  ownerNow: 'المسؤول الآن {name}',
  ownerNone: 'لا مسؤول الآن',
  about: 'المهمة المعنية',
  waitsFor: 'ننتظرها من',
  by: {
    deputy: 'هذه المسودة من صياغة النائب، وتُسجَّل باسمك.',
    records: 'أُعدّت هذه المسودة من سجلات المشروع نفسها، وتُسجَّل باسمك.',
    own: 'تُسجَّل هذه المسودة باسمك.',
  },
  gone: 'بُتّ في هذه المسودة من قبل.',
  elsewhere: 'تغيّرت هذه المسودة وهي مفتوحة أمامك، ويظهر الآن نصها الجديد.',
};

export function deputyDraftWords(locale: Locale, today: string) {
  const w = locale === 'ar' ? ar : en;
  const { date } = dayWords(locale, today);
  return {
    ...w,
    of: (kind: Kind) => ({ kind: w.kinds[kind], record: w.record[kind], recorded: w.recorded[kind], aside: w.aside[kind], wasAside: w.wasAside[kind] }),
    /** Whose answer it was drafted from, and when. */
    fromCheckin: (name: string, on: string) => interpolate(w.checkin, { name: isolateName(locale, name), date: date(on) }),
    fromComment: (name: string, on: string) => interpolate(w.comment, { name: isolateName(locale, name), date: date(on) }),
    /** A clause or a comment by its label, which is in the reader's own language already. */
    fromSource: (source: string) => interpolate(w.from, { source }),
    ownerIs: (name: string | null) => (name ? interpolate(w.ownerNow, { name: isolateName(locale, name) }) : w.ownerNone),
    /** Who wrote it, before the person puts their name to it. */
    writtenBy: (origin: string) => (origin === 'deputy' ? w.by.deputy : origin === 'manager' ? w.by.own : w.by.records),
  };
}
export type DeputyDraftWords = ReturnType<typeof deputyDraftWords>;
