/**
 * What Today keeps on this device for the person (docs/spaces-and-registers.md section 4; design
 * system 8.1): the items its ring showed them today on this project, so the ring can count those
 * since handled, and whether they left "Show more" open. Nothing of either is sent anywhere, and
 * both are forgotten at sign-out.
 */
import { useEffect, useMemo, useState } from 'react';
import { kept, keptKey, personKey } from '../lib/kept';
import { useSession } from '../state/session';
import { ringCount, type KeptRing } from './answers';

function readKept(key: string): KeptRing | null {
  try {
    const value = JSON.parse(kept.get(key) ?? 'null') as KeptRing | null;
    return value && typeof value.day === 'string' && Array.isArray(value.keys) ? value : null;
  } catch {
    return null;
  }
}

/**
 * The Today ring's figures from the items open now: those open, and those shown earlier today and
 * since handled. Null while the items are still loading, or for a role with nothing counted.
 */
export function useTodayRing(open: readonly string[] | null, today: string): { open: number; handled: number; total: number } | null {
  const { me, project } = useSession();
  const key = project ? keptKey(me.user.id, project.id, 'todayRing') : null;
  const said = open === null ? null : open.join('|');
  const count = useMemo(() => (said === null || !key ? null : ringCount(readKept(key), said === '' ? [] : said.split('|'), today)), [said, key, today]);
  useEffect(() => {
    if (count && key) kept.set(key, JSON.stringify(count.kept));
  }, [count, key]);
  return count ? { open: count.total - count.handled, handled: count.handled, total: count.total } : null;
}

/** Whether "Show more" is open on Today, as the person left it, on every screen size. */
export function useShowMore(): [boolean, (open: boolean) => void] {
  const { me } = useSession();
  const key = personKey(me.user.id, 'todayMore');
  const [open, setOpen] = useState(() => kept.get(key) === 'open');
  return [
    open,
    (next: boolean) => {
      setOpen(next);
      kept.set(key, next ? 'open' : null);
    },
  ];
}
