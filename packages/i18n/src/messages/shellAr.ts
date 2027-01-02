import type { shellEn } from './shellEn';

/** The words every page shares: the common buttons, invitations, search, the app's frame, the account and settings, in Arabic. The same shape as `shellEn.ts`. */
export const shellAr: typeof shellEn = {
  common: {
    appName: 'المدير',
    dateHint: 'مثلًا: 24 مارس 2027 أو \u20662027-03-24\u2069',
    cancel: 'إلغاء',
    close: 'إغلاق',
    kept: 'أُبقي {kept}',
    keptDropped: 'أُبقي {kept}، وأُسقط {dropped}',
    done: 'تم',
    retry: 'إعادة المحاولة',
    rowAction: '{action}: {label}',
    loading: 'جارٍ التحميل',
    errorTitle: 'تعذّر التحميل',
    errorBody: 'يُرجى التحقق من الاتصال والمحاولة مرة أخرى.',
    errorOurs: 'حدث خلل من جانبنا.',
    errorBusy: 'الخادم منشغل الآن. يمكن المحاولة مجددًا بعد قليل.',
    offline: 'لا يوجد اتصال. تبقى الصفحات التي فتحتها سابقًا متاحة للقراءة، وتُحفظ الإجابة عن مهمة وتُرسل لاحقًا. لا يمكن حفظ أي شيء آخر حتى يعود الاتصال.',
    saveOffline: 'لا يوجد اتصال. لم يُحفظ شيء.',
    saveStayed: 'لم يُحفظ شيء لأن الاتصال كان مقطوعًا. يُرجى المحاولة مرة أخرى الآن.',
    saveUnanswered: 'لم يصل أي رد. يُرجى التحقق من الاتصال، ثم التأكد مما إذا كان التغيير قد حُفظ.',
    saveTooLarge: 'هذا أكثر مما يمكن إرساله دفعة واحدة، ولم يُحفظ شيء. يمكن إرساله على أجزاء أصغر.',
    notAllowed: 'لا يتيح لك دورك ذلك.',
    notFound: 'هذا العنصر غير موجود، أو لم يُشارَك معك.',
  },
  unknownPage: {
    search: 'البحث عنها',
    were: 'آخر ما فُتح',
    today: 'العودة إلى «اليوم»',
  },
  palette: {
    goTo: 'انتقال',
    documents: 'المستندات',
    people: 'الأشخاص',
    projects: 'الانتقال إلى مشروع آخر',
    organisations: 'الانتقال إلى مؤسسة أخرى',
  },
  account: {
    menu: 'الحساب والإعدادات',
    language: 'اللغة',
    appearance: 'المظهر',
    light: 'فاتح',
    dark: 'داكن',
    signOut: 'تسجيل الخروج',
    personal: 'شخصي',
  },
  settings: {
    title: 'الإعدادات',
    paletteDetail: 'الملف الشخصي واللغة والمظهر واختصارات لوحة المفاتيح',
    paletteDetailPhone: 'الملف الشخصي واللغة والمظهر',
  },
  shell: {
    collapseSidebar: 'طيّ الشريط الجانبي',
    expandSidebar: 'توسيع الشريط الجانبي',
    switcher: 'المؤسسات والمشاريع',
  },
};
