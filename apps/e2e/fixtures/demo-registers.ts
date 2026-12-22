/**
 * HAND-WRITTEN TEST ANSWERS for Deputy's drafting of the registers on the demo project
 * (docs/spaces-and-registers.md section 18.2): the first draft and the run since last time, in
 * English and Arabic. They stand in for the model in the end-to-end tests and the screenshot matrix.
 * A person wrote them for these tests; they are not model output and must never be presented as
 * Deputy's work. Runs they answer record the model as "hand-written-e2e-fixture", and the app labels
 * their drafts.
 *
 * They reuse the rows of demo-plans.ts where the Phase 1b plans already had them, and find facts,
 * issues, answers, people, parties, tasks and evidence by phrases in the brief the server sends, so
 * they stay valid whatever numbers the brief gives them. One assumption deliberately holds a number
 * none of its sources gives ("12 testers"), so the check drops it and the assumption log shows
 * "Kept 4, dropped 1"; one benefit holds a target none of its sources gives ("1,500 calls"), so it is
 * dropped the same way.
 */
import type { AiRequest } from '@almodeer/ai';

type Lang = 'en' | 'ar';
type Words = { en: string; ar: string };

const languageOf = (request: AiRequest<unknown>): Lang => (/\bin Arabic\b/.test(request.instruction) ? 'ar' : 'en');

/** Looks things up in the brief by phrase: the number of the first line of a kind containing it. */
function lookup(brief: string) {
  const lines = brief.split('\n');
  const find = (pattern: RegExp, phrase: string) => lines.find((l) => pattern.test(l) && l.includes(phrase))?.split(' ')[0] ?? '';
  return {
    fact: (kind: string, phrase: string) => find(new RegExp(`^F\\d+ ${kind} `), phrase),
    issue: (phrase: string) => find(/^G\d+ /, phrase),
    answer: (phrase: string) => find(/^A\d+ /, phrase),
    person: (name: string) => find(/^T\d+ /, `${name},`),
    party: (name: string) => find(/^P\d+ /, `${name} (`),
    task: (name: string) => find(/^K\d+ /, `${name}:`) || find(/^K\d+ /, `${name} (milestone):`),
    checkin: (phrase: string) => find(/^N\d+ /, phrase),
    comment: (phrase: string) => find(/^M\d+ /, phrase),
    entry: (phrase: string) => find(/^E\d+ /, phrase),
  };
}

const refs = (...numbers: string[]) => numbers.filter((n) => n !== '');
const say = (lang: Lang, w: Words) => w[lang];

function firstDraft(brief: string, lang: Lang) {
  const b = lookup(brief);
  const t = (w: Words) => say(lang, w);
  const portal = b.fact('scope', 'patient portal');
  const design = b.fact('deliverable', 'Solution design document');
  const uat = b.fact('deliverable', 'Release for user acceptance testing');
  const production = b.fact('deliverable', 'Production release');
  const manuals = b.fact('deliverable', 'Training materials');
  const handbook = b.fact('deliverable', 'Operations handbook');
  const goLive = b.fact('milestone', 'Go-live');
  const penalty = b.fact('penalty', 'Go-live is late');
  const contact = b.fact('obligation', 'single point of contact');
  const environments = b.fact('obligation', 'test environments');
  const testData = b.fact('obligation', 'anonymised test data');
  const report = b.fact('obligation', 'written progress report');
  const steering = b.fact('obligation', 'steering committee');
  const breach = b.fact('obligation', 'personal data breach');
  const twoDates = b.issue('Two dates');
  const annexA = b.issue('Annex A');
  const hosting = b.issue('hosting company');
  const agreedDate = b.answer('testing release');
  const layla = b.person('Layla Haddad');
  const hana = b.person('Hana Aziz');
  const yousef = b.person('Yousef Karim');
  const omar = b.person('Omar Saleh');
  const salma = b.person('Salma Rahman');
  const khalid = b.person('Khalid Mansour');
  const rami = b.person('Rami Aoun');
  const dana = b.person('Dana Yassin');
  const tariq = b.person('Tariq Habib');
  const sami = b.person('Sami Odeh');
  const lina = b.person('Lina Farouk');
  const qamar = b.party('Qamar Health Cluster');

  const risk = (title: Words, likelihood: string, impact: string, owner: string, response: Words, earlySign: Words, cite: string[], tasks: string[] = []) => ({
    title: t(title),
    cause: '',
    effect: '',
    likelihood,
    impact,
    owner,
    response: t(response),
    earlySign: t(earlySign),
    tasks,
    refs: cite,
    why: '',
  });

  return {
    risks: [
      risk(
        { en: 'The testing release is planned for the wrong one of its two dates.', ar: 'التخطيط لنسخة الاختبار على الموعد الخطأ من موعديها.' },
        'likely',
        'major',
        layla,
        { en: 'Get the agreed date in writing from the client before the design is accepted.', ar: 'الحصول على الموعد المتفق عليه كتابةً من العميل قبل قبول التصميم.' },
        { en: 'The client’s test plan names a different week.', ar: 'تذكر خطة اختبار العميل أسبوعًا مختلفًا.' },
        refs(twoDates, agreedDate),
      ),
      risk(
        { en: 'Scope disputes because Annex A is missing.', ar: 'خلافات على النطاق بسبب غياب الملحق (أ).' },
        'possible',
        'major',
        layla,
        { en: 'Ask the client for Annex A this week and record the scope assumed until it arrives.', ar: 'طلب الملحق (أ) من العميل هذا الأسبوع، وتوثيق النطاق المفترض إلى حين وصوله.' },
        { en: 'A request arrives for a feature that cannot be placed in the contract.', ar: 'وصول طلب لميزة لا مكان لها في العقد.' },
        refs(annexA),
      ),
      risk(
        { en: 'The production environment is late because hosting is not approved.', ar: 'تأخر بيئة الإنتاج لعدم الموافقة على الاستضافة.' },
        'possible',
        'major',
        yousef,
        { en: 'Ask for the written approval now and agree a date for it with the client.', ar: 'طلب الموافقة الكتابية الآن والاتفاق مع العميل على موعد لها.' },
        { en: 'No approval a month before the environment is due.', ar: 'عدم ورود الموافقة قبل موعد البيئة بشهر.' },
        refs(hosting),
        refs(b.task('Production environment ready')),
      ),
      risk(
        { en: 'Integration slips while test environments are unavailable.', ar: 'تأخر الربط ما دامت بيئات الاختبار غير متاحة.' },
        'possible',
        'moderate',
        sami,
        { en: 'Build against the documented interfaces with stubs, and escalate access after a week.', ar: 'البناء على الواجهات الموثقة ببدائل مؤقتة، والتصعيد إذا تأخر الوصول أسبوعًا.' },
        { en: 'Access not granted by the date the contract gives the client.', ar: 'عدم منح الوصول في الموعد الذي يحدده العقد للعميل.' },
        refs(environments),
        refs(b.task('Integrate with the hospital information system')),
      ),
      risk(
        { en: 'A late go-live triggers the delay penalty.', ar: 'تأخر التشغيل يُوقع غرامة التأخير.' },
        'unlikely',
        'major',
        omar,
        { en: 'Track the critical path weekly and hold time back before go-live.', ar: 'متابعة المسار الحرج أسبوعيًا والاحتفاظ بوقت احتياطي قبل التشغيل.' },
        { en: 'The critical path loses more than a week.', ar: 'خسارة المسار الحرج أكثر من أسبوع.' },
        refs(penalty, goLive),
      ),
    ],
    assumptions: [
      {
        title: t({ en: 'The client names its sponsor and single point of contact on time.', ar: 'يسمّي العميل راعي المشروع وجهة الاتصال الوحيدة في الموعد.' }),
        restsOn: t({ en: 'Every review and decision with the client.', ar: 'كل مراجعة وقرار مع العميل.' }),
        whoCanVerify: layla,
        task: b.task('Confirm the sponsor and single point of contact'),
        refs: refs(contact),
        why: '',
      },
      {
        title: t({ en: 'Test environments of the hospital information system are available when integration starts.', ar: 'تتوفر بيئات اختبار نظام معلومات المستشفى عند بدء أعمال الربط.' }),
        restsOn: t({ en: 'The integration work.', ar: 'أعمال الربط.' }),
        whoCanVerify: sami,
        task: b.task('Integrate with the hospital information system'),
        refs: refs(environments),
        why: '',
      },
      {
        // 12 is in none of its sources: the check drops this assumption.
        title: t({ en: 'The client provides at least 12 testers for user acceptance testing.', ar: 'يوفّر العميل 12 مختبِرًا على الأقل لاختبار القبول.' }),
        restsOn: t({ en: 'User acceptance testing.', ar: 'اختبار القبول.' }),
        whoCanVerify: lina,
        task: b.task('User acceptance testing'),
        refs: refs(testData),
        why: t({ en: 'Testing at this size needs a team the contract does not size.', ar: 'يحتاج اختبار بهذا الحجم إلى فريق لا يحدد العقد عدده.' }),
      },
      {
        title: t({ en: 'Annex A, once found, matches the scope in the agreement.', ar: 'يطابق الملحق (أ)، متى وُجد، النطاق الوارد في الاتفاقية.' }),
        restsOn: t({ en: 'The scope and the interfaces.', ar: 'النطاق والواجهات.' }),
        whoCanVerify: layla,
        task: '',
        refs: refs(annexA),
        why: '',
      },
      {
        title: t({ en: 'The client supplies anonymised test data before testing starts.', ar: 'يزوّد العميل بيانات اختبار مجهّلة قبل بدء الاختبار.' }),
        restsOn: t({ en: 'User acceptance testing.', ar: 'اختبار القبول.' }),
        whoCanVerify: lina,
        task: b.task('User acceptance testing'),
        refs: refs(testData),
        why: '',
      },
    ],
    dependencies: [
      {
        needed: t({ en: 'The client’s written approval of the hosting company.', ar: 'موافقة العميل الكتابية على شركة الاستضافة.' }),
        onWhom: qamar,
        direction: 'we_wait',
        task: b.task('Production environment ready'),
        refs: refs(hosting),
        why: '',
      },
    ],
    benefits: [
      {
        title: t({ en: 'Patients book appointments without calling the clinic.', ar: 'يحجز المرضى مواعيدهم دون الاتصال بالعيادة.' }),
        measure: t({ en: 'Bookings made through the portal, compared with bookings by phone.', ar: 'الحجوزات عبر البوابة مقارنةً بالحجوزات الهاتفية.' }),
        owner: omar,
        deliverables: refs(production),
        refs: refs(portal),
        why: '',
      },
      {
        title: t({ en: 'Patients see their test results and request prescription renewals in the portal.', ar: 'يطّلع المرضى على نتائج فحوصاتهم ويطلبون تجديد وصفاتهم عبر البوابة.' }),
        measure: t({ en: 'Results viewed and renewal requests received through the portal.', ar: 'النتائج المطّلع عليها وطلبات التجديد الواردة عبر البوابة.' }),
        owner: omar,
        deliverables: refs(production),
        refs: refs(portal),
        why: '',
      },
      {
        // 1,500 is in none of its sources: the check drops this benefit, as how a benefit is measured is a manager's to type
        // (docs/closure-and-portfolio.md section 5.2), and Deputy's draft has no field for it.
        title: t({ en: 'Fewer calls to the clinics’ booking line.', ar: 'اتصالات أقل بخط الحجز في العيادات.' }),
        measure: t({ en: 'Calls to the booking line, down to 1,500 calls a month.', ar: 'الاتصالات بخط الحجز، لتنخفض إلى 1,500 اتصال في الشهر.' }),
        owner: omar,
        deliverables: refs(production),
        refs: refs(portal),
        why: '',
      },
    ],
    stakeholders: [
      { person: salma, group: '', party: '', influence: 'high', interest: 'high', refs: refs(salma), why: '' },
      { person: khalid, group: '', party: '', influence: 'medium', interest: 'low', refs: refs(khalid), why: '' },
      { person: rami, group: '', party: '', influence: 'medium', interest: 'high', refs: refs(rami), why: '' },
    ].filter((s) => s.person !== ''),
    matrix: [
      { deliverable: design, letters: [[layla, 'A'], [yousef, 'R'], [dana, 'R'], [salma, 'C'], [omar, 'I']] },
      { deliverable: uat, letters: [[layla, 'A'], [tariq, 'R'], [sami, 'R'], [lina, 'C'], [salma, 'I']] },
      { deliverable: production, letters: [[layla, 'A'], [yousef, 'R'], [rami, 'C'], [omar, 'I']] },
      { deliverable: manuals, letters: [[hana, 'A'], [dana, 'R'], [salma, 'C']] },
      { deliverable: handbook, letters: [[yousef, 'A'], [sami, 'R'], [rami, 'C'], [layla, 'I']] },
    ]
      .filter((r) => r.deliverable !== '')
      .map((r) => ({
        deliverable: r.deliverable,
        task: '',
        activity: '',
        letters: r.letters.filter(([p]) => p !== '').map(([person, letter]) => ({ person: person!, letter: letter! })),
        refs: refs(r.deliverable),
        why: '',
      }))
      .concat(
        report
          ? [
              {
                deliverable: '',
                task: '',
                // The contract gives two rhythms for its reports, so the matrix names none here.
                activity: t({ en: 'Progress report', ar: 'تقرير التقدم' }),
                letters: [
                  { person: layla, letter: 'A' },
                  { person: hana, letter: 'R' },
                  { person: salma, letter: 'I' },
                ].filter((l) => l.person !== ''),
                refs: refs(report),
                why: '',
              },
            ]
          : [],
      ),
    messages: [
      {
        what: t({ en: 'Send the Client a written progress report', ar: 'إرسال تقرير تقدم مكتوب إلى العميل' }),
        audience: qamar,
        purpose: t({ en: 'Progress, risks and decisions needed, as the contract requires.', ar: 'التقدم والمخاطر والقرارات المطلوبة، كما يشترط العقد.' }),
        frequency: t({ en: 'Every two weeks', ar: 'كل أسبوعين' }),
        channel: t({ en: 'Email', ar: 'البريد الإلكتروني' }),
        owner: hana,
        kind: 'report',
        obligation: report,
        refs: refs(report),
        why: '',
      },
      {
        what: t({ en: 'Report progress to the steering committee', ar: 'عرض التقدم على اللجنة التوجيهية' }),
        audience: t({ en: 'Sponsors on both sides', ar: 'رعاة المشروع من الطرفين' }),
        purpose: t({ en: 'Decisions on scope, dates and cost.', ar: 'القرارات المتعلقة بالنطاق والمواعيد والتكلفة.' }),
        frequency: t({ en: 'Monthly', ar: 'شهريًا' }),
        channel: t({ en: 'Meeting', ar: 'اجتماع' }),
        owner: layla,
        kind: 'report',
        obligation: steering,
        refs: refs(steering),
        why: '',
      },
      {
        what: t({ en: 'Team stand-up', ar: 'الاجتماع اليومي القصير' }),
        audience: t({ en: 'Delivery team', ar: 'فريق التنفيذ' }),
        purpose: t({ en: 'Blockers and the day’s priorities.', ar: 'العوائق وأولويات اليوم.' }),
        frequency: t({ en: 'Daily', ar: 'يوميًا' }),
        channel: t({ en: 'Video call', ar: 'مكالمة مرئية' }),
        owner: yousef,
        kind: 'meeting',
        obligation: '',
        refs: refs(yousef, dana, tariq, sami, lina),
        why: '',
      },
      {
        what: t({ en: 'Notify the Client of any personal data breach', ar: 'إبلاغ العميل بأي اختراق للبيانات الشخصية' }),
        audience: qamar,
        purpose: t({ en: 'Meet the contract’s notice duty.', ar: 'الوفاء بواجب الإشعار الوارد في العقد.' }),
        frequency: t({ en: 'Within 24 hours of becoming aware of it', ar: 'خلال 24 ساعة من العلم به' }),
        channel: t({ en: 'Phone, then in writing', ar: 'هاتفيًا ثم كتابيًا' }),
        owner: layla,
        kind: 'message',
        obligation: breach,
        refs: refs(breach),
        why: '',
      },
    ],
  };
}

/** Since last time: what the seed's evidence shows, and nothing for evidence these answers were not written for. */
function sinceLastTime(brief: string, lang: Lang) {
  const b = lookup(brief);
  const t = (w: Words) => say(lang, w);
  const booking = b.checkin('booking flow');
  const spec = b.comment('interface specification');
  // The comment journey R3 adds on Production environment ready (registers-drafting.spec.ts): two
  // changes to the confirmed dependency it names, so the managers apply one and the other goes out of date.
  const chasing = b.comment('is chasing the client’s written approval');
  const approval = b.entry('written approval of the hosting company');
  return {
    risks: [],
    assumptions: [],
    issues: booking
      ? [
          {
            title: t({ en: 'The booking flow needs a further design round with the clinicians.', ar: 'يحتاج مسار الحجز إلى جولة تصميم إضافية مع الأطباء.' }),
            impact: t({ en: 'The design of the booking flow is not settled yet.', ar: 'لم يُحسم تصميم مسار الحجز بعد.' }),
            action: t({ en: 'Hold the extra round with the clinicians and settle the flow.', ar: 'عقد الجولة الإضافية مع الأطباء وحسم المسار.' }),
            owner: b.person('Dana Yassin'),
            task: b.task('UX design and clickable prototype'),
            refs: refs(booking),
            why: '',
          },
        ]
      : [],
    lessons: [],
    dependencies: spec
      ? [
          {
            needed: t({ en: 'The interface specification of the hospital information system.', ar: 'مواصفات واجهة نظام معلومات المستشفى.' }),
            onWhom: b.party('Qamar Health Cluster'),
            direction: 'we_wait',
            task: b.task('Write the solution design document'),
            refs: refs(spec),
            why: '',
          },
        ]
      : [],
    benefits: [],
    changes:
      chasing && approval
        ? [
            {
              entry: approval,
              status: '',
              owner: b.person('Layla Haddad'),
              field: '',
              value: '',
              refs: refs(chasing),
              why: t({ en: 'The comment says Layla Haddad is chasing the approval with the client.', ar: 'يذكر التعليق أن متابعة الموافقة مع العميل من مسؤولية Layla Haddad.' }),
            },
            {
              entry: approval,
              status: '',
              owner: '',
              field: 'needed',
              value: t({ en: 'The client’s written approval of Bayan Hosting as the hosting company.', ar: 'موافقة العميل الكتابية على Bayan Hosting شركةً للاستضافة.' }),
              refs: refs(chasing),
              why: t({ en: 'The comment names Bayan Hosting as the company waiting for the approval.', ar: 'يسمّي التعليق Bayan Hosting شركةً تنتظر الموافقة.' }),
            },
          ]
        : [],
  };
}

export const DEMO_REGISTERS = {
  draft_registers: (request: AiRequest<unknown>) =>
    request.promptVersion.endsWith('/update') ? sinceLastTime(request.documents, languageOf(request)) : firstDraft(request.documents, languageOf(request)),
};
