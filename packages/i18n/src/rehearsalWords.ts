/**
 * The rehearsal room's words (docs/foresight.md section 7), composed from what packages/domain found;
 * nothing here computes a figure. Each sign reads in code's own words, the same words Deputy is given,
 * so every date and count Deputy repeats can be checked against them. Names and titles written in
 * another language keep their own direction.
 */
import { clauseLabel } from './clauseLabel';
import { formatDate, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).rehearsal;
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');

/** A sign as its words read it: its key and the facts code found (packages/domain `RehearsalSign`). */
export interface SignWordsInput {
  key: string;
  facts: {
    task?: string;
    party?: string;
    date?: string;
    source?: string;
    finish?: string;
    workingDays?: number;
    side?: 'before' | 'on' | 'after';
    penalty?: string;
    title?: string;
    number?: string;
    altDate?: string;
    altSource?: string;
    keyDate?: string;
    days?: number;
    name?: string;
    count?: number;
    project?: string;
    finished?: number;
    after?: number;
    likely?: string;
    past?: boolean;
  };
}

/**
 * One sign in code's own words. For a reader (`forReader`), a contract reference reads as every screen
 * writes it, «البند 4.4»، «الملحق ب، M2» (clauseLabel), and a person away reads «في غياب {name}», with no
 * gender; Deputy is given the contract's own reference ("Clause 4.4") and the sentence «إن غاب {name}», the
 * words its recorded evaluation was run on, and every date and count is the same in both.
 */
export function signSentence(locale: Locale, sign: SignWordsInput, { forReader = false }: { forReader?: boolean } = {}): string {
  const w = words(locale).sign;
  const f = sign.facts;
  const t = (text: string | undefined) => own(locale, text ?? '');
  const d = (date: string | undefined) => (date ? longDate(locale, date) : '');
  const ref = (text: string | undefined) => (forReader && text ? clauseLabel(locale, text) : t(text));
  const base = { task: t(f.task), party: t(f.party), date: d(f.date), source: ref(f.source), finish: d(f.finish), title: t(f.title), number: t(f.number) };
  switch (sign.key) {
    case 'party_task_on_critical_path':
      return (f.workingDays ?? 0) > 0 ? pluralise(locale, w.party_task_near_critical_path, f.workingDays!, base) : interpolate(w.party_task_on_critical_path, base);
    case 'no_room_before_date':
      if (f.side === 'on') return interpolate(w.no_room_on_date, base);
      return pluralise(locale, f.side === 'after' ? w.no_room_after_date : w.no_room_before_date, f.workingDays ?? 0, base);
    case 'penalty_on_tight_date':
      return interpolate(w.penalty_on_tight_date, { ...base, penalty: t(f.penalty) });
    case 'assumption_under_critical_task':
      return interpolate(f.date ? (f.past ? w.assumption_past : w.assumption_dated) : w.assumption_under_critical_task, base);
    case 'dependency_soon':
      return f.past ? interpolate(w.dependency_past, base) : pluralise(locale, w.dependency_soon, f.workingDays ?? 0, base);
    case 'two_dates':
      return interpolate(w.two_dates, { ...base, altSource: ref(f.altSource), altDate: d(f.altDate) });
    case 'holidays_missing':
      return interpolate(w.holidays_missing, { source: ref(f.source), keyDate: d(f.keyDate) });
    case 'acceptance_without_silence_rule':
      return f.days ? pluralise(locale, w.acceptance_without_silence_rule, f.days, base) : interpolate(w.acceptance_no_days, base);
    case 'one_person_many_critical':
      return pluralise(locale, forReader ? w.one_person_many_critical_reader : w.one_person_many_critical, f.count ?? 0, { name: t(f.name) });
    case 'lesson_offered':
      return interpolate(w.lesson_offered, { project: t(f.project), title: t(f.title) });
    case 'outside_view':
      return pluralise(locale, w.outside_view, f.finished ?? 0, { after: f.after ?? 0 });
    case 'forecast_after_date':
      return interpolate(f.task ? w.forecast_after_date : w.forecast_after_date_no_key, { ...base, likely: d(f.likely) });
    default:
      return '';
  }
}

/**
 * A fixed thing to change, by its key (packages/domain `SIGN_OPTIONS`). For a reader (`forReader`) the page
 * of scenarios has its one name, "What if…"; Deputy is given the name its recorded evaluation was run on.
 */
export function optionWords(locale: Locale, key: string, { forReader = false }: { forReader?: boolean } = {}): string {
  const w = words(locale);
  const recorded = forReader ? undefined : (w.recordedOptions as Record<string, string>)[key];
  return recorded ?? (w.options as Record<string, string>)[key] ?? '';
}

/**
 * Deputy's own words in a way as a person reads them: it may write the name it was given for the page of
 * scenarios, which every page calls "What if…" «ماذا لو…» (E166). Nothing else in its words is touched.
 */
export function wayText(text: string): string {
  return text.replace(/\b(?:the )?time machine\b\.?/gi, en.whatIf.title).replace(/«?آلة الزمن»?/gu, `«${ar.whatIf.title}»`);
}

/** The page's answer: the ways, the closest first; with no way, the signs; with no sign, the sentence for none. */
export function rehearsalSentence(locale: Locale, f: { ways: number; signs: number; rest: boolean }): string {
  const w = words(locale);
  if (f.ways > 0) return pluralise(locale, f.rest ? w.waysRest : w.ways, f.ways);
  if (f.signs > 0) return pluralise(locale, w.signs, f.signs);
  return w.noSigns;
}
