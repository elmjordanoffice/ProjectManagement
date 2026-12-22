/**
 * How much of Deputy's own wording is left on an ordinary card (docs/conversation.md section 12.4). Code holds every
 * word Deputy writes to the card's messages and to a list of plain words (packages/ai/src/cardWords.ts), and one word
 * it does not know costs a card its title or its reason. The 40 exchanges of cases.ts cannot show how often that
 * happens: their answers were at hand when the list was made.
 *
 * So these 56, 28 in English and 28 in Arabic, half of commitments and half of decisions or nearly, were each written
 * before the change they were to weigh, with an answer in the ordinary words a reader of the instruction would use.
 * `seen` says what was done with each, and the three are counted apart:
 * - `read`: looked at while the first list was widened;
 * - `counted`: only counted then, so nothing was added for what they lost, then or since;
 * - `later`: written before a plain word that another message says was made that message's own (22 December 2026), and
 *   looked at after it. No word was added to the lists for them; the forms of an Arabic verb the code knows were (its
 *   passive, and the noun of a verb with a weak middle), so they say less than the second kind.
 * All are HAND-WRITTEN, by someone who had seen the first list, and never recorded: they say how code treats ordinary
 * wording, and nothing of how a model words its answers. Only a live run says that.
 */
import type { Speaker } from './cases';

/** `says`: the message, counted from 1, and the words quoted of it. */
interface Said {
  says: [message: number, words: string][];
  why: string;
}
export type OrdinaryAnswer = Said & ({ owner: Speaker; title: string; day?: string } | { question: string; chosen: string; reason?: string });

export interface OrdinaryExchange {
  id: string;
  language: 'en' | 'ar';
  seen: 'read' | 'counted' | 'later';
  lines: [who: Speaker, words: string, answers?: number][];
  answer: OrdinaryAnswer;
}

export const ORDINARY_EXCHANGES: OrdinaryExchange[] = [
  {
    id: 'e01', language: 'en', seen: 'read',
    lines: [['lina', 'The login page still times out on staging.'], ['yousef', 'I know why. I’ll push the fix to staging by Thursday and let you know.', 1], ['lina', 'Great.']],
    answer: { says: [[2, 'I’ll push the fix to staging by Thursday and let you know.']], owner: 'yousef', title: 'Deploy the login page fix to staging', day: 'by Thursday', why: 'Yousef commits to pushing the fix and gives a deadline.' },
  },
  {
    id: 'e02', language: 'en', seen: 'read',
    lines: [['layla', 'Who is taking the minutes to the ministry?'], ['hana', 'Me. I will drop them off at the front desk on Sunday.', 1]],
    answer: { says: [[1, 'Who is taking the minutes to the ministry?'], [2, 'Me. I will drop them off at the front desk on Sunday.']], owner: 'hana', title: 'Deliver the minutes to the ministry', day: 'on Sunday', why: 'Hana volunteers for the delivery when asked, and names the day.' },
  },
  {
    id: 'e03', language: 'en', seen: 'read',
    lines: [['sami', 'The backup job has been red since Monday.'], ['tariq', 'On it. Will have it green before the end of the day.', 1], ['sami', 'Thank you.']],
    answer: { says: [[2, 'On it. Will have it green before the end of the day.']], owner: 'tariq', title: 'Repair the failing backup job', day: 'before the end of the day', why: 'Tariq accepts responsibility for the job and sets a time.' },
  },
  {
    id: 'e04', language: 'en', seen: 'read',
    lines: [['dana', 'We have three logo options and the client likes two of them.'], ['layla', 'Let’s go with the blue one. The green is too close to the bank’s.'], ['dana', 'Done.']],
    answer: { says: [[2, 'Let’s go with the blue one.']], question: 'Which logo will the project use?', chosen: 'The blue one', reason: 'The green is too close to the bank’s.', why: 'Layla makes a final choice between the options.' },
  },
  {
    id: 'e05', language: 'en', seen: 'read',
    lines: [['hana', 'Can someone go over the consent form wording?'], ['lina', 'I can do that tomorrow morning.', 1], ['hana', 'Lovely, thank you.']],
    answer: { says: [[1, 'Can someone go over the consent form wording?'], [2, 'I can do that tomorrow morning.']], owner: 'lina', title: 'Review the consent form wording', day: 'tomorrow morning', why: 'Lina agrees to a request for a review and states when.' },
  },
  {
    id: 'e06', language: 'en', seen: 'read',
    lines: [['yousef', 'Do we keep the old reports after the move?'], ['layla', 'No, we are archiving them. Nobody opened one in two years.', 1]],
    answer: { says: [[2, 'No, we are archiving them.']], question: 'What happens to the old reports after the move?', chosen: 'They are archived', reason: 'Nobody opened one in two years.', why: 'This is a direct answer that settles the matter.' },
  },
  {
    id: 'e07', language: 'en', seen: 'read',
    lines: [['tariq', 'The certificate on the test server runs out next week.'], ['sami', 'I will renew it by Sunday.', 1]],
    answer: { says: [[2, 'I will renew it by Sunday.']], owner: 'sami', title: 'Renew the test server certificate', day: 'by Sunday', why: 'It is a clear promise with a specific date.' },
  },
  {
    id: 'e08', language: 'en', seen: 'read',
    lines: [['dana', 'The patients keep missing the cancel button.'], ['dana', 'I am going to move it to the top of the card and send you both versions on Wednesday.'], ['hana', 'Good idea.']],
    answer: { says: [[2, 'I am going to move it to the top of the card and send you both versions on Wednesday.']], owner: 'dana', title: 'Move the cancel button and share both versions', day: 'on Wednesday', why: 'Dana describes the change she is going to make and when it will be ready.' },
  },
  {
    id: 'e09', language: 'en', seen: 'read',
    lines: [['layla', 'The vendor wants an answer on hosting.'], ['yousef', 'Inside the ministry or outside?'], ['layla', 'Inside. The ministry does not allow patient data to leave.', 2]],
    answer: { says: [[3, 'Inside. The ministry does not allow patient data to leave.']], question: 'Where will the system be hosted?', chosen: 'Inside the ministry', reason: 'The ministry does not allow patient data to leave.', why: 'The project manager gives a definite answer to an open question.' },
  },
  {
    id: 'e10', language: 'en', seen: 'counted',
    lines: [['hana', 'The reception staff have not had the training dates yet.'], ['hana', 'I will email them the schedule tomorrow.']],
    answer: { says: [[2, 'I will email them the schedule tomorrow.']], owner: 'hana', title: 'Email the training schedule to the reception staff', day: 'tomorrow', why: 'Hana undertakes a concrete action with a due date.' },
  },
  {
    id: 'e11', language: 'en', seen: 'counted',
    lines: [['lina', 'Two of the renewal cases fail only on Safari.'], ['tariq', 'Leave those with me, I’ll sort them out by Tuesday.', 1], ['lina', 'Thanks!']],
    answer: { says: [[2, 'Leave those with me, I’ll sort them out by Tuesday.']], owner: 'tariq', title: 'Resolve the renewal failures on Safari', day: 'by Tuesday', why: 'Tariq takes ownership of the failing cases and commits to a day.' },
  },
  {
    id: 'e12', language: 'en', seen: 'counted',
    lines: [['sami', 'Should the text messages go out at night too?'], ['layla', 'No. Between eight and six only, as people complained last time.', 1]],
    answer: { says: [[1, 'Should the text messages go out at night too?'], [2, 'No. Between eight and six only, as people complained last time.']], question: 'When are text messages sent to patients?', chosen: 'Between eight and six only', reason: 'as people complained last time', why: 'A question was raised and the reply sets a rule.' },
  },
  {
    id: 'e13', language: 'en', seen: 'counted',
    lines: [['dana', 'The icons for the pharmacy pages are not in the shared folder.'], ['dana', 'My mistake, uploading them tonight.']],
    answer: { says: [[2, 'My mistake, uploading them tonight.']], owner: 'dana', title: 'Upload the pharmacy icons to the shared folder', day: 'tonight', why: 'The person says they are doing the upload tonight.' },
  },
  {
    id: 'e14', language: 'en', seen: 'counted',
    lines: [['yousef', 'The lab team asked for one more week of testing.'], ['layla', 'They can have it. We extend the lab testing by a week.', 1], ['yousef', 'I’ll tell them.']],
    answer: { says: [[2, 'We extend the lab testing by a week.']], question: 'Does the lab testing get another week?', chosen: 'Extend it by a week', why: 'The request was approved in plain terms.' },
  },
  {
    id: 'e15', language: 'en', seen: 'counted',
    lines: [['hana', 'Is anyone able to book the big room for the demo?'], ['sami', 'Sure, I’ll do it this afternoon.', 1], ['hana', 'You are a star.']],
    answer: { says: [[1, 'Is anyone able to book the big room for the demo?'], [2, 'Sure, I’ll do it this afternoon.']], owner: 'sami', title: 'Reserve the big room for the demo', day: 'this afternoon', why: 'Sami responds positively to the request and gives a timeframe.' },
  },
  {
    id: 'e16', language: 'en', seen: 'counted',
    lines: [['tariq', 'Paper forms or the tablet at the front desk?'], ['hana', 'The clinic manager and I agreed on the tablet, with paper as a backup.', 1]],
    answer: { says: [[2, 'The clinic manager and I agreed on the tablet, with paper as a backup.']], question: 'What is used for check-in at the front desk?', chosen: 'The tablet, with paper as a backup', why: 'An agreement between two parties is reported as concluded.' },
  },
  {
    id: 'e17', language: 'en', seen: 'counted',
    lines: [['lina', 'I still need the list of holidays for the test data.'], ['yousef', 'You will have it from me by noon on Thursday.', 1]],
    answer: { says: [[2, 'You will have it from me by noon on Thursday.']], owner: 'yousef', title: 'Provide the holiday list for the test data', day: 'by noon on Thursday', why: 'Yousef guarantees delivery of the list to a colleague by a stated time.' },
  },
  {
    id: 'e18', language: 'en', seen: 'counted',
    lines: [['sami', 'The old tablets cannot run the new version.'], ['layla', 'Then we replace them, there is money left for it.'], ['sami', 'All twelve?'], ['layla', 'All of them.', 3]],
    answer: { says: [[2, 'Then we replace them, there is money left for it.']], question: 'What should be done about the old tablets?', chosen: 'Replace all of them', reason: 'there is money left for it', why: 'Layla announces the course of action and confirms its scope.' },
  },
  {
    id: 'a01', language: 'ar', seen: 'read',
    lines: [['hana', 'وصلتكم ملاحظاتي على تقرير المرحلة؟'], ['yousef', 'نعم، سأعدّل التقرير حسب ملاحظاتكم وأرسله غدًا.', 1]],
    answer: { says: [[2, 'سأعدّل التقرير حسب ملاحظاتكم وأرسله غدًا.']], owner: 'yousef', title: 'تعديل التقرير وفق الملاحظات وإرساله', day: 'غدًا', why: 'يلتزم يوسف بتعديل التقرير وإرساله في موعد محدد.' },
  },
  {
    id: 'a02', language: 'ar', seen: 'read',
    lines: [['sami', 'الدخول برسالة نصية أم بتطبيق التحقق؟'], ['layla', 'خلاص، نعتمد الدخول بخطوتين عبر التطبيق لأن الرسائل النصية مكلفة.', 1]],
    answer: { says: [[2, 'خلاص، نعتمد الدخول بخطوتين عبر التطبيق لأن الرسائل النصية مكلفة.']], question: 'ما طريقة الدخول المعتمدة في النظام؟', chosen: 'الدخول بخطوتين عبر التطبيق', reason: 'لأن الرسائل النصية مكلفة', why: 'تنص الرسالة على اعتماد خيار واحد مع ذكر السبب.' },
  },
  {
    id: 'a03', language: 'ar', seen: 'read',
    lines: [['lina', 'بيانات الاختبار ناقصة منذ أسبوع.'], ['sami', 'عندي، أكملها قبل يوم الأحد.', 1], ['lina', 'الله يعطيك العافية.']],
    answer: { says: [[2, 'عندي، أكملها قبل يوم الأحد.']], owner: 'sami', title: 'استكمال بيانات الاختبار الناقصة', day: 'قبل يوم الأحد', why: 'يتحمل سامي مسؤولية استكمال البيانات ويحدد موعدًا نهائيًا.' },
  },
  {
    id: 'a04', language: 'ar', seen: 'read',
    lines: [['dana', 'متى نبدأ التدريب، قبل العيد أم بعده؟'], ['layla', 'بعده. لا أحد متفرغ هذا الأسبوع.', 1], ['dana', 'تمام.']],
    answer: { says: [[1, 'متى نبدأ التدريب، قبل العيد أم بعده؟'], [2, 'بعده. لا أحد متفرغ هذا الأسبوع.']], question: 'متى يبدأ التدريب؟', chosen: 'بعد العيد', reason: 'لا أحد متفرغ هذا الأسبوع.', why: 'جاء الرد حاسمًا على سؤال مباشر.' },
  },
  {
    id: 'a05', language: 'ar', seen: 'read',
    lines: [['layla', 'نحتاج صيغة رسالة الاعتذار للمرضى.'], ['hana', 'أكتبها وأشارككم إياها يوم الثلاثاء.', 1]],
    answer: { says: [[2, 'أكتبها وأشارككم إياها يوم الثلاثاء.']], owner: 'hana', title: 'صياغة رسالة الاعتذار للمرضى ومشاركتها', day: 'يوم الثلاثاء', why: 'تتعهد هناء بكتابة الرسالة وتحدد اليوم.' },
  },
  {
    id: 'a06', language: 'ar', seen: 'read',
    lines: [['tariq', 'الخادم القديم يتوقف كل ليلة.'], ['tariq', 'سأنقل النظام إلى الخادم الجديد يوم الخميس.'], ['sami', 'أخيرًا.']],
    answer: { says: [[2, 'سأنقل النظام إلى الخادم الجديد يوم الخميس.']], owner: 'tariq', title: 'نقل النظام إلى الخادم الجديد', day: 'يوم الخميس', why: 'وعد صريح بتنفيذ عمل معين في يوم معين.' },
  },
  {
    id: 'a07', language: 'ar', seen: 'read',
    lines: [['yousef', 'الوزارة تسأل عن عدد العيادات في المرحلة الأولى.'], ['layla', 'أربع عيادات، والباقي بعد التقييم.', 1]],
    answer: { says: [[1, 'الوزارة تسأل عن عدد العيادات في المرحلة الأولى.'], [2, 'أربع عيادات، والباقي بعد التقييم.']], question: 'كم عيادة تشملها المرحلة الأولى؟', chosen: 'أربع عيادات، والباقي بعد التقييم', why: 'تجيب ليلى إجابة قاطعة عن السؤال المطروح.' },
  },
  {
    id: 'a08', language: 'ar', seen: 'read',
    lines: [['hana', 'من يقدر يراجع الترجمة الإنجليزية؟'], ['lina', 'أنا، أخلصها اليوم.', 1]],
    answer: { says: [[1, 'من يقدر يراجع الترجمة الإنجليزية؟'], [2, 'أنا، أخلصها اليوم.']], owner: 'lina', title: 'مراجعة الترجمة الإنجليزية', day: 'اليوم', why: 'تطوعت لينا للمراجعة استجابةً للطلب وحددت اليوم.' },
  },
  {
    id: 'a09', language: 'ar', seen: 'read',
    lines: [['dana', 'الشاشة الرئيسية مزدحمة.'], ['layla', 'اتفقنا مع العميل نشيل الأخبار منها.'], ['dana', 'ممتاز، أسهل بكثير.']],
    answer: { says: [[2, 'اتفقنا مع العميل نشيل الأخبار منها.']], question: 'هل تبقى الأخبار في الشاشة الرئيسية؟', chosen: 'إزالة الأخبار منها', why: 'تشير الرسالة إلى اتفاق تم مع العميل.' },
  },
  {
    id: 'a10', language: 'ar', seen: 'counted',
    lines: [['yousef', 'محضر الاجتماع الأخير لم يصل إلى العميل.'], ['hana', 'سأبعثه لهم غدًا صباحًا.', 1]],
    answer: { says: [[1, 'محضر الاجتماع الأخير لم يصل إلى العميل.'], [2, 'سأبعثه لهم غدًا صباحًا.']], owner: 'hana', title: 'إرسال محضر الاجتماع الأخير إلى العميل', day: 'غدًا', why: 'تؤكد هناء أنها ستتولى الإرسال وتذكر الموعد.' },
  },
  {
    id: 'a11', language: 'ar', seen: 'counted',
    lines: [['sami', 'التكامل مع المختبر ما زال يعطي أخطاء.'], ['yousef', 'سأحل المشكلة مع المختبر قبل نهاية الأسبوع.', 1]],
    answer: { says: [[2, 'سأحل المشكلة مع المختبر قبل نهاية الأسبوع.']], owner: 'yousef', title: 'معالجة أخطاء التكامل مع المختبر', day: 'قبل نهاية الأسبوع', why: 'التزام واضح من يوسف بحل المشكلة ضمن مهلة محددة.' },
  },
  {
    id: 'a12', language: 'ar', seen: 'counted',
    lines: [['lina', 'نختبر على كل المتصفحات؟'], ['layla', 'لا، على اثنين فقط: الأكثر استخدامًا عند العيادات.', 1]],
    answer: { says: [[1, 'نختبر على كل المتصفحات؟'], [2, 'لا، على اثنين فقط: الأكثر استخدامًا عند العيادات.']], question: 'على أي متصفحات يُجرى الاختبار؟', chosen: 'المتصفحان الأكثر استخدامًا عند العيادات', why: 'أُجيب عن السؤال بشكل نهائي وحُدد النطاق.' },
  },
  {
    id: 'a13', language: 'ar', seen: 'counted',
    lines: [['dana', 'الصور في صفحة المواعيد غير واضحة.'], ['dana', 'أستبدلها بصور أكبر وأرفعها يوم الاثنين.']],
    answer: { says: [[2, 'أستبدلها بصور أكبر وأرفعها يوم الاثنين.']], owner: 'dana', title: 'استبدال صور صفحة المواعيد بصور أكبر', day: 'يوم الاثنين', why: 'تعلن دانا عن خطوة ستنفذها بنفسها في يوم مسمى.' },
  },
  {
    id: 'a14', language: 'ar', seen: 'counted',
    lines: [['hana', 'المدربون يسألون: ورق أم عرض على الشاشة؟'], ['layla', 'الاثنين معًا، والورق للمراجعة بعد التدريب.', 1]],
    answer: { says: [[1, 'ورق أم عرض على الشاشة؟'], [2, 'الاثنين معًا، والورق للمراجعة بعد التدريب.']], question: 'بأي صيغة تُقدَّم مواد التدريب؟', chosen: 'ورق وعرض على الشاشة معًا', why: 'اختارت ليلى الجمع بين الخيارين وأوضحت الغرض.' },
  },
  {
    id: 'a15', language: 'ar', seen: 'counted',
    lines: [['tariq', 'نسيت أن أشارككم دليل التركيب.'], ['tariq', 'سأضيفه إلى المستندات اليوم.']],
    answer: { says: [[2, 'سأضيفه إلى المستندات اليوم.']], owner: 'tariq', title: 'إضافة دليل التركيب إلى المستندات', day: 'اليوم', why: 'يعد طارق بإضافة الدليل خلال اليوم نفسه.' },
  },
  {
    id: 'a16', language: 'ar', seen: 'counted',
    lines: [['sami', 'العيادة الغربية تطلب تأجيل التشغيل.'], ['layla', 'وافقت. ننتقل إلى العيادة الشرقية أولًا.', 1]],
    answer: { says: [[1, 'العيادة الغربية تطلب تأجيل التشغيل.'], [2, 'وافقت. ننتقل إلى العيادة الشرقية أولًا.']], question: 'أي عيادة يبدأ بها التشغيل؟', chosen: 'العيادة الشرقية أولًا', why: 'تصرح مديرة المشروع بموافقتها وتحدد الترتيب الجديد.' },
  },
  {
    id: 'a17', language: 'ar', seen: 'counted',
    lines: [['layla', 'يوسف، عندك قائمة الأجهزة المطلوبة؟'], ['yousef', 'ليست جاهزة، تكون عندك يوم الأربعاء.', 1]],
    answer: { says: [[1, 'عندك قائمة الأجهزة المطلوبة؟'], [2, 'ليست جاهزة، تكون عندك يوم الأربعاء.']], owner: 'yousef', title: 'تجهيز قائمة الأجهزة المطلوبة', day: 'يوم الأربعاء', why: 'أعطى يوسف موعدًا لتسليم القائمة ردًا على الاستفسار.' },
  },
  {
    id: 'a18', language: 'ar', seen: 'counted',
    lines: [['hana', 'هل نرسل الاستبيان بالبريد أم بالهاتف؟'], ['yousef', 'البريد أرخص.'], ['layla', 'بالبريد إذن، ونتصل بمن لا يرد.', 1]],
    answer: { says: [[3, 'بالبريد إذن، ونتصل بمن لا يرد.']], question: 'كيف يُرسل الاستبيان؟', chosen: 'بالبريد، مع الاتصال بمن لا يرد', reason: 'البريد أرخص.', why: 'حسمت ليلى النقاش باختيار إحدى الوسيلتين.' },
  },
  // Written after the check of 22 December 2026, before the list and the rule were changed for it.
  {
    id: 'e19', language: 'en', seen: 'later',
    lines: [['hana', 'The printer by the pharmacy jams on the new labels.'], ['sami', 'I’ll swap the label rolls first thing on Monday.', 1]],
    answer: { says: [[2, 'I’ll swap the label rolls first thing on Monday.']], owner: 'sami', title: 'Swap the label rolls on the pharmacy printer', day: 'on Monday', why: 'Sami says what he will do and names the day.' },
  },
  {
    id: 'e20', language: 'en', seen: 'later',
    lines: [['dana', 'Could the doctors see lab results in colour?'], ['lina', 'Easy enough. I will have it in the test build by Tuesday.', 1]],
    answer: { says: [[1, 'Could the doctors see lab results in colour?'], [2, 'I will have it in the test build by Tuesday.']], owner: 'lina', title: 'Show lab results in colour in the test build', day: 'by Tuesday', why: 'Lina agrees to the request and gives a day.' },
  },
  {
    id: 'e21', language: 'en', seen: 'later',
    lines: [['layla', 'The ministry sent its comments on the security plan, four pages.'], ['tariq', 'I will go through them and answer each one by Wednesday.', 1], ['layla', 'Thanks, that is a lot of pages.']],
    answer: { says: [[2, 'I will go through them and answer each one by Wednesday.']], owner: 'tariq', title: 'Answer the ministry comments on the security plan', day: 'by Wednesday', why: 'Tariq promises an answer to each comment by a given day.' },
  },
  {
    id: 'e22', language: 'en', seen: 'later',
    lines: [['yousef', 'We never wrote down how the nurses sign in when the network is out.'], ['yousef', 'I will write that page this week.']],
    answer: { says: [[2, 'I will write that page this week.']], owner: 'yousef', title: 'Write the page on signing in when the network is out', day: 'this week', why: 'He names the page he will write and when.' },
  },
  {
    id: 'e23', language: 'en', seen: 'later',
    lines: [['sami', 'Do we charge the tablets at the desk or in the store room?'], ['layla', 'In the store room, the desk has one socket.', 1]],
    answer: { says: [[2, 'In the store room, the desk has one socket.']], question: 'Where are the tablets charged?', chosen: 'In the store room', reason: 'the desk has one socket', why: 'The question is answered and the answer is final.' },
  },
  {
    id: 'e24', language: 'en', seen: 'later',
    lines: [['hana', 'Two clinics want to start in April and two after the summer.'], ['layla', 'We start all four together after the summer.', 1], ['hana', 'I will tell them.']],
    answer: { says: [[2, 'We start all four together after the summer.']], question: 'When do the four clinics start?', chosen: 'All four together, after the summer', why: 'It states what the project will do and rules out the earlier date.' },
  },
  {
    id: 'e25', language: 'en', seen: 'later',
    lines: [['dana', 'Arabic first or English first on the welcome page?'], ['hana', 'Arabic first. Most patients read it.', 1], ['dana', 'Good.']],
    answer: { says: [[2, 'Arabic first. Most patients read it.']], question: 'Which language comes first on the welcome page?', chosen: 'Arabic first', reason: 'Most patients read it.', why: 'Hana picks one of the two options.' },
  },
  {
    id: 'e26', language: 'en', seen: 'later',
    lines: [['tariq', 'The weekly backup takes six hours now.'], ['layla', 'Fine, move it to Friday night then, nobody works on Friday.', 1]],
    answer: { says: [[2, 'Fine, move it to Friday night then, nobody works on Friday.']], question: 'When does the weekly backup run?', chosen: 'On Friday night', reason: 'nobody works on Friday', why: 'Layla gives an instruction that settles when it runs.' },
  },
  {
    id: 'e27', language: 'en', seen: 'later',
    lines: [['lina', 'The vendor offers support by phone or by chat, not both.'], ['layla', 'Phone. Our front desks do not have time to type.', 1]],
    answer: { says: [[2, 'Phone. Our front desks do not have time to type.']], question: 'Which kind of support will the vendor provide?', chosen: 'Support by phone', reason: 'Our front desks do not have time to type.', why: 'A choice is made between the two offers.' },
  },
  {
    id: 'e28', language: 'en', seen: 'later',
    lines: [['yousef', 'If the lab link is down, do we stop bookings?'], ['layla', 'No, bookings stay open and the results follow later.', 1]],
    answer: { says: [[1, 'If the lab link is down, do we stop bookings?'], [2, 'No, bookings stay open and the results follow later.']], question: 'Do bookings stop when the lab link is down?', chosen: 'Bookings stay open and the results follow later', why: 'It is a clear rule given in reply to a question.' },
  },
  {
    id: 'a19', language: 'ar', seen: 'later',
    lines: [['hana', 'ملصقات الأدوية تطبع بحجم صغير جدًا.'], ['sami', 'أكبّر الخط وأجربها عندكم يوم الاثنين.', 1]],
    answer: { says: [[2, 'أكبّر الخط وأجربها عندكم يوم الاثنين.']], owner: 'sami', title: 'تكبير خط ملصقات الأدوية وتجربتها', day: 'يوم الاثنين', why: 'يذكر سامي ما سيفعله ويحدد اليوم.' },
  },
  {
    id: 'a20', language: 'ar', seen: 'later',
    lines: [['layla', 'اللجنة تريد مقارنة بين العرضين في صفحة واحدة.'], ['yousef', 'تصلكم الصفحة مني يوم الأربعاء.', 1]],
    answer: { says: [[1, 'اللجنة تريد مقارنة بين العرضين في صفحة واحدة.'], [2, 'تصلكم الصفحة مني يوم الأربعاء.']], owner: 'yousef', title: 'إعداد صفحة تقارن بين العرضين', day: 'يوم الأربعاء', why: 'يتعهد يوسف بإيصال الصفحة في يوم محدد.' },
  },
  {
    id: 'a21', language: 'ar', seen: 'later',
    lines: [['dana', 'زر الحجز لا يظهر على الجوالات القديمة.'], ['lina', 'سأصلحه وأبلغكم غدًا.', 1], ['dana', 'شكرًا لينا.']],
    answer: { says: [[2, 'سأصلحه وأبلغكم غدًا.']], owner: 'lina', title: 'إصلاح زر الحجز على الجوالات القديمة', day: 'غدًا', why: 'التزام بإصلاح الزر مع ذكر الموعد.' },
  },
  {
    id: 'a22', language: 'ar', seen: 'later',
    lines: [['hana', 'الممرضات يحتجن شرحًا مصورًا لفتح ملف المريض.'], ['hana', 'سأصوره في العيادة يوم الأحد.']],
    answer: { says: [[2, 'سأصوره في العيادة يوم الأحد.']], owner: 'hana', title: 'تصوير شرح لفتح ملف المريض', day: 'يوم الأحد', why: 'تعلن هناء أنها ستصور الشرح وتذكر المكان واليوم.' },
  },
  {
    id: 'a23', language: 'ar', seen: 'later',
    lines: [['sami', 'نضع الأجهزة عند الاستقبال أم في غرفة الانتظار؟'], ['layla', 'عند الاستقبال، حتى يساعد الموظف من يحتاج.', 1]],
    answer: { says: [[2, 'عند الاستقبال، حتى يساعد الموظف من يحتاج.']], question: 'أين توضع الأجهزة؟', chosen: 'عند الاستقبال', reason: 'حتى يساعد الموظف من يحتاج', why: 'جواب مباشر ينهي السؤال عن المكان.' },
  },
  {
    id: 'a24', language: 'ar', seen: 'later',
    lines: [['yousef', 'المورد عرض تدريبًا عن بعد أو في العيادات.'], ['layla', 'في العيادات، فالتدريب عن بعد لم ينجح المرة الماضية.', 1]],
    answer: { says: [[2, 'في العيادات، فالتدريب عن بعد لم ينجح المرة الماضية.']], question: 'أين يجري تدريب الموظفين؟', chosen: 'في العيادات', reason: 'التدريب عن بعد لم ينجح المرة الماضية', why: 'اختارت ليلى أحد العرضين.' },
  },
  {
    id: 'a25', language: 'ar', seen: 'later',
    lines: [['lina', 'كم مرة نذكر المريض بموعده؟'], ['hana', 'مرتين: قبل يوم وقبل ساعتين.', 1]],
    answer: { says: [[1, 'كم مرة نذكر المريض بموعده؟'], [2, 'مرتين: قبل يوم وقبل ساعتين.']], question: 'كم تذكيرًا يصل إلى المريض قبل موعده؟', chosen: 'تذكيران: قبل يوم وقبل ساعتين', why: 'ردت هناء على السؤال برقم محدد.' },
  },
  {
    id: 'a26', language: 'ar', seen: 'later',
    lines: [['tariq', 'النسخة القديمة تتوقف نهاية الشهر.'], ['layla', 'نبقيها شهرًا آخر للعيادتين المتأخرتين.', 1]],
    answer: { says: [[2, 'نبقيها شهرًا آخر للعيادتين المتأخرتين.']], question: 'متى تتوقف النسخة القديمة؟', chosen: 'بعد شهر آخر، من أجل العيادتين المتأخرتين', why: 'يحدد القرار مدة بقاء النسخة وسببه.' },
  },
  {
    id: 'a27', language: 'ar', seen: 'later',
    lines: [['dana', 'نكتب أسماء الأدوية بالعربية؟'], ['layla', 'بالإنجليزية كما في الوصفة، حتى لا يختلط الأمر على الصيدلي.', 1]],
    answer: { says: [[2, 'بالإنجليزية كما في الوصفة، حتى لا يختلط الأمر على الصيدلي.']], question: 'بأي لغة تكتب أسماء الأدوية؟', chosen: 'بالإنجليزية كما في الوصفة', reason: 'حتى لا يختلط الأمر على الصيدلي', why: 'حسم للسؤال مع ذكر السبب.' },
  },
  {
    id: 'a28', language: 'ar', seen: 'later',
    lines: [['hana', 'من يوافق على محتوى الرسائل؟'], ['layla', 'قسم الإعلام يوافق عليها، ونحن نرسلها فقط.', 1]],
    answer: { says: [[1, 'من يوافق على محتوى الرسائل؟'], [2, 'قسم الإعلام يوافق عليها، ونحن نرسلها فقط.']], question: 'من يعتمد محتوى الرسائل؟', chosen: 'قسم الإعلام', why: 'تحدد ليلى الجهة التي توافق على المحتوى.' },
  },
];
