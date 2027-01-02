/**
 * What the drawings of several dates and of several projects say (docs/ui/house-style.md section 6): where each date of
 * the contract lands, and where each project is heading. A landing never stands without what it rests on.
 */
import { ownDay } from './dayOff';
import { deliveryWords } from './deliveryWords';
import type { DeliveredForWords } from './finishWords';
import { formatDate, interpolate, pluralise, type Locale, type Plural } from './format';
import { isolateName } from './names';
import { slipBasis, slipDay, slipDue, slipLateness, slipNoDay, slipWords, type SlipBasis, type SlipBit, type SlipDue, type SlipLands } from './slipWords';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    to: 'to',
    /** Of a date that is already past: how late it will be on the day it lands, and not how late it is today. */
    whenItLands: '{late} when it lands',
    met: 'Met {date}',
    metOnly: 'Met',
    before: plural({ one: '1 day before its contract date', other: '{count} days before its contract date' }),
    onDate: 'on its contract date',
    inTime: 'in time',
    live: 'Live {date}',
    wentLive: 'Went live',
    contract: '{date} in the contract',
    due: 'In the contract: {date}',
    notLoaded: 'Couldn’t be loaded',
    again: 'Try again',
  },
  ar: {
    to: 'إلى',
    whenItLands: '{late} عند إنجازه',
    met: 'أُنجز في {date}',
    metOnly: 'أُنجز',
    before: plural({ one: 'قبل موعد العقد بيوم واحد', two: 'قبل موعد العقد بيومين', few: 'قبل موعد العقد بـ{count} أيام', other: 'قبل موعد العقد بـ{count} يومًا' }),
    onDate: 'في موعد العقد',
    inTime: 'في موعده',
    live: 'بدأ التشغيل في {date}',
    wentLive: 'بدأ التشغيل',
    contract: '{date} في العقد',
    due: 'الموعد في العقد: {date}',
    notLoaded: 'تعذّر تحميله',
    again: 'إعادة المحاولة',
  },
} as const;

const NBSP = '\u00A0';
const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export function landsWords(locale: Locale, today: string) {
  const w = words[locale];
  const at = { locale, today };
  const late = (on: string, due: SlipDue) => slipLateness(locale, days(due.on, on), due.or ? days(due.or, on) : undefined);
  const day = (on: string, short = false) => slipDay(at, on, short);

  return {
    /**
     * How a date stands: "28 days late when it lands", "19 or 26 days late", "Met 21 Jan", or the contract's own date where
     * nothing says when it lands. One that was delivered and waits says both, and is never late.
     */
    dateStands({ due, lands, metOn, met, delivered }: { due: SlipDue; lands: string | null; metOn: string | null; met: boolean; delivered?: DeliveredForWords | null }): SlipBit {
      if (delivered) return { words: deliveryWords(locale, today, delivered).line };
      if (metOn) return { words: `${interpolate(w.met, { date: day(metOn, true) })}${metOn > due.on ? `${slipWords(locale).comma}${late(metOn, due)}` : ''}`, late: metOn > due.on };
      if (met) return { words: w.metOnly };
      if (!lands) return { words: slipDue(at, due, true) };
      const said = late(lands, due);
      const isLate = lands > due.on;
      return { words: isLate && due.on < today && !due.or ? interpolate(w.whenItLands, { late: said }) : said, ...(isLate ? { late: true } : {}) };
    },
    /** Under the day it lands: "28 days late. 7 March in the contract". */
    lateFrom: (due: SlipDue, lands: string) => `${late(lands, due)}. ${interpolate(w.contract, { date: slipDue(at, due) })}`,
    /** "7 Mar → 4 Apr": from the date promised to the day it lands. The arrow is for the eye; `said` is for the ear. */
    fromTo(due: SlipDue, lands: string): { from: string; to: string; said: string } {
      const [from, to] = [slipDue(at, due, true), day(lands, true)];
      return { from, to, said: `${from} ${w.to} ${to}` };
    },
    /** The contract's day under its diamond, and what is heard for it. */
    due: (due: SlipDue) => ({ words: slipDue(at, due, true), said: interpolate(w.due, { date: slipDue(at, due) }) }),
    wentLive: w.wentLive,
    notLoaded: w.notLoaded,
    again: w.again,
    /** What a project's line says at its end: the day, and under it how that stands to the contract and what it rests on. */
    projectEnds({ due, lands, met, metOn, delivered }: { due: SlipDue | null; lands: SlipLands | null; met: boolean; metOn: string | null; delivered?: DeliveredForWords | null }): { day: SlipBit; under: SlipBit[] } {
      if (met) {
        const isLate = !!metOn && !!due && metOn > due.on;
        return { day: { words: metOn ? interpolate(w.live, { date: day(metOn, true) }) : w.wentLive }, under: metOn && due ? [isLate ? { words: late(metOn, due), strong: true, late: true } : { words: w.inTime }] : [] };
      }
      if (delivered) {
        const said = deliveryWords(locale, today, delivered);
        return { day: { words: said.on }, under: [...(said.after ? [{ words: said.after }] : []), { words: said.waits }] };
      }
      const on = lands?.pace ?? lands?.plan ?? null;
      if (!on) return { day: { words: due ? interpolate(w.contract, { date: slipDue(at, due) }) : '' }, under: lands ? [{ words: slipNoDay(locale, lands) }] : [] };
      const basis: SlipBasis[] = [...(lands?.plan === on ? (['plan'] as const) : []), ...(lands?.pace === on ? (['pace'] as const) : [])];
      const rests = slipBasis(locale, lands?.pace ? ['pace'] : basis);
      if (!due) return { day: { words: day(on) }, under: [{ words: rests }] };
      const by = days(due.on, on);
      const isLate = by > 0;
      const before = days(on, ownDay(due));
      const stands = isLate ? late(on, due) : before === 0 ? w.onDate : pluralise(locale, w.before, before);
      return { day: { words: day(on), ...(isLate ? { late: true } : {}) }, under: [{ words: stands.replaceAll(' ', NBSP), strong: isLate, ...(isLate ? { late: true } : {}) }, { words: rests.replaceAll(' ', NBSP) }] };
    },
    /** A quarter on an axis longer than a year: "Apr", and "Apr 2027" where a year begins or the drawing does. */
    quarter: (on: string, year: boolean) => (year ? `${formatDate(locale, on, 'month')}${NBSP}${on.slice(0, 4)}` : formatDate(locale, on, 'month')),
    named: (name: string, said: readonly string[]) => `${isolateName(locale, name)}: ${said.filter(Boolean).join(slipWords(locale).comma)}`,
  };
}
