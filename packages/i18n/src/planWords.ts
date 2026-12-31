/**
 * What a plan's page and file say of a date or a rhythm the project's records question today
 * (docs/plan-set.md section 4): the contract gives two, or the date has passed. A draft says it in the
 * row, in place of a date that is not settled; an approved version keeps its row and carries the same
 * words as a note beside it.
 */
import { dayOffText, type OffDay } from './dayOff';
import { contractDateText } from './finishWords';
import { formatDate, interpolate, isolate, type Locale } from './format';
import { plansAr } from './messages/plansAr';
import { plansEn } from './messages/plansEn';
import { joinList } from './names';
import { contractSource } from './reportingWords';
import { lateByText } from './troubleWords';

const words = (locale: Locale) => (locale === 'ar' ? plansAr : plansEn).plans.marks;

type MarkForWords =
  | { kind: 'two_dates'; due: string; source: string | null; other: { date: string; source: string | null } }
  | { kind: 'late'; due: string; days: number }
  | { kind: 'day_off'; due: string; off: OffDay }
  | { kind: 'open_rhythm'; rhythms: readonly { rhythm: string; source: string | null }[] };

/** "Not settled: the contract gives “Every two weeks” (Clause 6.2) and “Monthly” (Annex B, B.3)". */
function rhythmText(locale: Locale, rhythms: readonly { rhythm: string; source: string | null }[]): string {
  const w = words(locale);
  const own = (text: string) => (locale === 'ar' ? isolate(text) : text);
  const each = rhythms.map((r) => (r.source ? interpolate(w.rhythm, { rhythm: own(r.rhythm), source: contractSource(locale, r.source) }) : interpolate(w.rhythmNoSource, { rhythm: own(r.rhythm) })));
  return interpolate(w.openRhythm, { rhythms: joinList(locale, each) });
}

const twoDates = (locale: Locale, m: Extract<MarkForWords, { kind: 'two_dates' }>) => contractDateText(locale, m, { sources: true, start: true });

/** A draft's cell with what the records say of it: both dates in place of one, the working day before a day off, and how late it is. */
export function planCellText(locale: Locale, text: string, marks: readonly MarkForWords[]): string {
  const two = marks.find((m) => m.kind === 'two_dates');
  const rhythm = marks.find((m) => m.kind === 'open_rhythm');
  const late = marks.find((m) => m.kind === 'late');
  const closed = marks.find((m) => m.kind === 'day_off');
  const settled = two
    ? twoDates(locale, two)
    : rhythm
      ? rhythmText(locale, rhythm.rhythms)
      : closed
        ? dayOffText(locale, closed.off, { day: (on) => formatDate(locale, on), near: (on) => formatDate(locale, on, 'dayMonth') })
        : text;
  return late ? interpolate(words(locale).late, { date: settled, late: lateByText(locale, late.days) }) : settled;
}

/** The note beside an approved version: "Solution design accepted: due 7 March 2027, 3 days late". */
export function planMarkNote(locale: Locale, name: string, mark: MarkForWords): string {
  const w = words(locale);
  const named = locale === 'ar' ? isolate(name) : name;
  if (mark.kind === 'two_dates') {
    const alike = mark.due.slice(0, 4) === mark.other.date.slice(0, 4);
    return interpolate(w.twoDates, { name: named, first: formatDate(locale, mark.due, alike ? 'dayMonth' : 'long'), second: formatDate(locale, mark.other.date, 'long') });
  }
  const says =
    mark.kind === 'open_rhythm'
      ? rhythmText(locale, mark.rhythms)
      : mark.kind === 'day_off'
        ? contractDateText(locale, { due: mark.due, other: null, off: mark.off })
        : interpolate(w.late, { date: contractDateText(locale, { due: mark.due, other: null }), late: lateByText(locale, mark.days) });
  return interpolate(w.note, { name: named, says });
}
