import { useQuery } from '@tanstack/react-query';
import { useAskDeputy } from '../kit';
import { useTRPC } from '../lib/trpc';

/** The question field at a page's head: it opens Deputy with the cursor in its own field, where there is one to ask in. */
export function useAsk(): (() => void) | undefined {
  const ask = useAskDeputy();
  const offered = useQuery(useTRPC().ask.offered.queryOptions()).data?.offered;
  return offered ? ask : undefined;
}
