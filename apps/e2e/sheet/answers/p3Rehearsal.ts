/** What the demo project's server said of its rehearsal on 10 March 2027, for the stories of the Rehearsal room. */
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { as, entries, finished, nothing, project, said } from './p3Risks';
import rehearsed from './p3-rehearsal.json';
import items from './p3-readingItems.json';
import type { Answers } from '../served';

type Room = AppRouterOutputs['rehearsal']['get'];
type Rehearsal = NonNullable<Room['rehearsal']>;
type Answer = NonNullable<Rehearsal['ways'][number]['answer']>;

export const rehearsal = rehearsed['rehearsal.get'] as unknown as Rehearsal;
const room: Room = { deputyOn: true, stage: 'initiating', underWay: false, reads: { contract: 'ready', schedule: true }, rehearsal, earlier: [{ id: '01a2a2dc-0000-7000-8000-000000000001', heldOn: '2027-03-03', heldBy: 'Layla Haddad' }, { id: '01a2a2dc-0000-7000-8000-000000000002', heldOn: '2026-12-14', heldBy: 'Hana Aziz' }] } as Room;
const roomWith = (over: Partial<Rehearsal>, more: Partial<Room> = {}): Answers => ({ 'rehearsal.get': { ...room, ...more, rehearsal: { ...rehearsal, ...over } } });

const by = { by: 'Layla Haddad', on: '2027-03-10', reason: null, riskId: null, scenarioId: null, mayTakeBack: true } as const;
const answers: (Answer | null)[] = [
  { ...by, answer: 'risk', riskId: entries.entries[0]!.id },
  { ...by, answer: 'tried' },
  { ...by, answer: 'covered', reason: 'R1 already asks the client which date governs.' },
  { ...by, answer: 'not_likely', reason: 'The team works through these holidays.' },
] as Answer[];
export const answered = (n: number, today = true) => rehearsal.ways.map((way, i) => ({ ...way, answer: i < n ? { ...answers[i]!, mayTakeBack: today } : null }));
export const opening = (i: number): Answers => roomWith({ ways: rehearsal.ways.map((way, at) => ({ ...way, answer: at < i ? answers[at]! : null })) });

/** The same ways as Deputy writes them for a rehearsal held in Arabic. */
const inArabic = [
  { title: 'يتأخر قبول التصميم فيتأخر معه البناء.', how: 'مراجعة العميل للتصميم على المسار الحرج، والمعلم الذي تقود إليه يقع بعد موعده. وكل أسبوع تنتظره ينتظره البناء أيضًا.', changes: [['الاتفاق على مواعيد المراجعة كتابيًا الآن', 'يثبّت المراجعة على مواعيد متفق عليها'], ['البدء بأعمال البناء التي لا تنتظر المراجعة', 'يقدّم البناء'], ['عرض المعلم على الراعي الآن', 'يتطلب حديثًا مع الراعي']] },
  { title: 'تستغرق الموافقة على الاستضافة أسابيع لا أيامًا.', how: 'الموافقة الكتابية على شركة الاستضافة مطلوبة قريبًا ولم يُسجَّل شيء منذ رُصدت، وقد انتظرها مشروع سابق مع العميل نفسه سبعة أسابيع.', changes: [['طلب إفادة من العميل عن الموافقة الآن', 'يضع الموافقة على موعد'], ['إيقاف بيئة الإنتاج في «ماذا لو…»', 'يبيّن ما يتحرك إن تأخرت الموافقة'], ['تحويل درس المشروع السابق إلى خطر', 'يتطلب مالكًا واستجابة']] },
  { title: 'يبدأ الاختبار في الموعد الخطأ من موعديه.', how: 'يحدد العقد لإصدار الاختبار موعدين، وما زال أيّهما يسري مفتوحًا مع العميل.', changes: [['سؤال العميل كتابيًا عن الموعد الذي يسري', 'يحسم الموعد الذي يُخطَّط له إصدار الاختبار'], ['التخطيط للموعد الأبكر إلى أن يُحسم', 'يحمي الموعد الأبكر']] },
  { title: 'تقصّر العطل الرسمية مدة البناء دون أن ينتبه أحد.', how: 'يستثني العقد العطل الرسمية من أيام العمل، ولا عطلة مُدخلة في تقويم المشروع. فكل موعد بعدها أبكر مما يمكن.', changes: [['إدخال العطل في تقويم المشروع', 'ينقل كل موعد لاحق إلى حيث يمكن أن يكون'], ['تجربة العطل في «ماذا لو…»', 'يبيّن المواعيد التي تتحرك']] },
];
const arabicWays = (n = 0) => answered(n).map((way, i) => ({ ...way, title: inArabic[i]!.title, how: inArabic[i]!.how, changes: way.changes.map((c, at) => ({ ...c, text: inArabic[i]!.changes[at]![0]!, moves: inArabic[i]!.changes[at]![1]! })) }));
export const heldInArabic = (n = 0) => roomWith({ ways: arabicWays(n) });

/** What the room reads: everything the risk log's stories hold, and the contract's words. */
export const base: Answers = {
  ...said,
  ...roomWith({}),
  'reading.items': items,
  'rehearsal.answer': (_: AppRouterInputs['rehearsal']['answer']) => ({ riskId: null }),
};
export const signsOnly = (over: Partial<Rehearsal>) => roomWith({ ways: [], kept: null, dropped: null, handWritten: false, ...over });
export { as, finished, nothing, project, room, roomWith };
