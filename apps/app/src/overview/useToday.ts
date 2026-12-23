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
 * role with nothing counted. Kept under the project's own key, the open project's unless another is
 * named, so an item handled on All my projects is handled here too (docs/one-today.md section 5.4).
 */
export function useTodayRing(open: readonly string[] | null, today: string, projectId?: string): { open: number; handled: number; total: number; lastSeen: number | null } | null {
  const { me, project } = useSession();
  const id = projectId ?? project?.id;
  const key = id ? keptKey(me.user.id, id, 'todayRing') : null;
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

/** One project's part of the ring across projects: what it counts open now, under its own day. */
export interface RingPart {
  projectId: string;
  /** The keys open now; null while the project's lines load. */
  open: readonly string[] | null;
  today: string;
}

/**
 * The Today ring across projects (docs/one-today.md section 5.4; decision E141): the sum of each
 * project's ring, each kept under that project's own key on the device as that project's Today keeps it,
 * so an item handled in either place is handled in both. Each project's figures come too, for the
 * sentence. Null while any project's lines load.
 */
export function useTodayRings(parts: readonly RingPart[]): {
  open: number;
  handled: number;
  total: number;
  lastSeen: number | null;
  byProject: ReadonlyMap<string, { open: number; handled: number; total: number }>;
} | null {
  const { me } = useSession();
  const said = JSON.stringify(parts.map((p) => [p.projectId, p.today, p.open === null ? null : p.open.join('|')]));
  const counts = useMemo(() => {
    const read = JSON.parse(said) as [string, string, string | null][];
    if (read.some(([, , open]) => open === null)) return null;
    return read.map(([projectId, today, open]) => {
      const key = keptKey(me.user.id, projectId, 'todayRing');
      return { projectId, key, today, count: ringCount(readKept(key), open ? open.split('|') : [], today) };
    });
  }, [said, me.user.id]);
  // Read once, when the ring is first drawn on this visit; later changes move from what is on screen.
  const seen = useRef<{ said: string; value: number | null } | null>(null);
  if (counts && seen.current === null) {
    const before = counts.map((c) => lastShown.get(c.key));
    seen.current = { said, value: before.every((b, i) => b?.day === counts[i]!.today) ? before.reduce((n, b) => n + (b?.handled ?? 0), 0) : null };
  }
  useEffect(() => {
    if (!counts) return;
    for (const c of counts) {
      kept.set(c.key, JSON.stringify(c.count.kept));
      lastShown.set(c.key, { day: c.today, handled: c.count.handled });
    }
  }, [counts]);
  if (!counts) return null;
  const byProject = new Map(counts.map((c) => [c.projectId, { open: c.count.total - c.count.handled, handled: c.count.handled, total: c.count.total }]));
  const handled = counts.reduce((n, c) => n + c.count.handled, 0);
  const total = counts.reduce((n, c) => n + c.count.total, 0);
  return { open: total - handled, handled, total, lastSeen: seen.current?.value ?? null, byProject };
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
