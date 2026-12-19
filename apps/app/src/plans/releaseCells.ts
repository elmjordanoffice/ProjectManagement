import { ar, countPhrase, en, interpolate, noBreak, type Locale, type Plural } from '@almodeer/i18n';

/** A template as a pattern whose placeholders each take a number: "Sprints {first} to {last}". */
function patternOf(template: string): RegExp {
  const escaped = template.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/\{(\w+)\}/g, '(?<$1>[0-9٠-٩.,٫٬]+)')}$`);
}

/** A number as either language writes it, in Western or Arabic-Indic digits. */
function numberOf(text: string): number {
  const western = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, '.').replace(/[,٬]/g, '');
  return Number(western);
}

/** Each form of a counted phrase as a pattern, with the count a form without one stands for: «نقطة واحدة» is 1, «نقطتان» 2. */
function countForms(message: Plural): { pattern: RegExp; count: number | null }[] {
  return Object.entries(message).map(([rule, template]) => ({ pattern: patternOf(template), count: template.includes('{count}') ? null : rule === 'one' ? 1 : rule === 'two' ? 2 : 0 }));
}

const RELEASE = [en, ar].map((m) => patternOf(m.agile.release.name));
const SPRINT = [en, ar].map((m) => patternOf(m.agile.sprint.name));
// The Arabic span read both as plans write it now and as they were written before, «الدورات 1 إلى 6».
const SPAN = [en.agilePlan.plan.sprintsFromTo, ar.agilePlan.plan.sprintsFromTo, 'الدورات {first} إلى {last}'].map(patternOf);
const SCOPE = (['points', 'items'] as const).flatMap((kind) => [en, ar].flatMap((m) => countForms(m.agile.phrases[kind]).map((f) => ({ ...f, kind }))));

/** "Sprints 1 to 6" with each number kept on the line of the word before it, «من الدورة 1 إلى الدورة 6» too. */
function keepNumbersWithWords(text: string): string {
  return text.replace(/ (?=[0-9٠-٩])/g, '\u00a0');
}

/**
 * The plan set's releases table in the reader's language (docs/delivery-and-agile.md section 17.8). A
 * plan is composed in its own language, so a plan drafted in English says "Release 1", "Sprints 1 to 6"
 * and "96 points" even on an Arabic page; as `refLabel` does for source labels (UX-70), this reads such
 * a cell back with either language's wording and says it again in the reader's: «الإصدار 1», «من
 * الدورة 1 إلى الدورة 6», «96 نقطة», each number kept on one line with its word. A cell the team
 * rewrote in words of its own is shown as written.
 */
export function releaseCell(locale: Locale, column: string, value: string): string {
  const m = locale === 'ar' ? ar : en;
  const text = value.trim();
  const match = (patterns: RegExp[]) => patterns.map((p) => p.exec(text)?.groups).find((g) => g !== undefined);
  if (column === 'release') {
    const g = match(RELEASE);
    return g ? noBreak(interpolate(m.agile.release.name, { number: String(numberOf(g.number!)) })) : value;
  }
  if (column === 'sprints') {
    const one = match(SPRINT);
    if (one) return noBreak(interpolate(m.agile.sprint.name, { number: String(numberOf(one.number!)) }));
    const span = match(SPAN);
    // A span is longer than a narrow column, so it may wrap between its words; only each number keeps to the word before it.
    return span ? keepNumbersWithWords(interpolate(m.agilePlan.plan.sprintsFromTo, { first: String(numberOf(span.first!)), last: String(numberOf(span.last!)) })) : value;
  }
  if (column === 'scope') {
    for (const form of SCOPE) {
      const g = form.pattern.exec(text)?.groups;
      if (!g && !form.pattern.test(text)) continue;
      const count = form.count ?? numberOf(g?.count ?? '');
      if (!Number.isFinite(count)) continue;
      return noBreak(countPhrase(locale, form.kind, count));
    }
  }
  return value;
}
