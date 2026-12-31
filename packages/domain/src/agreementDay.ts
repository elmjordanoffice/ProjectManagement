/**
 * The day an agreement was made, read out of its own opening words by code alone (docs/living-plans.md 6.3): the share of the
 * fee paid on signature is asked for by it. The day the work starts is another day, often weeks later, and is never taken for
 * it. Where the words aren't clear nothing is said, and a person gives the day.
 */
import { foldText } from './textFold';

/** A date the contract writes, in its sentence. */
export interface DayInWords {
  on: string;
  /** Null in the opening, before the first numbered clause. */
  clause: string | null;
  sentence: string;
  /** Where the date stands in the sentence. */
  day: readonly [number, number];
}

export interface AgreementDay {
  on: string;
  clause: string | null;
}

export interface AgreementDays {
  /** The day it was made, dated or signed. */
  made: AgreementDay | null;
  /** The day it starts. */
  starts: AgreementDay | null;
}

const WEEKDAY = '(?:(?:sun|mon|tues|wednes|thurs|fri|satur)day,? ?)?';
const MADE = [
  new RegExp(`(?:^|[^a-z])(?:made|entered into|signed|executed|concluded|dated)(?: and (?:entered into|signed|dated|effective))?(?: (?:as of|as at|on|this))?(?: the)?[:,]? ?${WEEKDAY}$`, 'u'),
  /(?:^| )[وف]?(?:حررت?|ابرمت?|وقعت?|ابرام|توقيع|تحرير|(?:ال)?(?:مؤرخه?|مبرمه?|موقعه?))(?: [^ .،؛]+){0,6} (?:في|بتاريخ|يوم|الموافق)(?: [^ .،؛]+){0,2} ?$/u,
];
/** «إنه في يوم الثلاثاء 1 ديسمبر 2026 تم الاتفاق بين»: the day first, and what was done on it after it. */
const ON_THIS_DAY = { before: /^(?:انه )?(?:في )?(?:هذا )?(?:اليوم|يوم)(?: |$)/u, after: /^[^.]{0,40}(?:تم|اتفق|ابرم|حرر|اجتمع|التقي)/u };
const STARTS_BEFORE = [/(?:^|[^a-z])(?:starts?|begins?|commences?|effective|takes? effect|comes? into (?:force|effect))(?: [a-z]+){0,2} ?$/u, /(?:تبدا|يبدا|تسري|يسري|تاريخ (?:البدء|السريان|المباشره|النفاذ))(?: [^ .،؛]+){0,5} ?$/u];
const STARTS_AFTER = [/^ ?\(?["“”']?(?:the )?["“”']?(?:start|commencement|effective) date/u, /^ ?\(?["“”«']?تاريخ (?:البدء|السريان|المباشره|النفاذ)/u];
const NAMES_IT = /agreement|contract|اتفاقيه|الاتفاق|عقد/u;

/** The one day of them. Two different ones are nobody's to choose between here. */
function onlyDay(found: readonly DayInWords[]): AgreementDay | null {
  const [first] = found;
  return first && found.every((d) => d.on === first.on) ? { on: first.on, clause: first.clause } : null;
}

export function agreementDays(written: readonly DayInWords[]): AgreementDays {
  const made: DayInWords[] = [];
  const starts: DayInWords[] = [];
  for (const d of written) {
    const before = foldText(d.sentence.slice(0, d.day[0])).text;
    const after = foldText(d.sentence.slice(d.day[1])).text;
    if (STARTS_BEFORE.some((p) => p.test(before)) || STARTS_AFTER.some((p) => p.test(after))) starts.push(d);
    else if (MADE.some((p) => p.test(before)) || (ON_THIS_DAY.before.test(before) && ON_THIS_DAY.after.test(after))) {
      // Past the opening, only a sentence that names the agreement speaks of it: other papers are signed too.
      if (d.clause === null || NAMES_IT.test(foldText(d.sentence).text)) made.push(d);
    }
  }
  return { made: onlyDay(made), starts: onlyDay(starts) };
}

const SIGNED = /\bsign(?:ature|ing|ed)?\b|\bexecution\b|توقيع/iu;
const OF_ANOTHER_PAPER = /certificate|accept|change|\border\b|minutes|report|hand-?over|sign-?off|deliver|release|شهادة|محضر|قبول|استلام|تسليم|تقرير|أمر|تغيير/iu;

/** Whether a share of the fee is paid when the agreement itself is signed: "Signature", "On signing the contract", «عند توقيع العقد». */
export const paidOnSignature = (trigger: string): boolean => SIGNED.test(trigger) && !OF_ANOTHER_PAPER.test(trigger);
