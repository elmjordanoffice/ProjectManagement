/**
 * Hours and days of an instant in one time zone. A meeting's time is kept in UTC and read in the project's zone, or in the zone of
 * whoever holds the phone, so both ask here.
 */
import { intlTag, type Locale } from './format';

const made = <K extends string, V>(make: (key: K) => V) => {
  const kept = new Map<K, V>();
  return (key: K): V => {
    if (!kept.has(key)) kept.set(key, make(key));
    return kept.get(key)!;
  };
};

/** Digits alone, and the same in every language: "08:00". */
const hours = made((zone: string) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone }));
const days = made((zone: string) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: zone }));
const weekdays = { en: new Intl.DateTimeFormat(intlTag('en'), { weekday: 'long', timeZone: 'UTC' }), ar: new Intl.DateTimeFormat(intlTag('ar'), { weekday: 'long', timeZone: 'UTC' }) };
const shortWeekdays = { en: new Intl.DateTimeFormat(intlTag('en'), { weekday: 'short', timeZone: 'UTC' }), ar: weekdays.ar };

/** "08:00". */
export const clockOf = (at: string, zone: string): string => hours(zone).format(new Date(at));

/** The day it is there: "2027-03-18". */
export const dayOf = (at: string, zone: string): string => days(zone).format(new Date(at));

/** Minutes since midnight there. */
export function minuteOf(at: string, zone: string): number {
  const [h = 0, m = 0] = clockOf(at, zone).split(':').map(Number);
  return h * 60 + m;
}

/** "Thursday", «الخميس», of a calendar day. */
export const weekdayOf = (locale: Locale, on: string): string => weekdays[locale].format(new Date(on));
/** "Thu", and in Arabic the whole word, which has no shorter one. */
export const shortWeekdayOf = (locale: Locale, on: string): string => shortWeekdays[locale].format(new Date(on));

/** 0 is Sunday. */
export const dayOfWeek = (on: string): number => new Date(on).getUTCDay();

/** Whether the two zones show the same hours on this instant. */
export const sameClock = (at: string, one: string, other: string): boolean => clockOf(at, one) === clockOf(at, other) && dayOf(at, one) === dayOf(at, other);

/** The zone of whoever reads, by their own device. */
export const ownZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;
