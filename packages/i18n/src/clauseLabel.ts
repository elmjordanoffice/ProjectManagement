/**
 * A contract reference in the reader's language, built in one place so every screen writes it the
 * same way (docs/design-system.md section 11.1, "Source labels follow the reader"): a clause as
 * "Clause 4.4" «البند 4.4», whether the records hold "4.4", "Clause 4.4" or «البند 4.4»; an annex as
 * "Annex B, M2" «الملحق ب، M2», its letter in the Arabic order of letters (أ، ب، ج، د…) and what
 * follows the comma (a milestone's code, a clause of the annex) kept as the contract writes it; and a date
 * that both sides agreed to as "Agreed on 10 Mar 2027", which the app wrote in the language of whoever recorded it. A
 * reference it does not recognise is shown as written, set apart from a sentence in the other language.
 */
import { formatDate, interpolate, isolate, textDirection, type Locale } from './format';
import { settingsPageWords } from './settingsPageWords';

/** The annexes' letters in the order Arabic contracts letter them (أبجد هوز حطي). */
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const;
const ARABIC_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح', 'ط', 'ي'] as const;

const WORDS = {
  en: { clause: 'Clause {ref}', annex: 'Annex {ref}', annexPart: 'Annex {ref}, {part}' },
  ar: { clause: 'البند {ref}', annex: 'الملحق {ref}', annexPart: 'الملحق {ref}، {part}' },
} as const;

/** A clause's number: "4.4", "10", "5-2", "12.1(b)", and «٥-٢» in the digits of an Arabic contract, which the app writes as it writes every number. */
const NUMBER = /^\d+(?:[.\-]\d+)*(?:\s?\([a-z0-9]+\)|[a-z])?$/i;
/** A clause numbered within its annex: "B.3". */
const ANNEXED = /^[A-J]\.\d+(?:\.\d+)*$/i;
const CLAUSE = [/^clause\s+(.+)$/i, /^البند\s+(.+)$/];
const ANNEX = [/^annex\s+(\S+?)(?:\s*[,،]\s*(.+))?$/i, /^الملحق\s+\(?([^\s(),،]+?)\)?(?:\s*[,،]\s*(.+))?$/];

/** An annex's letter or number in the reader's language: "B" and «ب» are the same annex. */
function annexRef(locale: Locale, ref: string): string | null {
  if (/^\d+$/.test(ref)) return ref;
  const latin = LETTERS.indexOf(ref.toUpperCase() as (typeof LETTERS)[number]);
  const arabic = ARABIC_LETTERS.indexOf(ref as (typeof ARABIC_LETTERS)[number]);
  const index = latin >= 0 ? latin : arabic;
  if (index < 0) return null;
  return locale === 'ar' ? ARABIC_LETTERS[index]! : LETTERS[index]!;
}

/** A clause's number in the digits the app writes every number in, whichever the contract writes: «٢-١» is «2-1». For a sentence of its own; a label is `clauseLabel`'s. */
export const clauseNumber = (ref: string): string => ref.trim().replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));

/** Text set apart where it runs against the reader's language, as a code "M2" in an Arabic label. */
function own(locale: Locale, text: string): string {
  return textDirection(text, locale === 'ar' ? 'rtl' : 'ltr') === (locale === 'ar' ? 'rtl' : 'ltr') ? text : isolate(text);
}

/** The day of "Agreed on 10 Mar 2027", which stands beside an agreed date in the language of whoever recorded it. Null for anything a person wrote. */
function agreedOn(text: string): Date | null {
  for (const locale of ['en', 'ar'] as const) {
    const before = settingsPageWords(locale).agreed.record.source.replace('{date}', '');
    if (!text.startsWith(before)) continue;
    const date = text.slice(before.length);
    const [, day, year] = /^(\d{1,2})\D+(\d{4})$/.exec(date) ?? [];
    if (!day || !year) continue;
    for (let month = 0; month < 12; month++) {
      const on = new Date(Date.UTC(Number(year), month, Number(day)));
      if (formatDate(locale, on) === date) return on;
    }
  }
  return null;
}

/**
 * A contract reference as the reader's language writes it: "4.4" or "Clause 4.4" is "Clause 4.4" and
 * «البند 4.4»; "Annex B, M2" is «الملحق ب، M2» in Arabic and «الملحق ب، M2» is "Annex B, M2" in
 * English. Anything else is returned as written, set apart when it runs against the reader's language.
 */
export function clauseLabel(locale: Locale, ref: string): string {
  const text = clauseNumber(ref);
  const w = WORDS[locale];
  if (NUMBER.test(text) || ANNEXED.test(text)) return interpolate(w.clause, { ref: own(locale, text) });
  for (const pattern of CLAUSE) {
    const number = pattern.exec(text)?.[1]?.trim();
    if (number && (NUMBER.test(number) || ANNEXED.test(number))) return interpolate(w.clause, { ref: own(locale, number) });
  }
  for (const pattern of ANNEX) {
    const match = pattern.exec(text);
    const annex = match ? annexRef(locale, match[1]!) : null;
    if (!match || !annex) continue;
    const part = match[2]?.trim();
    if (!part) return interpolate(w.annex, { ref: annex });
    // A clause of the annex reads as a clause; anything else after the comma (a milestone's code) as the contract writes it.
    const clause = CLAUSE.some((p) => p.test(part)) ? clauseLabel(locale, part) : own(locale, part);
    return interpolate(w.annexPart, { ref: annex, part: clause });
  }
  const agreed = agreedOn(text);
  return agreed ? interpolate(settingsPageWords(locale).agreed.record.source, { date: formatDate(locale, agreed) }) : own(locale, text);
}
