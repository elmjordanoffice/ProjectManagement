/** A date that a contract writes, in the sentence it stands in and with the clause a press away: each of them reads as the contract has it. */
import type { ComponentProps } from 'react';
import type { Locale } from '@almodeer/i18n';
import { Quote, useLook, usePage, type Source } from '../kit';
import { clauseSource } from './clauses';
import { wordsOf, type WrittenPlace } from './written';

/** Where a date's clause is read: in its document, unless the page has another way to it. */
export type SourceOf = (locale: Locale, place: WrittenPlace) => Source | null;
export const inDocument: SourceOf = (locale, p) => clauseSource(locale, wordsOf(p));

/** A sentence with its date set apart and held on one line, and the clause it stands in. `way` stands after the clause. */
export function InItsWords({ place, sourceOf = inDocument, way = null }: { place: WrittenPlace; sourceOf?: SourceOf | undefined; way?: ComponentProps<typeof Quote>['way'] }) {
  const { locale } = useLook();
  const source = sourceOf(locale, place);
  const { sentence, day, language, cut } = place;
  return <Quote of={{ before: `${cut[0] ? '…\u00a0' : ''}${sentence.slice(0, day[0])}`, key: sentence.slice(...day).replace(/\s/g, '\u00a0'), after: `${sentence.slice(day[1])}${cut[1] ? '\u00a0…' : ''}`, language }} {...(source ? { source } : {})} way={way} />;
}

/** Whether a date stands beside its words, and not over them. */
export function useBeside(): boolean {
  const { scale } = useLook();
  return usePage().width >= 640 && scale < 1.5;
}
/** As wide as "17 January 2027". */
export const DATE_WIDTH = 150;
