import type { Plural } from '../format';
import type { waitingEn } from './waitingEn';

const plural = (p: Plural): Plural => p;

/** The same words in Arabic. */
export const waitingAr: typeof waitingEn = {
  since: 'سُجّل ما هو أحدث منها قبل وصولها.',
  passed: 'مضى اليوم المحدد فيها قبل وصولها.',
  old: 'مضى على إعطائها أكثر من 30 يومًا، فلم تعد تُسجَّل.',
  refused: 'تعذّر تسجيل إجابة أُعطيت دون اتصال: {task}',
  see: 'عرض السبب',
  drop: 'الاستغناء عنها',
  signOut: plural({
    one: 'إجابة أُعطيت دون اتصال لم تُرسل بعد، وتُفقد عند تسجيل الخروج.',
    two: 'إجابتان أُعطيتا دون اتصال لم تُرسلا بعد، وتُفقدان عند تسجيل الخروج.',
    few: '{count} إجابات أُعطيت دون اتصال لم تُرسل بعد، وتُفقد عند تسجيل الخروج.',
    many: '{count} إجابة أُعطيت دون اتصال لم تُرسل بعد، وتُفقد عند تسجيل الخروج.',
    other: '{count} إجابة أُعطيت دون اتصال لم تُرسل بعد، وتُفقد عند تسجيل الخروج.',
  }),
};
