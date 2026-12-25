/** Who is signed in (`me.get`), for the frame round every page and for an invitation's link. */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOnline } from '../lib/query';
import { useTRPC } from '../lib/trpc';

/**
 * Asked afresh each time the app is opened, because the account this device kept may be somebody else's. What was read back
 * from the device is older than this screen: `fresh` says that the server has answered since. A question that failed confirms
 * nobody (`staysRead` in lib/reread.ts leaves this one a failure), and somebody it confirmed stays whom they are when it is asked
 * again in vain. `confirmed` is that, or being without a connection, when the kept copy is all there is.
 */
export function useWho({ asks = true } = {}) {
  const trpc = useTRPC();
  const online = useOnline();
  const [openedAt] = useState(Date.now);
  const who = useQuery(trpc.me.get.queryOptions(undefined, { refetchOnMount: 'always', enabled: asks }));
  const fresh = who.dataUpdatedAt >= openedAt;
  return { who, fresh, confirmed: fresh || !online };
}
