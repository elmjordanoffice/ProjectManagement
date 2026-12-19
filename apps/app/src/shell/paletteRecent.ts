/**
 * The palette's groups in the order they are shown, and Recent: the rows a person opened, kept on
 * this device so an empty search box offers them again (UX-17). Kept apart from the rows' icons so
 * it can be tested on its own.
 */
export const GROUPS = [
  'recent',
  'questions',
  'goTo',
  'actions',
  'tasks',
  'commitments',
  'plans',
  'risks',
  'entries',
  'decisions',
  'stakeholders',
  'requests',
  'issues',
  'comments',
  'sent',
  'briefs',
  'people',
  'parties',
  'documents',
  'titles',
  'passages',
  'files',
  'lessons',
  'library',
  'projects',
  'organisations',
] as const;
export type Group = (typeof GROUPS)[number];

/** Where a row goes. Only these can be kept as Recent; a row that runs something is not. */
export type Target = { kind: 'href'; href: string } | { kind: 'task'; id: string } | { kind: 'person'; id: string };

/** The rows in the order of their groups, keeping each group's own order. */
export function inGroupOrder<R extends { group: Group }>(rows: readonly R[]): R[] {
  return [...rows].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
}

/** A row the person opened, as kept on the device for Recent. */
export interface Kept {
  id: string;
  group: Group;
  label: string;
  detail?: string;
  lang?: 'en' | 'ar';
  target: Target;
}

/** How many opened rows Recent keeps. */
export const RECENT_MAX = 6;

/** Recent with this row at the top, once. */
export function remembered(list: readonly Kept[], row: Kept): Kept[] {
  return [row, ...list.filter((k) => k.id !== row.id)].slice(0, RECENT_MAX);
}

/**
 * Recent as kept on the device, leaving out anything that is not a row it could open: what is kept
 * may be from an older version, and an address must stay inside the app.
 */
export function keptFrom(text: string | null): Kept[] {
  if (!text) return [];
  try {
    const list = JSON.parse(text) as unknown;
    if (!Array.isArray(list)) return [];
    return list
      .filter((k): k is Kept => {
        const v = k as Partial<Kept> | null;
        const target = v?.target as { kind?: unknown; href?: unknown; id?: unknown } | undefined;
        if (!v || typeof v.id !== 'string' || typeof v.label !== 'string' || !GROUPS.includes(v.group as Group) || !target) return false;
        if (target.kind === 'href') return typeof target.href === 'string' && target.href.startsWith('/') && !target.href.startsWith('//');
        return (target.kind === 'task' || target.kind === 'person') && typeof target.id === 'string';
      })
      .slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

/**
 * Memory's groups, and the risks and passages it adds to, show five results until the person asks for
 * more; so do the groups that search across all their projects adds (docs/knowledge-and-archive.md
 * section 11): documents' titles, files in the archive, the organisation's lessons and the Library.
 */
export const MEMORY_GROUPS: readonly Group[] = ['risks', 'entries', 'decisions', 'stakeholders', 'requests', 'issues', 'comments', 'sent', 'passages', 'titles', 'files', 'lessons', 'library'];
export const PER_GROUP = 5;

/**
 * Rows in their groups' order, with each of memory's groups cut to five and a row that shows the rest
 * in place ("Show 3 more"), unless the person already asked for that group in full
 * (docs/living-plans.md section 11: results five to a group, with "Show more").
 */
export function fiveToAGroup<R extends { group: Group }>(rows: readonly R[], expanded: ReadonlySet<Group>, more: (group: Group, hidden: number) => R): R[] {
  const out: R[] = [];
  const seen = new Map<Group, number>();
  const hidden = new Map<Group, number>();
  for (const row of rows) {
    if (!MEMORY_GROUPS.includes(row.group) || expanded.has(row.group)) {
      out.push(row);
      continue;
    }
    const n = (seen.get(row.group) ?? 0) + 1;
    seen.set(row.group, n);
    if (n <= PER_GROUP) out.push(row);
    else hidden.set(row.group, (hidden.get(row.group) ?? 0) + 1);
  }
  // The "Show more" row goes after the last row shown of its group.
  for (const [group, count] of hidden) {
    const last = out.map((r) => r.group).lastIndexOf(group);
    out.splice(last + 1, 0, more(group, count));
  }
  return out;
}
