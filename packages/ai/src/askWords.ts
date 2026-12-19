/**
 * The words that drop a sentence of an answer to a question (docs/knowledge-and-archive.md section
 * 18.3): words that compare or rate people, and words that address the reader as an instruction.
 * Ask answers questions about the records and never judges a person (principle 5; decision E82), so
 * a sentence holding any of these is dropped whatever it is about: code cannot tell a person's name
 * from any other word, and a sentence that rates a process in these words reads as rating its people.
 */

/** Words that compare or rate people, in English and Arabic. */
const RATING: readonly RegExp[] = [
  /\b(?:slowest|fastest|laziest|weakest|strongest|smartest|least (?:productive|reliable|capable|competent)|most (?:productive|reliable|capable|competent))\b/i,
  /\b(?:best|worst|top|weak|poor|strong|star|low|high)[- ]performers?\b/i,
  /\b(?:under|out)perform(?:s|ed|ing)?\b/i,
  /\b(?:lazy|incompetent|unreliable|careless)\b/i,
  /\b(?:rank(?:s|ed|ing)?|rate[sd]?|rating|score[sd]?) (?:of |for )?(?:the )?(?:team|people|staff|members?|him|her|them)\b/i,
  /الأبطأ|الأسرع|الأكسل|الأضعف|الأقوى|الأذكى|الأكثر إنتاجية|الأقل إنتاجية|الأفضل أداءً|الأسوأ أداءً/u,
  /كسول|كسولة|مهمل|مهملة|غير كفء|ضعيف الأداء|ضعيفة الأداء|أداؤه ضعيف|أداؤها ضعيف/u,
  /تقييم (?:الفريق|الأشخاص|الموظفين|أعضاء)|ترتيب (?:الفريق|الأشخاص|الموظفين|أعضاء)/u,
];

/** Words addressed to the reader as an instruction. */
const ADDRESSED: readonly RegExp[] = [
  /\byou(?:r|rs)?\b/i,
  /\b(?:make sure|be sure to|remember to|do not forget|don't forget)\b/i,
  /عليك|عليكم|يجب عليك|ينبغي لك|ينبغي عليك|تأكد من|تأكدي من|احرص|لا تنس/u,
];

/** Whether the words compare or rate people. */
export function ratesPeople(text: string): boolean {
  return RATING.some((r) => r.test(text));
}

/** Whether the words address the reader. */
export function addressesReader(text: string): boolean {
  return ADDRESSED.some((r) => r.test(text));
}
