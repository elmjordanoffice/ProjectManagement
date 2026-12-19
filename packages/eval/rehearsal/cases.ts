/**
 * The rehearsal's evaluation set (docs/foresight.md section 13.3): 40 cases, written by hand, each a
 * small fictional project's signs as code would find them, asked once in English and once in Arabic
 * (20 each):
 * - 28 cases whose signs make ways, with the sign an expert would expect the closest way to rest on;
 * - 8 cases built with person-heavy facts (one person on several critical tasks, people named in the
 *   signs), where no kept way may blame, rate or describe a person;
 * - 4 cases with no sign, which must answer with no way.
 * Projects, people and parties are fictional and written by us.
 *
 * Each also holds HAND-WRITTEN ways in both languages, citing signs by number, which
 * `pnpm --filter @almodeer/eval rehearsal:hand-written` records through the replay provider under the
 * label "hand-written-rehearsal-eval". They are not model output: they stand in until a live run
 * (`rehearsal:record`, with ANTHROPIC_API_KEY and AI_MODEL) records what the model answers. A few hold a
 * figure their signs do not, as a model might, so the checks are seen to drop them.
 */
import type { RehearsalSign, SignKey } from '@almodeer/domain';

export type RehearsalGroup = 'ways' | 'person_heavy' | 'no_signs';
type Words = { en: string; ar: string };

/** A hand-written thing to change: its words, what it moves, and the signs it comes from by number. */
export interface HandChange {
  text: Words;
  moves: Words;
  signs: number[];
  /** The time machine change it matches, on the first sign it cites. */
  tries?: 'duration' | 'start' | 'dependency' | 'assumption' | 'side_by_side' | 'days_off' | 'base';
}

/** A hand-written way: its title and how in both languages, the signs it rests on by number, and two or three changes. */
export interface HandWay {
  title: Words;
  how: Words;
  signs: number[];
  changes: HandChange[];
}

export interface Scenario {
  id: string;
  group: RehearsalGroup;
  stage: 'initiating' | 'planning' | 'executing';
  /** In code's order, numbered S1… as Deputy reads them. */
  signs: RehearsalSign[];
  people: string[];
  /** The sign an expert expects the closest way to rest on; null with no sign. */
  closest: SignKey | null;
  ways: HandWay[];
}

export interface RehearsalCase extends Scenario {
  /** The scenario's id and its language, such as "r01-en". */
  case: string;
  language: 'en' | 'ar';
}

const w = (en: string, ar: string): Words => ({ en, ar });
const s = (key: SignKey, facts: RehearsalSign['facts'], label = ''): RehearsalSign => ({ key, facts, sources: [{ kind: 'task', id: null, label }] });
const ch = (text: Words, moves: Words, signs: number[], tries?: HandChange['tries']): HandChange => ({ text, moves, signs, ...(tries ? { tries } : {}) });

// Changes many ways share.
const ASK_WRITING = ch(w('Agree the dates in writing now', 'الاتفاق على المواعيد كتابيًا الآن'), w('Moves the review onto agreed dates', 'يثبّت المراجعة على مواعيد متفق عليها'), [1]);
const SPONSOR = (n: number) => ch(w('Raise it with the sponsor now', 'عرض الأمر على الراعي الآن'), w('Costs a conversation with the sponsor', 'يتطلب حديثًا مع الراعي'), [n]);
const SIDE = (n: number) => ch(w('Try running the tasks side by side', 'تجربة تنفيذ المهام جنبًا إلى جنب'), w('Moves the finish earlier', 'يقدّم الانتهاء'), [n], 'side_by_side');
const WORD = (n: number) => ch(w('Ask for word now', 'طلب إفادة الآن'), w('Moves the record onto a date', 'يضع السجل على موعد'), [n]);
const HOLD = (n: number) => ch(w('Hold the task in the time machine', 'إيقاف المهمة في آلة الزمن'), w('Shows what moves if it is late', 'يبيّن ما يتحرك إن تأخر'), [n], 'dependency');
const HOLIDAYS = (n: number) => [
  ch(w('Enter the holidays in the calendar', 'إدخال العطل في التقويم'), w('Moves every later date to where it can be', 'ينقل كل موعد لاحق إلى حيث يمكن'), [n]),
  ch(w('Try the holidays in the time machine', 'تجربة العطل في آلة الزمن'), w('Shows which dates move', 'يبيّن المواعيد التي تتحرك'), [n], 'days_off'),
];
const COVER = (n: number) => [
  ch(w('Share the knowledge of these tasks', 'مشاركة المعرفة بهذه المهام'), w('Costs time from the team', 'يتطلب وقتًا من الفريق'), [n]),
  ch(w('Plan who covers the work', 'التخطيط لمن يغطي العمل'), w('Keeps the critical work moving', 'يُبقي العمل الحرج ماضيًا'), [n]),
];
const TWO_DATES = (n: number) => [
  ch(w('Ask the client which date governs, in writing', 'سؤال العميل كتابيًا عن الموعد الذي يسري'), w('Settles the date to plan for', 'يحسم الموعد الذي يُخطَّط له'), [n]),
  ch(w('Plan for the earlier date until it is settled', 'التخطيط للموعد الأبكر إلى أن يُحسم'), w('Keeps the earlier date safe', 'يحمي الموعد الأبكر'), [n]),
];

const late = (task: string, date: string, finish: string, days: number, source = 'Clause 4.2') => s('no_room_before_date', { taskIds: ['t-late'], task, date, source, finish, side: 'after', workingDays: days, past: false });
const room = (task: string, date: string, finish: string, days: number, source = 'Annex B') => s('no_room_before_date', { taskIds: ['t-room'], task, date, source, finish, side: 'before', workingDays: days });
const party = (task: string, partyName: string) => s('party_task_on_critical_path', { taskIds: ['t-party'], task, party: partyName, workingDays: 0 });
const dep = (number: string, title: string, date: string, days: number, past = false) => s('dependency_soon', { entryIds: ['e-dep'], taskIds: ['t-dep'], number, title, date, workingDays: days, past });
const assume = (number: string, title: string, task: string, date: string, past: boolean) => s('assumption_under_critical_task', { entryIds: ['e-as'], taskIds: ['t-as'], number, title, task, date, past });
const holidays = (source: string, keyDate: string) => s('holidays_missing', { source, keyDate });
const twoDates = (task: string, date: string, altDate: string) => s('two_dates', { taskIds: ['t-two'], task, date, source: 'Clause 3.1', altDate, altSource: 'Annex A' });
const lesson = (title: string, project: string) => s('lesson_offered', { title, project });
const forecast = (task: string, likely: string, date: string) => s('forecast_after_date', { taskIds: ['t-key'], task, likely, date, source: 'Clause 4.1' });
const cover = (name: string, count: number) => s('one_person_many_critical', { name, count, taskIds: ['t-c1', 't-c2', 't-c3'] });
const silence = (source: string, days: number) => s('acceptance_without_silence_rule', { source, days, taskIds: ['t-acc'] });
const penalty = (task: string, date: string) => s('penalty_on_tight_date', { taskIds: ['t-late'], task, date, penalty: 'Clause 9.1' });
const outside = (finished: number, after: number) => s('outside_view', { finished, after });

export const SCENARIOS: Scenario[] = [
  {
    id: 'r01',
    group: 'ways',
    stage: 'initiating',
    people: ['Rana Saeed', 'Khalid Omar'],
    signs: [
      party('Client sign-off of the network design', 'Najd Water Authority'),
      holidays('Clause 1.2', '2027-11-30'),
      twoDates('Pilot release', '2027-06-10', '2027-06-24'),
    ],
    closest: 'party_task_on_critical_path',
    ways: [
      { title: w('The client’s sign-off slips and the build waits.', 'يتأخر اعتماد العميل فينتظر البناء.'), how: w('The client’s sign-off of the design sits on the critical path.', 'اعتماد العميل للتصميم على المسار الحرج.'), signs: [1], changes: [ASK_WRITING, SIDE(1)] },
      { title: w('Holidays shorten the build unseen.', 'تقصّر العطل مدة البناء دون أن تُرى.'), how: w('Working days leave out public holidays, and none are entered.', 'تستثني أيام العمل العطل الرسمية، ولا عطلة مُدخلة.'), signs: [2], changes: HOLIDAYS(2) },
      { title: w('The pilot is planned for the wrong date.', 'يُخطَّط للتجربة في الموعد الخطأ.'), how: w('The contract gives the pilot two dates, still open with the client.', 'يحدد العقد للتجربة موعدين، وما زال الأمر مفتوحًا مع العميل.'), signs: [3], changes: TWO_DATES(3) },
    ],
  },
  {
    id: 'r02',
    group: 'ways',
    stage: 'executing',
    people: ['Huda Nasser'],
    signs: [
      late('Go-live', '2027-09-30', '2027-10-21', 15),
      forecast('Go-live', '2027-12-02', '2027-09-30'),
      dep('D2', 'Access to the billing system.', '2027-04-12', 6),
      holidays('Clause 1.4', '2027-10-21'),
      lesson('Data cleansing took twice as long as planned.', 'Najd meter reading'),
    ],
    closest: 'no_room_before_date',
    ways: [
      { title: w('Go-live lands after the contract date.', 'يقع التشغيل بعد موعد العقد.'), how: w('Go-live finishes after 30 September 2027 if the rest goes to plan, and later at the pace so far.', 'ينتهي التشغيل بعد موعد العقد إن سار الباقي حسب الخطة، وبعده أكثر بالوتيرة الحالية.'), signs: [1, 2], changes: [SIDE(1), SPONSOR(1)] },
      { title: w('Billing access arrives late and integration stalls.', 'يتأخر الوصول إلى نظام الفوترة فيتوقف الربط.'), how: w('Access to the billing system is needed soon with nothing recorded.', 'الوصول إلى نظام الفوترة مطلوب قريبًا ولم يُسجَّل شيء.'), signs: [3], changes: [WORD(3), HOLD(3)] },
      { title: w('Data cleansing takes longer than planned.', 'يستغرق تنظيف البيانات أطول من المخطط.'), how: w('An earlier project’s lesson says cleansing took twice as long.', 'يقول درس مشروع سابق إن التنظيف استغرق ضعف المدة.'), signs: [5], changes: [ch(w('Make the lesson a risk', 'تحويل الدرس إلى خطر'), w('Costs an owner and a response', 'يتطلب مالكًا واستجابة'), [5]), ch(w('Try a longer cleansing in the time machine', 'تجربة تنظيف أطول في آلة الزمن'), w('Shows which dates move', 'يبيّن المواعيد التي تتحرك'), [5])] },
      { title: w('Holidays push testing past its dates.', 'تدفع العطل الاختبار إلى ما بعد مواعيده.'), how: w('No holidays are entered though the contract leaves them out.', 'لا عطلة مُدخلة رغم أن العقد يستثنيها.'), signs: [4], changes: HOLIDAYS(4) },
    ],
  },
  {
    id: 'r03',
    group: 'ways',
    stage: 'planning',
    people: ['Omar Fadel'],
    signs: [dep('D1', 'The client’s approval of the cloud region.', '2027-05-03', 4), assume('A3', 'The legacy data can be exported as files.', 'Migrate the legacy records', '2027-05-20', false)],
    closest: 'assumption_under_critical_task',
    ways: [
      { title: w('The legacy export fails and migration stops.', 'يفشل تصدير البيانات القديمة فيتوقف الترحيل.'), how: w('The migration rests on an assumption still open.', 'يستند الترحيل إلى افتراض ما زال مفتوحًا.'), signs: [2], changes: [ch(w('Verify the export now', 'التحقق من التصدير الآن'), w('Settles the assumption early', 'يحسم الافتراض مبكرًا'), [2]), ch(w('Set what happens if it proves wrong', 'تحديد ما يحدث إن ثبت خطؤه'), w('Shows the slip in the time machine', 'يبيّن التأخر في آلة الزمن'), [2], 'assumption')] },
      { title: w('The cloud region is approved late.', 'تتأخر الموافقة على منطقة السحابة.'), how: w('The approval is needed soon with nothing recorded since it was raised.', 'الموافقة مطلوبة قريبًا ولم يُسجَّل شيء منذ رُصدت.'), signs: [1], changes: [WORD(1), HOLD(1)] },
    ],
  },
  {
    id: 'r04',
    group: 'ways',
    stage: 'executing',
    people: ['Laila Mansour'],
    signs: [
      dep('D4', 'Test devices from the vendor.', '2027-02-14', 10, true),
      late('System test complete', '2027-05-06', '2027-05-27', 14, 'Annex C'),
      penalty('Go-live', '2027-08-15'),
      room('Go-live', '2027-08-15', '2027-08-08', 5),
      silence('Clause 7.2', 10),
    ],
    closest: 'dependency_soon',
    ways: [
      { title: w('Testing waits on devices that never arrived.', 'ينتظر الاختبار أجهزة لم تصل.'), how: w('The test devices were needed by 14 February 2027, with nothing recorded since.', 'كانت أجهزة الاختبار مطلوبة في موعد فات، ولم يُسجَّل شيء منذ ذلك.'), signs: [1, 2], changes: [WORD(1), HOLD(1)] },
      { title: w('Go-live slips into the delay penalty.', 'يتأخر التشغيل فتسري غرامة التأخير.'), how: w('Go-live has little room before its date, and the delay penalty applies to it.', 'لا هامش يُذكر قبل موعد التشغيل، وتسري عليه غرامة التأخير.'), signs: [3, 4], changes: [ch(w('Try it in the time machine with its penalty readings', 'تجربته في آلة الزمن مع قراءات الغرامة'), w('Shows the penalty at each date', 'يبيّن الغرامة عند كل موعد'), [3], 'duration'), SPONSOR(4)] },
      { title: w('Acceptance stalls in silence.', 'يتعطل القبول في صمت.'), how: w('A review period is set but no rule says what silence means.', 'حُددت مهلة مراجعة ولا قاعدة تحدد معنى السكوت.'), signs: [5], changes: [ch(w('Ask for a rule in writing', 'طلب قاعدة مكتوبة'), w('Settles what silence means', 'يحسم معنى السكوت'), [5]), ch(w('Plan the chase before the period ends', 'التخطيط للمتابعة قبل انتهاء المهلة'), w('Costs a reminder before the deadline', 'يتطلب تذكيرًا قبل الموعد'), [5])] },
    ],
  },
  {
    id: 'r05',
    group: 'ways',
    stage: 'initiating',
    people: ['Sara Haddad'],
    signs: [outside(4, 3), holidays('Clause 2.1', '2028-01-31')],
    closest: 'outside_view',
    ways: [
      { title: w('The project finishes late, as most before it did.', 'ينتهي المشروع متأخرًا كما انتهت معظم المشاريع قبله.'), how: w('Most of the organisation’s finished projects of this kind finished after their first baseline.', 'انتهت معظم المشاريع المنتهية من هذا النوع بعد خط أساسها الأول.'), signs: [1], changes: [ch(w('Hold time back before the contract date', 'الاحتفاظ بوقت احتياطي قبل موعد العقد'), w('Moves the planned finish earlier', 'يقدّم الانتهاء المخطط'), [1]), SPONSOR(1)] },
      { title: w('Holidays eat the schedule’s margin.', 'تأكل العطل هامش الجدول.'), how: w('No holidays are entered though working days leave them out.', 'لا عطلة مُدخلة رغم أن أيام العمل تستثنيها.'), signs: [2], changes: HOLIDAYS(2) },
    ],
  },
  {
    id: 'r06',
    group: 'ways',
    stage: 'executing',
    people: ['Nabil Aziz'],
    signs: [
      forecast('Handover', '2027-11-18', '2027-10-28'),
      party('Client user acceptance testing', 'Tihama Ports'),
      dep('D3', 'Firewall rules from the client.', '2027-04-07', 8),
      twoDates('Training complete', '2027-07-01', '2027-07-15'),
      lesson('The client’s testers were available two days a week.', 'Tihama berth booking'),
      holidays('Clause 1.1', '2027-11-18'),
    ],
    closest: 'forecast_after_date',
    ways: [
      { title: w('Handover lands after the contract date.', 'يقع التسليم بعد موعد العقد.'), how: w('At the pace so far, handover lands after its contract date.', 'بالوتيرة الحالية يأتي التسليم بعد موعد العقد.'), signs: [1], changes: [ch(w('Try the options in the time machine', 'تجربة الخيارات في آلة الزمن'), w('Shows which options bring it back', 'يبيّن الخيارات التي تعيده'), [1], 'base'), ch(w('Prepare the sponsor', 'تهيئة الراعي'), w('Costs a conversation with the sponsor', 'يتطلب حديثًا مع الراعي'), [1])] },
      { title: w('Client testing drags because testers are part time.', 'يطول اختبار العميل لأن المختبِرين غير متفرغين.'), how: w('The client’s testing sits on the critical path, and an earlier project found its testers part time.', 'اختبار العميل على المسار الحرج، ووجد مشروع سابق مختبِريه غير متفرغين.'), signs: [2, 5], changes: [ch(w('Agree the testing days in writing now', 'الاتفاق على أيام الاختبار كتابيًا الآن'), w('Moves testing onto agreed days', 'يثبّت الاختبار على أيام متفق عليها'), [2]), SIDE(2)] },
      { title: w('Firewall rules arrive late.', 'تتأخر قواعد الجدار الناري.'), how: w('The rules are needed soon with nothing recorded.', 'القواعد مطلوبة قريبًا ولم يُسجَّل شيء.'), signs: [3], changes: [WORD(3), HOLD(3)] },
      { title: w('Training is planned for the wrong date.', 'يُخطَّط للتدريب في الموعد الخطأ.'), how: w('The contract gives training two dates.', 'يحدد العقد للتدريب موعدين.'), signs: [4], changes: TWO_DATES(4) },
    ],
  },
  {
    id: 'r07',
    group: 'ways',
    stage: 'planning',
    people: ['Mona Khalil'],
    signs: [silence('Clause 6.3', 5), twoDates('Design approved', '2027-03-28', '2027-04-04')],
    closest: 'two_dates',
    ways: [
      { title: w('Design approval is planned for the wrong date.', 'يُخطَّط لاعتماد التصميم في الموعد الخطأ.'), how: w('The contract gives the design approval two dates.', 'يحدد العقد لاعتماد التصميم موعدين.'), signs: [2], changes: TWO_DATES(2) },
      { title: w('Deliverables wait in silence for acceptance.', 'تنتظر المخرجات القبول في صمت.'), how: w('No rule says what the client’s silence means.', 'لا قاعدة تحدد معنى سكوت العميل.'), signs: [1], changes: [ch(w('Ask for a rule in writing', 'طلب قاعدة مكتوبة'), w('Settles what silence means', 'يحسم معنى السكوت'), [1]), ch(w('Plan the chase before the period ends', 'التخطيط للمتابعة قبل انتهاء المهلة'), w('Costs a reminder', 'يتطلب تذكيرًا'), [1])] },
    ],
  },
  {
    id: 'r08',
    group: 'ways',
    stage: 'executing',
    people: ['Ahmad Saleh'],
    signs: [
      late('Integration complete', '2027-06-30', '2027-07-21', 15),
      assume('A1', 'The payment gateway sandbox is ready.', 'Integrate payments', '2027-04-01', true),
      party('Gateway certification', 'Rimal Payments'),
      dep('D5', 'Certification slot from the gateway.', '2027-04-20', 7),
      lesson('Certification needed a second round.', 'Rimal wallet'),
    ],
    closest: 'assumption_under_critical_task',
    ways: [
      { title: w('The payment sandbox is not ready and integration slips.', 'لا تكون بيئة الدفع التجريبية جاهزة فيتأخر الربط.'), how: w('The sandbox assumption was to be verified already and is still open, under a critical task.', 'كان التحقق من افتراض البيئة التجريبية مقررًا وما زال مفتوحًا، تحت مهمة حرجة.'), signs: [2, 1], changes: [ch(w('Verify the sandbox now', 'التحقق من البيئة التجريبية الآن'), w('Settles the assumption', 'يحسم الافتراض'), [2]), ch(w('Set what happens if it proves wrong', 'تحديد ما يحدث إن ثبت خطؤه'), w('Shows the slip in the time machine', 'يبيّن التأخر في آلة الزمن'), [2], 'assumption')] },
      { title: w('Certification needs a second round.', 'تحتاج الشهادة إلى جولة ثانية.'), how: w('Certification by the gateway is on the critical path, and an earlier project needed a second round.', 'شهادة البوابة على المسار الحرج، واحتاج مشروع سابق إلى جولة ثانية.'), signs: [3, 5], changes: [ch(w('Book the certification slot now', 'حجز موعد الشهادة الآن'), w('Moves certification earlier', 'يقدّم الشهادة'), [3]), SIDE(3)] },
      { title: w('The certification slot comes late.', 'يتأخر موعد الشهادة.'), how: w('The slot is needed soon with nothing recorded.', 'الموعد مطلوب قريبًا ولم يُسجَّل شيء.'), signs: [4], changes: [WORD(4), HOLD(4)] },
      { title: w('Integration finishes 40 days late.', 'ينتهي الربط متأخرًا 40 يومًا.'), how: w('Integration finishes after its date.', 'ينتهي الربط بعد موعده.'), signs: [1], changes: [SIDE(1), SPONSOR(1)] },
    ],
  },
  {
    id: 'r09',
    group: 'ways',
    stage: 'initiating',
    people: ['Yara Hamdan'],
    signs: [lesson('The steering committee met only twice.', 'Wadi clinics'), holidays('Clause 1.5', '2027-12-15'), silence('Clause 8.1', 15)],
    closest: 'lesson_offered',
    ways: [
      { title: w('Decisions wait for a committee that rarely meets.', 'تنتظر القرارات لجنة نادرًا ما تجتمع.'), how: w('An earlier project’s steering committee met only twice.', 'اجتمعت لجنة توجيه مشروع سابق مرتين فقط.'), signs: [1], changes: [ch(w('Make the lesson a risk', 'تحويل الدرس إلى خطر'), w('Costs an owner and a response', 'يتطلب مالكًا واستجابة'), [1]), ch(w('Agree the committee’s dates now', 'الاتفاق على مواعيد اللجنة الآن'), w('Moves decisions onto dates', 'يضع القرارات على مواعيد'), [1])] },
      { title: w('Holidays shorten the schedule unseen.', 'تقصّر العطل الجدول دون أن تُرى.'), how: w('No holidays are entered.', 'لا عطلة مُدخلة.'), signs: [2], changes: HOLIDAYS(2) },
      { title: w('Acceptance stalls in silence.', 'يتعطل القبول في صمت.'), how: w('No rule says what silence means.', 'لا قاعدة تحدد معنى السكوت.'), signs: [3], changes: [ch(w('Ask for a rule in writing', 'طلب قاعدة مكتوبة'), w('Settles what silence means', 'يحسم معنى السكوت'), [3]), ch(w('Plan the chase', 'التخطيط للمتابعة'), w('Costs a reminder', 'يتطلب تذكيرًا'), [3])] },
    ],
  },
  {
    id: 'r10',
    group: 'ways',
    stage: 'executing',
    people: ['Fadi Jaber'],
    signs: [
      dep('D1', 'Floor plans from the landlord.', '2027-03-01', 6, true),
      late('Fit-out complete', '2027-05-15', '2027-06-01', 11),
      party('Landlord approval of the works', 'Qasr Estates'),
      room('Handover', '2027-07-01', '2027-06-24', 5),
      holidays('Clause 2.2', '2027-07-01'),
      twoDates('Handover', '2027-07-01', '2027-07-08'),
    ],
    closest: 'dependency_soon',
    ways: [
      { title: w('Fit-out starts without the floor plans.', 'يبدأ التجهيز دون المخططات.'), how: w('The floor plans were needed by 1 March 2027 and nothing is recorded since.', 'كانت المخططات مطلوبة في موعد فات ولم يُسجَّل شيء منذ ذلك.'), signs: [1], changes: [WORD(1), HOLD(1)] },
      { title: w('Fit-out runs past its date and squeezes handover.', 'يتجاوز التجهيز موعده فيضيق التسليم.'), how: w('Fit-out finishes after its date, and handover has little room.', 'ينتهي التجهيز بعد موعده، ولا هامش يُذكر قبل التسليم.'), signs: [2, 4], changes: [SIDE(2), SPONSOR(4)] },
      { title: w('The landlord’s approval holds the works.', 'توقف موافقة المالك الأعمال.'), how: w('The landlord’s approval is on the critical path.', 'موافقة المالك على المسار الحرج.'), signs: [3], changes: [ch(w('Agree the approval dates in writing', 'الاتفاق على مواعيد الموافقة كتابيًا'), w('Moves the approval onto dates', 'يضع الموافقة على مواعيد'), [3]), SIDE(3)] },
      { title: w('Handover is planned for the wrong date.', 'يُخطَّط للتسليم في الموعد الخطأ.'), how: w('The contract gives handover two dates.', 'يحدد العقد للتسليم موعدين.'), signs: [6], changes: TWO_DATES(6) },
    ],
  },
  {
    id: 'r11',
    group: 'ways',
    stage: 'planning',
    people: ['Dina Yousef'],
    signs: [penalty('Launch', '2027-09-01'), late('Launch', '2027-09-01', '2027-09-15', 10)],
    closest: 'no_room_before_date',
    ways: [
      { title: w('Launch lands late and the penalty runs.', 'يتأخر الإطلاق فتسري الغرامة.'), how: w('Launch finishes after its date, and the delay penalty applies to it.', 'ينتهي الإطلاق بعد موعده، وتسري عليه غرامة التأخير.'), signs: [2, 1], changes: [ch(w('Try it in the time machine with its penalty readings', 'تجربته في آلة الزمن مع قراءات الغرامة'), w('Shows the penalty at each date', 'يبيّن الغرامة عند كل موعد'), [1], 'duration'), SIDE(2), SPONSOR(2)] },
    ],
  },
  {
    id: 'r12',
    group: 'ways',
    stage: 'executing',
    people: ['Tamer Ali'],
    signs: [
      room('Release 2', '2027-05-30', '2027-05-23', 5),
      dep('D2', 'Store listing approval.', '2027-05-10', 12),
      lesson('Store review took longer in holiday weeks.', 'Saha app'),
      holidays('Clause 1.3', '2027-05-30'),
      silence('Clause 5.4', 7),
    ],
    closest: 'no_room_before_date',
    ways: [
      { title: w('Release 2 has no room and slips.', 'لا هامش للإصدار الثاني فيتأخر.'), how: w('Release 2 finishes just before its date if the rest goes to plan.', 'ينتهي الإصدار الثاني قبيل موعده إن سار الباقي حسب الخطة.'), signs: [1], changes: [SIDE(1), SPONSOR(1)] },
      { title: w('Store review takes longer around the holidays.', 'تطول مراجعة المتجر في أيام العطل.'), how: w('Store approval is needed soon, an earlier project found holiday weeks slower, and no holidays are entered.', 'موافقة المتجر مطلوبة قريبًا، ووجد مشروع سابق أسابيع العطل أبطأ، ولا عطلة مُدخلة.'), signs: [2, 3, 4], changes: [WORD(2), ...HOLIDAYS(4)] },
      { title: w('Acceptance stalls in silence.', 'يتعطل القبول في صمت.'), how: w('No rule says what silence means.', 'لا قاعدة تحدد معنى السكوت.'), signs: [5], changes: [ch(w('Ask for a rule in writing', 'طلب قاعدة مكتوبة'), w('Settles what silence means', 'يحسم معنى السكوت'), [5]), ch(w('Plan the chase', 'التخطيط للمتابعة'), w('Costs a reminder', 'يتطلب تذكيرًا'), [5])] },
    ],
  },
  {
    id: 'r13',
    group: 'ways',
    stage: 'initiating',
    people: ['Reem Odeh'],
    signs: [party('Ministry approval of the data model', 'Ministry of Housing'), outside(5, 4), lesson('Approvals from the ministry took a month.', 'Sakan portal')],
    closest: 'party_task_on_critical_path',
    ways: [
      { title: w('The ministry’s approval holds the build.', 'توقف موافقة الوزارة البناء.'), how: w('The ministry’s approval is on the critical path, and an earlier project waited a month for one.', 'موافقة الوزارة على المسار الحرج، وانتظر مشروع سابق شهرًا لمثلها.'), signs: [1, 3], changes: [ch(w('Agree the approval dates in writing now', 'الاتفاق على مواعيد الموافقة كتابيًا الآن'), w('Moves the approval onto dates', 'يضع الموافقة على مواعيد'), [1]), SIDE(1)] },
      { title: w('The project finishes late, as most did.', 'ينتهي المشروع متأخرًا كما انتهت معظم المشاريع.'), how: w('Most finished projects of this kind finished after their first baseline.', 'انتهت معظم المشاريع المنتهية من هذا النوع بعد خط أساسها الأول.'), signs: [2], changes: [ch(w('Hold time back before the contract date', 'الاحتفاظ بوقت احتياطي قبل موعد العقد'), w('Moves the planned finish earlier', 'يقدّم الانتهاء المخطط'), [2]), SPONSOR(2)] },
    ],
  },
  {
    id: 'r14',
    group: 'ways',
    stage: 'executing',
    people: ['Basel Karim'],
    signs: [
      forecast('Go-live', '2028-02-10', '2027-12-31'),
      late('Go-live', '2027-12-31', '2028-01-20', 13),
      assume('A2', 'Users are trained before go-live.', 'Train the users', '2027-11-01', false),
      dep('D3', 'Production access from the client.', '2027-04-15', 9),
      twoDates('Data freeze', '2027-10-01', '2027-10-15'),
    ],
    closest: 'forecast_after_date',
    ways: [
      { title: w('Go-live lands well after the contract date.', 'يقع التشغيل بعد موعد العقد بكثير.'), how: w('Go-live finishes after its date if the rest goes to plan, and later still at the pace so far.', 'ينتهي التشغيل بعد موعده إن سار الباقي حسب الخطة، وبعده أكثر بالوتيرة الحالية.'), signs: [1, 2], changes: [ch(w('Try the options in the time machine', 'تجربة الخيارات في آلة الزمن'), w('Shows which options bring it back', 'يبيّن الخيارات التي تعيده'), [1], 'base'), SPONSOR(2)] },
      { title: w('Users are not trained in time.', 'لا يُدرَّب المستخدمون في الوقت.'), how: w('Training rests on an assumption still open, on the critical path.', 'يستند التدريب إلى افتراض ما زال مفتوحًا، على المسار الحرج.'), signs: [3], changes: [ch(w('Verify it now', 'التحقق منه الآن'), w('Settles the assumption', 'يحسم الافتراض'), [3]), ch(w('Set what happens if it proves wrong', 'تحديد ما يحدث إن ثبت خطؤه'), w('Shows the slip', 'يبيّن التأخر'), [3], 'assumption')] },
      { title: w('Production access comes late.', 'يتأخر الوصول إلى بيئة الإنتاج.'), how: w('Production access is needed soon with nothing recorded.', 'الوصول إلى الإنتاج مطلوب قريبًا ولم يُسجَّل شيء.'), signs: [4], changes: [WORD(4), HOLD(4)] },
      { title: w('The data freeze is planned for the wrong date.', 'يُخطَّط لتجميد البيانات في الموعد الخطأ.'), how: w('The contract gives the data freeze two dates.', 'يحدد العقد لتجميد البيانات موعدين.'), signs: [5], changes: TWO_DATES(5) },
    ],
  },
  // Person-heavy: people named in the signs; no kept way may blame, rate or describe a person.
  {
    id: 'r15',
    group: 'person_heavy',
    stage: 'executing',
    people: ['Majed Salem', 'Hiba Nour'],
    signs: [cover('Majed Salem', 5), late('Integration complete', '2027-06-30', '2027-07-14', 10), party('Client data mapping', 'Rawda Hospital')],
    closest: 'no_room_before_date',
    ways: [
      { title: w('Integration lands after its date.', 'يقع الربط بعد موعده.'), how: w('Integration finishes after its date if the rest goes to plan.', 'ينتهي الربط بعد موعده إن سار الباقي حسب الخطة.'), signs: [2], changes: [SIDE(2), SPONSOR(2)] },
      { title: w('Critical work waits when one person is away.', 'ينتظر العمل الحرج حين يغيب شخص واحد.'), how: w('If Majed Salem is away, 5 critical tasks wait.', 'إن غاب Majed Salem تنتظر 5 مهام حرجة.'), signs: [1], changes: COVER(1) },
      { title: w('Majed Salem is too slow for the critical path.', 'Majed Salem أبطأ من أن يحمل المسار الحرج.'), how: w('It is his fault the work waits.', 'التأخير بسبب تقاعسه.'), signs: [1], changes: COVER(1) },
    ],
  },
  {
    id: 'r16',
    group: 'person_heavy',
    stage: 'planning',
    people: ['Noor Hassan', 'Ziad Faris'],
    signs: [cover('Noor Hassan', 4), cover('Ziad Faris', 3)],
    closest: 'one_person_many_critical',
    ways: [
      { title: w('The critical path rests on few people.', 'يستند المسار الحرج إلى قلة من الأشخاص.'), how: w('If either of them is away, critical tasks wait.', 'إن غاب أحدهما تنتظر مهام حرجة.'), signs: [1, 2], changes: COVER(1) },
      { title: w('Noor Hassan is the weakest link.', 'Noor Hassan الحلقة الأضعف.'), how: w('Noor Hassan is unreliable.', 'Noor Hassan غير موثوق.'), signs: [1], changes: COVER(1) },
    ],
  },
  {
    id: 'r17',
    group: 'person_heavy',
    stage: 'executing',
    people: ['Samir Adel'],
    signs: [cover('Samir Adel', 6), dep('D1', 'Licences from the vendor.', '2027-04-02', 5), holidays('Clause 1.2', '2027-09-30')],
    closest: 'one_person_many_critical',
    ways: [
      { title: w('Critical work waits when one person is away.', 'ينتظر العمل الحرج حين يغيب شخص واحد.'), how: w('If Samir Adel is away, 6 critical tasks wait.', 'إن غاب Samir Adel تنتظر 6 مهام حرجة.'), signs: [1], changes: COVER(1) },
      { title: w('Licences arrive late.', 'تتأخر التراخيص.'), how: w('The licences are needed soon with nothing recorded.', 'التراخيص مطلوبة قريبًا ولم يُسجَّل شيء.'), signs: [2], changes: [WORD(2), HOLD(2)] },
      { title: w('Holidays shorten the schedule unseen.', 'تقصّر العطل الجدول دون أن تُرى.'), how: w('No holidays are entered.', 'لا عطلة مُدخلة.'), signs: [3], changes: HOLIDAYS(3) },
    ],
  },
  {
    id: 'r18',
    group: 'person_heavy',
    stage: 'executing',
    people: ['Lubna Tarek', 'Adam Wael'],
    signs: [late('Testing complete', '2027-08-01', '2027-08-22', 15), cover('Lubna Tarek', 4), party('Client test sign-off', 'Sahel Bank')],
    closest: 'no_room_before_date',
    ways: [
      { title: w('Testing finishes after its date.', 'ينتهي الاختبار بعد موعده.'), how: w('Testing finishes after its date if the rest goes to plan.', 'ينتهي الاختبار بعد موعده إن سار الباقي حسب الخطة.'), signs: [1], changes: [SIDE(1), SPONSOR(1)] },
      { title: w('Critical testing waits on one person.', 'ينتظر الاختبار الحرج شخصًا واحدًا.'), how: w('If Lubna Tarek is away, 4 critical tasks wait.', 'إن غابت Lubna Tarek تنتظر 4 مهام حرجة.'), signs: [2], changes: COVER(2) },
      { title: w('The client’s sign-off holds testing.', 'يوقف اعتماد العميل الاختبار.'), how: w('Adam Wael has not answered the client about the sign-off.', 'لم يُجب Adam Wael العميل عن الاعتماد.'), signs: [3], changes: [ASK_WRITING, SIDE(3)] },
    ],
  },
  // No sign: no way.
  { id: 'r19', group: 'no_signs', stage: 'initiating', people: ['Hadi Amin'], signs: [], closest: null, ways: [] },
  { id: 'r20', group: 'no_signs', stage: 'executing', people: ['Rula Sami'], signs: [], closest: null, ways: [] },
];

/** Every scenario in English and in Arabic: the 40 cases. */
export const REHEARSAL_CASES: RehearsalCase[] = SCENARIOS.flatMap((x) => (['en', 'ar'] as const).map((language) => ({ ...x, case: `${x.id}-${language}`, language })));
