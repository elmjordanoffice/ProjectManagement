import type { Locale } from './format';

const words = {
  en: {
    report: 'Your report is ready. It is in Reports.',
    pack: 'The closure pack is ready. It is in Stages.',
    decision: 'The decision you asked for is open. It is in Decisions.',
    brief: 'Your meeting brief is ready. It is in Today.',
    briefDeleted: 'The meeting brief is deleted.',
    request: 'The change request is drafted. It is in Changes.',
    aside: 'The benefit is set aside.',
  },
  ar: {
    report: 'التقرير جاهز، وهو في صفحة التقارير.',
    pack: 'حزمة الإغلاق جاهزة، وهي في صفحة المراحل.',
    decision: 'القرار المطلوب مفتوح الآن، وهو في صفحة القرارات.',
    brief: 'إحاطة الاجتماع جاهزة، وهي في صفحة اليوم.',
    briefDeleted: 'حُذفت إحاطة الاجتماع.',
    request: 'صيغ طلب التغيير، وهو في صفحة التغييرات.',
    aside: 'استُبعدت المنفعة.',
  },
} satisfies Record<Locale, object>;

/** What is said of something a person asked for, where they no longer wait for it: that it is done, and where it is. */
export const madeWords = (locale: Locale): (typeof words)['en'] => words[locale];
