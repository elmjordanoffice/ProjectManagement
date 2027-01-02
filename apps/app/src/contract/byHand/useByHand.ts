/** What a manager adds of the contract by hand, changes of it and takes off again. Each gives the way back, and is done once every page that rests on the contract is read again. */
import { useQueryClient } from '@tanstack/react-query';
import { byHandWords } from '@almodeer/i18n';
import { asItStood } from '../../lib/asItStood';
import { useTRPCClient } from '../../lib/trpc';
import { useRefreshRegisters } from '../../registers/data';
import type { Back } from '../../registers/useSaid';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme/ThemeProvider';
import { useRefreshContract } from '../useContract';
import type { Fact, Verdict } from '../facts/useFacts';
import type { TypedFact } from './AddFact';

/** What stands in a fact that was added by hand, as it is changed and put back. */
export type HandFact = Pick<Fact, 'id' | 'version' | 'fields' | 'note' | 'citations'>;
export type Changing = Omit<Extract<Verdict, { action: 'correct' }>, 'action'>;

/** What a fact says now, clauses and all: what puts it back after a change. */
export const asItWas = ({ fields, citations, note }: Pick<HandFact, 'fields' | 'citations' | 'note'>): Changing => ({
  fields,
  clauses: citations.map(({ passageId, quote }) => ({ passageId, quote })),
  ...(note ? { note } : {}),
});

export interface HandActs {
  add: (fact: TypedFact) => Promise<Back>;
  /** At the version the person last saw: the server refuses an older one. */
  change: (fact: HandFact, to: Changing) => Promise<Back>;
  takeOff: (fact: Pick<HandFact, 'id' | 'version'>) => Promise<Back>;
}

export function useByHand(): HandActs {
  const { reading } = useTRPCClient();
  const { project } = useSession();
  const { locale } = useTheme();
  const [contract, registers] = [useRefreshContract(), useRefreshRegisters()];
  const projectId = project?.id ?? '';
  const qc = useQueryClient();
  /** Read again after a refusal too: what was refused may have been changed by somebody else. */
  const after = <T>(step: Promise<T>): Promise<T> => step.finally(() => Promise.all([contract(), registers()]));
  return {
    add: async (fact) => {
      const added = await after(reading.add.mutate({ projectId, ...fact }));
      return () => after(reading.takeBack.mutate({ projectId, ...added, reason: byHandWords(locale).reason }));
    },
    change: async (was, to) => {
      const stands = asItStood(qc, [was.id]);
      const { version } = await after(reading.review.mutate({ action: 'correct', itemId: was.id, version: was.version, ...to }));
      return () => after(reading.review.mutate({ action: 'correct', itemId: was.id, version, ...asItWas(was) }).then((now) => stands([{ id: was.id, version: now.version }])));
    },
    takeOff: async ({ id, version }) => {
      const off = await after(reading.review.mutate({ action: 'reject', itemId: id, version, reason: 'not_relevant' }));
      return () => after(reading.review.mutate({ action: 'reopen', itemId: id, version: off.version }));
    },
  };
}
