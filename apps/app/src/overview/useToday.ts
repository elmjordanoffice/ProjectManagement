/**
 * What Today keeps on this device for the person (docs/spaces-and-registers.md section 4; design
 * system 8.1): the items its ring showed them today on this project, so the ring can count those
 * since handled, and whether they left "Show more" open. Nothing of either is sent anywhere, and
 * both are forgotten at sign-out. Also the one list of what needs the person today, which Today's
 * sentence and ring count and the Today badge in the navigation counts too.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useCommitments, usePartyCommitments } from '../commitments/data';
import type { DecisionRow } from '../commitments/decisions';
import { kept, keptKey, personKey } from '../lib/kept';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useWarning } from '../status/data';
import { warningKey, warningText } from '../status/words';
import { PAGE_HREF } from '../shell/navOrder';
import { useTheme } from '../theme/ThemeProvider';
import { sprintCardItems } from '../rituals/todayItems';
import { ringCount, todayItems, type KeptRing, type TodayItem } from './answers';

/**
 * What needs the person today, by role, from the same sources wherever it is counted: the
 * managers' decision rows (passed in, as `useDecisionRows` gives them), a team member's own
 * commitments, a client's or vendor's side. `items` is null while a source loads; `counted` is false
 * when one failed, so nothing is counted wrongly.
 */
export function useTodayItems(decisions: { rows: readonly DecisionRow[]; loading: boolean; failed: boolean }): {
  items: TodayItem[] | null;
  counted: boolean;
  today: string;
} {
  const t = useTheme();
  const trpc = useTRPC();
  const { project, projectRole: role } = useSession();
  const managing = role === 'manager' || role === 'co_manager';
  const guest = role === 'client_rep' || role === 'vendor_rep';
  const commitments = useCommitments();
  const party = usePartyCommitments(guest);
  const waiting = useQuery(trpc.acceptance.waiting.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && role === 'client_rep' }));
  // Today's warning of a change the sponsor will see counts as one item while it shows (docs/reports-and-sponsor.md section 10).
  const warning = useWarning();
  // Each Scrum moment's card counts as one item while it applies (docs/delivery-and-agile.md section 11.2).
  const moments = useQuery(trpc.sprintMoments.today.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && role !== null && role !== 'sponsor', retry: false }));
  const listed = todayItems(t.m, {
    role,
    decisions: managing && !decisions.loading && !decisions.failed ? decisions.rows : null,
    commitments: commitments.data,
    party: party.data,
    deliveries: waiting.data,
  });
  const warned = managing ? warningKey(warning.data) : null;
  const warnedItems = listed && warned ? [...listed, { key: warned, label: warningText(t.locale, warning.data).worse ?? '', target: { href: PAGE_HREF.sponsorView } }] : listed;
  const items = warnedItems && moments.data ? [...warnedItems, ...sprintCardItems(t.locale, moments.data.cards, moments.data.sprint?.number ?? null)] : warnedItems;
  const counted = (managing && !decisions.failed) || (role === 'team' && !commitments.isError) || (guest && !party.isError && !waiting.isError);
  return { items: counted ? items : null, counted, today: commitments.data?.today ?? party.data?.today ?? '' };
}

/** The handled count the ring last showed each person on each project today, while the app runs; it is never stored. */
const lastShown = new Map<string, { day: string; handled: number }>();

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
 * since handled, with how many were handled when the ring was last shown since the app opened, so it
 * fills from there (null when it was not shown yet). Null while the items are still loading, or for a
 * role with nothing counted.
 */
export function useTodayRing(open: readonly string[] | null, today: string): { open: number; handled: number; total: number; lastSeen: number | null } | null {
  const { me, project } = useSession();
  const key = project ? keptKey(me.user.id, project.id, 'todayRing') : null;
  const said = open === null ? null : open.join('|');
  const count = useMemo(() => (said === null || !key ? null : ringCount(readKept(key), said === '' ? [] : said.split('|'), today)), [said, key, today]);
  // Read once, when the ring is first drawn on this visit to Today; later changes move from what is on screen.
  const seen = useRef<{ key: string; value: number | null } | null>(null);
  if (count && key && seen.current?.key !== key) {
    const before = lastShown.get(key);
    seen.current = { key, value: before?.day === today ? before.handled : null };
  }
  useEffect(() => {
    if (!count || !key) return;
    kept.set(key, JSON.stringify(count.kept));
    lastShown.set(key, { day: today, handled: count.handled });
  }, [count, key, today]);
  return count ? { open: count.total - count.handled, handled: count.handled, total: count.total, lastSeen: seen.current?.value ?? null } : null;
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
