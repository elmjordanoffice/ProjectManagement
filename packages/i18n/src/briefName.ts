/**
 * What a contract calls a thing, short enough to stand beside its date on a line of time: "M3 Integration with the hospital
 * information system complete" is "Integration complete" there, and «تسليم النسخة التجريبية من التطبيق ولوحة التحكم» «تسليم النسخة التجريبية».
 * Only words of the name are kept, in their order, and never half a phrase. The whole of it is a press away, or in the list beside the line.
 * Empty where nothing short can be made of it.
 */
/** "M3", "(D2)", "A.1:" and «م3»: a number that the contract counts by. */
const CODE = /^[([]?(?:[A-Z]{1,3}|م)[.\s-]?\d{1,3}(?:\.\d{1,3})*[)\]]?[\s.:–—-]+(?=\p{L}{2})/u;
/** "This Services Agreement is made": the day it was made. */
const MADE = /^(?:this|the)\s+(?:\S+\s+){0,3}?(agreement|contract)\s+(?:is|was)\s+(?:made|signed|concluded|entered into|dated)(?:\s+and entered into)?$/iu;
const MADE_AR = /^[أا][\u064b-\u0652]*ب?رم[\u064b-\u0652]*(?:ت)?\s+هذ(?:ا|ه)\s+(ال(?:عقد|اتفاقي[ةه]|اتفاق))$/u;
const ARTICLE = /^(?:the|this|a|an|each)\s+(?=\S+\s+\S|\S{6,}$)/iu;
/** "The campaign shall launch". */
const SHALL = /\s(?:shall|will|must|is to|are to)\s+(?:be\s+)?(?!not\b)/iu;
const REACHED = /^(?:achieve|attain|reach|obtain)\s+(?:the\s+)?/iu;
/** Longer than this, it is cut where it goes on to what, where or for whom. */
const LONG = 30;
const ON = /\s(?:with|of|for|to|in|on|from|by|at|between|under|across|through|including|من|في|على|إلى|الى|عن|مع|بين|عبر|لدى|وفق|حتى|بعد|قبل)(?=\s)/giu;
/** Where it goes on to another thing. In a list, or where both of them are done, neither can be left out. */
const ALSO = /\s(?:and|&)(?=\s)/giu;
/** A name that holds a day was read from a sentence with two of them, and how it ends belongs to the other. */
const YEAR = /(?:[12]\d|[١٢][٠-٩])(?:\d|[٠-٩]){2}/u;
/** How it stands on its day, at the end of it: "Integration with … complete". */
const STATE = /\s(?:complete|completed|accepted|approved|ready|signed|delivered|launched|installed|done|live)$/iu;

const words = (text: string) => text.trim().split(/\s+/u).length;
const began = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function briefName(name: string): string {
  const own = name.trim().replace(CODE, '');
  const made = MADE.exec(own)?.[1];
  if (made) return `${began(made.toLowerCase())} made`;
  const madeAr = MADE_AR.exec(own)?.[1];
  if (madeAr) return `إبرام ${madeAr}`;
  const said = own.replace(ARTICLE, '').replace(SHALL, ' ').replace(REACHED, '');
  const brief = began(words(said) > 1 || said === own ? said : own);
  if (brief.length <= LONG) return brief;
  const state = YEAR.test(brief) ? '' : (STATE.exec(brief)?.[0] ?? '');
  // The first place where two words at least are left, its state among them.
  const goesOn = (where: RegExp) => {
    for (const { index } of brief.slice(0, brief.length - state.length).matchAll(where)) {
      const said = brief.slice(0, index).replace(/[,،:;]$/u, '') + state;
      if (words(said) > 1) return said;
    }
    return null;
  };
  const shorter = goesOn(ON) ?? (state || brief.includes(',') ? null : goesOn(ALSO)) ?? brief;
  return YEAR.test(shorter) ? '' : shorter;
}
