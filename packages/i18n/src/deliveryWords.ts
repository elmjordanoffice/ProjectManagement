/**
 * A delivery that waits (E168) in the few words a drawing or a row has room for: its day, how long after its date that
 * was, and what it waits for. `deliveredText` says the same as a sentence, with the day in full. None of it is ever said
 * in red: how late it was stopped growing the day it was delivered.
 */
import type { DeliveredForWords } from './finishWords';
import { interpolate, pluralise, type Locale, type Plural } from './format';
import { isolateName } from './names';
import { slipDay, slipWords } from './slipWords';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    on: 'Delivered {date}',
    after: plural({ one: '1 day after its date', other: '{count} days after its date' }),
    client: 'waiting for the client',
    party: 'waiting for {party}',
    acceptance: 'waiting to be accepted',
    nobody: 'not marked done yet',
  },
  ar: {
    on: 'سُلِّم في {date}',
    after: plural({ one: 'بعد موعده بيوم واحد', two: 'بعد موعده بيومين', few: 'بعد موعده بـ{count} أيام', many: 'بعد موعده بـ{count} يومًا', other: 'بعد موعده بـ{count} يوم' }),
    client: 'بانتظار العميل',
    party: 'بانتظار {party}',
    acceptance: 'بانتظار القبول',
    nobody: 'لم يُسجَّل منجزًا بعد',
  },
} as const;

export interface DeliveryWords {
  /** "Delivered 10 Mar". */
  on: string;
  /** "3 days after its date"; null by its date, and where nobody can say. */
  after: string | null;
  /** "waiting for the client". */
  waits: string;
  /** The three on one line. */
  line: string;
}

/** `party` is the name of whom it waits for, where that is another party and the reader is told. */
export function deliveryWords(locale: Locale, today: string, d: DeliveredForWords, party?: string | null): DeliveryWords {
  const w = words[locale];
  const on = interpolate(w.on, { date: slipDay({ locale, today }, d.on, true) });
  const after = d.daysAfter ? pluralise(locale, w.after, d.daysAfter) : null;
  const waits = d.to === null ? w.nobody : d.to === 'client' ? w.client : d.to === 'party' && party ? interpolate(w.party, { party: isolateName(locale, party) }) : w.acceptance;
  return { on, after, waits, line: [on, after, waits].filter((bit) => bit !== null).join(slipWords(locale).comma) };
}
