/**
 * What a party's own page says (docs/ui/pages/roles.md section 10): what each side owes the other, the people there, and what
 * they can read. It is open while the manager talks to them, so nothing here says that they are late, and what of theirs
 * can't start before our work says that it waits for it.
 */
import { secondCount } from './counts';
import { formatDate, interpolate, pluralise, type Locale, type Plural } from './format';
import { isolateName } from './names';

const plural = (p: Plural): Plural => p;

const words = {
  en: {
    theirs: 'They owe us',
    ours: 'We owe them',
    between: 'What we and {party} owe each other',
    done: 'done',
    delivered: 'delivered',
    waits: plural({ one: 'Waits for our work', other: 'Waits for {count} pieces of our work' }),
    quiet: 'Nothing recorded since {date}',
    silent: 'Nothing recorded from them yet',
    message: { to: 'Message to {name}', client: 'Message to the client', vendor: 'Message to the vendor', partner: 'Message to the partner', sponsor: 'Message to the sponsor’s side' },
    call: 'Brief for the call',
    meeting: 'Prepare a meeting',
    people: 'Their people',
    speaks: { client: 'Speaks for the client', vendor: 'Speaks for the vendor', partner: 'Speaks for the partner', sponsor: 'Speaks for the sponsor’s side' },
    reads: 'What they can read',
    nothing: 'No document is shared with them yet.',
    documents: 'Open Documents',
    gone: 'This company is no longer on the project.',
  },
  ar: {
    theirs: 'لنا عليهم',
    ours: 'علينا لهم',
    between: 'ما بيننا وبين {party}',
    done: 'أُنجز',
    delivered: 'سُلّم',
    waits: plural({ one: 'بانتظار عمل منّا', two: 'بانتظار عملين منّا', few: 'بانتظار {count} أعمال منّا', many: 'بانتظار {count} عملًا منّا', other: 'بانتظار {count} عمل منّا' }),
    quiet: 'لا شيء مسجّل منذ {date}',
    silent: 'لا شيء مسجّل منهم بعد',
    message: { to: 'رسالة إلى {name}', client: 'رسالة إلى العميل', vendor: 'رسالة إلى المورّد', partner: 'رسالة إلى الشريك', sponsor: 'رسالة إلى جهة الراعي' },
    call: 'موجز المكالمة',
    meeting: 'التحضير لاجتماع',
    people: 'المعنيّون لديهم',
    speaks: { client: 'تمثيل العميل', vendor: 'تمثيل المورّد', partner: 'تمثيل الشريك', sponsor: 'تمثيل جهة الراعي' },
    reads: 'ما يمكنهم قراءته',
    nothing: 'لم يُشارَك معهم أي مستند بعد.',
    documents: 'فتح المستندات',
    gone: 'لم تعد هذه الجهة في المشروع.',
  },
} as const satisfies Record<Locale, unknown>;

/** The words of a party's page, `today` being the project's day: a date in its year leaves the year out. */
export function partyPageWords(locale: Locale, today: string) {
  const w = words[locale];
  return {
    ...w,
    /** By the first name of whoever speaks for them; by their part in the project where the name isn't in the page's own letters. */
    messageOf: (kind: keyof typeof w.speaks, person: string) => (isolateName(locale, person) === person ? interpolate(w.message.to, { name: person.trim().split(/\s+/)[0]! }) : w.message[kind]),
    betweenOf: (party: string) => interpolate(w.between, { party: isolateName(locale, party) }),
    waitsOf: (n: number) => pluralise(locale, w.waits, n, { count: secondCount(locale, n) }),
    quietOf: (on: string | null) => (on ? interpolate(w.quiet, { date: formatDate(locale, on, on.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'long') }) : w.silent),
  };
}
export type PartyPageWords = ReturnType<typeof partyPageWords>;
