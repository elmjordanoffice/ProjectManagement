/**
 * HAND-WRITTEN TEST ANSWERS for Deputy's decision tasks on the demo project (docs/living-plans.md
 * sections 8.4 and 15; docs/spaces-and-registers.md section 18.2): its reading of the demo's three
 * client requests against the contract, and its options for the hosting decision. They stand in for
 * the model in the end-to-end tests and the screenshot matrix. A person wrote them for these tests;
 * they are not model output and must never be presented as Deputy's work. Runs they answer record
 * the model as "hand-written-e2e-fixture", and the app labels them as hand-written.
 *
 * Answers find passages and references by phrases in what the server sends, so they stay valid
 * whatever numbers it gives them.
 */
import type { AiRequest } from '@almodeer/ai';

const arabic = (request: AiRequest<unknown>) => /\bin Arabic\b/.test(request.instruction);

/** The prompt id ("P12") of the first passage whose text holds the phrase. */
function passageWith(documents: string, phrase: string): string {
  for (const m of documents.matchAll(/\[(P\d+)\][^\n]*\n([^\n]*)/g)) if (m[2]!.includes(phrase)) return m[1]!;
  throw new Error(`No passage holds "${phrase}"`);
}

/** The request as received, between its markers in the instruction. */
const requestOf = (request: AiRequest<unknown>) => /<<<REQUEST\n([\s\S]*?)\nREQUEST>>>/.exec(request.instruction)?.[1] ?? '';

/** The numbered references ("G1: …", "T3: …") the decision task was given. */
const refs = (text: string) =>
  text
    .split('\n')
    .filter((l) => /^[A-Z]\d+: /.test(l))
    .map((l) => ({ ref: l.split(':')[0]!, line: l }));

export const DEMO_DECISIONS = {
  check_request: (request: AiRequest<unknown>) => {
    const docs = request.documents;
    const asked = requestOf(request).toLowerCase();
    const ar = arabic(request);
    const quote = (phrase: string, text: string = phrase) => ({ passage: passageWith(docs, phrase), quote: text });
    if (asked.includes('train') || asked.includes('تدريب')) {
      return {
        reading: 'change',
        reason: ar
          ? 'يغطي البند 2.3 تدريب ما لا يزيد على أربعين (40) من موظفي العميل مدربين، ويجعل البند 2.4 ما سواه خارج النطاق.'
          : 'Clause 2.3 covers training up to forty (40) Client staff as trainers, and clause 2.4 puts anything further outside the scope.',
        relied: [
          quote('train up to forty (40) Client staff as trainers before Go-live'),
          quote('is outside the scope of this Agreement and may be added only through clause 10'),
        ],
        procedure: [quote('Either party may request a change in writing'), quote('No change is binding until both parties have signed a change order')],
        summary: ar ? 'تدريب 60 من موظفي العميل مدربين قبل التشغيل، بدلًا من الأربعين (40) في البند 2.3.' : 'Training 60 Client staff as trainers before go-live, in place of the forty (40) in clause 2.3.',
      };
    }
    if (asked.includes('pharmacy') || asked.includes('صيدلي')) {
      return {
        reading: 'unclear',
        reason: ar
          ? 'يحصر البند 2.2 الربط بالواجهات المذكورة في الملحق (أ)، والملحق (أ) ليس بين المستندات.'
          : 'Clause 2.2 limits integration to the interfaces listed in Annex A, and Annex A is not among the documents.',
        relied: [quote('through the interfaces listed in Annex A'), quote('patient portal described in Annex A')],
        procedure: [quote('Either party may request a change in writing')],
        summary: ar ? 'ربط البوابة بنظام مخزون الصيدلية ليعرف المرضى توفّر الدواء.' : 'Connecting the portal to the pharmacy stock system so patients can see whether a medicine is available.',
      };
    }
    return {
      reading: 'in_scope',
      reason: ar ? 'يشمل البند 2.1 طلبات تجديد الوصفات أصلًا.' : 'Clause 2.1 already includes prescription renewal requests.',
      relied: [quote('prescription renewal requests')],
      procedure: [],
      summary: ar ? 'أن يطلب المرضى تجديد الوصفات من التطبيق.' : 'Patients request prescription renewals from the app.',
    };
  },

  decision_options: (request: AiRequest<unknown>) => {
    const lines = refs(request.documents);
    const find = (phrase: string) => lines.find((l) => l.line.includes(phrase))?.ref;
    const ar = arabic(request);
    const issue = find('hosting company');
    const task = find('Production environment ready');
    if (/host/i.test(request.documents.split('DECISION>>>')[0] ?? '') && issue && task) {
      return {
        options: ar
          ? [
              { label: 'انتظار موافقة قمر الخطية على «بيان للاستضافة»', reason: 'الموافقة الخطية مسألة مفتوحة.', consequences: [{ text: 'يبدأ العمل على بيئة الإنتاج بعد أن يوافق العميل خطيًا على شركة الاستضافة.', refs: [issue] }] },
              { label: 'البدء مع «بيان للاستضافة» الآن', reason: 'بيئة الإنتاج لها موعد نهائي.', consequences: [{ text: 'تبدأ بيئة الإنتاج كما هو مخطط، قبل أن تصبح الموافقة خطية.', refs: [issue, task] }] },
              { label: 'تجهيز شركة استضافة بديلة', reason: 'احتياط إن تأخرت الموافقة.', consequences: [{ text: 'تكون شركة ثانية جاهزة إن لم تصل الموافقة.', refs: [issue] }] },
            ]
          : [
              { label: 'Wait for Qamar’s written approval of Bayan Hosting', reason: 'The written approval is still open.', consequences: [{ text: 'Work on the production environment starts once the Client approves the hosting company in writing.', refs: [issue] }] },
              { label: 'Start the environment with Bayan Hosting now', reason: 'The production environment has a deadline.', consequences: [{ text: 'The production environment starts as planned, before the approval is in writing.', refs: [issue, task] }] },
              { label: 'Line up a second hosting company', reason: 'A fallback if the approval is late.', consequences: [{ text: 'A second company is ready if the approval does not come.', refs: [issue] }] },
            ],
        questions: [{ text: ar ? 'هل وافق العميل خطيًا على «بيان للاستضافة»؟' : 'Has the Client already approved Bayan Hosting in writing?', refs: [issue] }],
      };
    }
    // A decision these answers were not written for: two options citing what was given first.
    const first = lines[0]?.ref;
    const cite = first ? [first] : [];
    return {
      options: [
        { label: ar ? 'البتّ الآن بما هو معروف' : 'Decide now with what is known', reason: ar ? 'ما يُعرف مذكور أدناه.' : 'What is known is cited.', consequences: [{ text: ar ? 'يمضي العمل على ما هو معروف.' : 'Work goes ahead on what is known.', refs: cite }] },
        { label: ar ? 'انتظار مزيد من المعلومات' : 'Wait for more information', reason: ar ? 'قد يتضح الأمر.' : 'It may become clearer.', consequences: [{ text: ar ? 'ينتظر العمل حتى تتضح المسألة.' : 'Work waits until it is clearer.', refs: cite }] },
      ],
      questions: [],
    };
  },
};
