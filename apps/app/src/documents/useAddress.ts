import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { WHOLE, type Narrowing, type Order } from './held';

const ORDERS: readonly Order[] = ['kind', 'stage', 'new'];
type Params = Partial<Record<'view' | 'order' | 'shelf' | 'state' | 'tag' | 'by', string>>;

export interface At {
  order: Order;
  /** One shelf or stage of it alone, or `outgoing`: everything that goes out. */
  only: string | null;
  narrow: Narrowing;
}

/** Which files are being looked at. It lives in the page's address, so it is there again when the reader comes back from one. */
export function useAddress() {
  const router = useRouter();
  const params = useLocalSearchParams<Params>();
  /** A page that sends its reader to what waits to go out. */
  const sent = params.view === 'outgoing' || params.view === 'sent';
  const at: At = {
    order: ORDERS.find((o) => o === params.order) ?? 'kind',
    only: params.shelf || (sent ? 'outgoing' : null),
    narrow: { ...WHOLE, state: (params.state as Narrowing['state']) || null, tag: params.tag || null, by: params.by || null },
  };
  const put = useCallback(
    ({ order, only, narrow }: Partial<At>) =>
      router.setParams({
        ...(order ? { order: order === 'kind' ? undefined : order } : {}),
        // Whoever was sent to what goes out leaves it with the same press as any other shelf.
        ...(only !== undefined ? { shelf: only ?? undefined, view: undefined } : {}),
        ...(narrow ? { state: narrow.state ?? undefined, tag: narrow.tag ?? undefined, by: narrow.by ?? undefined } : {}),
      }),
    [router],
  );
  return { at, sent, put };
}
