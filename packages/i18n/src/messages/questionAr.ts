import type { Plural } from '../format';
import type { questionEn } from './questionEn';

const plural = (p: Plural): Plural => p;

export const questionAr: typeof questionEn = {
  name: {
    date: 'أي الموعدين هو المعتمد؟',
    rhythm: 'كل كم يُرفع التقرير؟',
    file: 'أين {file}؟',
  },
  why: {
    rhythm: 'يذكر العقد دوريّتين مختلفتين.',
    file: 'يذكره العقد، وهو غير موجود هنا.',
    rests: 'تتوقف عليه {percent} من الأتعاب.',
  },
  answers: {
    two_weekly: 'كل أسبوعين',
    monthly: 'شهريًا',
    keep_both: 'كلاهما',
    yes: 'نعم',
    not_yet: 'ليس بعد',
  },
  records: {
    date: '{date} ({clause})',
    two_weekly: 'تقرير واحد كل أسبوعين.',
    monthly: 'تقرير واحد كل شهر.',
    keep_both: 'كلاهما: تقرير كل أسبوعين، وتقرير كل شهر.',
    yes: 'نعم.',
    not_yet: 'ليس بعد.',
  },
  does: {
    date: 'يبقى {date} في الجدول الزمني ويُلغى الموعد الآخر، وتُحفظ الإجابة ضمن مصادر المشروع.',
    rhythm: 'تُحفظ الإجابة مع بقية مسائل العقد، ويطّلع عليها كل من يقرؤها.',
    yes: 'تُحفظ الإجابة ضمن مصادر المشروع بتاريخ اليوم.',
    not_yet: 'يُسجَّل أن السؤال طُرح ولم يُجب عنه بعد، وتبقى المسألة مفتوحة.',
  },
  record: 'تسجيل هذه الإجابة',
  recorded: 'سُجّلت اليوم',
  notYetRecorded: 'ليس بعد، سُجّل ذلك اليوم',
  by: '{name}، {date}',
  said: '{by}: {answer}',
  gaveWay: 'الموعد المعتمد {held}، بحسب إجابة {date}',
  write: 'كتابة الإجابة',
  addFile: 'إضافة الملف',
  field: 'الإجابة',
  fieldHelp: 'بكلماتك أو بكلمات العميل.',
  needs: 'يلزم كتابة الإجابة وتحديد مصدرها.',
  fromClient: { label: 'مصدر الإجابة', client: 'قالها العميل', us: 'نعرفها نحن' },
  letter: {
    button: 'رسالة إلى {name}',
    client: 'العميل',
    buttonAnyone: 'رسالة إلى العميل',
    subject: plural({ one: 'سؤال واحد من العقد', two: 'سؤالان من العقد', few: '{count} أسئلة من العقد', many: '{count} سؤالًا من العقد', other: '{count} سؤال من العقد' }),
    greeting: 'مرحبًا {name}،',
    greetingAnyone: 'مرحبًا،',
    intro: plural({
      one: 'بقيت في العقد مسألة واحدة مفتوحة، ولا يحسمها إلا جانبكم.',
      two: 'بقيت في العقد مسألتان مفتوحتان، ولا يحسمهما إلا جانبكم.',
      few: 'بقيت في العقد {count} مسائل مفتوحة، ولا يحسمها إلا جانبكم.',
      many: 'بقيت في العقد {count} مسألة مفتوحة، ولا يحسمها إلا جانبكم.',
      other: 'بقيت في العقد {count} مسألة مفتوحة، ولا يحسمها إلا جانبكم.',
    }),
    date: '{task}: هل الموعد {first} ({firstClause}) أم {second} ({secondClause})؟',
    rhythm: 'التقارير: يطلب العقد تقريرًا كل أسبوعين ({twoWeekly}) وتقريرًا شهريًا ({monthly}). هل هما تقريران أم تقرير واحد؟',
    file: '{file}: يذكره العقد ولا نسخة منه لدينا. نرجو إرساله.',
    end: 'تكفي إجابة كتابية قصيرة عن كل منها.',
    thanks: 'مع الشكر،',
  },
};
