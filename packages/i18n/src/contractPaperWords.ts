/**
 * What stands beside the clauses of a contract that is being read (docs/ui/pages/paper.md section 6): one line a clause,
 * what a fact is worth first and what it is after it. The fact is the person's own record; this only words it.
 */
import { clauseLabel } from './clauseLabel';
import { interpolate, isolate, pluralise, type Locale } from './format';
import { formatMoney } from './moneyFormat';
import { ofHundred, promiseWaits, type PromiseForWords } from './contractPageWords';
import { ar } from './messages/ar';
import { contractPaperAr } from './messages/contractPaperAr';
import { contractPaperEn } from './messages/contractPaperEn';
import { en } from './messages/en';
import { slipDay } from './slipWords';

export const contractPaperWords = (locale: Locale): typeof contractPaperEn => (locale === 'ar' ? contractPaperAr : contractPaperEn);

/** A fact as its line needs it. */
export interface FactForWords {
  kind: 'scope' | 'deliverable' | 'acceptance_criterion' | 'milestone' | 'payment_term' | 'penalty' | 'obligation' | 'party' | 'agreement';
  fields: Readonly<Record<string, unknown>>;
  /** When it falls due, worked out on the server once it is confirmed. */
  when?: (PromiseForWords & { on: string | null }) | null;
  /** How often a report is owed is still a question. */
  rhythm?: boolean;
  /** A penalty says its rate in one clause and its cap in another. Null where one clause says both. */
  part?: 'rate' | 'cap' | null;
}

export interface LineSaid {
  value: string;
  rest: string | null;
}

/** "Deemed accepted" when nobody answers, in either language. */
const SILENCE = /deemed (?:to be )?accept|(?:does not|do not|fails? to) respond|(?:يعد|يُعد|يعتبر|يُعتبر) (?:مقبول|التسليم مقبول)/i;
const FEE = /fee|price|contract (?:value|sum)|أتعاب|قيمة العقد/i;

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const number = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** One fact beside its clause. */
export function factLine(locale: Locale, today: string, f: FactForWords): LineSaid {
  const w = contractPaperWords(locale).line;
  const m = locale === 'ar' ? ar : en;
  const day = (iso: string) => slipDay({ locale, today }, iso);
  const get = (key: string) => text(f.fields[key]);
  const name = (key: string) => {
    const said = get(key);
    return said === null ? null : isolate(said);
  };
  const waits = f.when ? promiseWaits(locale, f.when, f.rhythm ?? false) : null;
  switch (f.kind) {
    case 'scope':
      return { value: get('boundary') === 'excluded' ? w.out : w.in, rest: null };
    case 'acceptance_criterion':
      return { value: SILENCE.test(get('criterion') ?? '') ? w.silence : w.condition, rest: null };
    case 'deliverable': {
      const due = get('dueDate') ?? f.when?.on ?? null;
      if (due) return { value: day(due), rest: get('dueDate') ? name('title') : (waits ?? name('title')) };
      return get('dueRule') ? { value: waits ?? isolate(get('dueRule')!), rest: name('title') } : { value: w.noDate, rest: name('title') };
    }
    case 'milestone': {
      const on = get('date');
      return on ? { value: day(on), rest: name('title') } : { value: name('dateRule') ?? w.noDate, rest: name('title') };
    }
    case 'payment_term': {
      const [share, days, amount, currency] = [number(f.fields.percentage), number(f.fields.daysToPay), number(f.fields.amount), get('currency')];
      if (share !== null) return { value: ofHundred(locale, share), rest: name('trigger') };
      if (amount !== null) return { value: currency ? formatMoney(locale, amount, currency) : String(amount), rest: name('trigger') };
      if (days !== null) return { value: pluralise(locale, m.itemValues.days, days), rest: w.pays };
      return { value: name('trigger') ?? w.noDate, rest: null };
    }
    case 'penalty': {
      const [rate, per, cap] = [number(f.fields.ratePercent), get('ratePer') as keyof typeof w.late | null, number(f.fields.capPercent)];
      const base = get('rateBase');
      const of = base === null || FEE.test(base);
      if (cap !== null && (f.part === 'cap' || rate === null)) return { value: interpolate(w.atMost, { cap: ofHundred(locale, cap) }), rest: of ? w.capOfFee : isolate(base) };
      if (rate !== null) return { value: per ? interpolate(w.late[per], { rate: ofHundred(locale, rate) }) : ofHundred(locale, rate), rest: of ? w.ofFee : isolate(base) };
      return { value: name('trigger') ?? '', rest: null };
    }
    case 'obligation': {
      if (f.when?.on) return { value: day(f.when.on), rest: waits };
      const own = name('dueRule') ?? name('recurrence') ?? name('description') ?? '';
      return { value: waits ?? own, rest: null };
    }
    case 'party':
      return { value: name('name') ?? '', rest: m.itemValues.side[(get('side') ?? 'other') as keyof typeof m.itemValues.side] ?? null };
    case 'agreement': {
      const [from, to] = [get('startDate'), get('finishDate')];
      if (from || to) return { value: [from, to].flatMap((d) => (d ? [day(d)] : [])).join(' – '), rest: name('subject') };
      return { value: name('startRule') ?? name('finishRule') ?? name('subject') ?? '', rest: null };
    }
  }
}

/** The facts of one clause on its one line: together where they are of a kind, or the first and how many more. */
export function clauseLine(locale: Locale, today: string, facts: readonly FactForWords[]): LineSaid {
  const w = contractPaperWords(locale).line;
  const first = facts[0]!;
  if (facts.length > 1) {
    const all = (test: (f: FactForWords) => boolean) => facts.every(test);
    if (all((f) => f.kind === 'deliverable' && !text(f.fields.dueDate) && !text(f.fields.dueRule) && !f.when?.on)) return { value: w.noDate, rest: pluralise(locale, w.noDateFor, facts.length) };
    if (all((f) => f.kind === 'payment_term' && number(f.fields.percentage) !== null)) {
      return { value: pluralise(locale, w.instalments, facts.length), rest: facts.map((f) => ofHundred(locale, number(f.fields.percentage)!)).join(locale === 'ar' ? '، ' : ', ') };
    }
    const line = factLine(locale, today, first);
    return { value: line.value, rest: pluralise(locale, w.more, facts.length - 1) };
  }
  return factLine(locale, today, first);
}

/** The fee beside the clause that gives it, its sum already written out. */
export function feeLine(locale: Locale, sum: string, confirmed: boolean): LineSaid {
  const w = contractPaperWords(locale).line;
  return { value: sum, rest: confirmed ? w.fee : w.feeOpen };
}

export interface PointForWords {
  by: 'date' | 'rhythm' | 'file' | 'yes' | 'words';
  file: string | null;
  /** The two days a contract gives, each with where it stands: "4.3", "Annex B, B.2". */
  dates: readonly { date: string; clause: string | null }[];
  /** Where the reader is: the clause this stands beside, written as `dates` writes it. */
  here: string | null;
}

/** An open point on its line, asked with its own answers. Null where only the record's own words ask it. */
export function pointLine(locale: Locale, today: string, p: PointForWords): string | null {
  const w = contractPaperWords(locale).point;
  if (p.by === 'date' && p.dates.length === 2) {
    const [first, second] = p.dates.map((d) => slipDay({ locale, today }, d.date));
    return interpolate(w.dates, { first: first!, second: second! });
  }
  if (p.by === 'rhythm') return w.rhythm;
  if (p.by === 'file' && p.file) return interpolate(w.file, { file: clauseLabel(locale, p.file) });
  return null;
}

/** "15 June here, 22 June in Annex B, B.2." */
export function pointWhy(locale: Locale, today: string, p: PointForWords): string | null {
  const here = p.dates.find((d) => d.clause !== null && d.clause === p.here);
  const other = p.dates.find((d) => d !== here && d.clause !== null);
  if (p.by !== 'date' || !here || !other) return null;
  const day = (iso: string) => slipDay({ locale, today }, iso);
  return interpolate(contractPaperWords(locale).point.twoDates, { here: day(here.date), other: day(other.date), place: clauseLabel(locale, other.clause!) });
}
