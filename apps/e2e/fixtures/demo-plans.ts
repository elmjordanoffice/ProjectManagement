/**
 * HAND-WRITTEN TEST ANSWERS for Deputy's plan-set tasks on the demo project: drafting each plan,
 * the second opinion, the kickoff deck outline and the first client email, in English and Arabic.
 * They stand in for the model in the end-to-end tests and the screenshot matrix. A person wrote
 * them for these tests; they are not model output and must never be presented as Deputy's work.
 * Runs they answer record the model as "hand-written-e2e-fixture", and the app labels their text.
 *
 * Answers find facts, issues and people by phrases in the brief the server sends, so they stay
 * valid whatever numbers the brief gives them. A fact the manager rejected is simply not cited.
 */
import type { AiRequest } from '@almodeer/ai';

type Lang = 'en' | 'ar';
type Words = { en: string; ar: string };
type Kind = 'charter' | 'scope' | 'schedule' | 'stakeholders' | 'responsibilities' | 'risks' | 'communication';

const languageOf = (request: AiRequest<unknown>): Lang => (/\bin Arabic\b/.test(request.instruction) ? 'ar' : 'en');
const kindOf = (request: AiRequest<unknown>) => request.promptVersion.split('/')[1] as Kind;

/** Looks things up in the brief by phrase. */
function lookup(brief: string) {
  const lines = brief.split('\n');
  const find = (pattern: RegExp, phrase: string) => lines.find((l) => pattern.test(l) && l.includes(phrase))?.split(' ')[0] ?? null;
  return {
    /** The F number of a fact of this kind containing the phrase, or null when it is not in the brief. */
    fact: (kind: string, phrase: string) => find(new RegExp(`^F\\d+ ${kind} `), phrase),
    issue: (phrase: string) => find(/^G\d+ /, phrase),
    answer: (phrase: string) => find(/^A\d+ /, phrase),
    person: (name: string) => find(/^T\d+ /, `${name},`),
    people: () => lines.filter((l) => /^T\d+ /.test(l)).map((l) => ({ n: l.split(' ')[0]!, line: l })),
  };
}

const refs = (...numbers: (string | null)[]) => numbers.filter((n): n is string => n !== null);
const text = (lang: Lang, words: Words, cites: string[] = [], why: Words | null = null) => ({ text: words[lang], refs: cites, why: why ? why[lang] : '' });

function draft(brief: string, kind: Kind, lang: Lang) {
  const b = lookup(brief);
  const portal = b.fact('scope', 'patient portal');
  const his = b.fact('scope', 'hospital information system');
  const training = b.fact('scope', 'Train up to forty');
  const design = b.fact('deliverable', 'Solution design document');
  const uat = b.fact('deliverable', 'Release for user acceptance testing');
  const production = b.fact('deliverable', 'Production release');
  const manuals = b.fact('deliverable', 'Training materials');
  const handbook = b.fact('deliverable', 'Operations handbook');
  const goLive = b.fact('milestone', 'Go-live');
  const deemed = b.fact('acceptance_criterion', 'deemed accepted');
  const tests = b.fact('acceptance_criterion', 'acceptance tests');
  const penalty = b.fact('penalty', 'Go-live is late');
  const contact = b.fact('obligation', 'single point of contact');
  const environments = b.fact('obligation', 'test environments');
  const testData = b.fact('obligation', 'anonymised test data');
  const review = b.fact('obligation', 'Review each deliverable');
  const report = b.fact('obligation', 'written progress report');
  const steering = b.fact('obligation', 'steering committee');
  const breach = b.fact('obligation', 'personal data breach');
  const twoDates = b.issue('Two dates');
  const annexA = b.issue('Annex A');
  const hosting = b.issue('hosting company');
  const rhythms = b.issue('reporting rhythms');
  const agreedDate = b.answer('testing release');
  const layla = b.person('Layla Haddad');
  const hana = b.person('Hana Aziz');
  const yousef = b.person('Yousef Karim');
  const omar = b.person('Omar Saleh');
  const salma = b.person('Salma Rahman');
  const rami = b.person('Rami Aoun');
  const dana = b.person('Dana Yassin');
  const tariq = b.person('Tariq Habib');
  const sami = b.person('Sami Odeh');
  const lina = b.person('Lina Farouk');

  switch (kind) {
    case 'charter':
      return {
        purpose: text(
          lang,
          {
            en: 'Give Qamar Health Cluster’s patients one secure portal to book appointments, see test results, renew prescriptions and message their care team, live by the go-live date in the contract.',
            ar: 'تزويد مرضى تجمع قمر الصحي ببوابة آمنة واحدة يحجزون منها مواعيدهم، ويطّلعون على نتائج فحوصاتهم، ويجدّدون وصفاتهم، ويراسلون فريق رعايتهم، على أن تعمل بحلول موعد التشغيل المحدد في العقد.',
          },
          refs(portal, goLive),
        ),
        objectives: [
          text(lang, { en: 'The solution design document is accepted without a second review round.', ar: 'قبول وثيقة تصميم الحل دون جولة مراجعة ثانية.' }, refs(design), {
            en: 'Every later date depends on this acceptance.',
            ar: 'تتوقف كل المواعيد اللاحقة على هذا القبول.',
          }),
          text(lang, { en: 'The portal exchanges data with the hospital information system through every interface the contract lists.', ar: 'تتبادل البوابة البيانات مع نظام معلومات المستشفى عبر كل الواجهات التي يذكرها العقد.' }, refs(his)),
          text(lang, { en: 'The release for user acceptance testing passes the agreed tests with no open critical or high-severity defects.', ar: 'تجتاز نسخة اختبار القبول الاختبارات المتفق عليها دون عيوب حرجة أو عالية الخطورة مفتوحة.' }, refs(uat, tests)),
          text(lang, { en: 'The client’s trainers are trained and the operations handbook is handed over before go-live.', ar: 'تدريب مدرّبي العميل وتسليم دليل التشغيل قبل موعد التشغيل.' }, refs(training, handbook)),
        ],
        scope: text(
          lang,
          {
            en: 'Design, build, test and deploy the patient portal, integrate it with the hospital information system, and train the client’s trainers. Anything the contract and Annex A do not describe is outside the project.',
            ar: 'تصميم بوابة المرضى وبناؤها واختبارها ونشرها، وربطها بنظام معلومات المستشفى، وتدريب مدرّبي العميل. وكل ما لا يصفه العقد والملحق (أ) يقع خارج المشروع.',
          },
          refs(portal, his, training),
        ),
        success: [
          text(lang, { en: 'Go-live on or before the contract date, with no delay penalty.', ar: 'التشغيل في موعد العقد أو قبله دون غرامة تأخير.' }, refs(goLive, penalty)),
          text(lang, { en: 'Each deliverable accepted in its first review period.', ar: 'قبول كل مُخرَج خلال مدة مراجعته الأولى.' }, refs(review)),
          text(lang, { en: 'Every payment instalment invoiced in the month it falls due.', ar: 'إصدار فاتورة كل دفعة في الشهر الذي تستحق فيه.' }, []),
        ],
        assumptions: [
          text(lang, { en: 'The client names its sponsor and single point of contact on time.', ar: 'يسمّي العميل راعي المشروع وجهة الاتصال الوحيدة في الموعد.' }, refs(contact)),
          text(lang, { en: 'Test environments of the hospital information system are available when integration starts.', ar: 'تتوفر بيئات اختبار نظام معلومات المستشفى عند بدء أعمال الربط.' }, refs(environments)),
          // 12 is in none of its sources: the entry is marked for the manager to check.
          text(lang, { en: 'The client provides at least 12 testers for user acceptance testing.', ar: 'يوفّر العميل 12 مختبِرًا على الأقل لاختبار القبول.' }, refs(testData), {
            en: 'Testing at this size needs a team the contract does not size.',
            ar: 'يحتاج اختبار بهذا الحجم إلى فريق لا يحدد العقد عدده.',
          }),
        ],
        constraints: [
          text(lang, { en: 'Go-live is fixed by the contract; each week late costs a penalty on the total fee.', ar: 'موعد التشغيل ثابت في العقد، وكل أسبوع تأخير تقابله غرامة من إجمالي الأتعاب.' }, refs(goLive, penalty)),
          text(lang, { en: 'A personal data breach must be reported to the client within a day of learning of it.', ar: 'يجب إبلاغ العميل بأي اختراق للبيانات الشخصية خلال يوم من العلم به.' }, refs(breach)),
        ],
        risks: [
          text(lang, { en: 'The two dates for the testing release are not settled, and the 30% instalment depends on that release.', ar: 'لم يُحسم موعدا نسخة الاختبار، وتعتمد دفعة الـ30% على قبول هذه النسخة.' }, refs(twoDates, agreedDate)),
          text(lang, { en: 'Annex A is missing, so the scope and the interfaces cannot be checked.', ar: 'الملحق (أ) غير موجود، فلا يمكن التحقق من النطاق ولا من الواجهات.' }, refs(annexA)),
          text(lang, { en: 'No date is set for the client to approve the hosting company.', ar: 'لا يوجد موعد محدد لموافقة العميل على شركة الاستضافة.' }, refs(hosting)),
          // The ones above rest on issues, and go once those are settled. This one rests on what the contract asks, and stays.
          text(lang, { en: 'The integration waits for test environments that the client has to open.', ar: 'ينتظر الربط بيئات اختبار على العميل توفيرها.' }, refs(environments)),
        ],
        authority: text(
          lang,
          {
            en: 'The project manager runs the plan, the team and the day-to-day contact with the client. Changes to scope, dates or cost, and anything that could trigger a penalty, go to the sponsor before they are agreed.',
            ar: 'تتولى إدارة المشروع الخطة والفريق والتواصل اليومي مع العميل. أما أي تغيير في النطاق أو المواعيد أو التكلفة، وأي أمر قد يترتب عليه غرامة، فيُعرض على الراعي قبل الموافقة عليه.',
          },
          [],
        ),
      };
    case 'scope':
      return {
        summary: text(
          lang,
          {
            en: 'A patient portal for Qamar Health Cluster, integrated with its hospital information system, delivered in five deliverables from the solution design to the operations handbook.',
            ar: 'بوابة مرضى لتجمع قمر الصحي مرتبطة بنظام معلومات المستشفى، تُسلَّم في خمسة مُخرَجات من وثيقة تصميم الحل إلى دليل التشغيل.',
          },
          refs(portal, design, handbook),
        ),
        acceptance: text(
          lang,
          {
            en: 'The client reviews each deliverable and accepts it or lists its defects in writing within its review period. A deliverable the client does not answer within that period counts as accepted.',
            ar: 'يراجع العميل كل مُخرَج فيقبله أو يحدد عيوبه كتابةً خلال مدة المراجعة، وإذا لم يردّ خلالها عُدّ المُخرَج مقبولًا.',
          },
          refs(review, deemed),
        ),
        assumptions: [
          text(lang, { en: 'Annex A, once found, matches the scope in the agreement.', ar: 'يتوافق الملحق (أ)، متى وُجد، مع النطاق الوارد في الاتفاقية.' }, refs(annexA)),
          text(lang, { en: 'The client supplies anonymised test data before testing starts.', ar: 'يوفّر العميل بيانات اختبار مجهّلة قبل بدء الاختبار.' }, refs(testData)),
        ],
        constraints: [text(lang, { en: 'Hosting is provided by Bayan Hosting, which the client must approve in writing.', ar: 'تتولى بيان للاستضافة الاستضافةَ، ويلزم أن يوافق العميل عليها كتابةً.' }, refs(hosting))],
        changes: text(
          lang,
          {
            en: 'Either side asks for a change in writing. We assess its effect on scope, dates and cost within five working days, and no work on it starts until the sponsor and the client sign the change.',
            ar: 'يطلب أي من الطرفين التغيير كتابةً، ونقيّم أثره في النطاق والمواعيد والتكلفة خلال خمسة أيام عمل، ولا يبدأ العمل عليه قبل أن يوقّعه الراعي والعميل.',
          },
          [],
        ),
      };
    case 'schedule':
      return {
        approach: text(
          lang,
          {
            en: 'Design first, then integration and build in parallel, then testing and training, so the design acceptance gates everything after it.',
            ar: 'التصميم أولًا، ثم الربط والبناء بالتوازي، ثم الاختبار والتدريب، بحيث يكون قبول التصميم بوابة لكل ما بعده.',
          },
          refs(design, his),
        ),
        buffer: text(
          lang,
          {
            en: 'Time is held back between the end of user acceptance testing and go-live, so one late fix does not cost the go-live date.',
            ar: 'يُحتفظ بوقت احتياطي بين نهاية اختبار القبول وموعد التشغيل، حتى لا يكلّفنا إصلاح متأخر واحد موعدَ التشغيل.',
          },
          refs(goLive),
        ),
        dependencies: [
          text(lang, { en: 'Access to the hospital information system’s test environments.', ar: 'الوصول إلى بيئات اختبار نظام معلومات المستشفى.' }, refs(environments)),
          text(lang, { en: 'Anonymised test data before testing starts.', ar: 'بيانات اختبار مجهّلة قبل بدء الاختبار.' }, refs(testData)),
          text(lang, { en: 'The client’s written approval of the hosting company.', ar: 'موافقة العميل الكتابية على شركة الاستضافة.' }, refs(hosting)),
        ],
      };
    case 'stakeholders': {
      const person = (n: string | null, needs: Words, influence: 'high' | 'medium' | 'low', engagement: Words) =>
        n ? [{ person: n, needs: needs[lang], influence, engagement: engagement[lang], refs: [] as string[], why: '' }] : [];
      return {
        people: [
          ...person(
            salma,
            { en: 'A portal patients actually use, live on the contract date.', ar: 'بوابة يستخدمها المرضى فعلًا، تعمل في موعد العقد.' },
            'high',
            { en: 'A short review every two weeks, and early word of any risk to the date.', ar: 'مراجعة قصيرة كل أسبوعين، وإبلاغ مبكر بأي خطر على الموعد.' },
          ),
          ...person(
            omar,
            { en: 'Delivery on budget, and no penalty.', ar: 'التسليم ضمن الميزانية ودون غرامة.' },
            'high',
            { en: 'The steering committee, and a call for any decision on scope or cost.', ar: 'اجتماع اللجنة التوجيهية، واتصال عند أي قرار يخص النطاق أو التكلفة.' },
          ),
          ...person(
            b.person('Khalid Mansour'),
            { en: 'Invoices that match the payment schedule.', ar: 'فواتير تطابق جدول الدفعات.' },
            'medium',
            { en: 'Notice a week before each invoice.', ar: 'إشعار قبل كل فاتورة بأسبوع.' },
          ),
          ...person(
            rami,
            { en: 'The hosting approval and a clear date for the production environment.', ar: 'الموافقة على الاستضافة وموعد واضح لبيئة الإنتاج.' },
            'medium',
            { en: 'A fortnightly technical call with the technical lead.', ar: 'اتصال فني كل أسبوعين مع القائد التقني.' },
          ),
          ...person(
            yousef,
            { en: 'A design the client accepts early, and access to the test environments.', ar: 'تصميم يقبله العميل مبكرًا، والوصول إلى بيئات الاختبار.' },
            'medium',
            { en: 'The daily stand-up and the weekly plan review.', ar: 'الاجتماع اليومي القصير ومراجعة الخطة الأسبوعية.' },
          ),
          ...person(
            layla,
            { en: 'Early word from the client on dates, and decisions made on time.', ar: 'إبلاغ مبكر من العميل بشأن المواعيد، وقرارات تُتخذ في وقتها.' },
            'high',
            { en: 'Runs the steering committee and the weekly plan review.', ar: 'تدير اجتماع اللجنة التوجيهية ومراجعة الخطة الأسبوعية.' },
          ),
          ...person(
            hana,
            { en: 'Progress figures from the team in time for each report.', ar: 'أرقام التقدم من الفريق في وقت يسمح بإعداد كل تقرير.' },
            'medium',
            { en: 'Prepares the progress report and joins the weekly plan review.', ar: 'تُعدّ تقرير التقدم وتشارك في مراجعة الخطة الأسبوعية.' },
          ),
          ...person(
            dana,
            { en: 'Time with patients and clinic staff before the design is fixed.', ar: 'وقت مع المرضى وموظفي العيادات قبل اعتماد التصميم.' },
            'low',
            { en: 'The daily stand-up, and design reviews with the client.', ar: 'الاجتماع اليومي القصير، ومراجعات التصميم مع العميل.' },
          ),
          ...person(
            tariq,
            { en: 'A stable design and clear acceptance tests.', ar: 'تصميم مستقر واختبارات قبول واضحة.' },
            'low',
            { en: 'The daily stand-up.', ar: 'الاجتماع اليومي القصير.' },
          ),
          ...person(
            sami,
            { en: 'Access to the hospital information system’s test environments.', ar: 'الوصول إلى بيئات اختبار نظام معلومات المستشفى.' },
            'medium',
            { en: 'The daily stand-up, and the technical call with the hosting company.', ar: 'الاجتماع اليومي القصير، والاتصال الفني مع شركة الاستضافة.' },
          ),
          ...person(
            lina,
            { en: 'Anonymised test data and testers from the client on time.', ar: 'بيانات اختبار مجهّلة ومختبِرون من العميل في الموعد.' },
            'medium',
            { en: 'The daily stand-up, and the test plan review with the client.', ar: 'الاجتماع اليومي القصير، ومراجعة خطة الاختبار مع العميل.' },
          ),
        ],
      };
    }
    case 'responsibilities': {
      const row = (deliverable: string | null, cells: [string | null, 'R' | 'A' | 'C' | 'I'][], cite: (string | null)[] = []) =>
        deliverable ? [{ deliverable, activity: '', cells: cells.filter((c): c is [string, 'R' | 'A' | 'C' | 'I'] => c[0] !== null).map(([person, letter]) => ({ person, letter })), refs: refs(deliverable, ...cite), why: '' }] : [];
      return {
        rows: [
          ...row(design, [[layla, 'A'], [yousef, 'R'], [dana, 'R'], [salma, 'C'], [omar, 'I']]),
          ...row(uat, [[layla, 'A'], [tariq, 'R'], [sami, 'R'], [lina, 'C'], [salma, 'I']]),
          ...row(production, [[layla, 'A'], [yousef, 'R'], [rami, 'C'], [omar, 'I']]),
          ...row(manuals, [[hana, 'A'], [dana, 'R'], [salma, 'C']]),
          ...row(handbook, [[yousef, 'A'], [sami, 'R'], [rami, 'C'], [layla, 'I']]),
          ...(report
            ? [
                {
                  deliverable: '',
                  // The contract gives two rhythms for its reports, so the plan names none here.
                  activity: lang === 'ar' ? 'تقرير التقدم' : 'Progress report',
                  cells: refs(hana, layla, salma).map((p, i) => ({ person: p, letter: (['R', 'A', 'I'] as const)[i]! })),
                  refs: refs(report),
                  why: '',
                },
              ]
            : []),
        ],
      };
    }
    case 'risks': {
      const risk = (r: Words, likelihood: 'high' | 'medium' | 'low', impact: 'high' | 'medium' | 'low', owner: string | null, response: Words, trigger: Words, cite: (string | null)[]) => ({
        risk: r[lang],
        likelihood,
        impact,
        owner: owner ?? '',
        response: response[lang],
        trigger: trigger[lang],
        refs: refs(...cite),
        why: '',
      });
      return {
        risks: [
          risk(
            { en: 'The testing release is planned for the wrong one of its two dates.', ar: 'التخطيط لنسخة الاختبار على الموعد الخطأ من موعديها.' },
            'high',
            'high',
            layla,
            { en: 'Get the agreed date in writing from the client before the design is accepted.', ar: 'الحصول على الموعد المتفق عليه كتابةً من العميل قبل قبول التصميم.' },
            { en: 'The client’s test plan names a different week.', ar: 'تذكر خطة اختبار العميل أسبوعًا مختلفًا.' },
            [twoDates, agreedDate],
          ),
          risk(
            { en: 'Scope disputes because Annex A is missing.', ar: 'خلافات على النطاق بسبب غياب الملحق (أ).' },
            'medium',
            'high',
            layla,
            { en: 'Ask the client for Annex A this week and record the scope we assume until it arrives.', ar: 'طلب الملحق (أ) من العميل هذا الأسبوع، وتوثيق النطاق المفترض إلى حين وصوله.' },
            { en: 'A request arrives for a feature we cannot place in the contract.', ar: 'وصول طلب لميزة لا نجد لها مكانًا في العقد.' },
            [annexA],
          ),
          risk(
            { en: 'The production environment is late because hosting is not approved.', ar: 'تأخر بيئة الإنتاج لعدم الموافقة على الاستضافة.' },
            'medium',
            'high',
            yousef,
            { en: 'Ask for the written approval now and agree a date for it with the client.', ar: 'طلب الموافقة الكتابية الآن والاتفاق مع العميل على موعد لها.' },
            { en: 'No approval a month before the environment is due.', ar: 'عدم ورود الموافقة قبل موعد البيئة بشهر.' },
            [hosting],
          ),
          risk(
            { en: 'Integration slips while test environments are unavailable.', ar: 'تأخر الربط ما دامت بيئات الاختبار غير متاحة.' },
            'medium',
            'medium',
            sami,
            { en: 'Build against the documented interfaces with stubs, and escalate access after a week.', ar: 'البناء على الواجهات الموثقة ببدائل مؤقتة، والتصعيد إذا تأخر الوصول أسبوعًا.' },
            { en: 'Access not granted by the date the contract gives the client.', ar: 'عدم منح الوصول في الموعد الذي يحدده العقد للعميل.' },
            [environments],
          ),
          risk(
            { en: 'A late go-live triggers the delay penalty.', ar: 'تأخر التشغيل يُوقع غرامة التأخير.' },
            'low',
            'high',
            omar,
            { en: 'Track the critical path weekly and hold time back before go-live.', ar: 'متابعة المسار الحرج أسبوعيًا والاحتفاظ بوقت احتياطي قبل التشغيل.' },
            { en: 'The critical path loses more than a week.', ar: 'خسارة المسار الحرج أكثر من أسبوع.' },
            [penalty, goLive],
          ),
        ],
      };
    }
    case 'communication': {
      const message = (what: Words, audience: Words, purpose: Words, frequency: Words, channel: Words, owner: string | null, cite: (string | null)[]) => ({
        what: what[lang],
        audience: audience[lang],
        purpose: purpose[lang],
        frequency: frequency[lang],
        channel: channel[lang],
        owner: owner ?? '',
        refs: refs(...cite),
        why: '',
      });
      return {
        messages: [
          message(
            { en: 'Written progress report', ar: 'تقرير التقدم المكتوب' },
            { en: 'Qamar Health Cluster', ar: 'تجمع قمر الصحي' },
            { en: 'Progress, risks and decisions needed, as the contract requires.', ar: 'التقدم والمخاطر والقرارات المطلوبة، كما يشترط العقد.' },
            { en: 'Every two weeks', ar: 'كل أسبوعين' },
            { en: 'Email', ar: 'البريد الإلكتروني' },
            hana,
            [report],
          ),
          message(
            { en: 'Steering committee', ar: 'اللجنة التوجيهية' },
            { en: 'Sponsors on both sides', ar: 'رعاة المشروع من الطرفين' },
            { en: 'Decisions on scope, dates and cost.', ar: 'القرارات المتعلقة بالنطاق والمواعيد والتكلفة.' },
            { en: 'Monthly', ar: 'شهريًا' },
            { en: 'Meeting', ar: 'اجتماع' },
            layla,
            [steering, rhythms],
          ),
          message(
            { en: 'Team stand-up', ar: 'الاجتماع اليومي القصير' },
            { en: 'Delivery team', ar: 'فريق التنفيذ' },
            { en: 'Blockers and the day’s priorities.', ar: 'العوائق وأولويات اليوم.' },
            { en: 'Daily', ar: 'يوميًا' },
            { en: 'Video call', ar: 'مكالمة مرئية' },
            yousef,
            [],
          ),
          message(
            { en: 'Data breach notice', ar: 'إشعار اختراق البيانات' },
            { en: 'Qamar Health Cluster', ar: 'تجمع قمر الصحي' },
            { en: 'Meet the contract’s notice duty.', ar: 'الوفاء بواجب الإشعار الوارد في العقد.' },
            { en: 'When it happens', ar: 'عند وقوعه' },
            { en: 'Phone, then in writing', ar: 'هاتفيًا ثم كتابيًا' },
            layla,
            [breach],
          ),
        ],
      };
    }
  }
}

const SECTIONS: Record<Kind, string> = {
  charter: 'risks',
  scope: 'acceptance',
  schedule: 'buffer',
  stakeholders: 'register',
  responsibilities: 'matrix',
  risks: 'register',
  communication: 'plan',
};

function challenge(brief: string, kind: Kind, lang: Lang) {
  const b = lookup(brief);
  const point = (section: string, w: Words, why: Words, usually: Words, fix: Words, words: Words | null, cite: (string | null)[]) => ({
    section,
    weakness: w[lang],
    why: why[lang],
    usually: usually[lang],
    fix: fix[lang],
    words: words?.[lang] ?? '',
    refs: refs(...cite),
  });
  if (kind === 'charter') {
    return {
      points: [
        point(
          'success',
          { en: 'Success is not tied to patients using the portal.', ar: 'لا يرتبط النجاح باستخدام المرضى للبوابة.' },
          { en: 'A portal can be accepted and still go unused, and the client will judge the project by use.', ar: 'قد تُقبل البوابة ثم لا تُستخدم، والعميل سيحكم على المشروع بمدى استخدامها.' },
          { en: 'The project closes on time, and the client calls it a failure a quarter later.', ar: 'يُغلق المشروع في موعده، ثم يعدّه العميل إخفاقًا بعد ربع سنة.' },
          { en: 'Add a measure of use agreed with the client, such as the share of appointments booked online.', ar: 'إضافة مقياس استخدام يُتفق عليه مع العميل، كنسبة المواعيد المحجوزة عبر الإنترنت.' },
          { en: 'At least ____% of appointments booked online within three months of go-live.', ar: 'حجز ____% من المواعيد على الأقل عبر الإنترنت خلال ثلاثة أشهر من التشغيل.' },
          [b.fact('scope', 'patient portal')],
        ),
        point(
          SECTIONS.charter,
          { en: 'The risks leave out the client’s review periods.', ar: 'تغفل المخاطر مُدد مراجعة العميل.' },
          { en: 'Each review can take ten working days, and five deliverables pass through review.', ar: 'قد تستغرق كل مراجعة عشرة أيام عمل، وتمر خمسة مُخرَجات بالمراجعة.' },
          { en: 'Reviews stack up near the end and squeeze testing.', ar: 'تتراكم المراجعات قرب النهاية فتضغط وقت الاختبار.' },
          { en: 'Add the review periods as a risk owned by the project manager, and plan them as tasks.', ar: 'إضافة مُدد المراجعة خطرًا تتولاه إدارة المشروع، وجدولتها مهامَّ في الخطة.' },
          { en: 'The client’s reviews take longer than the ten working days the contract gives them.', ar: 'تستغرق مراجعات العميل أكثر من عشرة أيام العمل التي يحددها العقد.' },
          [b.fact('obligation', 'Review each deliverable')],
        ),
      ],
    };
  }
  // A plan with dates is asked about them. One that comes from a register is asked about what that register is for.
  const asked: Partial<Record<Kind, Parameters<typeof point>>> = {
    stakeholders: [
      SECTIONS.stakeholders,
      { en: 'It does not say who reviews a deliverable for the client.', ar: 'لا يذكر من يراجع المُخرَجات لدى العميل.' },
      { en: 'The contract gives the client’s review a number of days, and nobody is named for it.', ar: 'يحدد العقد أيام مراجعة العميل، ولم يُذكر من يتولاها.' },
      { en: 'A finished deliverable waits while the client looks for a reviewer.', ar: 'ينتظر المُخرَج المكتمل حتى يجد العميل من يراجعه.' },
      { en: 'Name the reviewer, and how they are reached.', ar: 'ذكر من يراجع، وكيف يمكن الوصول إليه.' },
      null,
      [b.fact('obligation', 'Review each deliverable')],
    ],
    responsibilities: [
      SECTIONS.responsibilities,
      { en: 'It does not say who accepts each deliverable for the client.', ar: 'لا يذكر من يقبل كل مُخرَج لدى العميل.' },
      { en: 'An instalment follows acceptance, and no row names the person who gives it.', ar: 'تتبع الدفعةُ القبولَ، ولا يذكر أي صف من يمنحه.' },
      { en: 'Finished work waits for a signature, and the payment waits with it.', ar: 'ينتظر العمل المكتمل توقيعًا، وتنتظر معه الدفعة.' },
      { en: 'Name the client’s person on each row.', ar: 'ذكر من يمثل العميل في كل صف.' },
      null,
      [b.fact('obligation', 'Review each deliverable')],
    ],
    communication: [
      SECTIONS.communication,
      { en: 'It does not say who tells the client when a date moves.', ar: 'لا يذكر من يُبلغ العميل حين يتغير موعد.' },
      { en: 'The written report comes every two weeks, and a date can move the day after it.', ar: 'يصدر التقرير المكتوب كل أسبوعين، وقد يتغير موعد في اليوم التالي لصدوره.' },
      { en: 'The client hears of it from a colleague first.', ar: 'يعلم العميل بذلك من زميل أولًا.' },
      { en: 'Name the person who tells them, and within how many days.', ar: 'ذكر من يُبلغه، وخلال كم يوم.' },
      null,
      [b.fact('obligation', 'written progress report')],
    ],
  };
  const dates: Parameters<typeof point> = [
    SECTIONS[kind],
    { en: 'It does not say which of the two testing dates the plan follows.', ar: 'لا يحدد أي الموعدين لنسخة الاختبار تتبعه الخطة.' },
    { en: 'The client and the team may prepare for different weeks.', ar: 'قد يستعد العميل والفريق لأسبوعين مختلفين.' },
    { en: 'Testing starts late, and the dispute surfaces when the instalment is due.', ar: 'يبدأ الاختبار متأخرًا، ويظهر الخلاف عند استحقاق الدفعة.' },
    { en: 'Name the date the client confirms, and refer to it here.', ar: 'تسمية الموعد الذي يؤكده العميل والإشارة إليه هنا.' },
    null,
    [b.issue('Two dates')],
  ];
  return { points: [point(...(asked[kind] ?? dates))] };
}

function outline(brief: string, lang: Lang) {
  const b = lookup(brief);
  const slide = (title: Words, points: Words[], cite: (string | null)[] = []) => ({ title: title[lang], points: points.map((p) => p[lang]), refs: refs(...cite) });
  return {
    slides: [
      slide({ en: 'Welcome and introductions', ar: 'الترحيب والتعارف' }, [
        { en: 'Who is here from each side, and their role', ar: 'من يحضر من كل طرف ودوره' },
        { en: 'What we want from today', ar: 'ما نريده من اجتماع اليوم' },
      ]),
      slide(
        { en: 'What the portal will do', ar: 'ما ستقدمه البوابة' },
        [
          { en: 'Appointments, test results, prescription renewals and secure messages', ar: 'المواعيد ونتائج الفحوصات وتجديد الوصفات والرسائل الآمنة' },
          { en: 'Connected to the hospital information system', ar: 'مرتبطة بنظام معلومات المستشفى' },
        ],
        [b.fact('scope', 'patient portal'), b.fact('scope', 'hospital information system')],
      ),
      slide(
        { en: 'Key dates', ar: 'المواعيد الرئيسية' },
        [
          { en: 'Solution design, integration, testing release, go-live', ar: 'تصميم الحل، والربط، ونسخة الاختبار، والتشغيل' },
          { en: 'The testing release date to confirm today', ar: 'موعد نسخة الاختبار المطلوب تأكيده اليوم' },
        ],
        [b.fact('milestone', 'Go-live'), b.issue('Two dates')],
      ),
      slide(
        { en: 'How acceptance and payment work', ar: 'كيف يتم القبول والدفع' },
        [
          { en: 'Each deliverable reviewed within its review period', ar: 'مراجعة كل مُخرَج خلال مدة مراجعته' },
          { en: 'Instalments follow acceptance', ar: 'الدفعات تتبع القبول' },
        ],
        [b.fact('obligation', 'Review each deliverable')],
      ),
      slide({ en: 'Who decides what', ar: 'من يقرر ماذا' }, [
        { en: 'Day to day: the project managers', ar: 'الشؤون اليومية: إدارة المشروع' },
        { en: 'Scope, dates and cost: the steering committee', ar: 'النطاق والمواعيد والتكلفة: اللجنة التوجيهية' },
      ]),
      slide(
        { en: 'What we need from you', ar: 'ما نحتاجه منكم' },
        [
          { en: 'A single point of contact', ar: 'جهة اتصال واحدة' },
          { en: 'Test environment access and anonymised test data', ar: 'الوصول إلى بيئات الاختبار وبيانات اختبار مجهّلة' },
          { en: 'Written approval of the hosting company', ar: 'موافقة كتابية على شركة الاستضافة' },
        ],
        [b.fact('obligation', 'single point of contact'), b.fact('obligation', 'test environments'), b.issue('hosting company')],
      ),
      slide(
        { en: 'Open questions', ar: 'أسئلة مفتوحة' },
        [
          { en: 'Which testing release date applies', ar: 'أي موعد لنسخة الاختبار هو المعتمد' },
          { en: 'Where Annex A is', ar: 'أين الملحق (أ)' },
        ],
        [b.issue('Two dates'), b.issue('Annex A')],
      ),
    ],
  };
}

function email(brief: string, lang: Lang) {
  const b = lookup(brief);
  const words: Record<Lang, { subject: string; body: string }> = {
    en: {
      subject: 'Qamar patient portal: introductions and our kick-off',
      body: [
        'Dear Salma,',
        '',
        'I am Layla Haddad, and I will manage the patient portal project for Sarab Systems. Yousef Karim leads the technical work, and Hana Aziz will send you our progress reports.',
        '',
        'We would like to hold the kick-off meeting soon. Could you suggest two or three times that suit you and your team?',
        '',
        'Before then, a few points only your side can settle:',
        '1. Clause 4.3 and Annex B give different dates for the testing release. Which date has Qamar Health agreed to?',
        '2. The agreement refers to Annex A, which we have not received. Could you send it?',
        '3. Has Qamar Health approved Bayan Hosting in writing, and if not, when can it?',
        '',
        'Kind regards,',
        'Layla Haddad',
      ].join('\n'),
    },
    ar: {
      subject: 'بوابة قمر للمرضى: تعارف واجتماع الانطلاق',
      body: [
        'الأستاذة سلمى المحترمة،',
        '',
        'أنا ليلى حداد، وسأدير مشروع بوابة المرضى من جانب سراب للأنظمة. ويقود يوسف كريم الأعمال التقنية، وسترسل إليكم هناء عزيز تقارير التقدم.',
        '',
        'نودّ عقد اجتماع الانطلاق قريبًا، فهل تقترحون موعدين أو ثلاثة تناسبكم وتناسب فريقكم؟',
        '',
        'وقبل الاجتماع، ثمة نقاط لا يحسمها إلا جانبكم:',
        '1. يذكر البند 4.3 والملحق (ب) موعدين مختلفين لنسخة الاختبار، فأي الموعدين اعتمده تجمع قمر الصحي؟',
        '2. تشير الاتفاقية إلى الملحق (أ)، ولم يصلنا بعد، فهل يمكن إرساله؟',
        '3. هل وافق تجمع قمر الصحي كتابيًا على بيان للاستضافة؟ وإن لم يفعل، فمتى يمكن ذلك؟',
        '',
        'مع خالص التحية،',
        'ليلى حداد',
      ].join('\n'),
    },
  };
  return { ...words[lang], refs: refs(b.issue('Two dates'), b.issue('Annex A'), b.issue('hosting company'), b.fact('obligation', 'written progress report')) };
}

export const DEMO_PLANS: Record<'draft_plan' | 'challenge_plan' | 'draft_kickoff_outline' | 'draft_client_email', (request: AiRequest<unknown>) => unknown> = {
  draft_plan: (r) => draft(r.documents, kindOf(r), languageOf(r)),
  challenge_plan: (r) => challenge(r.documents, kindOf(r), languageOf(r)),
  draft_kickoff_outline: (r) => outline(r.documents, languageOf(r)),
  draft_client_email: (r) => email(r.documents, languageOf(r)),
};
