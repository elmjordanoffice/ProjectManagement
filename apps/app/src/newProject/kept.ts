/**
 * The contract of a project that is being started, as the server keeps it for the person who chose it (docs/delivery-and-agile.md
 * section 4.2): its files, the dates that they write, and what they say of the project itself. It went up once and was read once,
 * and moves into the project when that starts.
 */
import { useQuery } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { clausePlace, isolate, type Locale } from '@almodeer/i18n';
import type { SourceOf } from '../contract/InItsWords';
import type { WrittenPlace } from '../contract/written';
import type { Source } from '../kit';
import { useTRPC } from '../lib/trpc';
import type { ContractClause } from './form';

export type KeptContract = NonNullable<AppRouterOutputs['newProject']['kept']>;
export type KeptFile = KeptContract['files'][number];

/** Asked for once, when the page opens: every file that goes up answers with the whole of it. `waits`: whether there is one, where that is known first. */
export function useKeptContract(waits = true) {
  const trpc = useTRPC();
  return useQuery(trpc.newProject.kept.queryOptions(undefined, { enabled: waits }));
}

/** The clause a date stands in, for its card: it came with the date, and there is no page of the file to open yet. */
export function clauseAt(kept: KeptContract, place: WrittenPlace): ContractClause {
  return { clause: place.clauseRef, quote: place.sentence, text: kept.clauses[place.passageId] ?? place.sentence, document: place.documentTitle };
}

/** Words of the contract as the source of what stands beside them: their clause, or the file where they stand in none. */
export const sourceOfClause = (locale: Locale, of: ContractClause): Source => ({ id: JSON.stringify(of), label: clausePlace(locale, of.clause, of.document) ?? isolate(of.document) });

/** The clause of each of its dates, for what draws or lists them. */
export const sourceIn =
  (kept: KeptContract): SourceOf =>
  (locale, place) =>
    sourceOfClause(locale, clauseAt(kept, place));
