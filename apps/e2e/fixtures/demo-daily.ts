/**
 * HAND-WRITTEN TEST ANSWERS for Deputy's daily-use tasks on the demo project: a progress draft from
 * Yousef's comments on the solution design, and the difficult topic of a meeting brief, in English
 * and Arabic. They stand in for the model in the end-to-end tests and the screenshot matrix. A
 * person wrote them for these tests; they are not model output and must never be presented as
 * Deputy's work. Runs they answer record the model as "hand-written-e2e-fixture".
 *
 * Answers find comment and item numbers by phrases in what the server sends, so they stay valid
 * whatever numbers it gives them.
 */
import type { AiRequest } from '@almodeer/ai';

const languageOf = (request: AiRequest<unknown>) => (/\bin Arabic\b/.test(request.instruction) ? 'ar' : 'en');

/** The numbered lines ("C2: …", "T1 commitment: …") of what the server sent. */
const numbered = (text: string) =>
  text
    .split('\n')
    .filter((l) => /^[A-Z]\d+[: ]/.test(l))
    .map((l) => ({ n: l.split(/[: ]/)[0]!, line: l }));

export const DEMO_DAILY = {
  draft_progress: (request: AiRequest<unknown>) => {
    const lines = numbered(request.documents);
    const find = (phrase: string) => lines.find((l) => l.line.includes(phrase))?.n;
    const half = find('Section 5');
    const early = find('early read');
    if (half && early) {
      return {
        percent: null,
        note: 'Sections 1 to 4 are with Layla for an early read. Section 5, the integration design, is half written and needs the hospital system’s interface specification.',
        refs: [half, early],
      };
    }
    // Comments these answers were not written for: a note with no number or date, citing the latest.
    return { percent: null, note: 'Work continues as my latest comment says.', refs: lines.slice(-1).map((l) => l.n) };
  },
  brief_topic: (request: AiRequest<unknown>) => {
    const lines = numbered(request.documents);
    const review = lines.find((l) => l.line.includes('Client review of the design'));
    const late = lines.find((l) => /^[WO]\d+ commitment/.test(l.line) && l.line.includes('past its due date'));
    const chosen = review ?? late ?? lines[0]!;
    const ar = languageOf(request) === 'ar';
    if (chosen === review) {
      return ar
        ? {
            ref: chosen.n,
            why: 'مراجعة التصميم تجاوزت موعدها، وقبول التصميم وأعمال البناء كلها تنتظرها.',
            opening: 'هل نبدأ بمراجعة التصميم ونتفق على ما تحتاجونه منّا لإنهائها؟',
          }
        : {
            ref: chosen.n,
            why: 'The design review is past its due date, and the design acceptance and the build wait on it.',
            opening: 'Could we start with the design review, and agree what you need from us to finish it?',
          };
    }
    return ar
      ? { ref: chosen.n, why: 'هذا البند متأخر، وما بعده ينتظره.', opening: 'أودّ أن نبدأ بهذا البند: ما الذي يقف في طريقه، وكيف نساعد؟' }
      : { ref: chosen.n, why: 'It is late, and the work after it waits on it.', opening: 'I would like to start here: what is in the way, and how can we help?' };
  },
};
