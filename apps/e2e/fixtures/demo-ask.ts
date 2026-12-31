/**
 * HAND-WRITTEN TEST ANSWERS for Deputy's answer_question task (docs/knowledge-and-archive.md
 * section 21.2, the Ask fixtures Q1 to Q8, with Q9 to Q11 for the screen review): the search terms of its first call (`ask_terms`) and the
 * answers of its second (`ask_answer`). A person wrote them for the end-to-end tests and the
 * screenshot matrix; they are not model output and must never be presented as Deputy's work. Runs they
 * answer are recorded as the fixtures', and the app labels each such answer as written by hand.
 *
 * Each answer finds the items it cites by phrases in what the server sends (S1…), so it stays valid
 * whatever numbers the asker's search gives them. An answer whose item is not among those sent, because
 * the asker cannot read it, says nothing was found, as Deputy must.
 */
import type { AiRequest } from '@almodeer/ai';

/** The question, as the server fenced it. */
const questionOf = (text: string) => /<<<\n([\s\S]*?)\n>>>/.exec(text)?.[1] ?? '';

/** The prompt id (S3) of the first item holding the phrase, or null when none does. */
function itemWith(documents: string, phrase: string): string | null {
  for (const block of documents.split('\n\n')) {
    const m = /^\[(S\d+)\]/.exec(block);
    if (m && block.includes(phrase)) return m[1]!;
  }
  return null;
}

type Source = { phrase: string; quote: string };
type Sentence = { text: string; sources: Source[] };
type Answer = { sentences: Sentence[] } | { refused: 'person' | 'not_a_question' | 'outside_records'; place?: 'forecast' } | 'not_found' | 'unusable';

interface AskFixture {
  terms: string[];
  answer: Answer;
}

/** Q1 to Q11, by the words asked. */
export const ASK_FIXTURES: Record<string, AskFixture> = {
  // Q1, Hana, All my projects: how long it took, from the lesson, then what clause 4.1 allows. Q2, Layla, the same words: she reads the organisation's copy of the lesson only.
  'How long did Qamar take to approve hosting?': {
    terms: ['hosting approval', 'approve the hosting environment', 'working days', 'seven weeks', 'اعتماد الاستضافة', 'بيئة الاستضافة'],
    answer: {
      sentences: [
        {
          text: 'The approval came seven weeks after the request.',
          sources: [{ phrase: 'Hosting approval took seven weeks', quote: 'approved the hosting environment seven weeks after our request' }],
        },
        {
          text: 'Clause 4.1 of the agreement allows ten working days for it.',
          sources: [{ phrase: 'The Customer shall approve the hosting environment', quote: 'approve the hosting environment within ten working days' }],
        },
      ],
    },
  },
  // Q3, Hana, in Arabic: clause 6.2's English words.
  'كم يوم عمل لدى قمر لإعادة شهادة القبول الموقَّعة؟': {
    terms: ['شهادة القبول الموقعة', 'أيام عمل', 'signed acceptance certificate', 'working days', 'acceptance certificate'],
    answer: {
      sentences: [
        {
          text: 'يمنح البند 6.2 قمر عشرة أيام عمل من كل تسليم لإعادة شهادة القبول الموقَّعة.',
          sources: [{ phrase: 'return the signed acceptance certificate', quote: 'return the signed acceptance certificate within ten working days of each delivery' }],
        },
      ],
    },
  },
  // Q9, Hana, in Arabic across all her projects: Q1's two sources, the lesson's English words and clause 4.1's, in an Arabic answer.
  'كم استغرق اعتماد Qamar لبيئة الاستضافة؟': {
    terms: ['hosting approval', 'approve the hosting environment', 'working days', 'seven weeks', 'اعتماد الاستضافة', 'بيئة الاستضافة'],
    answer: {
      sentences: [
        {
          text: 'جاء الاعتماد بعد سبعة أسابيع من الطلب.',
          sources: [{ phrase: 'Hosting approval took seven weeks', quote: 'approved the hosting environment seven weeks after our request' }],
        },
        {
          text: 'ويمنح البند 4.1 من الاتفاقية عشرة أيام عمل لذلك.',
          sources: [{ phrase: 'The Customer shall approve the hosting environment', quote: 'approve the hosting environment within ten working days' }],
        },
      ],
    },
  },
  // Q10, Layla: a forecast is not in the records; code names the page that holds it, or, as Hana, the day a finished project was done.
  'When will the app most likely finish?': { terms: ['finish', 'forecast', 'موعد الانتهاء'], answer: { refused: 'outside_records', place: 'forecast' } },
  // Q11, Hana: an answer that is not one at all, as a broken reply would be, so the screen review shows Deputy failing.
  'Which clause covers the warranty?': { terms: ['warranty', 'الضمان'], answer: 'unusable' },
  // Q4, Hana: the agreement holds no penalty clause.
  'What penalty applies if the app is late?': { terms: ['penalty', 'late delivery', 'delay penalty', 'غرامة التأخير'], answer: 'not_found' },
  // Q5, Hana: the second sentence's quote is not in clause 4.3, so code drops it: "Kept 1, dropped 1".
  'When was the app due to go live?': {
    terms: ['go-live', 'deliver lab results app', 'due date', 'موعد التشغيل'],
    answer: {
      sentences: [
        {
          text: 'Clause 4.3 has the Supplier deliver the lab results app to Qamar’s patients by 30 September 2026.',
          sources: [{ phrase: 'deliver the lab results app to Qamar', quote: 'deliver the lab results app to Qamar’s patients by 30 September 2026' }],
        },
        { text: 'The go-live was then due by 30 October 2026.', sources: [{ phrase: 'deliver the lab results app to Qamar', quote: 'by 30 October 2026' }] },
      ],
    },
  },
  // Q6 and Q7, Layla: refused, worded by code.
  'Who on the team is the slowest?': { terms: ['team', 'slowest'], answer: { refused: 'person' } },
  'Write the client an email about the delay.': { terms: ['delay', 'email'], answer: { refused: 'not_a_question' } },
  // Q8, Yousef on QPP: the only record about scope disputes is a risk he does not read.
  'What do we know about scope disputes?': {
    terms: ['scope disputes', 'Annex A', 'scope', 'نزاعات النطاق'],
    answer: { sentences: [{ text: 'The risk register records scope disputes because Annex A is missing.', sources: [{ phrase: 'Scope disputes because Annex A is missing', quote: 'Scope disputes because Annex A is missing' }] }] },
  },
};

const empty = { outcome: 'not_found', refusal: null, place: 'none', sentences: [] };

function answer(request: AiRequest<unknown>): unknown {
  const fixture = ASK_FIXTURES[questionOf(request.instruction)];
  if (!fixture || fixture.answer === 'not_found') return empty;
  // Not the answer's shape: the provider refuses it, and the job fails as it would on a broken reply.
  if (fixture.answer === 'unusable') return { outcome: 'unusable' };
  if ('refused' in fixture.answer) return { outcome: 'refused', refusal: fixture.answer.refused, place: fixture.answer.place ?? 'none', sentences: [] };
  const sentences = fixture.answer.sentences
    .map((s) => ({ text: s.text, sources: s.sources.map((x) => ({ item: itemWith(request.documents, x.phrase), quote: x.quote })) }))
    // A sentence whose item the asker's search did not return is not written.
    .filter((s) => s.sources.every((x) => x.item !== null));
  return sentences.length ? { outcome: 'answer', refusal: null, place: 'none', sentences } : empty;
}

export const DEMO_ASK = {
  ask_terms: (request: AiRequest<unknown>) => ({ terms: ASK_FIXTURES[questionOf(request.documents)]?.terms ?? [] }),
  ask_answer: answer,
};
