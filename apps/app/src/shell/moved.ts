/**
 * Where every old address went (docs/spaces-and-registers.md section 3.5). The pages moved into
 * their spaces, and the old addresses stay for one release as redirects that keep their query
 * parameters, so a bookmark, a shared link or an email still opens the page it named. Kept free of
 * the router so the whole table can be checked on its own.
 */
import type { ProjectRole } from '@almodeer/domain';
import { PAGE_HREF, SPACE_HOME } from './navOrder';

export type Query = Record<string, string | string[] | undefined>;

/** Each old page's new home: the old path, and the path that takes its place. A page inside one moves with it. */
const MOVED: readonly (readonly [string, string])[] = [
  ['/overview', PAGE_HREF.today],
  ['/tasks', PAGE_HREF.tasks],
  ['/commitments', PAGE_HREF.commitments],
  ['/documents', PAGE_HREF.documents],
  ['/plans', PAGE_HREF.plans],
  ['/team', PAGE_HREF.team],
  ['/stages', PAGE_HREF.stages],
];

/** The redesign's phone homes, /space/plan and the like, before each space had its own address. */
const OLD_SPACE_HOMES: Record<string, string | undefined> = { ...SPACE_HOME, today: PAGE_HREF.today };

/** The query string for the parameters given, in their order; a parameter given twice keeps both. */
export function queryString(query: Query, drop: readonly string[] = []): string {
  const parts = Object.entries(query).flatMap(([key, value]) => {
    if (drop.includes(key) || value === undefined) return [];
    return (Array.isArray(value) ? value : [value]).map((v) => `${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
  });
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * The new address for an old one, with its parameters. `role` is the person's role on the project,
 * which decides only where the old My tasks goes: the managers' own tasks are the My tasks view of
 * Run → Tasks, and everyone else's are their Today. An address that did not move is returned as it is.
 */
export function movedTo(pathname: string, query: Query, role: ProjectRole | null): string {
  if (pathname === '/') return PAGE_HREF.today;
  // The project a link names is open by the time its page is drawn (state/InItsProject.tsx), so it isn't handed on.
  const asks = queryString(query, ['in']);
  // Plan's own address once opened the Schedule, and the status strip's links to it carry a filter.
  // With a parameter it is still such a link; without one it is now Plan's home.
  if (pathname === '/plan') return asks ? `${PAGE_HREF.schedule}${asks}` : '/plan';
  const space = /^\/space\/([^/]+)$/.exec(pathname);
  if (space) return `${OLD_SPACE_HOMES[space[1]!] ?? PAGE_HREF.today}${asks}`;
  if (pathname === '/tasks' && first(query.view) === 'mine') {
    const runs = role === 'manager' || role === 'co_manager';
    return runs ? `${PAGE_HREF.tasks}${asks}` : PAGE_HREF.today;
  }
  // The contract's dates were a view of Commitments, and are now the Dates view of Plan → Contract.
  if (pathname === '/commitments' && first(query.view) === 'dates') return `${PAGE_HREF.contract}${asks}`;
  // Plan's Decisions and lessons is Run's Decisions, whose filter was always `view`, and the lessons beside it have an address of their own.
  const decisions = /^\/plan\/decisions(\/.+)?$/.exec(pathname);
  if (decisions) {
    const { filter, view, in: _, ...rest } = query;
    const inside = decisions[1] ?? '';
    if (first(view) === 'lessons') return `/run/lessons${inside}${queryString(rest)}`;
    if (first(view) === 'from-others') return `/run/lessons${inside}${queryString({ view, ...rest })}`;
    return `/run/decisions${inside}${queryString({ view: filter ?? view, ...rest })}`;
  }
  for (const [from, to] of MOVED) {
    if (pathname === from || pathname.startsWith(`${from}/`)) return `${to}${pathname.slice(from.length)}${asks}`;
  }
  return `${pathname}${asks}`;
}
