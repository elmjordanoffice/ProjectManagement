import { callDayWords, clauseLabel, dayWords, names, opening, type Locale, type Messages } from '@almodeer/i18n';
import { briefTitle, briefWho } from '../../commitments/briefWords';
import type { Brief } from '../../commitments/data';
import type { OwedThing } from './Owed';
import { dayOf, owedOnPaper, sheetNote } from './owedLines';
import type { CallPaper } from './paper';

/** What the contract asks of one side with no day of its own: its words, when, and its clause. */
export interface Asked {
  id: string;
  name: string;
  when: string | null;
  clause: string | null;
}

/** What of a meeting's brief may lie on the table, in the order it is read, as the page and the paper both say it. */
export interface Sheet {
  first: { title: string; of: OwedThing[] };
  second: { title: string; of: OwedThing[] };
  asks: { title: string; of: Asked[] }[];
}

/**
 * The sheet in words. The headings follow whom the meeting is with: a client or a vendor by name, on an Arabic page «العميل»
 * where a client's name is in Latin letters; the sponsor, who answers to the client, by what is still to deliver; and the
 * team, whose own work comes first.
 */
export function meetingSheet(locale: Locale, m: Messages, brief: Brief): Sheet {
  const { sheet, today } = brief;
  const w = callDayWords(locale, today);
  const thing = (o: Brief['sheet']['weOwe'][number]): OwedThing => ({ o, ...dayOf(o), ...sheetNote(locale, today, o), who: o.owners.length ? names(locale, o.owners) : null });
  const [we, they] = [sheet.weOwe.map(thing), sheet.theyOwe.map(thing)];
  if (sheet.until) return { first: { title: w.teamOwesOf(sheet.until), of: they }, second: { title: w.meeting.teamWaits, of: we }, asks: [] };
  const asked = (list: Brief['sheet']['asks']['ours']): Asked[] => list.map(({ id, description, dueRule, clause }) => ({ id, name: description, when: dueRule && opening(dueRule), clause: clause && clauseLabel(locale, clause) }));
  const client = brief.with === 'client';
  const party = client || brief.with === 'vendor' ? (brief.who[0] ?? null) : null;
  const who = briefWho(locale, m, brief);
  return {
    first: { title: party ? w.weOweOf(party, client) : w.meeting.deliver, of: we },
    second: { title: w.theyOweOf(party ?? who, client), of: they },
    asks: [
      { title: w.meeting.asksUs, of: asked(sheet.asks.ours) },
      { title: w.asksThemOf(party ?? who), of: asked(sheet.asks.theirs) },
    ],
  };
}

/** The sheet as it leaves the page, printed or copied: that and nothing else of the brief. */
export function sheetPaper(locale: Locale, m: Messages, brief: Brief): CallPaper {
  const { first, second, asks } = meetingSheet(locale, m, brief);
  const lists = [
    ...[first, second].map(({ title, of }) => ({ title, rows: of.map((thing) => owedOnPaper(locale, brief.today, thing)) })),
    ...asks.map(({ title, of }) => ({ title, rows: of.map(({ name, when, clause }) => ({ day: clause ?? '', name, note: when ?? '' })) })),
  ];
  return {
    title: briefTitle(locale, m, brief),
    day: dayWords(locale, brief.today).day(brief.meetsOn),
    who: callDayWords(locale, brief.today).asOfOf(brief.today),
    questions: [],
    lists: lists.filter(({ rows }) => rows.length > 0),
  };
}
