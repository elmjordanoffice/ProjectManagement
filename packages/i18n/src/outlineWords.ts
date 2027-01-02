/**
 * The names in the pale drawing of a page that has nothing yet (docs/ui/house-style.md section 12): the parts of what will
 * stand there, so that the drawing says what the page is for. They name what is to come and never give a value of it.
 */
import type { Locale } from './format';

const words = {
  en: {
    risks: ['What may happen', 'How likely, how bad', 'Who watches for it', 'Its first sign', 'What you would do', 'By when'],
    contract: ['When it is due', 'What is handed over', 'The fee that falls due', 'Who owes it'],
    decisions: { question: 'What has to be decided', ways: ['One option', 'Another option'], why: 'What was chosen, and why' },
    tasks: ['To do', 'In progress', 'Waiting', 'Done'],
    budget: ['What it is for', 'Planned', 'Spent', 'The work done'],
    duties: ['What is delivered', 'Answers for it', 'Does the work', 'Is asked', 'Is told'],
    documents: ['The contract', 'Its annexes', 'Letters', 'Minutes', 'Drawings'],
    conversation: ['What somebody says', 'What is answered', 'The task or the decision it becomes'],
  },
  ar: {
    risks: ['ما قد يقع', 'احتماله وأثره', 'من يتابعه', 'علامته المبكرة', 'الاستجابة له', 'موعدها'],
    contract: ['الموعد', 'ما يُسلَّم', 'ما يُستحق من الأتعاب', 'على من'],
    decisions: { question: 'ما يلزم البتّ فيه', ways: ['خيار', 'خيار آخر'], why: 'القرار وسببه' },
    tasks: ['لم تبدأ', 'قيد التنفيذ', 'تنتظر', 'اكتملت'],
    budget: ['وجه الصرف', 'المخطط', 'المصروف', 'ما أُنجز من العمل'],
    duties: ['ما يُسلَّم', 'المسؤول عنه', 'من ينفذ العمل', 'من يُستشار', 'من يُبلَّغ'],
    documents: ['العقد', 'ملاحقه', 'الخطابات', 'المحاضر', 'الرسومات'],
    conversation: ['ما يقوله أحدهم', 'الرد عليه', 'المهمة أو القرار الذي يصير إليه'],
  },
} as const;

type Pages = (typeof words)['en'];
/** The Arabic has as many names as the English, which a type made of the English alone can't say of its words. */
type Names<T> = T extends string ? string : { readonly [K in keyof T]: Names<T[K]> };
export type OutlineWords = Names<Pages>;

export const outlineWords = (locale: Locale): OutlineWords => words[locale];
