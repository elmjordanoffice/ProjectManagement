import { createContext, useContext, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { partyDayWords } from '@almodeer/i18n';
import { createCalendar } from '@almodeer/schedule';
import { useLook } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useDayPage } from '../day';
import type { Between, Person, Sides } from './party';

/** A guest isn't told which days our calendar has off, so every day can be chosen and none is drawn as one. */
export const ANY_DAY = createCalendar({ workingWeekdays: [0, 1, 2, 3, 4, 5, 6], holidays: [] });

/** What the client's and the vendor's Today reads beside their matters. The two sides come first; each other part waits or fails by itself. */
export function useParty(projectId: string) {
  const trpc = useTRPC();
  return {
    between: useQuery(trpc.commitments.between.queryOptions({ projectId })),
    papers: useQuery(trpc.projects.documents.queryOptions({ projectId })),
    people: useQuery(trpc.projects.people.queryOptions({ projectId })),
    project: useQuery(trpc.projects.get.queryOptions({ projectId })),
  };
}

export type PartyReads = ReturnType<typeof useParty>;

export interface PartySides {
  between: Between;
  sides: Sides;
  reads: PartyReads;
  /** Whoever runs the project, with the address a letter goes to. */
  manager: Person | null;
  /** Our side by its own name. */
  us: string;
  /** The contract is among the documents shared with them. */
  readsContract: boolean;
}

export const PartyContext = createContext<PartySides | null>(null);

export function usePartySides(): PartySides {
  const sides = useContext(PartyContext);
  if (!sides) throw new Error('usePartySides outside PartyToday');
  return sides;
}

export function usePartyWords() {
  const { locale } = useLook();
  const { today } = useDayPage();
  return useMemo(() => partyDayWords(locale, today), [locale, today]);
}
