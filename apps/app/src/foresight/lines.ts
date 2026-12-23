/**
 * Not heard yet's lines in words (docs/foresight.md section 8.2), for the page, Today's card and the
 * answers' sheets: each line's record named once, what has not been heard with its dates, and whether
 * its date has passed. Pure, so it is tested on its own.
 */
import { formatDate, interpolate, isolate, type Locale, type Messages } from '@almodeer/i18n';
import { personName, quotedName } from '../plan/format';
import type { NotHeardLine } from './data';

const long = (locale: Locale, on: string) => formatDate(locale, on, 'long');

/** A document a reply is awaited on, named as the project names it. */
function documentName(m: Messages, locale: Locale, l: NotHeardLine): string {
  const w = m.notHeard.documents;
  if (l.documentKind === 'payment_request') return interpolate(w.payment_request, { number: l.sequence ?? '' });
  if (l.documentKind === 'change_request') return interpolate(w.change_request, { number: l.sequence ?? '' });
  return interpolate(w.question, { title: l.name });
}

/**
 * The note an owner reads beside their commitment when a manager asks for word (section 8.3): "Layla
 * Haddad asks for word on Write the solution design document.", in Arabic a noun with no gender,
 * «طلبُ إفادة من Layla Haddad عن «…».», the name on one line and the task's marks at its own ends.
 */
export function askNote(m: Messages, locale: Locale, askedBy: string, task: string): string {
  return interpolate(m.notHeard.askNote, { manager: personName(locale, askedBy), task: quotedName(locale, task) });
}

/** A record's name set inside a sentence, without the full stop it may end with. */
const inSentence = (name: string) => name.replace(/[.。]\s*$/, '');

/** A clause named as the contract names it: "clause 5.2", or as the record holds it when it already says so. */
const clauseName = (m: Messages, clause: string) => (/^[0-9A-Z]{1,3}(\.[0-9]+)*$/.test(clause) ? interpolate(m.notHeard.clause, { clause }) : clause);

/**
 * A line in words (docs/foresight.md section 8.2): its record's name, said once as its title, then
 * what has not been heard, with the date it is needed by; never a person. A party's line is its
 * sentence alone, its party named in it. `under` drops the party from a line beneath its party's own.
 * `overdue` is whether the date it was needed by has passed, said beside it in words.
 */
export function lineWords(m: Messages, locale: Locale, l: NotHeardLine, under: boolean, today: string): { title: string | null; sentence: string; overdue: boolean } {
  const w = m.notHeard.lines;
  // A party's name in another script keeps its own direction inside the sentence (UX-49).
  const party = l.party ? (locale === 'ar' ? isolate(l.party.name) : l.party.name) : m.notHeard.theParty;
  const overdue = l.neededOn < today;
  const named = (sentence: string, title: string = inSentence(l.name)) => ({ title, sentence, overdue });
  switch (l.kind) {
    case 'commitment': {
      const due = long(locale, l.neededOn);
      return named(l.lastWordOn ? interpolate(w.commitment, { date: long(locale, l.lastWordOn), due }) : interpolate(w.commitmentNever, { due }), l.name);
    }
    case 'party': {
      const needed = long(locale, l.neededOn);
      return { title: null, sentence: l.lastWordOn ? interpolate(w.party, { party, date: long(locale, l.lastWordOn), needed }) : interpolate(w.partyNever, { party, needed }), overdue };
    }
    case 'review': {
      const first = under ? interpolate(w.reviewUnder, { date: long(locale, l.neededOn) }) : interpolate(w.review, { party, date: long(locale, l.neededOn) });
      return named(l.silenceAccepts && l.clause ? `${first} ${interpolate(w.reviewSilence, { clause: clauseName(m, l.clause) })}` : first, l.name);
    }
    case 'reply':
      return named(interpolate(w.reply, { date: long(locale, l.sentOn ?? l.neededOn), needed: long(locale, l.neededOn) }), documentName(m, locale, l));
    case 'dependency':
      return named(interpolate(w.dependency, { date: long(locale, l.neededOn), last: long(locale, l.lastWordOn ?? l.neededOn) }));
    case 'duty':
      // Beneath its party's line the party is already said.
      if (under) return named(l.clause ? interpolate(w.dutyUnder, { clause: clauseName(m, l.clause), date: long(locale, l.neededOn) }) : interpolate(w.dutyUnderNoClause, { date: long(locale, l.neededOn) }));
      return named(
        l.clause ? interpolate(w.duty, { clause: clauseName(m, l.clause), party, date: long(locale, l.neededOn) }) : interpolate(w.dutyNoClause, { party, date: long(locale, l.neededOn) }),
      );
    case 'risk':
      return named(interpolate(w.risk, { date: long(locale, l.neededOn) }));
  }
}

/** Where a line stands after an ask, in words; null when it has not been asked about. */
export function askedText(m: Messages, locale: Locale, l: NotHeardLine): string | null {
  if (!l.asked) return null;
  return 'on' in l.asked ? interpolate(m.notHeard.asked, { date: long(locale, l.asked.on) }) : interpolate(m.notHeard.prepared, { date: long(locale, l.asked.prepared) });
}
