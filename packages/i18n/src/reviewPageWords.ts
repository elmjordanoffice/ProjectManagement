/**
 * What a private review's page says (docs/ui/pages/sheets-states.md section 6), filled by code from messages/reviewEn.ts and
 * reviewAr.ts. It names work and days, never a person, and it neither scores nor compares.
 */
import { chainWords } from './chainWords';
import { dayWords } from './dayWords';
import { formatNumber, interpolate, pluralise, type Locale, type Plural } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { reviewAr } from './messages/reviewAr';
import { reviewEn } from './messages/reviewEn';
import { isolateName } from './names';
import { habitWords } from './reviewWords';

/** What the first sign of something was. `first` is one the review kept without its kind. */
export type SignKind = 'at_risk' | 'will_miss' | 'asked' | 'risk' | 'slip' | 'first';

interface Turn {
  after: Plural;
  before: Plural;
  on: string;
}

/** How many of the records a habit is drawn from are named, where there are many. */
const NAMED = 3;

export function reviewPageWords(locale: Locale, today: string) {
  const w: typeof reviewEn = locale === 'ar' ? reviewAr : reviewEn;
  const { confidence } = locale === 'ar' ? ar : en;
  const { comma, date } = dayWords(locale, today);
  const plural = (forms: Plural, n: number, more?: Record<string, string>) => pluralise(locale, forms, n, more);
  const stands = (turn: Turn, days: number) => (days === 0 ? turn.on : plural(days > 0 ? turn.after : turn.before, Math.abs(days)));
  const { workLate, stands: dateStands } = chainWords(locale, today);
  return {
    ...w,
    date,
    comma,
    /** Under the milestone's name: its date, or the day it was reached, and how far back the review looks. */
    when: ({ on, from, reached }: { on: string; from: string | null; reached: boolean }) => [interpolate(reached ? w.reached : w.due, { date: date(on) }), from && interpolate(w.since, { date: date(from) })].filter(Boolean).join(comma),
    tooLong: (n: number, most: number) => interpolate(w.own.most, { count: formatNumber(locale, most), n: formatNumber(locale, n) }),
    /** A sign: what it was, and the rest of its line. `came`: it is set against the day something came, not a due date. */
    sign: ({ kind, on, days, came }: { kind: SignKind; on: string; days: number; came: boolean }) => ({
      kind: kind === 'at_risk' || kind === 'will_miss' ? confidence[kind] : w.signs.kinds[kind],
      rest: `${comma}${date(on)}${comma}${stands(came ? w.signs.came : w.signs.date, days)}`,
    }),
    /** A row as a screen reader hears it. */
    row: (name: string, on: string, came: boolean) => interpolate(came ? w.signs.rowCame : w.signs.row, { name, date: date(on) }),
    /**
     * A row without a sign: how late the work was on the last day that is known of it, which is named where it isn't today.
     * `late` is null for an issue, which came rather than was due.
     */
    noSign: (late: { on: string; days: number } | null, milestone: boolean): { before: string; late?: string; after?: string } =>
      late
        ? { before: `${w.signs.noSign.said}${comma}`, late: milestone ? dateStands(late.days).words : workLate(late.days), ...(late.on === today ? {} : { after: interpolate(w.signs.noSign.by, { date: date(late.on) }) }) }
        : { before: w.signs.noSign.came },
    allOf: (n: number) => interpolate(w.signs.all, { count: formatNumber(locale, n) }),
    heldDue: (on: string) => interpolate(w.held.due, { date: date(on) }),
    heldOn: (on: string) => interpolate(w.held.on, { date: date(on) }),
    /** A habit of the fixed list, as something to choose rather than a sentence. */
    habit: (key: string) => habitWords(locale, key).replace(/\.$/, ''),
    /** The records a habit is drawn from: one on its line, or several under each other, the first few of many. */
    drawnFrom: (names: readonly string[]): string | undefined => {
      if (!names.length) return undefined;
      if (names.length === 1) return interpolate(w.next.from, { name: isolateName(locale, names[0]!) });
      const shown = names.length > NAMED + 1 ? names.slice(0, NAMED) : names;
      return [w.next.fromMany, ...shown, ...(shown.length < names.length ? [plural(w.next.andMore, names.length - shown.length)] : [])].join('\n');
    },
    decided: (d: { decidedOn: string; lookBackOn: string | null; outcome: string | null; outcomeOn: string | null }) => {
      const on = date(d.decidedOn);
      if (d.outcomeOn) return d.outcome ? interpolate(w.decisions.outcome, { date: on, outcome: d.outcome }) : interpolate(w.decisions.unnamed, { date: on, on: date(d.outcomeOn) });
      if (!d.lookBackOn) return interpolate(w.decisions.open, { date: on });
      return interpolate(d.lookBackOn === today ? w.decisions.today : d.lookBackOn > today ? w.decisions.ahead : w.decisions.passed, { date: on, back: date(d.lookBackOn) });
    },
    /** Another review, by what became of its milestone. `days` after its date, before it where less than nothing, and null where the date isn't known. */
    other: ({ on, reached, days }: { on: string; reached: boolean; days: number | null }) =>
      `${interpolate(reached ? w.others.reached : w.others.passed, { date: date(on) })}${reached && days ? `${comma}${plural(days > 0 ? w.others.after : w.others.before, Math.abs(days))}` : ''}`,
    removeOf: (name: string) => interpolate(w.remove.title, { name: isolateName(locale, name) }),
    opensAt: (name: string | null) => (name ? interpolate(w.first.opens, { name: isolateName(locale, name) }) : w.first.any),
  };
}

export type ReviewPageWords = ReturnType<typeof reviewPageWords>;
