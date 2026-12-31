/**
 * The register sub-pages of Plan, and Run's Decisions, and their views (docs/spaces-and-registers.md section 3.3): which
 * views each page holds, which a person is offered, and how the address names a view and a filter.
 * A view is offered only while the person may read at least one of its entries; the managers see
 * every view, empty or not; a sub-page with no view left is not offered. Kept free of components so
 * it can be checked on its own and read by the navigation.
 */
import type { ProjectRole } from '@almodeer/domain';

/** The pages of registers: those of Plan by their address under /plan, and Run's Decisions with the project's lessons. */
export const REGISTER_PAGES = ['scope', 'risks', 'stakeholders', 'decisions'] as const;
export type RegisterPage = (typeof REGISTER_PAGES)[number];

/**
 * Views a page can hold, as the server's reach names them, plus Scope and quality's change log and
 * Decisions' own log, which come from the decisions and change requests.
 */
export type RegisterView = 'deliverables' | 'changes' | 'benefits' | 'risks' | 'raid' | 'register' | 'communication' | 'log' | 'lessons' | 'from-others' | 'responsibilities';

/** The RAID log's filters, which are the issue, assumption and dependency logs. */
export const RAID_FILTERS = ['issues', 'assumptions', 'dependencies'] as const;
export type RaidFilter = (typeof RAID_FILTERS)[number];

/** What the server says each view holds for the reader (registerPages.reach). */
export type Reach = Partial<Record<RegisterView | RaidFilter, boolean>>;

/**
 * Each page's views in order (section 3.3); the first offered is the page's default (`?view=`
 * absent). Changes, the change log, is the managers' alone; the decision log is offered to a team
 * member or the sponsor while a decision involves them.
 */
export const PAGE_VIEWS: Record<RegisterPage, readonly RegisterView[]> = {
  scope: ['deliverables', 'changes', 'benefits'],
  risks: ['risks', 'raid'],
  stakeholders: ['register', 'communication'],
  // From other projects is the managers' alone: lessons offered to the project (docs/knowledge-and-archive.md section 14.2).
  decisions: ['log', 'lessons', 'from-others'],
};

const MANAGERS: readonly ProjectRole[] = ['manager', 'co_manager'];
/** The other roles that read register entries: those they own or are named in, or every confirmed one, read-only (section 16). */
const READERS: readonly ProjectRole[] = ['team', 'sponsor'];

export function managesRegisters(role: ProjectRole | null): boolean {
  return role !== null && MANAGERS.includes(role);
}

/** The views of a page the person is offered, in order. */
export function viewsOffered(page: RegisterPage, role: ProjectRole | null, reach: Reach | null): RegisterView[] {
  if (managesRegisters(role)) return [...PAGE_VIEWS[page]];
  if (!role || !READERS.includes(role) || !reach) return [];
  // A team member reads no stakeholder row (decision E37), so the register is never theirs; the change log and lessons offered are the managers'.
  return PAGE_VIEWS[page].filter((v) => reach[v] === true && v !== 'changes' && v !== 'from-others' && !(role === 'team' && v === 'register'));
}

/** What has been heard of what a person may read, as the page asks the server for it. */
export interface Heard {
  data: { views: Reach } | undefined;
  error: unknown;
}

/**
 * The views of a page that a person is offered, once that is known. Until the server has answered it `waits`, and where the
 * server couldn't answer, `error` says so: nobody is told that a page isn't shared with them, or sent away from it, before that.
 */
export function viewsHeard(page: RegisterPage, role: ProjectRole | null, { data, error }: Heard): { offered: RegisterView[]; waits: boolean; error: unknown } {
  const asks = role !== null && READERS.includes(role) && !data;
  return { offered: viewsOffered(page, role, data?.views ?? null), waits: asks && !error, error: asks && error ? error : null };
}

/** Whether a register page is offered at all: it is while one of its views is. */
export function pageOffered(page: RegisterPage, role: ProjectRole | null, reach: Reach | null): boolean {
  return viewsOffered(page, role, reach).length > 0;
}

/** The view an address asks for, if the person is offered it; otherwise the page's first offered view. */
export function viewFrom(page: RegisterPage, asked: string | undefined, offered: readonly RegisterView[]): RegisterView | null {
  if (asked && (offered as readonly string[]).includes(asked)) return asked as RegisterView;
  return offered[0] ?? null;
}

/** The project's lessons have an address of their own, since some read them and no decision. */
const DECISIONS_HREF: Partial<Record<RegisterView, string>> = { log: '/run/decisions', lessons: '/run/lessons', 'from-others': '/run/lessons?view=from-others' };

/** A page's address for a view and filter: the default view needs no `?view=`. */
export function viewHref(page: RegisterPage, view: RegisterView, offered: readonly RegisterView[], filter: RaidFilter | null = null): string {
  if (page === 'decisions') return DECISIONS_HREF[view]!;
  const params = new URLSearchParams();
  if (view !== offered[0]) params.set('view', view);
  if (filter) params.set('filter', filter);
  const query = params.toString();
  return `/plan/${page}${query ? `?${query}` : ''}`;
}
