/**
 * HAND-WRITTEN stand-in for Deputy's `propose_from_conversation` (docs/conversation.md sections 12 and 14.2):
 * what it finds in the Qamar patient portal's team channel, in English and in Arabic, found by the messages'
 * own words. Yousef Karim's promise is a commitment and Layla Haddad's decision a decision; Hana Aziz's
 * "Yousef will finish section 5 on Sunday" is put forward as his, and code's own check drops it, since nobody
 * is bound by another's words. A commitment or a decision already open is said to be repeated. Any other
 * message gives nothing. Written by us, never model output, and labelled hand-written wherever it shows.
 */
import type { AiRequest, ConversationProposalsOutput } from '@almodeer/ai';

type Why = { en: string; ar: string };

interface Commitment {
  words: string;
  title: string;
  dateWords: string;
  /** Someone else's work, put forward as theirs. */
  owner?: string;
  why: Why;
}

const PROMISED: Why = { en: 'It says a named piece of work will be sent, and by when.', ar: 'تذكر الرسالة عملًا محددًا سيُرسَل وموعده.' };
const SAID_OF_ANOTHER: Why = { en: 'It gives a day for finishing a named piece of work.', ar: 'تذكر الرسالة يومًا لإنهاء عمل محدد.' };
const DECIDED: Why = { en: 'It states a choice about the order of the work as made.', ar: 'تذكر الرسالة اختيارًا محسومًا لترتيب العمل.' };

const COMMITMENTS: readonly Commitment[] = [
  { words: 'I will send the interface list by Thursday.', title: 'Send the interface list', dateWords: 'by Thursday', why: PROMISED },
  { words: 'سأرسل قائمة الواجهات يوم الخميس.', title: 'إرسال قائمة الواجهات', dateWords: 'يوم الخميس', why: PROMISED },
  { words: 'Yousef will finish section 5 on Sunday.', title: 'Finish section 5', dateWords: 'on Sunday', owner: 'Yousef Karim', why: SAID_OF_ANOTHER },
  { words: 'سينتهي يوسف من القسم الخامس يوم الأحد.', title: 'الانتهاء من القسم الخامس', dateWords: 'يوم الأحد', owner: 'Yousef Karim', why: SAID_OF_ANOTHER },
];

const DECISIONS = [
  {
    words: 'Decided: the clinicians see the booking flow before the design review, not after it.',
    question: 'When do the clinicians see the booking flow?',
    chosen: 'Before the design review',
    why: DECIDED,
  },
  { words: 'تقرر أن يرى الأطباء مسار الحجز قبل مراجعة التصميم، لا بعدها.', question: 'متى يرى الأطباء مسار الحجز؟', chosen: 'قبل مراجعة التصميم', why: DECIDED },
] as const;

export function demoConversation(request: AiRequest<unknown>): ConversationProposalsOutput {
  const language = /every "why" in Arabic/.test(request.instruction) ? 'ar' : 'en';
  const messages = [...request.documents.matchAll(/^(M\d+), said by (T\d+|someone[^,:]*)[^\n]*:\n<<<\n([\s\S]*?)\n>>>$/gm)].map((m) => ({ ref: m[1]!, by: m[2]!, words: m[3]! }));
  const people = new Map([...request.documents.matchAll(/^(T\d+): ([^,\n]+)/gm)].map((m) => [m[2]!, m[1]!]));
  const open = new Map([...request.documents.matchAll(/^([KD]\d+): (.+)$/gm)].map((m) => [m[2]!, m[1]!]));
  const saying = (words: string) => messages.filter((m) => m.words.includes(words));
  return {
    commitments: COMMITMENTS.flatMap((c) =>
      saying(c.words).map((m) => ({
        quotes: [{ message: m.ref, words: c.words }],
        owner: c.owner ? (people.get(c.owner) ?? m.by) : m.by,
        title: c.title,
        dateWords: c.dateWords,
        why: c.why[language],
        repeats: open.get(c.title) ?? 'none',
      })),
    ),
    decisions: DECISIONS.flatMap((d) =>
      saying(d.words).map((m) => ({
        quotes: [{ message: m.ref, words: d.words }],
        question: d.question,
        chosen: d.chosen,
        reasonWords: 'none',
        why: d.why[language],
        repeats: open.get(d.question) ?? 'none',
      })),
    ),
  };
}

export const DEMO_CONVERSATION = { propose_from_conversation: demoConversation };
